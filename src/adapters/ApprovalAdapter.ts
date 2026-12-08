import type { ApprovalDecision } from '@/schemas/ApprovalDecision';
import type { ApprovalGate, ApprovalRequest, ApprovalStatus } from '@/schemas/ApprovalRequest';

export type OperatingMode = 'demo' | 'simulation' | 'live';

export interface AdapterHealthResult {
  connected: boolean;
  mode: OperatingMode;
  endpoint?: string;
  latencyMs?: number;
  error?: string;
  checkedAt: string;
}

export interface ExecutionDispatchResult {
  ok: boolean;
  status: ApprovalStatus;
  approvalGate?: ApprovalGate;
  actionId?: string | null;
  resumeRef?: string | null;
  logs: string[];
  actualCostUsd?: number;
  deliverable?: ApprovalRequest['deliverable'];
  proposedActions?: ApprovalRequest['proposedActions'];
  error?: string;
}

export interface ApprovalAdapter {
  readonly mode: OperatingMode;
  checkHealth(): Promise<AdapterHealthResult>;
  dispatchDecision(
    request: ApprovalRequest,
    decision: ApprovalDecision,
  ): Promise<ExecutionDispatchResult>;
  resumeExecution(
    request: ApprovalRequest,
    decision: ApprovalDecision,
  ): Promise<ExecutionDispatchResult>;
  cancelExecution(request: ApprovalRequest, reason: string): Promise<{ ok: boolean; error?: string }>;
  pollStatus(request: ApprovalRequest): Promise<{ status: ApprovalStatus; gate: ApprovalGate; error?: string }>;
}
