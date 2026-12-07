import { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';
import {
  ApprovalControlAction,
  ApprovalGate,
  LifecycleStatus,
  PermissionRule,
  PriorityLevel,
  RequestSourceSystem,
  RiskLevel,
  WorkspaceCategory,
  WorkspaceCategoryFilter,
  WorkspaceNotification,
  WorkspaceRequest,
  WorkspaceSettingsState,
  canExecuteRequest,
  evaluateApprovalAction,
  isPendingApprovalStatus,
} from '@/types/workspaceApprovals';
import {
  INITIAL_NOTIFICATIONS,
  INITIAL_PERMISSION_RULES,
  INITIAL_SIMULATION_REQUESTS,
  INITIAL_WORKSPACE_SETTINGS,
} from '@/lib/workspaceSimulationData';

export type WorkspaceMode = 'simulation' | 'live';

const STORAGE_KEYS = {
  mode: 'slate_wa_mode_v1',
  requests: 'slate_wa_sim_requests_v1',
  rules: 'slate_wa_sim_rules_v1',
  settings: 'slate_wa_settings_v1',
  notifications: 'slate_wa_notifications_v1',
};

export interface CreateWorkspaceRequestInput {
  taskName: string;
  shortDescription: string;
  source: RequestSourceSystem;
  category: WorkspaceCategory;
  approvalGate: ApprovalGate;
  priority: PriorityLevel;
  risk: RiskLevel;
  objective: string;
  reason: string;
  expectedDeliverable: string;
  estimatedCostUsd: number;
  estimatedDurationSec: number;
  executionMethod: string;
  assignedAgent: string;
  stepTitles: string[];
}

interface WorkspaceApprovalsContextValue {
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  isLoadingLive: boolean;
  requests: WorkspaceRequest[];
  filteredRequests: WorkspaceRequest[];
  selectedCategory: WorkspaceCategoryFilter;
  setSelectedCategory: (cat: WorkspaceCategoryFilter) => void;
  selectedSource: RequestSourceSystem | 'All Sources';
  setSelectedSource: (src: RequestSourceSystem | 'All Sources') => void;
  permissionRules: PermissionRule[];
  settings: WorkspaceSettingsState;
  notifications: WorkspaceNotification[];
  unreadNotificationCount: number;
  pendingCount: number;
  queueCount: number;
  activeCount: number;
  productReviewCount: number;
  performAction: (
    requestId: string,
    action: ApprovalControlAction,
    options?: { comment?: string; scheduledFor?: string; assignee?: string },
  ) => Promise<boolean>;
  createRequest: (input: CreateWorkspaceRequestInput) => Promise<WorkspaceRequest | null>;
  reorderQueue: (requestId: string, direction: 'up' | 'down') => void;
  toggleQueuePause: (requestId: string) => void;
  runQueueItemNow: (requestId: string) => Promise<boolean>;
  stopActiveOperation: (requestId: string, cancel?: boolean) => Promise<boolean>;
  reviewProduct: (
    requestId: string,
    decision: 'approve' | 'revise' | 'reject' | 'archive',
    comment?: string,
  ) => Promise<boolean>;
  savePermissionRule: (rule: PermissionRule) => Promise<void>;
  deletePermissionRule: (ruleId: string) => Promise<void>;
  updateSettings: (patch: Partial<WorkspaceSettingsState>) => Promise<void>;
  toggleMasterPause: () => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetSimulationData: () => void;
}

const WorkspaceApprovalsContext = createContext<WorkspaceApprovalsContextValue | undefined>(undefined);

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function WorkspaceApprovalsProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();

  const [mode, setModeState] = useState<WorkspaceMode>(() =>
    loadStored<WorkspaceMode>(STORAGE_KEYS.mode, 'simulation'),
  );
  const [simRequests, setSimRequests] = useState<WorkspaceRequest[]>(() =>
    loadStored<WorkspaceRequest[]>(STORAGE_KEYS.requests, INITIAL_SIMULATION_REQUESTS),
  );
  const [simRules, setSimRules] = useState<PermissionRule[]>(() =>
    loadStored<PermissionRule[]>(STORAGE_KEYS.rules, INITIAL_PERMISSION_RULES),
  );
  const [settings, setSettings] = useState<WorkspaceSettingsState>(() =>
    loadStored<WorkspaceSettingsState>(STORAGE_KEYS.settings, INITIAL_WORKSPACE_SETTINGS),
  );
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>(() =>
    loadStored<WorkspaceNotification[]>(STORAGE_KEYS.notifications, INITIAL_NOTIFICATIONS),
  );

  const [liveRequests, setLiveRequests] = useState<WorkspaceRequest[]>([]);
  const [liveRules, setLiveRules] = useState<PermissionRule[]>([]);
  const [isLoadingLive, setIsLoadingLive] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<WorkspaceCategoryFilter>('All Categories');
  const [selectedSource, setSelectedSource] = useState<RequestSourceSystem | 'All Sources'>('All Sources');

  // Persist simulation state cleanly so reloads preserve UI state
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.mode, JSON.stringify(mode));
  }, [mode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.requests, JSON.stringify(simRequests));
  }, [simRequests]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(simRules));
  }, [simRules]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.notifications, JSON.stringify(notifications));
  }, [notifications]);

  const actorLabel = useMemo(() => {
    if (profile?.first_name || profile?.last_name) {
      return `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim();
    }
    return profile?.email || user?.email || 'Workspace Operator';
  }, [profile, user]);

  // Fetch live data from Lovable Cloud when Live Mode is active and signed in
  const fetchLiveWorkspaceData = useCallback(async () => {
    if (!user) {
      setLiveRequests([]);
      setLiveRules([]);
      return;
    }
    setIsLoadingLive(true);
    try {
      const [reqRes, ruleRes, settingsRes] = await Promise.all([
        supabase.from('workspace_requests').select('*').order('created_at', { ascending: false }),
        supabase.from('workspace_permission_rules').select('*').order('created_at', { ascending: false }),
        supabase.from('workspace_settings').select('*').eq('key', 'control_plane').maybeSingle(),
      ]);

      if (!reqRes.error && reqRes.data) {
        const mapped: WorkspaceRequest[] = reqRes.data.map((row) => {
          const p = (row.payload as Record<string, unknown> | null) ?? {};
          return {
            id: row.id,
            requestCode: row.request_code,
            taskName: row.task_name,
            shortDescription: row.short_description,
            source: row.source_system as RequestSourceSystem,
            category: row.category as WorkspaceCategory,
            approvalGate: row.approval_gate as ApprovalGate,
            priority: row.priority as PriorityLevel,
            risk: row.risk_level as RiskLevel,
            status: row.status as LifecycleStatus,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            executionMethod: row.execution_method,
            assignedAgent: row.assigned_agent ?? row.source_system,
            scheduledFor: row.scheduled_for ?? undefined,
            queuePosition: row.queue_position ?? undefined,
            runtimeAvailable: false,
            objective: String(p.objective ?? row.short_description),
            reason: String(p.reason ?? 'Submitted via Live Workspace Approvals'),
            expectedBenefits: String(p.expectedBenefits ?? 'Audited live authorization record.'),
            executionSteps: Array.isArray(p.executionSteps) ? (p.executionSteps as WorkspaceRequest['executionSteps']) : [],
            requiredCapabilities: Array.isArray(p.requiredCapabilities) ? (p.requiredCapabilities as string[]) : [],
            aiProvider: row.ai_provider ?? undefined,
            aiModel: row.ai_model ?? undefined,
            requiredFiles: Array.isArray(p.requiredFiles) ? (p.requiredFiles as string[]) : [],
            affectedApps: Array.isArray(p.affectedApps) ? (p.affectedApps as string[]) : ['Slate Workspace'],
            externalServices: Array.isArray(p.externalServices) ? (p.externalServices as string[]) : [],
            estimatedDurationSec: row.estimated_duration_sec,
            estimatedCostUsd: Number(row.estimated_cost_usd),
            riskAssessment: String(p.riskAssessment ?? 'Requires manual human authorization.'),
            expectedDeliverable: String(p.expectedDeliverable ?? 'Verified output artifact.'),
            workflowRef: row.workflow_ref ?? undefined,
            dependencies: Array.isArray(p.dependencies) ? (p.dependencies as string[]) : [],
            verificationRequirements: Array.isArray(p.verificationRequirements)
              ? (p.verificationRequirements as string[])
              : [],
            previewType: (p.previewType as WorkspaceRequest['previewType']) ?? 'document',
            previewPayload: (p.previewPayload as Record<string, unknown>) ?? {},
            executionLogs: Array.isArray(p.executionLogs) ? (p.executionLogs as string[]) : [],
            events: Array.isArray(p.events) ? (p.events as WorkspaceRequest['events']) : [],
            isSimulated: false,
          };
        });
        setLiveRequests(mapped);
      }

      if (!ruleRes.error && ruleRes.data) {
        setLiveRules(
          ruleRes.data.map((r) => ({
            id: r.id,
            name: r.name,
            targetSystem: r.target_system as PermissionRule['targetSystem'],
            capability: r.capability,
            autonomyLevel: r.autonomy_level as PermissionRule['autonomyLevel'],
            autoApproveEnabled: r.auto_approve_enabled,
            allowedPaths: r.allowed_paths ?? [],
            externalServices: r.external_services ?? [],
            maxCostUsd: Number(r.max_cost_usd),
            maxFrequencyPerHour: r.max_frequency_per_hour,
            maxDurationSec: r.max_duration_sec,
            allowRead: r.allow_read,
            allowWrite: r.allow_write,
            allowPublish: r.allow_publish,
            allowCommunication: r.allow_communication,
            expiresAt: r.expires_at ?? undefined,
            isActive: r.is_active,
            updatedAt: r.updated_at,
          })),
        );
      }

      if (!settingsRes.error && settingsRes.data?.value && typeof settingsRes.data.value === 'object') {
        setSettings((prev) => ({ ...prev, ...(settingsRes.data!.value as Partial<WorkspaceSettingsState>) }));
      }
    } finally {
      setIsLoadingLive(false);
    }
  }, [user]);

  useEffect(() => {
    if (mode === 'live') {
      void fetchLiveWorkspaceData();
    }
  }, [mode, fetchLiveWorkspaceData]);

  const setMode = useCallback(
    (nextMode: WorkspaceMode) => {
      setModeState(nextMode);
      toast.info(nextMode === 'simulation' ? 'Simulation Mode Active' : 'Live Mode Active', {
        description:
          nextMode === 'simulation'
            ? 'Displaying clearly labeled simulation data. Changes persist locally.'
            : user
              ? 'Connected to Lovable Cloud authorization records.'
              : 'Sign in on the Auth page to read and write live workspace records.',
      });
    },
    [user],
  );

  const requests = mode === 'simulation' ? simRequests : liveRequests;
  const permissionRules = mode === 'simulation' ? simRules : liveRules;

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (selectedCategory !== 'All Categories' && req.category !== selectedCategory) return false;
      if (selectedSource !== 'All Sources' && req.source !== selectedSource) return false;
      return true;
    });
  }, [requests, selectedCategory, selectedSource]);

  const pendingCount = useMemo(
    () => requests.filter((r) => isPendingApprovalStatus(r.status)).length,
    [requests],
  );
  const queueCount = useMemo(
    () => requests.filter((r) => ['APPROVED', 'QUEUED', 'SCHEDULED'].includes(r.status)).length,
    [requests],
  );
  const activeCount = useMemo(
    () => requests.filter((r) => ['RUNNING', 'WAITING', 'VERIFYING'].includes(r.status)).length,
    [requests],
  );
  const productReviewCount = useMemo(
    () => requests.filter((r) => r.status === 'PRODUCT_REVIEW').length,
    [requests],
  );
  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const pushNotification = useCallback(
    (title: string, detail: string, severity: WorkspaceNotification['severity'], requestId?: string) => {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          title,
          detail,
          severity,
          requestId,
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev.slice(0, 24),
      ]);
    },
    [],
  );

  const performAction = useCallback(
    async (
      requestId: string,
      action: ApprovalControlAction,
      options?: { comment?: string; scheduledFor?: string; assignee?: string },
    ): Promise<boolean> => {
      const target = requests.find((r) => r.id === requestId);
      if (!target) return false;

      if (action === 'reject' && settings.requireCommentOnReject && !options?.comment?.trim()) {
        toast.error('Rejection reason required', {
          description: 'Enter a brief justification before rejecting this request.',
        });
        return false;
      }

      const result = evaluateApprovalAction(target, action, {
        masterPaused: settings.masterExecutionPaused,
        comment: options?.comment,
        scheduledFor: options?.scheduledFor,
        assignee: options?.assignee,
      });

      if (!result.ok) {
        toast.error('Action blocked by authorization policy', { description: result.error });
        return false;
      }

      const now = new Date().toISOString();
      const newEvent = {
        id: `evt-${Date.now()}`,
        timestamp: now,
        actor: actorLabel,
        actorType: 'human' as const,
        action: result.eventLabel,
        fromStatus: target.status,
        toStatus: result.nextStatus,
        comment: options?.comment?.trim() || undefined,
      };

      if (mode === 'live') {
        if (!user) {
          toast.error('Sign in required', { description: 'Authenticate to record live approval decisions.' });
          return false;
        }
        const { error } = await supabase
          .from('workspace_requests')
          .update({
            status: result.nextStatus,
            assigned_agent: options?.assignee || target.assignedAgent,
            scheduled_for: options?.scheduledFor || target.scheduledFor || null,
          })
          .eq('id', requestId);

        if (error) {
          toast.error('Backend authorization rejected update', { description: error.message });
          return false;
        }

        await supabase.from('workspace_request_events').insert({
          request_id: requestId,
          actor_user_id: user.id,
          actor_label: actorLabel,
          actor_type: 'human',
          event_type: result.eventLabel,
          from_status: target.status,
          to_status: result.nextStatus,
          comment: options?.comment?.trim() || null,
        });
        await fetchLiveWorkspaceData();
      } else {
        const nextQueuePos =
          result.nextStatus === 'QUEUED'
            ? Math.max(0, ...simRequests.map((r) => r.queuePosition ?? 0)) + 1
            : target.queuePosition;

        setSimRequests((prev) =>
          prev.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  status: result.nextStatus,
                  updatedAt: now,
                  assignedAgent: options?.assignee || r.assignedAgent,
                  scheduledFor: options?.scheduledFor || r.scheduledFor,
                  queuePosition: nextQueuePos,
                  startedAt: result.nextStatus === 'RUNNING' ? r.startedAt || now : r.startedAt,
                  executionSteps: result.stepPatch ?? r.executionSteps,
                  executionLogs: result.logEntry ? [...r.executionLogs, result.logEntry] : r.executionLogs,
                  events: [...r.events, newEvent],
                }
              : r,
          ),
        );
      }

      toast.success(result.eventLabel, {
        description: `${target.requestCode} → ${result.nextStatus.replace(/_/g, ' ')}`,
      });
      pushNotification(
        result.eventLabel,
        `${target.requestCode} (${target.taskName}) transitioned to ${result.nextStatus}.`,
        action === 'reject' ? 'warning' : 'success',
        requestId,
      );
      return true;
    },
    [requests, settings, actorLabel, mode, user, fetchLiveWorkspaceData, simRequests, pushNotification],
  );

  const createRequest = useCallback(
    async (input: CreateWorkspaceRequestInput): Promise<WorkspaceRequest | null> => {
      const now = new Date().toISOString();
      const code = `APR-${Math.floor(1050 + Math.random() * 8900)}`;
      const steps = input.stepTitles
        .map((t) => t.trim())
        .filter(Boolean)
        .map((title, idx) => ({
          id: `step-${idx + 1}`,
          order: idx + 1,
          title,
          tool: 'workspace_task',
          status: 'pending' as const,
        }));

      const newReq: WorkspaceRequest = {
        id: `req-${Date.now()}`,
        requestCode: code,
        taskName: input.taskName.trim(),
        shortDescription: input.shortDescription.trim(),
        source: input.source,
        category: input.category,
        approvalGate: input.approvalGate,
        priority: input.priority,
        risk: input.risk,
        status: 'PENDING_APPROVAL',
        createdAt: now,
        updatedAt: now,
        executionMethod: input.executionMethod.trim() || 'Manual Trigger',
        assignedAgent: input.assignedAgent || input.source,
        runtimeAvailable: mode === 'simulation',
        objective: input.objective.trim() || input.shortDescription.trim(),
        reason: input.reason.trim() || 'Submitted via Workspace Approvals.',
        expectedBenefits: 'Tracked under explicit Workspace Approvals authorization.',
        executionSteps: steps.length > 0 ? steps : [{ id: 's1', order: 1, title: input.taskName.trim(), tool: 'manual_submit', status: 'pending' }],
        requiredCapabilities: ['manual_submit'],
        requiredFiles: [],
        affectedApps: ['Slate Workspace'],
        externalServices: [],
        estimatedDurationSec: Math.max(10, input.estimatedDurationSec || 60),
        estimatedCostUsd: Math.max(0, input.estimatedCostUsd || 0),
        riskAssessment: `${input.risk.toUpperCase()} risk — awaiting ${input.approvalGate} human authorization.`,
        expectedDeliverable: input.expectedDeliverable.trim() || 'Task completion confirmation.',
        dependencies: [],
        verificationRequirements: ['Operator verification required'],
        previewType: 'document',
        previewPayload: {
          title: input.taskName.trim(),
          wordCount: input.objective.split(/\s+/).length,
          citations: 0,
          sections: ['Objective', 'Execution Steps'],
          excerpt: input.objective.trim() || input.shortDescription.trim(),
        },
        executionLogs: [`[SUBMIT] Proposal ${code} created and placed in PENDING_APPROVAL.`],
        events: [
          {
            id: `evt-${Date.now()}`,
            timestamp: now,
            actor: actorLabel,
            actorType: input.source === 'Manual User Request' ? 'human' : 'agent',
            action: `Submitted ${input.approvalGate} Proposal`,
            toStatus: 'PENDING_APPROVAL',
          },
        ],
        isSimulated: mode === 'simulation',
      };

      if (mode === 'live') {
        if (!user) {
          toast.error('Sign in required', { description: 'Sign in before creating live workspace requests.' });
          return null;
        }
        const { error } = await supabase.from('workspace_requests').insert({
          request_code: code,
          owner_user_id: user.id,
          task_name: newReq.taskName,
          short_description: newReq.shortDescription,
          source_system: newReq.source,
          category: newReq.category,
          approval_gate: newReq.approvalGate,
          priority: newReq.priority,
          risk_level: newReq.risk,
          status: 'PENDING_APPROVAL',
          execution_method: newReq.executionMethod,
          assigned_agent: newReq.assignedAgent,
          estimated_cost_usd: newReq.estimatedCostUsd,
          estimated_duration_sec: newReq.estimatedDurationSec,
          payload: {
            objective: newReq.objective,
            reason: newReq.reason,
            expectedDeliverable: newReq.expectedDeliverable,
            executionSteps: newReq.executionSteps,
            previewType: newReq.previewType,
            previewPayload: newReq.previewPayload,
            executionLogs: newReq.executionLogs,
            events: newReq.events,
          } as unknown as Json,
        });
        if (error) {
          toast.error('Failed to create live request', { description: error.message });
          return null;
        }
        await fetchLiveWorkspaceData();
      } else {
        setSimRequests((prev) => [newReq, ...prev]);
      }

      toast.success('Request Submitted', { description: `${code} added to Pending Approvals.` });
      return newReq;
    },
    [mode, actorLabel, user, fetchLiveWorkspaceData],
  );

  const reorderQueue = useCallback((requestId: string, direction: 'up' | 'down') => {
    setSimRequests((prev) => {
      const queued = prev
        .filter((r) => ['APPROVED', 'QUEUED', 'SCHEDULED'].includes(r.status))
        .sort((a, b) => (a.queuePosition ?? 999) - (b.queuePosition ?? 999));
      const idx = queued.findIndex((r) => r.id === requestId);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= queued.length) return prev;

      const reordered = [...queued];
      [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
      const positionMap = new Map(reordered.map((item, i) => [item.id, i + 1]));

      return prev.map((r) => (positionMap.has(r.id) ? { ...r, queuePosition: positionMap.get(r.id) } : r));
    });
  }, []);

  const toggleQueuePause = useCallback((requestId: string) => {
    setSimRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              queuePaused: !r.queuePaused,
              updatedAt: new Date().toISOString(),
              executionLogs: [
                ...r.executionLogs,
                r.queuePaused ? '[QUEUE] Resumed in Execution Queue.' : '[QUEUE] Paused in Execution Queue.',
              ],
            }
          : r,
      ),
    );
  }, []);

  const runQueueItemNow = useCallback(
    async (requestId: string): Promise<boolean> => {
      const target = requests.find((r) => r.id === requestId);
      if (!target) return false;
      const check = canExecuteRequest(target, settings.masterExecutionPaused);
      if (!check.allowed) {
        toast.error('Execution Blocked', { description: check.reason });
        return false;
      }
      return performAction(requestId, 'approve_and_run', { comment: 'Triggered Run Now from Execution Queue.' });
    },
    [requests, settings.masterExecutionPaused, performAction],
  );

  const stopActiveOperation = useCallback(
    async (requestId: string, cancel = false): Promise<boolean> => {
      const target = requests.find((r) => r.id === requestId);
      if (!target) return false;
      const nextStatus: LifecycleStatus = cancel ? 'CANCELLED' : 'QUEUED';
      const now = new Date().toISOString();

      if (mode === 'live' && user) {
        const { error } = await supabase.from('workspace_requests').update({ status: nextStatus }).eq('id', requestId);
        if (error) {
          toast.error('Failed to stop operation', { description: error.message });
          return false;
        }
        await fetchLiveWorkspaceData();
      } else {
        setSimRequests((prev) =>
          prev.map((r) =>
            r.id === requestId
              ? {
                  ...r,
                  status: nextStatus,
                  queuePaused: !cancel,
                  updatedAt: now,
                  executionLogs: [
                    ...r.executionLogs,
                    cancel ? '[STOP] Operation cancelled by operator.' : '[STOP] Operation halted and returned to paused queue.',
                  ],
                  events: [
                    ...r.events,
                    {
                      id: `evt-${Date.now()}`,
                      timestamp: now,
                      actor: actorLabel,
                      actorType: 'human',
                      action: cancel ? 'Cancelled Active Operation' : 'Stopped Active Operation',
                      fromStatus: r.status,
                      toStatus: nextStatus,
                    },
                  ],
                }
              : r,
          ),
        );
      }
      toast.warning(cancel ? 'Operation Cancelled' : 'Operation Stopped', { description: target.requestCode });
      return true;
    },
    [requests, mode, user, fetchLiveWorkspaceData, actorLabel],
  );

  const reviewProduct = useCallback(
    async (
      requestId: string,
      decision: 'approve' | 'revise' | 'reject' | 'archive',
      comment?: string,
    ): Promise<boolean> => {
      if (decision === 'archive') {
        setSimRequests((prev) =>
          prev.map((r) =>
            r.id === requestId && r.deliverable
              ? { ...r, deliverable: { ...r.deliverable, archived: true }, updatedAt: new Date().toISOString() }
              : r,
          ),
        );
        toast.info('Deliverable Archived');
        return true;
      }
      const actionMap: Record<'approve' | 'revise' | 'reject', ApprovalControlAction> = {
        approve: 'approve',
        revise: 'request_changes',
        reject: 'reject',
      };
      return performAction(requestId, actionMap[decision], { comment });
    },
    [performAction],
  );

  const savePermissionRule = useCallback(
    async (rule: PermissionRule) => {
      const normalized: PermissionRule = {
        ...rule,
        // Enforce safe default: L0, L1, L2 never auto-approve
        autoApproveEnabled: rule.autonomyLevel === 'L3' || rule.autonomyLevel === 'L4' ? rule.autoApproveEnabled : false,
        updatedAt: new Date().toISOString(),
      };

      if (mode === 'live' && user) {
        const payload = {
          name: normalized.name,
          target_system: normalized.targetSystem,
          capability: normalized.capability,
          autonomy_level: normalized.autonomyLevel,
          auto_approve_enabled: normalized.autoApproveEnabled,
          allowed_paths: normalized.allowedPaths,
          external_services: normalized.externalServices,
          max_cost_usd: normalized.maxCostUsd,
          max_frequency_per_hour: normalized.maxFrequencyPerHour,
          max_duration_sec: normalized.maxDurationSec,
          allow_read: normalized.allowRead,
          allow_write: normalized.allowWrite,
          allow_publish: normalized.allowPublish,
          allow_communication: normalized.allowCommunication,
          expires_at: normalized.expiresAt ?? null,
          is_active: normalized.isActive,
        };
        const existing = liveRules.find((r) => r.id === normalized.id);
        const res = existing
          ? await supabase.from('workspace_permission_rules').update(payload).eq('id', normalized.id)
          : await supabase.from('workspace_permission_rules').insert(payload);
        if (res.error) {
          toast.error('Permission rule save failed', { description: res.error.message });
          return;
        }
        await fetchLiveWorkspaceData();
      } else {
        setSimRules((prev) => {
          const exists = prev.some((r) => r.id === normalized.id);
          return exists ? prev.map((r) => (r.id === normalized.id ? normalized : r)) : [normalized, ...prev];
        });
      }
      toast.success('Permission Rule Saved', { description: `${normalized.name} (${normalized.autonomyLevel})` });
    },
    [mode, user, liveRules, fetchLiveWorkspaceData],
  );

  const deletePermissionRule = useCallback(
    async (ruleId: string) => {
      if (mode === 'live' && user) {
        const { error } = await supabase.from('workspace_permission_rules').delete().eq('id', ruleId);
        if (error) {
          toast.error('Failed to delete rule', { description: error.message });
          return;
        }
        await fetchLiveWorkspaceData();
      } else {
        setSimRules((prev) => prev.filter((r) => r.id !== ruleId));
      }
      toast.info('Permission Rule Removed');
    },
    [mode, user, fetchLiveWorkspaceData],
  );

  const updateSettings = useCallback(
    async (patch: Partial<WorkspaceSettingsState>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      if (mode === 'live' && user) {
        await supabase.from('workspace_settings').upsert({
          key: 'control_plane',
          value: next as unknown as Record<string, never>,
          updated_at: new Date().toISOString(),
        });
      }
    },
    [settings, mode, user],
  );

  const toggleMasterPause = useCallback(async () => {
    const nextPaused = !settings.masterExecutionPaused;
    await updateSettings({ masterExecutionPaused: nextPaused });
    if (nextPaused) {
      toast.warning('Master Execution Pause Enabled', {
        description: 'All immediate runs and queue dispatches are halted until resumed.',
      });
    } else {
      toast.success('Execution Resumed', {
        description: 'Authorized tasks may now be dispatched to execution runtimes.',
      });
    }
  }, [settings.masterExecutionPaused, updateSettings]);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const resetSimulationData = useCallback(() => {
    setSimRequests(INITIAL_SIMULATION_REQUESTS);
    setSimRules(INITIAL_PERMISSION_RULES);
    setSettings(INITIAL_WORKSPACE_SETTINGS);
    setNotifications(INITIAL_NOTIFICATIONS);
    toast.info('Simulation dataset restored to defaults');
  }, []);

  return (
    <WorkspaceApprovalsContext.Provider
      value={{
        mode,
        setMode,
        isLoadingLive,
        requests,
        filteredRequests,
        selectedCategory,
        setSelectedCategory,
        selectedSource,
        setSelectedSource,
        permissionRules,
        settings,
        notifications,
        unreadNotificationCount,
        pendingCount,
        queueCount,
        activeCount,
        productReviewCount,
        performAction,
        createRequest,
        reorderQueue,
        toggleQueuePause,
        runQueueItemNow,
        stopActiveOperation,
        reviewProduct,
        savePermissionRule,
        deletePermissionRule,
        updateSettings,
        toggleMasterPause,
        markNotificationRead,
        markAllNotificationsRead,
        resetSimulationData,
      }}
    >
      {children}
    </WorkspaceApprovalsContext.Provider>
  );
}

export function useWorkspaceApprovals() {
  const ctx = useContext(WorkspaceApprovalsContext);
  if (!ctx) throw new Error('useWorkspaceApprovals must be used inside WorkspaceApprovalsProvider');
  return ctx;
}