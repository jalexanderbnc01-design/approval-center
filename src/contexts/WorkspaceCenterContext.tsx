import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AdapterHealthResult, OperatingMode } from '@/adapters/ApprovalAdapter';
import type { ApprovalDecision } from '@/schemas/ApprovalDecision';
import type { ApprovalEvent } from '@/schemas/ApprovalEvent';
import type { ApprovalRequest } from '@/schemas/ApprovalRequest';
import type { ApprovalPreset, PermissionRule } from '@/schemas/PermissionRule';
import {
  ApprovalService,
  type ExecuteControlInput,
  type ExecuteControlResult,
} from '@/services/ApprovalService';
import { EventService } from '@/services/EventService';
import {
  IntegrationService,
  type IntegrationConfig,
} from '@/services/IntegrationService';
import { PermissionService } from '@/services/PermissionService';
import { RequestService, type WorkspaceSettings } from '@/services/RequestService';

export interface WorkspaceUserIdentity {
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'employee';
}

export interface WorkspaceCenterContextValue {
  requests: ApprovalRequest[];
  events: ApprovalEvent[];
  rules: PermissionRule[];
  presets: ApprovalPreset[];
  mode: OperatingMode;
  settings: WorkspaceSettings;
  integrationConfig: IntegrationConfig;
  userIdentity: WorkspaceUserIdentity;
  embedded: boolean;
  builderOpen: boolean;
  setBuilderOpen: (open: boolean) => void;
  metrics: ReturnType<typeof RequestService.getMetrics>;
  setMode: (mode: OperatingMode) => void;
  setMasterPause: (paused: boolean) => void;
  updateSettings: (patch: Partial<WorkspaceSettings>) => void;
  executeControl: (
    input: Omit<ExecuteControlInput, 'actor' | 'actorType'> & {
      actor?: string;
      actorType?: 'human' | 'ai' | 'system' | 'workflow';
    },
  ) => Promise<ExecuteControlResult>;
  createRequest: (
    payload: unknown,
    options?: { asDraft?: boolean },
  ) => ReturnType<typeof RequestService.create>;
  toggleActionSelection: (requestId: string, actionId: string, selected: boolean) => void;
  testConnection: (modeOverride?: OperatingMode) => Promise<AdapterHealthResult>;
  refresh: () => void;
}

const WorkspaceCenterContext = createContext<WorkspaceCenterContextValue | undefined>(
  undefined,
);

const DEFAULT_USER: WorkspaceUserIdentity = {
  name: 'Workspace Owner',
  email: 'owner@slateworkspace.io',
  role: 'admin',
};

export function WorkspaceCenterProvider({
  children,
  userIdentity = DEFAULT_USER,
  initialMode,
  embedded = false,
  onDecisionEmitted,
  onEventEmitted,
}: {
  children: ReactNode;
  userIdentity?: WorkspaceUserIdentity;
  initialMode?: OperatingMode;
  embedded?: boolean;
  onDecisionEmitted?: (decision: ApprovalDecision) => void;
  onEventEmitted?: (event: ApprovalEvent) => void;
}) {
  const [tick, setTick] = useState(0);
  const [builderOpen, setBuilderOpen] = useState(false);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (initialMode && initialMode !== RequestService.getMode()) {
      RequestService.setMode(initialMode);
    }
  }, [initialMode]);

  useEffect(() => {
    const unsubReq = RequestService.subscribe(refresh);
    const unsubInt = IntegrationService.subscribe(refresh);
    const unsubEvt = EventService.subscribe((evt) => {
      onEventEmitted?.(evt);
      refresh();
    });
    return () => {
      unsubReq();
      unsubInt();
      unsubEvt();
    };
  }, [refresh, onEventEmitted]);

  const requests = useMemo(() => {
    void tick;
    return RequestService.list();
  }, [tick]);

  const events = useMemo(() => {
    void tick;
    return EventService.list();
  }, [tick]);

  const rules = useMemo(() => {
    void tick;
    return PermissionService.listRules();
  }, [tick]);

  const presets = useMemo(() => PermissionService.getPresets(), []);

  const mode = useMemo(() => {
    void tick;
    return RequestService.getMode();
  }, [tick]);

  const settings = useMemo(() => {
    void tick;
    return RequestService.getSettings();
  }, [tick]);

  const integrationConfig = useMemo(() => {
    void tick;
    return IntegrationService.getConfig();
  }, [tick]);

  const metrics = useMemo(() => {
    void tick;
    return RequestService.getMetrics();
  }, [tick]);

  const executeControl: WorkspaceCenterContextValue['executeControl'] = useCallback(
    async (input) => {
      const res = await ApprovalService.executeControl({
        ...input,
        actor: input.actor || userIdentity.name || 'workspace-owner',
        actorType: input.actorType ?? 'human',
      });
      if (res.ok) {
        onDecisionEmitted?.(res.decision);
      }
      refresh();
      return res;
    },
    [userIdentity.name, onDecisionEmitted, refresh],
  );

  const value: WorkspaceCenterContextValue = {
    requests,
    events,
    rules,
    presets,
    mode,
    settings,
    integrationConfig,
    userIdentity,
    embedded,
    builderOpen,
    setBuilderOpen,
    metrics,
    setMode: (m) => {
      RequestService.setMode(m);
      refresh();
    },
    setMasterPause: (p) => {
      RequestService.setMasterPause(p);
      refresh();
    },
    updateSettings: (patch) => {
      RequestService.updateSettings(patch);
      refresh();
    },
    executeControl,
    createRequest: (payload, opts) => {
      const res = RequestService.create(payload, opts);
      refresh();
      return res;
    },
    toggleActionSelection: (requestId, actionId, selected) => {
      RequestService.toggleActionSelection(requestId, actionId, selected);
    },
    testConnection: async (m) => {
      const h = await IntegrationService.testConnection(m);
      refresh();
      return h;
    },
    refresh,
  };

  return (
    <WorkspaceCenterContext.Provider value={value}>
      {children}
    </WorkspaceCenterContext.Provider>
  );
}

export function useWorkspaceCenter() {
  const ctx = useContext(WorkspaceCenterContext);
  if (!ctx) {
    throw new Error('useWorkspaceCenter must be used inside WorkspaceCenterProvider');
  }
  return ctx;
}
