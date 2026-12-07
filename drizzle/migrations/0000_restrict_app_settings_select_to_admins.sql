DROP POLICY IF EXISTS "Authenticated can read settings" ON public.app_settings;

CREATE POLICY "Admins can view settings"
ON public.app_settings
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));