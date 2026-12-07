export const WORKSPACE_CATEGORIES = [
  'All Categories',
  'AI Operations',
  'System Operations',
  'Development',
  'Design',
  'Business',
  'Communication',
  'Documents',
  'File Management',
  'Scheduling',
  'Automation',
  'Publishing',
  'Permissions',
  'Product Review',
] as const;

export type WorkspaceCategoryFilter = (typeof WORKSPACE_CATEGORIES)[number];
export type WorkspaceCategory = Exclude<WorkspaceCategoryFilter, 'All Categories'>;

export const REQUEST_SOURCE_SYSTEMS = [
  'Slate AI',
  'OpenClaw',
  'Flow Deck',
  'Slate Regimen',
  'Automation Manager',
  'System Intelligence',
  'Slate Notes',
  'File Browser',
  'OSIRIS',
  'Shopify Control',
  'n8n',
  'Codex',
  'Manual User Request',
] as const;

export type RequestSourceSystem = (typeof REQUEST_SOURCE_SYSTEMS)[number];
export type SourceCategoryKind = 'ai' | 'system' | 'workflow' | 'human';

export const LIFECYCLE_STATUSES = [
  'DRAFT',
  'PROPOSED',
  'PENDING_APPROVAL',
  'IN_REVIEW',
  'CHANGES_REQUESTED',
  'APPROVED',
  'SCHEDULED',
  'QUEUED',
  'RUNNING',
  'WAITING',
  'VERIFYING',
  'PRODUCT_REVIEW',
  'COMPLETED',
  'REJECTED',
  'DEFERRED',
  'BLOCKED',
  'FAILED',
  'CANCELLED',
  'EXPIRED',
] as const;

export type LifecycleStatus = (typeof LIFECYCLE_STATUSES)[number];
export type ApprovalGate = 'G1' | 'G2' | 'G3';
export type PriorityLevel = 'critical' | 'high' | 'medium' | 'low';
export type RiskLevel = 'critical' | 'high' | 'medium' | 'low';
export type AutonomyLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4';

export type ApprovalControlAction =
  | 'approve'
  | 'approve_and_run'
  | 'approve_and_schedule'
  | 'approve_and_queue'
  | 'approve_and_assign'
  | 'reject'
  | 'request_changes'
  | 'request_info'
  | 'defer'
  | 'dry_run'
  | 'revoke_approval'
  | 'cancel_request';

export type SpecializedPreviewType =
  | 'email'
  | 'document'
  | 'file_diff'
  | 'code_diff'
  | 'terminal'
  | 'calendar'
  | 'workflow'
  | 'shopify'
  | 'design'
  | 'api_usage'
  | 'automation';

export interface ExecutionStep {
  id: string;
  order: number;
  title: string;
  tool: string;
  status: 'pending' | 'running' | 'waiting_g2' | 'completed' | 'failed' | 'skipped';
  durationSec?: number;
  requiresGate?: ApprovalGate;
}

export interface RequestEvent {
  id: string;
  timestamp: string;
  actor: string;
  actorType: 'human' | 'agent' | 'system';
  action: string;
  fromStatus?: LifecycleStatus;
  toStatus?: LifecycleStatus;
  comment?: string;
}

export interface DeliverableArtifact {
  id: string;
  title: string;
  artifactType:
    | 'Document'
    | 'Research Report'
    | 'Spreadsheet'
    | 'Image'
    | 'Design Concept'
    | 'Development Package'
    | 'Generated File'
    | 'Business Plan'
    | 'Workflow Output'
    | 'Task Package';
  summary: string;
  files: string[];
  workflowId?: string;
  previewContent: string;
  createdAt: string;
  archived?: boolean;
}

export interface WorkspaceRequest {
  id: string;
  requestCode: string;
  taskName: string;
  shortDescription: string;
  source: RequestSourceSystem;
  category: WorkspaceCategory;
  approvalGate: ApprovalGate;
  priority: PriorityLevel;
  risk: RiskLevel;
  status: LifecycleStatus;
  createdAt: string;
  updatedAt: string;
  executionMethod: string;
  assignedAgent: string;
  scheduledFor?: string;
  queuePosition?: number;
  queuePaused?: boolean;
  runtimeAvailable?: boolean;
  // Inspector detail fields
  objective: string;
  reason: string;
  expectedBenefits: string;
  executionSteps: ExecutionStep[];
  requiredCapabilities: string[];
  aiProvider?: string;
  aiModel?: string;
  requiredFiles: string[];
  affectedApps: string[];
  externalServices: string[];
  estimatedDurationSec: number;
  estimatedCostUsd: number;
  riskAssessment: string;
  expectedDeliverable: string;
  workflowRef?: string;
  dependencies: string[];
  verificationRequirements: string[];
  // Preview & runtime
  previewType: SpecializedPreviewType;
  previewPayload: Record<string, unknown>;
  executionLogs: string[];
  activeTool?: string;
  startedAt?: string;
  waitingActionPrompt?: string;
  lastError?: string;
  deliverable?: DeliverableArtifact;
  events: RequestEvent[];
  isSimulated: boolean;
}

export interface SystemAgentRecord {
  id: RequestSourceSystem;
  name: RequestSourceSystem;
  kind: SourceCategoryKind;
  role: string;
  capabilities: string[];
  defaultApprovalMode: AutonomyLevel;
  liveConnectionStatus: 'disconnected' | 'local_auth' | 'simulated_only';
  connectionNote: string;
  permissionsSummary: string[];
}

export interface PermissionRule {
  id: string;
  name: string;
  targetSystem: RequestSourceSystem | 'All Systems';
  capability: string;
  autonomyLevel: AutonomyLevel;
  autoApproveEnabled: boolean;
  allowedPaths: string[];
  externalServices: string[];
  maxCostUsd: number;
  maxFrequencyPerHour: number;
  maxDurationSec: number;
  allowRead: boolean;
  allowWrite: boolean;
  allowPublish: boolean;
  allowCommunication: boolean;
  expiresAt?: string;
  isActive: boolean;
  updatedAt: string;
}

export interface WorkspaceSettingsState {
  masterExecutionPaused: boolean;
  simulationModeDefault: boolean;
  defaultGateForAI: ApprovalGate;
  requireCommentOnReject: boolean;
  requireRenewalOnMaterialChange: boolean;
  notifyOnPendingG1: boolean;
  notifyOnWaitingG2: boolean;
  notifyOnProductReviewG3: boolean;
  notifyOnFailures: boolean;
  highRiskCostThresholdUsd: number;
  criticalRiskRequiresDualReview: boolean;
  maxConcurrentRuns: number;
  defaultQueuePolicy: 'priority_first' | 'fifo' | 'risk_lowest_first';
  defaultPermissionPreset: AutonomyLevel;
  dailyApiBudgetUsd: number;
  monthlyApiBudgetUsd: number;
  retentionDays: number;
  autoArchiveCompleted: boolean;
}

export interface WorkspaceNotification {
  id: string;
  title: string;
  detail: string;
  requestId?: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  createdAt: string;
  read: boolean;
}

export const GATE_LABELS: Record<ApprovalGate, { code: string; name: string; description: string }> = {
  G1: {
    code: 'G1',
    name: 'Task Approval',
    description: 'Authorize a proposed task or objective before work begins.',
  },
  G2: {
    code: 'G2',
    name: 'Action Approval',
    description: 'Authorize a specific sensitive operation mid-execution and resume.',
  },
  G3: {
    code: 'G3',
    name: 'Product Approval',
    description: 'Review and accept a completed deliverable before release.',
  },
};

export const AUTONOMY_LEVELS: Record<AutonomyLevel, { label: string; description: string }> = {
  L0: { label: 'Blocked', description: 'All execution and proposals for this scope are blocked.' },
  L1: { label: 'Manual Approval', description: 'Every task and sensitive action requires explicit human sign-off.' },
  L2: { label: 'Supervised', description: 'Read-only planning allowed; state-mutating actions halt at G2.' },
  L3: { label: 'Restricted Automatic', description: 'Auto-approved only inside strict cost, path, and rate bounds.' },
  L4: { label: 'Scoped Autonomous', description: 'End-to-end execution allowed within verified policy scope; G3 optional.' },
};

export const PENDING_STATUSES: LifecycleStatus[] = [
  'PROPOSED',
  'PENDING_APPROVAL',
  'IN_REVIEW',
  'WAITING',
  'CHANGES_REQUESTED',
];

export const TERMINAL_STATUSES: LifecycleStatus[] = ['REJECTED', 'CANCELLED', 'EXPIRED'];

export function isPendingApprovalStatus(status: LifecycleStatus): boolean {
  return PENDING_STATUSES.includes(status);
}

export function canExecuteRequest(request: WorkspaceRequest, masterPaused: boolean): { allowed: boolean; reason?: string } {
  if (masterPaused) {
    return { allowed: false, reason: 'Master Execution Pause is active in Settings.' };
  }
  if (TERMINAL_STATUSES.includes(request.status)) {
    return { allowed: false, reason: `Cannot execute a ${request.status} request without renewed approval.` };
  }
  if (
    request.status === 'DRAFT' ||
    request.status === 'PROPOSED' ||
    request.status === 'PENDING_APPROVAL' ||
    request.status === 'IN_REVIEW' ||
    request.status === 'CHANGES_REQUESTED' ||
    request.status === 'DEFERRED' ||
    request.status === 'BLOCKED'
  ) {
    return { allowed: false, reason: 'Request must be explicitly approved before execution.' };
  }
  return { allowed: true };
}

export interface ActionTransitionResult {
  ok: boolean;
  error?: string;
  nextStatus: LifecycleStatus;
  eventLabel: string;
  stepPatch?: ExecutionStep[];
  logEntry?: string;
}

/**
 * Pure state-transition rule enforcing:
 * - Approval and execution remain separate (Approve -> APPROVED, never COMPLETED).
 * - Rejected / expired / cancelled requests cannot be executed directly.
 * - G2 waiting workflows resume RUNNING from their paused step upon authorization.
 * - Master execution pause blocks immediate RUNNING transitions.
 */
export function evaluateApprovalAction(
  request: WorkspaceRequest,
  action: ApprovalControlAction,
  options: { masterPaused: boolean; comment?: string; scheduledFor?: string; assignee?: string },
): ActionTransitionResult {
  if (TERMINAL_STATUSES.includes(request.status) && action !== 'cancel_request') {
    return {
      ok: false,
      error: `Request is ${request.status}. Create a renewed proposal to re-authorize.`,
      nextStatus: request.status,
      eventLabel: 'Blocked Transition',
    };
  }

  const isG2Resume = request.status === 'WAITING' && request.approvalGate === 'G2';

  switch (action) {
    case 'approve':
      if (request.status === 'PRODUCT_REVIEW' || request.approvalGate === 'G3') {
        return {
          ok: true,
          nextStatus: 'COMPLETED',
          eventLabel: 'Product Approved (G3)',
          logEntry: '[G3] Deliverable accepted by reviewer. Request marked COMPLETED.',
        };
      }
      if (isG2Resume) {
        if (options.masterPaused) {
          return {
            ok: true,
            nextStatus: 'APPROVED',
            eventLabel: 'Action Authorized (G2 — Paused by Master Switch)',
            logEntry: '[G2] Sensitive action authorized; execution held while Master Pause is active.',
          };
        }
        return {
          ok: true,
          nextStatus: 'RUNNING',
          eventLabel: 'Action Approved (G2) & Resumed',
          stepPatch: request.executionSteps.map((s) =>
            s.status === 'waiting_g2' ? { ...s, status: 'running' } : s,
          ),
          logEntry: '[G2] Sensitive action authorized. Resuming workflow from paused step.',
        };
      }
      return {
        ok: true,
        nextStatus: 'APPROVED',
        eventLabel: 'Approved (G1)',
        logEntry: '[G1] Task authorized. Awaiting explicit queue, schedule, or execution trigger.',
      };

    case 'approve_and_run':
      if (options.masterPaused) {
        return {
          ok: false,
          error: 'Master Execution Pause is enabled. Approve & Queue instead or resume execution in Settings.',
          nextStatus: request.status,
          eventLabel: 'Run Blocked (Master Pause)',
        };
      }
      return {
        ok: true,
        nextStatus: 'RUNNING',
        eventLabel: isG2Resume ? 'Approved (G2) & Resumed Execution' : 'Approved & Started Execution',
        stepPatch: request.executionSteps.map((s, idx) =>
          s.status === 'waiting_g2' || (idx === 0 && s.status === 'pending')
            ? { ...s, status: 'running' }
            : s,
        ),
        logEntry: `[EXEC] Authorized and dispatched to ${request.assignedAgent}.`,
      };

    case 'approve_and_queue':
      return {
        ok: true,
        nextStatus: 'QUEUED',
        eventLabel: 'Approved & Queued',
        logEntry: '[QUEUE] Request authorized and placed into Execution Queue.',
      };

    case 'approve_and_schedule':
      return {
        ok: true,
        nextStatus: 'SCHEDULED',
        eventLabel: `Approved & Scheduled${options.scheduledFor ? ` (${options.scheduledFor})` : ''}`,
        logEntry: `[REGIMEN] Authorized and scheduled via Slate Regimen${options.scheduledFor ? ` for ${options.scheduledFor}` : ''}.`,
      };

    case 'approve_and_assign':
      return {
        ok: true,
        nextStatus: 'APPROVED',
        eventLabel: `Approved & Assigned to ${options.assignee || request.assignedAgent}`,
        logEntry: `[ASSIGN] Authorized and assigned to ${options.assignee || request.assignedAgent}.`,
      };

    case 'reject':
      return {
        ok: true,
        nextStatus: 'REJECTED',
        eventLabel: 'Rejected',
        logEntry: `[REJECT] Authorization denied.${options.comment ? ` Reason: ${options.comment}` : ''}`,
      };

    case 'request_changes':
      return {
        ok: true,
        nextStatus: 'CHANGES_REQUESTED',
        eventLabel: 'Changes Requested',
        logEntry: `[CHANGES] Revision requested before authorization.`,
      };

    case 'request_info':
      return {
        ok: true,
        nextStatus: 'IN_REVIEW',
        eventLabel: 'Information Requested',
        logEntry: '[INFO] Additional context requested from originating system.',
      };

    case 'defer':
      return {
        ok: true,
        nextStatus: 'DEFERRED',
        eventLabel: 'Deferred',
        logEntry: '[DEFER] Request deferred for later review.',
      };

    case 'dry_run':
      return {
        ok: true,
        nextStatus: request.status,
        eventLabel: 'Dry Run Simulated',
        logEntry: '[DRY-RUN] Validation pass completed with 0 destructive writes (no state mutated).',
      };

    case 'revoke_approval':
      if (!['APPROVED', 'QUEUED', 'SCHEDULED'].includes(request.status)) {
        return {
          ok: false,
          error: 'Only APPROVED, QUEUED, or SCHEDULED requests can have approval revoked.',
          nextStatus: request.status,
          eventLabel: 'Revoke Not Applicable',
        };
      }
      return {
        ok: true,
        nextStatus: 'PENDING_APPROVAL',
        eventLabel: 'Approval Revoked',
        logEntry: '[REVOKE] Prior authorization revoked; returned to PENDING_APPROVAL.',
      };

    case 'cancel_request':
      return {
        ok: true,
        nextStatus: 'CANCELLED',
        eventLabel: 'Cancelled',
        logEntry: '[CANCEL] Request cancelled by operator.',
      };
  }
}