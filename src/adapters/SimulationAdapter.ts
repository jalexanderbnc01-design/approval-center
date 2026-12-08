import type { ApprovalDecision } from '@/schemas/ApprovalDecision';
import type { ApprovalRequest, ProposedAction } from '@/schemas/ApprovalRequest';
import type {
  AdapterHealthResult,
  ApprovalAdapter,
  ExecutionDispatchResult,
  OperatingMode,
} from './ApprovalAdapter';

function nowStamp(): string {
  return new Date().toISOString().slice(11, 19);
}

export class SimulationAdapter implements ApprovalAdapter {
  readonly mode: OperatingMode;

  constructor(mode: 'demo' | 'simulation' = 'simulation') {
    this.mode = mode;
  }

  async checkHealth(): Promise<AdapterHealthResult> {
    return {
      connected: true,
      mode: this.mode,
      endpoint: `local://${this.mode}-runtime`,
      latencyMs: 2,
      checkedAt: new Date().toISOString(),
    };
  }

  async dispatchDecision(
    request: ApprovalRequest,
    decision: ApprovalDecision,
  ): Promise<ExecutionDispatchResult> {
    if (decision.decision === 'rejected') {
      return {
        ok: true,
        status: 'rejected',
        logs: [`[${nowStamp()}] Execution halted: request rejected by ${decision.approvedBy}.`],
      };
    }

    if (decision.decision === 'changes_requested') {
      return {
        ok: true,
        status: 'changes_requested',
        logs: [
          `[${nowStamp()}] Returned to ${request.source.system} for revision: ${decision.additionalInstructions || decision.explanation || 'Updates required.'}`,
        ],
      };
    }

    if (decision.decision === 'info_requested') {
      return {
        ok: true,
        status: 'in_review',
        logs: [
          `[${nowStamp()}] Operator requested clarification from ${request.source.system}.`,
        ],
      };
    }

    if (decision.decision === 'deferred') {
      return {
        ok: true,
        status: 'deferred',
        logs: [`[${nowStamp()}] Decision deferred by ${decision.approvedBy}.`],
      };
    }

    if (decision.decision === 'revoked') {
      return {
        ok: true,
        status: 'cancelled',
        logs: [`[${nowStamp()}] Unused authorization revoked by ${decision.approvedBy}.`],
      };
    }

    if (decision.decision === 'dry_run') {
      return {
        ok: true,
        status: request.status,
        logs: [
          `[${nowStamp()}] Dry run preview executed with zero side effects (${request.proposedActions.length} proposed actions analyzed).`,
        ],
      };
    }

    if (decision.executionMode === 'queue') {
      return {
        ok: true,
        status: 'queued',
        logs: [`[${nowStamp()}] Authorized and placed into Execution Queue.`],
      };
    }

    if (decision.executionMode === 'schedule') {
      return {
        ok: true,
        status: 'scheduled',
        logs: [
          `[${nowStamp()}] Authorized and scheduled${decision.scheduledFor ? ` for ${decision.scheduledFor}` : ''}.`,
        ],
      };
    }

    if (decision.executionMode === 'authorize_only' && request.approvalGate === 'G1') {
      return {
        ok: true,
        status: 'approved',
        logs: [
          `[${nowStamp()}] Gate G1 authorized by ${decision.approvedBy}. Ready for queue or immediate dispatch.`,
        ],
      };
    }

    return this.resumeExecution(request, decision);
  }

  async resumeExecution(
    request: ApprovalRequest,
    decision: ApprovalDecision,
  ): Promise<ExecutionDispatchResult> {
    const logs: string[] = [];
    const actions: ProposedAction[] = request.proposedActions.map((a) => ({ ...a }));

    // Gate G3 Product Review approval completes the request
    if (request.approvalGate === 'G3' || request.status === 'product_review') {
      const completedActions = actions.map((a) => ({
        ...a,
        status: decision.excludedActions.includes(a.actionId)
          ? ('skipped' as const)
          : ('completed' as const),
      }));
      logs.push(`[${nowStamp()}] Gate G3 deliverable approved by ${decision.approvedBy}.`);
      logs.push(`[${nowStamp()}] Request ${request.requestId} marked COMPLETED.`);
      return {
        ok: true,
        status: 'completed',
        approvalGate: 'G3',
        proposedActions: completedActions,
        actualCostUsd:
          request.actualCost?.amount ??
          Number((request.estimatedCost.amount * 0.94).toFixed(2)),
        logs,
      };
    }

    // If currently paused at G2 (waiting), resume FROM the paused step without restarting earlier completed steps!
    if (request.status === 'waiting' && request.approvalGate === 'G2') {
      const resumedActions = actions.map((a) => {
        if (a.status === 'completed' || a.status === 'skipped') {
          return a;
        }
        if (decision.excludedActions.includes(a.actionId)) {
          return { ...a, status: 'skipped' as const };
        }
        return { ...a, status: 'completed' as const };
      });
      logs.push(
        `[${nowStamp()}] Resumed from Gate G2 checkpoint (${request.actionId || 'sensitive action'}) without restarting prior steps.`,
      );
      logs.push(`[${nowStamp()}] Remaining actions executed cleanly. Packaging deliverable for Gate G3 review.`);

      const deliverable: ApprovalRequest['deliverable'] = {
        id: `DELIV-${request.requestId.replace('REQ-', '')}`,
        title: `${request.title} — Deliverable`,
        artifactType: request.requestType === 'code_execution' ? 'Code Patch & Test Report' : 'Execution Deliverable',
        summary: `Completed ${resumedActions.filter((a) => a.status === 'completed').length} authorized actions for ${request.taskId}.`,
        files: request.affectedResources.length > 0 ? request.affectedResources : [`deliverables/${request.requestId.toLowerCase()}.json`],
        previewContent: `Verified output for "${request.title}".\nExpected: ${request.expectedOutput}\nConstraints applied: ${decision.additionalInstructions || 'None'}`,
        createdAt: new Date().toISOString(),
      };

      return {
        ok: true,
        status: 'product_review',
        approvalGate: 'G3',
        actionId: null,
        proposedActions: resumedActions,
        actualCostUsd: Number((request.estimatedCost.amount * 0.92).toFixed(2)),
        deliverable,
        logs,
      };
    }

    // Starting execution from G1 (or queued/approved): run steps until any G2-gated step, or advance to running/product_review
    const g2Index = actions.findIndex(
      (a) =>
        !decision.excludedActions.includes(a.actionId) &&
        (a.requiresGate === 'G2' || a.risk === 'critical'),
    );

    if (g2Index >= 0) {
      const pausedAction = actions[g2Index];
      const steppedActions = actions.map((a, idx) => {
        if (decision.excludedActions.includes(a.actionId)) {
          return { ...a, status: 'skipped' as const };
        }
        if (idx < g2Index) return { ...a, status: 'completed' as const };
        if (idx === g2Index) return { ...a, status: 'waiting_g2' as const };
        return { ...a, status: 'pending' as const };
      });
      logs.push(`[${nowStamp()}] G1 approved. Executed ${g2Index} prerequisite step(s).`);
      logs.push(
        `[${nowStamp()}] PAUSED AT G2: ${pausedAction.actionId} (${pausedAction.description}) awaits human confirmation.`,
      );

      return {
        ok: true,
        status: 'waiting',
        approvalGate: 'G2',
        actionId: pausedAction.actionId,
        resumeRef: request.resumeRef || `resume://${request.source.system.toLowerCase().replace(/\s+/g, '-')}/${request.requestId}`,
        proposedActions: steppedActions,
        logs,
      };
    }

    // No G2 pause needed -> transition to running (or product_review if immediate completion requested)
    const activeActions = actions.map((a, idx) => {
      if (decision.excludedActions.includes(a.actionId)) {
        return { ...a, status: 'skipped' as const };
      }
      if (idx === 0) return { ...a, status: 'completed' as const };
      if (idx === 1) return { ...a, status: 'running' as const };
      return { ...a, status: 'pending' as const };
    });

    logs.push(
      `[${nowStamp()}] ${request.source.system} started execution (${activeActions.filter((a) => a.status !== 'skipped').length} actions).`,
    );

    return {
      ok: true,
      status: 'running',
      approvalGate: request.approvalGate,
      proposedActions: activeActions,
      logs,
    };
  }

  async cancelExecution(request: ApprovalRequest, reason: string): Promise<{ ok: boolean }> {
    void request;
    void reason;
    return { ok: true };
  }

  async pollStatus(request: ApprovalRequest) {
    return {
      status: request.status,
      gate: request.approvalGate,
    };
  }
}
