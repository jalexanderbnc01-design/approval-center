-- 1. Workspace Requests table (additive, preserves existing public.requests)
CREATE TABLE public.workspace_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_code text NOT NULL UNIQUE,
  owner_user_id uuid,
  task_name text NOT NULL,
  short_description text NOT NULL DEFAULT '',
  source_system text NOT NULL,
  category text NOT NULL,
  approval_gate text NOT NULL DEFAULT 'G1' CHECK (approval_gate IN ('G1', 'G2', 'G3')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  risk_level text NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('critical', 'high', 'medium', 'low')),
  status text NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN (
    'DRAFT', 'PROPOSED', 'PENDING_APPROVAL', 'IN_REVIEW', 'CHANGES_REQUESTED',
    'APPROVED', 'SCHEDULED', 'QUEUED', 'RUNNING', 'WAITING', 'VERIFYING',
    'PRODUCT_REVIEW', 'COMPLETED', 'REJECTED', 'DEFERRED', 'BLOCKED',
    'FAILED', 'CANCELLED', 'EXPIRED'
  )),
  execution_method text NOT NULL DEFAULT 'Manual Trigger',
  assigned_agent text,
  scheduled_for timestamp with time zone,
  queue_position integer,
  estimated_cost_usd numeric(10, 4) NOT NULL DEFAULT 0,
  estimated_duration_sec integer NOT NULL DEFAULT 60,
  ai_provider text,
  ai_model text,
  workflow_ref text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_requests TO authenticated;
GRANT ALL ON public.workspace_requests TO service_role;

ALTER TABLE public.workspace_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and managers can view all workspace requests"
ON public.workspace_requests FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'manager'::public.app_role)
  OR owner_user_id = auth.uid()
);

CREATE POLICY "Authenticated users can insert own workspace requests"
ON public.workspace_requests FOR INSERT TO authenticated
WITH CHECK (
  owner_user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

CREATE POLICY "Admins and managers can update workspace requests"
ON public.workspace_requests FOR UPDATE TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'manager'::public.app_role)
  OR (owner_user_id = auth.uid() AND status IN ('DRAFT', 'CHANGES_REQUESTED'))
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'manager'::public.app_role)
  OR (owner_user_id = auth.uid() AND status IN ('DRAFT', 'PROPOSED', 'PENDING_APPROVAL', 'CANCELLED'))
);

CREATE POLICY "Admins can delete workspace requests"
ON public.workspace_requests FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Backend authorization enforcement trigger: prevent executing rejected, expired, cancelled, or unapproved requests
CREATE OR REPLACE FUNCTION public.enforce_workspace_request_transitions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();

  IF OLD.status IN ('REJECTED', 'EXPIRED', 'CANCELLED')
     AND NEW.status IN ('QUEUED', 'SCHEDULED', 'RUNNING', 'COMPLETED') THEN
    RAISE EXCEPTION 'Unauthorized transition: cannot execute a % request without renewed approval', OLD.status;
  END IF;

  IF OLD.status IN ('DRAFT', 'PROPOSED', 'PENDING_APPROVAL', 'IN_REVIEW', 'CHANGES_REQUESTED', 'DEFERRED', 'BLOCKED')
     AND NEW.status IN ('RUNNING', 'COMPLETED') THEN
    RAISE EXCEPTION 'Unauthorized transition: approval and execution must remain separate; request must be approved first';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_workspace_request_transitions
BEFORE UPDATE ON public.workspace_requests
FOR EACH ROW
EXECUTE FUNCTION public.enforce_workspace_request_transitions();

-- 2. Workspace Request Events (Audit & Timeline)
CREATE TABLE public.workspace_request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.workspace_requests(id) ON DELETE CASCADE,
  actor_user_id uuid,
  actor_label text NOT NULL,
  actor_type text NOT NULL DEFAULT 'human' CHECK (actor_type IN ('human', 'agent', 'system')),
  event_type text NOT NULL,
  from_status text,
  to_status text,
  comment text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.workspace_request_events TO authenticated;
GRANT ALL ON public.workspace_request_events TO service_role;

ALTER TABLE public.workspace_request_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view events for accessible workspace requests"
ON public.workspace_request_events FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_requests r
    WHERE r.id = workspace_request_events.request_id
      AND (
        public.has_role(auth.uid(), 'admin'::public.app_role)
        OR public.has_role(auth.uid(), 'manager'::public.app_role)
        OR r.owner_user_id = auth.uid()
      )
  )
);

CREATE POLICY "Authorized users can insert workspace request events"
ON public.workspace_request_events FOR INSERT TO authenticated
WITH CHECK (
  actor_user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.workspace_requests r
    WHERE r.id = workspace_request_events.request_id
      AND (
        public.has_role(auth.uid(), 'admin'::public.app_role)
        OR public.has_role(auth.uid(), 'manager'::public.app_role)
        OR r.owner_user_id = auth.uid()
      )
  )
);

-- 3. Workspace Permission Rules (L0 - L4)
CREATE TABLE public.workspace_permission_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  target_system text NOT NULL,
  capability text NOT NULL,
  autonomy_level text NOT NULL DEFAULT 'L1' CHECK (autonomy_level IN ('L0', 'L1', 'L2', 'L3', 'L4')),
  auto_approve_enabled boolean NOT NULL DEFAULT false,
  allowed_paths text[] NOT NULL DEFAULT ARRAY[]::text[],
  external_services text[] NOT NULL DEFAULT ARRAY[]::text[],
  max_cost_usd numeric(10, 4) NOT NULL DEFAULT 1.00,
  max_frequency_per_hour integer NOT NULL DEFAULT 10,
  max_duration_sec integer NOT NULL DEFAULT 300,
  allow_read boolean NOT NULL DEFAULT true,
  allow_write boolean NOT NULL DEFAULT false,
  allow_publish boolean NOT NULL DEFAULT false,
  allow_communication boolean NOT NULL DEFAULT false,
  expires_at timestamp with time zone,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_permission_rules TO authenticated;
GRANT ALL ON public.workspace_permission_rules TO service_role;

ALTER TABLE public.workspace_permission_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view active permission rules"
ON public.workspace_permission_rules FOR SELECT TO authenticated
USING (
  is_active = true
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

CREATE POLICY "Admins can insert permission rules"
ON public.workspace_permission_rules FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can update permission rules"
ON public.workspace_permission_rules FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can delete permission rules"
ON public.workspace_permission_rules FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 4. Workspace Settings (Master Execution Pause, Cost Limits, etc.)
CREATE TABLE public.workspace_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.workspace_settings TO authenticated;
GRANT ALL ON public.workspace_settings TO service_role;

ALTER TABLE public.workspace_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view workspace settings"
ON public.workspace_settings FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can insert workspace settings"
ON public.workspace_settings FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can update workspace settings"
ON public.workspace_settings FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
