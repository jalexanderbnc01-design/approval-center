import type { ApprovalAdapter } from '@/adapters/ApprovalAdapter';
import { SimulationAdapter } from '@/adapters/SimulationAdapter';
import { SlateAdapter } from '@/adapters/SlateAdapter';
import {
  type ApprovalDecision,
  type ConfirmationControl,
  type DecisionValue,
  type ExecutionMode,
  approvalDecisionSchema,
} from '@/schemas/ApprovalDecision';
import type { ApprovalRequest, ApprovalStatus } from '@/schemas/ApprovalRequest';
import type { ApprovalEventType } from '@/schemas/ApprovalEvent';
import { EventService } from './EventService';
import { PermissionService } from './PermissionService';
import { RequestService } from './RequestService';

export interface ExecuteControlInput {
  requestId: string;
  control: ConfirmationControl;
  actor: string;
  actorType?: 'human' | 'ai' | 'system' | 'workflow';
  approvedActionIds?: string[];
  excludedActionIds?: string[];
  additionalInstructions?: string;
  explanation?: string;
  selectedOptionId?: string;
  answerText?: string;
  scheduledFor?: string;
  modifiedCostUsd?: number;
  modifiedResources?: string[];
  confirmedSensitive?: boolean;
  maximumCostOverride?: number;
  externalPublishingAllowed?: boolean;
  routeInvalidSelectionToRevision?: boolean;
}

export interface DryRunStepPreview {
  actionId: string;
  description: string;
  tool: string;
  willExecute: boolean;
  requiresG2Gate: boolean;
  note: string;
}

export interface DryRunResult {
  requestId: string;
  estimatedCostUsd: number;
  affectedResources: string[];
  steps: DryRunStepPreview[];
  warnings: string[];
  generatedAt: string;
}

export type ExecuteControlResult =
  | {
      ok: true;
      request: ApprovalRequest;
      decision: ApprovalDecision;
      dryRun?: DryRunResult;
      message: string;
    }
  | {
      ok: false;
      code:
        | 'NOT_FOUND'
        | 'FORBIDDEN_ACTOR'
        | 'EXPIRED'
        | 'POLICY_BLOCKED'
        | 'REQUIRED_ACTION_OMITTED'
        | 'CONFIRMATION_REQUIRED'
        | 'VALIDATION_ERROR'
        | 'INVALID_STATE'
        | 'LIVE_CONNECTION_FAILED';
      error: string;
      requiresExplicitConfirmation?: boolean;
      requiresRevision?: boolean;
    };

const simAdapter = new SimulationAdapter('simulation');
const demoAdapter = new SimulationAdapter('demo');
export const liveSlateAdapter = new SlateAdapter({
  baseUrl: 'http://localhost:3002',
  transport: 'rest',
});

function getActiveAdapter(): ApprovalAdapter {
  const mode = RequestService.getMode();
  if (mode === 'live') return liveSlateAdapter;
  if (mode === 'demo') return demoAdapter;
  return simAdapter;
}

function isSensitiveOrIrreversible(req: ApprovalRequest): boolean {
  return (
    req.risk === 'high' ||
    req.risk === 'critical' ||
    req.approvalGate === 'G2' ||
    req.requestType === 'terminal_command' ||
    req.requestType === 'system_modification' ||
    req.requestType === 'email_message_sending' ||
    req.requestType === 'code_execution' ||
    req.requestType === 'api_expenditure'
  );
}

function mapControlToDecision(control: ConfirmationControl): {
  decision: DecisionValue;
  executionMode: ExecutionMode;
  eventType: ApprovalEventType;
} {
  switch (control) {
    case 'approve':
      return { decision: 'approved', executionMode: 'authorize_only', eventType: 'approval.request.approved' };
    case 'approve_and_run':
      return { decision: 'approved', executionMode: 'run_now', eventType: 'execution.requested' };
    case 'approve_and_schedule':
      return { decision: 'approved', executionMode: 'schedule', eventType: 'approval.request.approved' };
    case 'approve_and_queue':
      return { decision: 'approved', executionMode: 'queue', eventType: 'approval.request.approved' };
    case 'approve_selected':
      return { decision: 'approved_selected', executionMode: 'run_now', eventType: 'approval.request.approved' };
    case 'reject':
      return { decision: 'rejected', executionMode: 'none', eventType: 'approval.request.rejected' };
    case 'modify':
      return { decision: 'changes_requested', executionMode: 'wait_revision', eventType: 'approval.request.updated' };
    case 'request_changes':
      return { decision: 'changes_requested', executionMode: 'wait_revision', eventType: 'approval.changes.requested' };
    case 'request_info':
      return { decision: 'info_requested', executionMode: 'wait_revision', eventType: 'approval.changes.requested' };
    case 'defer':
      return { decision: 'deferred', executionMode: 'none', eventType: 'approval.request.deferred' };
    case 'select_option':
      return { decision: 'option_selected', executionMode: 'run_now', eventType: 'approval.information.provided' };
    case 'provide_answer':
      return { decision: 'answer_provided', executionMode: 'run_now', eventType: 'approval.information.provided' };
    case 'revoke':
      return { decision: 'revoked', executionMode: 'none', eventType: 'approval.request.revoked' };
    case 'dry_run':
      return { decision: 'dry_run', executionMode: 'none', eventType: 'approval.request.updated' };
  }
}

class ApprovalServiceClass {
  buildDryRunPreview(request: ApprovalRequest, excludedIds: string[]): DryRunResult {
    const warnings: string[] = [];
    const steps: DryRunStepPreview[] = request.proposedActions.map((act) => {
      const excluded = excludedIds.includes(act.actionId);
      if (excluded && act.required) {
        warnings.push(`Required action "${act.actionId}" (${act.description}) cannot be omitted without agent revision.`);
      }
      return {
        actionId: act.actionId,
        description: act.description,
        tool: act.tool || act.capability,
        willExecute: !excluded,
        requiresG2Gate: act.requiresGate === 'G2' || act.risk === 'critical',
        note: excluded
          ? 'Skipped by operator selection'
          : act.requiresGate === 'G2'
            ? 'Will pause at Gate G2 before execution'
            : 'Ready to execute within authorized sandbox',
      };
    });

    if (request.estimatedCost.amount > RequestService.getSettings().globalCostLimitUsd) {
      warnings.push(
        `Estimated cost $${request.estimatedCost.amount.toFixed(2)} exceeds global limit $${RequestService.getSettings().globalCostLimitUsd.toFixed(2)}.`,
      );
    }

    return {
      requestId: request.requestId,
      estimatedCostUsd: request.estimatedCost.amount,
      affectedResources: request.affectedResources,
      steps,
      warnings,
      generatedAt: new Date().toISOString(),
    };
  }

  async executeControl(input: ExecuteControlInput): Promise<ExecuteControlResult> {
    // 1. Human-only authorization check (prevent AI self-approval)
    const actorCheck = PermissionService.canActorDecide(input.actorType ?? 'human');
    if (!actorCheck.allowed) {
      return {
        ok: false,
        code: 'FORBIDDEN_ACTOR',
        error: actorCheck.reason || 'AI agents cannot self-approve requests.',
      };
    }

    // 2. Expiration check before loading
    RequestService.checkExpirations(true);
    const request = RequestService.getById(input.requestId);
    if (!request) {
      return { ok: false, code: 'NOT_FOUND', error: `Request "${input.requestId}" not found.` };
    }

    if (request.status === 'expired') {
      return {
        ok: false,
        code: 'EXPIRED',
        error: `Request ${request.requestId} has expired and cannot be executed. Ask the agent to resubmit.`,
      };
    }

    if (request.status === 'rejected' || request.status === 'cancelled') {
      return {
        ok: false,
        code: 'INVALID_STATE',
        error: `Request ${request.requestId} is in terminal status "${request.status}" and cannot be approved or executed.`,
      };
    }

    const isApprovalControl = [
      'approve',
      'approve_and_run',
      'approve_and_schedule',
      'approve_and_queue',
      'approve_selected',
    ].includes(input.control);

    // 3. Action selection integrity check: required actions cannot be silently dropped
    const allActionIds = request.proposedActions.map((a) => a.actionId);
    const approvedIds =
      input.approvedActionIds ??
      request.proposedActions.filter((a) => a.selected !== false).map((a) => a.actionId);
    const excludedIds =
      input.excludedActionIds ?? allActionIds.filter((id) => !approvedIds.includes(id));

    if (isApprovalControl) {
      const droppedRequired = request.proposedActions.filter(
        (a) => a.required && !approvedIds.includes(a.actionId),
      );
      if (droppedRequired.length > 0) {
        if (input.routeInvalidSelectionToRevision) {
          // Route to request_changes automatically so originating agent revises plan
          return this.executeControl({
            ...input,
            control: 'request_changes',
            additionalInstructions:
              input.additionalInstructions ||
              `Plan invalid after excluding required action(s): ${droppedRequired.map((d) => d.actionId).join(', ')}. Please revise.`,
            explanation: 'Required actions were deselected; returned to agent for revision.',
          });
        }
        return {
          ok: false,
          code: 'REQUIRED_ACTION_OMITTED',
          requiresRevision: true,
          error: `Required action(s) (${droppedRequired.map((d) => d.actionId).join(', ')}) cannot be silently removed. Re-select them or use "Request Changes" to return the plan to ${request.source.system} for revision.`,
        };
      }
    }

    // 4. Dry run short-circuit (zero side effects)
    if (input.control === 'dry_run') {
      const dryRun = this.buildDryRunPreview(request, excludedIds);
      const decision = approvalDecisionSchema.parse({
        requestId: request.requestId,
        taskId: request.taskId,
        workflowId: request.workflowId,
        runId: request.runId,
        actionId: request.actionId,
        revision: request.revision,
        decision: 'dry_run',
        control: 'dry_run',
        approvedBy: input.actor,
        approvedActions: approvedIds,
        excludedActions: excludedIds,
        additionalInstructions: input.additionalInstructions ?? '',
        explanation: input.explanation ?? 'Dry run preview executed without side effects.',
        executionMode: 'none',
        decidedAt: new Date().toISOString(),
      });
      return {
        ok: true,
        request,
        decision,
        dryRun,
        message: 'Dry run preview generated without modifying state.',
      };
    }

    // 5. Modify request details directly -> increments revision & preserves safety
    if (input.control === 'modify') {
      const patch: Partial<ApprovalRequest> = {};
      if (typeof input.modifiedCostUsd === 'number') {
        patch.estimatedCost = {
          amount: input.modifiedCostUsd,
          currency: request.estimatedCost.currency,
        };
      }
      if (input.modifiedResources) {
        patch.affectedResources = input.modifiedResources;
      }
      if (input.additionalInstructions !== undefined) {
        patch.additionalInstructions = input.additionalInstructions;
      }
      const modRes = RequestService.update(
        request.requestId,
        patch,
        input.actor,
        input.explanation || 'Requirements modified by human operator',
      );
      if (!modRes.ok) {
        return { ok: false, code: 'INVALID_STATE', error: modRes.error };
      }
      const decision = approvalDecisionSchema.parse({
        requestId: request.requestId,
        taskId: request.taskId,
        workflowId: request.workflowId,
        runId: request.runId,
        actionId: request.actionId,
        revision: modRes.request.revision,
        decision: 'changes_requested',
        control: 'modify',
        approvedBy: input.actor,
        approvedActions: approvedIds,
        excludedActions: excludedIds,
        additionalInstructions: input.additionalInstructions ?? '',
        explanation: input.explanation ?? 'Requirements modified.',
        executionMode: 'wait_revision',
        decidedAt: new Date().toISOString(),
      });
      RequestService.recordDecision(decision);
      return {
        ok: true,
        request: modRes.request,
        decision,
        message: `Request ${request.requestId} modified (rev #${modRes.request.revision}).`,
      };
    }

    // 6. Option selection & information request validation
    if (input.control === 'select_option' && !input.selectedOptionId) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        error: 'Please select one of the proposed options before confirming.',
      };
    }
    if (input.control === 'provide_answer' && (!input.answerText || !input.answerText.trim())) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        error: 'Please enter an answer before submitting.',
      };
    }

    // 7. Policy & budget enforcement on approvals
    const settings = RequestService.getSettings();
    if (isApprovalControl) {
      const evalResult = PermissionService.evaluateRequest(request, settings.globalCostLimitUsd);
      if (!evalResult.allowed) {
        return {
          ok: false,
          code: 'POLICY_BLOCKED',
          error: evalResult.reasons.join(' '),
        };
      }

      // Sensitive operation confirmation guard
      if (
        settings.requireExplicitSensitiveConfirm &&
        isSensitiveOrIrreversible(request) &&
        input.confirmedSensitive === false
      ) {
        return {
          ok: false,
          code: 'CONFIRMATION_REQUIRED',
          requiresExplicitConfirmation: true,
          error: `Explicit confirmation is required for ${request.risk.toUpperCase()}-risk ${request.requestType.replace(/_/g, ' ')} operations.`,
        };
      }
    }

    // 8. Revoke only applies to unused authorized requests
    if (input.control === 'revoke') {
      if (!['approved', 'scheduled', 'queued', 'waiting'].includes(request.status)) {
        return {
          ok: false,
          code: 'INVALID_STATE',
          error: `Only unused approved, scheduled, queued, or waiting authorizations can be revoked (current: "${request.status}").`,
        };
      }
    }

    // 9. Build validated structured ApprovalDecision
    const mapping = mapControlToDecision(input.control);
    const effectiveExecMode: ExecutionMode =
      input.control === 'approve_and_run' && settings.masterExecutionPaused
        ? 'queue'
        : mapping.executionMode;

    const decision = approvalDecisionSchema.parse({
      requestId: request.requestId,
      taskId: request.taskId,
      workflowId: request.workflowId,
      runId: request.runId,
      actionId: request.actionId,
      revision: request.revision,
      decision: mapping.decision,
      control: input.control,
      approvedBy: input.actor,
      approvedActions: approvedIds,
      excludedActions: excludedIds,
      additionalInstructions: input.additionalInstructions ?? request.additionalInstructions ?? '',
      explanation: input.explanation ?? '',
      selectedOptionId: input.selectedOptionId ?? null,
      answerText: input.answerText ?? null,
      scheduledFor: input.scheduledFor ?? request.scheduledFor ?? null,
      executionMode: effectiveExecMode,
      constraints: {
        maximumCost: input.maximumCostOverride ?? request.estimatedCost.amount,
        externalPublishingAllowed:
          input.externalPublishingAllowed ?? request.requestType === 'email_message_sending',
        requireG2ForSensitiveActions: true,
      },
      decidedAt: new Date().toISOString(),
    });

    // 10. Dispatch to active adapter (Simulation/Demo or Live Slate)
    const adapter = getActiveAdapter();
    const dispatchResult = await adapter.dispatchDecision(request, decision);

    if (!dispatchResult.ok) {
      return {
        ok: false,
        code: 'LIVE_CONNECTION_FAILED',
        error:
          dispatchResult.error ||
          'Live connection failed. Request state was preserved without silent fallback.',
      };
    }

    // 11. Apply resulting state transition + metadata cleanly in RequestService
    let nextStatus: ApprovalStatus = dispatchResult.status;
    if (
      request.approvalGate === 'G3' &&
      input.control === 'reject'
    ) {
      nextStatus = 'rejected';
    }

    const patch: Partial<ApprovalRequest> = {
      approvalGate: dispatchResult.approvalGate ?? request.approvalGate,
      actionId:
        dispatchResult.actionId !== undefined ? dispatchResult.actionId : request.actionId,
      resumeRef:
        dispatchResult.resumeRef !== undefined ? dispatchResult.resumeRef : request.resumeRef,
      additionalInstructions: decision.additionalInstructions,
      scheduledFor: decision.scheduledFor ?? request.scheduledFor,
      proposedActions:
        dispatchResult.proposedActions ??
        request.proposedActions.map((a) => ({
          ...a,
          selected: approvedIds.includes(a.actionId),
        })),
      deliverable:
        dispatchResult.deliverable !== undefined
          ? dispatchResult.deliverable
          : request.deliverable,
      actualCost:
        typeof dispatchResult.actualCostUsd === 'number'
          ? {
              amount: dispatchResult.actualCostUsd,
              currency: request.estimatedCost.currency,
            }
          : request.actualCost,
      queuePosition:
        nextStatus === 'queued'
          ? request.queuePosition ??
            RequestService.list({ status: 'queued' }).length + 1
          : null,
      metadata: {
        ...request.metadata,
        selectedOptionId: input.selectedOptionId ?? request.metadata.selectedOptionId,
        answerText: input.answerText ?? request.metadata.answerText,
        lastDecision: decision,
      },
    };

    const trans = RequestService.applyInternalTransition(
      request.requestId,
      nextStatus,
      patch,
      dispatchResult.logs.join('\n'),
    );

    if (!trans.ok) {
      return { ok: false, code: 'INVALID_STATE', error: trans.error };
    }

    RequestService.recordDecision(decision);

    // Emit canonical lifecycle events
    const eventType: ApprovalEventType =
      request.approvalGate === 'G3' && nextStatus === 'completed'
        ? 'product.approved'
        : request.approvalGate === 'G3' && nextStatus === 'rejected'
          ? 'product.rejected'
          : mapping.eventType;

    EventService.emit({
      eventType,
      requestId: trans.request.requestId,
      taskId: trans.request.taskId,
      workflowId: trans.request.workflowId,
      runId: trans.request.runId,
      actionId: trans.request.actionId,
      revision: trans.request.revision,
      actor: input.actor,
      actorType: 'human',
      fromStatus: request.status,
      toStatus: trans.request.status,
      summary: `${input.actor} executed "${input.control}" on ${trans.request.requestId} -> ${trans.request.status}`,
      payload: {
        decision: decision.decision,
        executionMode: decision.executionMode,
        approvedActions: decision.approvedActions,
      },
    });

    if (trans.request.status === 'waiting') {
      EventService.emit({
        eventType: 'execution.waiting',
        requestId: trans.request.requestId,
        taskId: trans.request.taskId,
        workflowId: trans.request.workflowId,
        runId: trans.request.runId,
        actionId: trans.request.actionId,
        revision: trans.request.revision,
        actor: trans.request.source.system,
        actorType: 'agent',
        fromStatus: 'running',
        toStatus: 'waiting',
        summary: `${trans.request.source.system} paused at Gate G2 (${trans.request.actionId}) awaiting confirmation.`,
      });
    } else if (trans.request.status === 'product_review' && request.status !== 'product_review') {
      EventService.emit({
        eventType: 'product.review.requested',
        requestId: trans.request.requestId,
        taskId: trans.request.taskId,
        workflowId: trans.request.workflowId,
        runId: trans.request.runId,
        revision: trans.request.revision,
        actor: trans.request.source.system,
        actorType: 'agent',
        fromStatus: 'running',
        toStatus: 'product_review',
        summary: `Deliverable generated and submitted for Gate G3 Product Review.`,
      });
    } else if (trans.request.status === 'completed') {
      EventService.emit({
        eventType: 'execution.completed',
        requestId: trans.request.requestId,
        taskId: trans.request.taskId,
        workflowId: trans.request.workflowId,
        runId: trans.request.runId,
        revision: trans.request.revision,
        actor: input.actor,
        actorType: 'human',
        fromStatus: request.status,
        toStatus: 'completed',
        summary: `Request ${trans.request.requestId} verified and marked completed.`,
      });
    }

    const masterPausedNotice =
      input.control === 'approve_and_run' && settings.masterExecutionPaused
        ? ' (Master Execution Pause active — placed in queue instead of immediate run)'
        : '';

    return {
      ok: true,
      request: trans.request,
      decision,
      message: `${trans.request.requestId} -> ${trans.request.status.replace(/_/g, ' ')}${masterPausedNotice}`,
    };
  }
}

export const ApprovalService = new ApprovalServiceClass();
