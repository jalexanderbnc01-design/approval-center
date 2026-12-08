import type { OperatingMode } from '@/adapters/ApprovalAdapter';
import { safeStorage } from '@/lib/storage';
import { INITIAL_APPROVAL_REQUESTS } from '@/lib/workspaceSeed';
import type { ApprovalDecision } from '@/schemas/ApprovalDecision';
import {
  type ApprovalGate,
  type ApprovalRequest,
  type ApprovalStatus,
  type IncomingApprovalRequest,
  validateIncomingApprovalRequest,
} from '@/schemas/ApprovalRequest';
import { EventService } from './EventService';
import { PermissionService } from './PermissionService';

const REQUESTS_KEY = 'slate_wa_requests_v2';
const DECISIONS_KEY = 'slate_wa_decisions_v2';
const MODE_KEY = 'slate_wa_mode_v2';
const SETTINGS_KEY = 'slate_wa_settings_v2';

export interface WorkspaceSettings {
  globalCostLimitUsd: number;
  masterExecutionPaused: boolean;
  autoRefreshIntervalSec: number;
  defaultOperatingMode: OperatingMode;
  requireExplanationOnReject: boolean;
  requireExplicitSensitiveConfirm: boolean;
  retentionDays: number;
}

const DEFAULT_SETTINGS: WorkspaceSettings = {
  globalCostLimitUsd: 50,
  masterExecutionPaused: false,
  autoRefreshIntervalSec: 15,
  defaultOperatingMode: 'demo',
  requireExplanationOnReject: true,
  requireExplicitSensitiveConfirm: true,
  retentionDays: 90,
};

export const ALLOWED_TRANSITIONS: Record<ApprovalStatus, ApprovalStatus[]> = {
  draft: ['proposed', 'pending_approval', 'cancelled'],
  proposed: ['pending_approval', 'in_review', 'rejected', 'cancelled', 'expired', 'blocked'],
  pending_approval: [
    'in_review',
    'changes_requested',
    'approved',
    'scheduled',
    'queued',
    'running',
    'waiting',
    'rejected',
    'deferred',
    'blocked',
    'cancelled',
    'expired',
  ],
  in_review: [
    'pending_approval',
    'changes_requested',
    'approved',
    'scheduled',
    'queued',
    'running',
    'waiting',
    'rejected',
    'deferred',
    'blocked',
    'cancelled',
    'expired',
  ],
  changes_requested: ['pending_approval', 'in_review', 'cancelled', 'expired'],
  approved: [
    'pending_approval',
    'scheduled',
    'queued',
    'running',
    'waiting',
    'product_review',
    'completed',
    'cancelled',
    'rejected',
    'expired',
  ],
  scheduled: ['pending_approval', 'queued', 'running', 'waiting', 'cancelled', 'deferred'],
  queued: ['pending_approval', 'running', 'waiting', 'scheduled', 'cancelled', 'blocked'],
  running: ['waiting', 'verifying', 'product_review', 'completed', 'failed', 'cancelled', 'blocked'],
  waiting: [
    'pending_approval',
    'running',
    'verifying',
    'product_review',
    'completed',
    'rejected',
    'changes_requested',
    'deferred',
    'cancelled',
    'expired',
    'failed',
  ],
  verifying: ['product_review', 'completed', 'failed', 'blocked'],
  product_review: ['completed', 'rejected', 'changes_requested', 'running', 'cancelled'],
  completed: ['product_review'],
  rejected: [],
  deferred: ['pending_approval', 'in_review', 'approved', 'rejected', 'cancelled', 'expired'],
  blocked: ['pending_approval', 'cancelled', 'rejected'],
  failed: ['pending_approval', 'queued', 'running', 'cancelled'],
  cancelled: [],
  expired: ['pending_approval'],
};

export type RequestSubscriber = () => void;

class RequestServiceClass {
  private requests: ApprovalRequest[] = [];
  private decisions: Record<string, ApprovalDecision[]> = {};
  private mode: OperatingMode = 'demo';
  private settings: WorkspaceSettings = { ...DEFAULT_SETTINGS };
  private subscribers = new Set<RequestSubscriber>();

  constructor() {
    this.load();
  }

  private load() {
    const rawMode = safeStorage.getItem(MODE_KEY) as OperatingMode | null;
    if (rawMode === 'demo' || rawMode === 'simulation' || rawMode === 'live') {
      this.mode = rawMode;
    }

    const rawSettings = safeStorage.getItem(SETTINGS_KEY);
    if (rawSettings) {
      try {
        this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) };
      } catch {
        this.settings = { ...DEFAULT_SETTINGS };
      }
    }

    const rawRequests = safeStorage.getItem(REQUESTS_KEY);
    if (rawRequests) {
      try {
        const parsed = JSON.parse(rawRequests) as ApprovalRequest[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.requests = parsed;
        } else {
          this.requests = this.cloneSeed();
        }
      } catch {
        this.requests = this.cloneSeed();
      }
    } else {
      this.requests = this.cloneSeed();
    }

    const rawDecisions = safeStorage.getItem(DECISIONS_KEY);
    if (rawDecisions) {
      try {
        this.decisions = JSON.parse(rawDecisions) as Record<string, ApprovalDecision[]>;
      } catch {
        this.decisions = {};
      }
    }

    this.checkExpirations(false);
  }

  private cloneSeed(): ApprovalRequest[] {
    return INITIAL_APPROVAL_REQUESTS.map((r) => ({
      ...r,
      proposedActions: r.proposedActions.map((a) => ({ ...a })),
      attachments: r.attachments.map((att) => ({ ...att })),
      metadata: { ...r.metadata },
    }));
  }

  private persist() {
    safeStorage.setItem(REQUESTS_KEY, JSON.stringify(this.requests));
    safeStorage.setItem(DECISIONS_KEY, JSON.stringify(this.decisions));
    safeStorage.setItem(MODE_KEY, this.mode);
    safeStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
  }

  private notify() {
    this.persist();
    this.subscribers.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore subscriber exceptions
      }
    });
  }

  subscribe(fn: RequestSubscriber): () => void {
    this.subscribers.add(fn);
    return () => {
      this.subscribers.delete(fn);
    };
  }

  getMode(): OperatingMode {
    return this.mode;
  }

  setMode(nextMode: OperatingMode) {
    this.mode = nextMode;
    this.notify();
  }

  getSettings(): WorkspaceSettings {
    return { ...this.settings };
  }

  updateSettings(patch: Partial<WorkspaceSettings>) {
    this.settings = { ...this.settings, ...patch };
    this.notify();
  }

  getMasterPause(): boolean {
    return this.settings.masterExecutionPaused;
  }

  setMasterPause(paused: boolean) {
    this.settings.masterExecutionPaused = paused;
    this.notify();
  }

  private generateRequestId(): string {
    let maxNum = 0;
    for (const r of this.requests) {
      const m = /^REQ-(\d+)$/.exec(r.requestId);
      if (m) {
        const n = Number.parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `REQ-${String(maxNum + 1).padStart(4, '0')}`;
  }

  list(filter?: {
    status?: ApprovalStatus | ApprovalStatus[];
    sourceSystem?: string;
    approvalGate?: ApprovalGate;
    requestType?: string;
    taskId?: string;
    risk?: string;
    priority?: string;
    search?: string;
  }): ApprovalRequest[] {
    this.checkExpirations(false);
    return this.requests.filter((r) => {
      if (filter?.status) {
        const allowed = Array.isArray(filter.status) ? filter.status : [filter.status];
        if (!allowed.includes(r.status)) return false;
      }
      if (filter?.sourceSystem && filter.sourceSystem !== 'all' && r.source.system !== filter.sourceSystem) {
        return false;
      }
      if (filter?.approvalGate && r.approvalGate !== filter.approvalGate) {
        return false;
      }
      if (filter?.requestType && filter.requestType !== 'all' && r.requestType !== filter.requestType) {
        return false;
      }
      if (filter?.taskId && r.taskId !== filter.taskId) {
        return false;
      }
      if (filter?.risk && filter.risk !== 'all' && r.risk !== filter.risk) {
        return false;
      }
      if (filter?.priority && filter.priority !== 'all' && r.priority !== filter.priority) {
        return false;
      }
      if (filter?.search && filter.search.trim().length > 0) {
        const q = filter.search.toLowerCase();
        const hay = `${r.requestId} ${r.taskId} ${r.title} ${r.description} ${r.source.system} ${r.source.agentId} ${r.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  getById(requestId: string): ApprovalRequest | undefined {
    this.checkExpirations(false);
    return this.requests.find((r) => r.requestId === requestId);
  }

  checkExpirations(emitNotification = true): number {
    const now = Date.now();
    let expiredCount = 0;
    const expirable: ApprovalStatus[] = ['proposed', 'pending_approval', 'in_review', 'waiting', 'deferred'];

    this.requests = this.requests.map((req) => {
      if (req.expiresAt && expirable.includes(req.status)) {
        const expMs = new Date(req.expiresAt).getTime();
        if (!Number.isNaN(expMs) && expMs <= now) {
          expiredCount += 1;
          const prevStatus = req.status;
          EventService.emit({
            eventType: 'approval.request.expired',
            requestId: req.requestId,
            taskId: req.taskId,
            workflowId: req.workflowId,
            runId: req.runId,
            actionId: req.actionId,
            revision: req.revision,
            actor: 'Approval Authority',
            actorType: 'system',
            fromStatus: prevStatus,
            toStatus: 'expired',
            summary: `Request ${req.requestId} expired at ${req.expiresAt}.`,
            idempotencyKey: `expire:${req.requestId}:${req.revision}`,
          });
          return {
            ...req,
            status: 'expired' as const,
            updatedAt: new Date().toISOString(),
            metadata: {
              ...req.metadata,
              logs: [
                ...((req.metadata.logs as string[] | undefined) ?? []),
                `[EXPIRED] Request expired automatically before decision.`,
              ],
            },
          };
        }
      }
      return req;
    });

    if (expiredCount > 0 && emitNotification) {
      this.notify();
    } else if (expiredCount > 0) {
      this.persist();
    }
    return expiredCount;
  }

  create(
    rawInput: unknown,
    options?: { asDraft?: boolean },
  ):
    | { ok: true; request: ApprovalRequest; duplicate: boolean }
    | { ok: false; errors: string[]; code: string } {
    const validation = validateIncomingApprovalRequest(rawInput);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors, code: 'VALIDATION_ERROR' };
    }

    const input: IncomingApprovalRequest = validation.data;

    // Duplicate prevention via idempotencyKey
    if (input.idempotencyKey) {
      const existing = this.requests.find(
        (r) => r.idempotencyKey && r.idempotencyKey === input.idempotencyKey,
      );
      if (existing) {
        return { ok: true, request: existing, duplicate: true };
      }
    }

    // Duplicate prevention via exact ID
    if (input.requestId) {
      const existingById = this.requests.find((r) => r.requestId === input.requestId);
      if (existingById) {
        return {
          ok: false,
          errors: [`Duplicate requestId "${input.requestId}" already exists.`],
          code: 'DUPLICATE_REQUEST',
        };
      }
    }

    const nowIso = new Date().toISOString();
    const requestId = this.generateRequestId();
    const status: ApprovalStatus = options?.asDraft
      ? 'draft'
      : input.status === 'draft'
        ? 'draft'
        : input.approvalGate === 'G3'
          ? 'product_review'
          : 'pending_approval';

    const created: ApprovalRequest = {
      ...input,
      schemaVersion: 1,
      requestId,
      createdAt: nowIso,
      updatedAt: nowIso,
      status,
      revision: input.revision ?? 1,
      proposedActions: input.proposedActions.map((a, idx) => ({
        ...a,
        actionId: a.actionId || `ACT-${String(idx + 1).padStart(3, '0')}`,
        selected: a.selected ?? true,
        status: a.status ?? 'pending',
      })),
      metadata: {
        ...input.metadata,
        logs: [
          ...((input.metadata?.logs as string[] | undefined) ?? []),
          `[${nowIso.slice(11, 19)}] Request ${requestId} (${input.approvalGate}) created by ${input.source.system}.`,
        ],
      },
    };

    // Policy check against L0/cost limit
    const policy = PermissionService.evaluateRequest(created, this.settings.globalCostLimitUsd);
    if (!policy.allowed && policy.effectiveLevel === 'L0' && !options?.asDraft) {
      created.status = 'blocked';
      created.metadata = {
        ...created.metadata,
        policyEvaluation: policy,
        logs: [
          ...((created.metadata.logs as string[] | undefined) ?? []),
          `[POLICY BLOCK] ${policy.reasons.join(' ')}`,
        ],
      };
    }

    this.requests = [created, ...this.requests];

    EventService.emit({
      eventType: 'approval.request.created',
      requestId: created.requestId,
      taskId: created.taskId,
      workflowId: created.workflowId,
      runId: created.runId,
      actionId: created.actionId,
      revision: created.revision,
      actor: created.source.system,
      actorType: created.source.type === 'human' ? 'human' : 'agent',
      toStatus: created.status,
      summary: `${created.source.system} submitted ${created.requestId}: ${created.title}`,
      payload: {
        requestType: created.requestType,
        approvalGate: created.approvalGate,
        estimatedCost: created.estimatedCost,
      },
      idempotencyKey: `create:${created.requestId}:${created.revision}`,
    });

    if (created.status === 'pending_approval') {
      EventService.emit({
        eventType: 'approval.request.pending',
        requestId: created.requestId,
        taskId: created.taskId,
        workflowId: created.workflowId,
        runId: created.runId,
        revision: created.revision,
        actor: 'Approval Authority',
        actorType: 'system',
        fromStatus: 'proposed',
        toStatus: 'pending_approval',
        summary: `${created.requestId} queued for Gate ${created.approvalGate} human review.`,
        idempotencyKey: `pending:${created.requestId}:${created.revision}`,
      });
    }

    this.notify();
    return { ok: true, request: created, duplicate: false };
  }

  /**
   * Updates a request; if material execution details change after approval or waiting,
   * increments revision and forces renewed human approval (`pending_approval`).
   */
  update(
    requestId: string,
    patch: Partial<ApprovalRequest>,
    actor = 'agent',
    revisionReason?: string,
  ): { ok: true; request: ApprovalRequest; requiredRenewedApproval: boolean } | { ok: false; error: string } {
    const current = this.requests.find((r) => r.requestId === requestId);
    if (!current) {
      return { ok: false, error: `Request "${requestId}" not found.` };
    }

    if (['rejected', 'cancelled', 'completed'].includes(current.status)) {
      return {
        ok: false,
        error: `Cannot update request "${requestId}" because it is in terminal status "${current.status}".`,
      };
    }

    const materialFieldsChanged = Boolean(
      (patch.title && patch.title !== current.title) ||
        (patch.description && patch.description !== current.description) ||
        (patch.proposedActions &&
          JSON.stringify(patch.proposedActions) !== JSON.stringify(current.proposedActions)) ||
        (patch.estimatedCost &&
          patch.estimatedCost.amount !== current.estimatedCost.amount) ||
        (patch.affectedResources &&
          JSON.stringify(patch.affectedResources) !== JSON.stringify(current.affectedResources)) ||
        (patch.requiredPermissions &&
          JSON.stringify(patch.requiredPermissions) !== JSON.stringify(current.requiredPermissions)),
    );

    const previouslyAuthorized = ['approved', 'scheduled', 'queued', 'waiting', 'changes_requested', 'draft'].includes(
      current.status,
    );
    const requiresRenewedApproval =
      materialFieldsChanged || current.status === 'changes_requested' || current.status === 'draft';

    const nextRevision = materialFieldsChanged || current.status === 'changes_requested'
      ? current.revision + 1
      : current.revision;

    const nextStatus: ApprovalStatus = requiresRenewedApproval && previouslyAuthorized
      ? 'pending_approval'
      : patch.status ?? current.status;

    const nowIso = new Date().toISOString();
    const updated: ApprovalRequest = {
      ...current,
      ...patch,
      requestId: current.requestId,
      revision: nextRevision,
      status: nextStatus,
      updatedAt: nowIso,
      metadata: {
        ...current.metadata,
        ...(patch.metadata ?? {}),
        logs: [
          ...((current.metadata.logs as string[] | undefined) ?? []),
          `[${nowIso.slice(11, 19)}] Revision #${nextRevision} updated by ${actor}${revisionReason ? `: ${revisionReason}` : ''}${requiresRenewedApproval ? ' (renewed approval required)' : ''}.`,
        ],
      },
    };

    this.requests = this.requests.map((r) => (r.requestId === requestId ? updated : r));

    EventService.emit({
      eventType: 'approval.request.updated',
      requestId: updated.requestId,
      taskId: updated.taskId,
      workflowId: updated.workflowId,
      runId: updated.runId,
      revision: updated.revision,
      actor,
      actorType: actor === 'workspace-owner' ? 'human' : 'agent',
      fromStatus: current.status,
      toStatus: updated.status,
      summary: `Request ${updated.requestId} revised to rev #${updated.revision}${requiresRenewedApproval ? ' — awaiting renewed approval' : ''}.`,
      payload: { revisionReason, materialFieldsChanged },
    });

    this.notify();
    return {
      ok: true,
      request: updated,
      requiredRenewedApproval: requiresRenewedApproval,
    };
  }

  canTransition(from: ApprovalStatus, to: ApprovalStatus): boolean {
    if (from === to) return true;
    return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
  }

  applyInternalTransition(
    requestId: string,
    toStatus: ApprovalStatus,
    patch?: Partial<ApprovalRequest>,
    logLine?: string,
  ): { ok: true; request: ApprovalRequest } | { ok: false; error: string } {
    const current = this.requests.find((r) => r.requestId === requestId);
    if (!current) {
      return { ok: false, error: `Request "${requestId}" not found.` };
    }

    if (!this.canTransition(current.status, toStatus)) {
      return {
        ok: false,
        error: `Invalid state transition from "${current.status}" to "${toStatus}" for ${requestId}.`,
      };
    }

    const nowIso = new Date().toISOString();
    const updated: ApprovalRequest = {
      ...current,
      ...patch,
      requestId: current.requestId,
      status: toStatus,
      updatedAt: nowIso,
      metadata: {
        ...current.metadata,
        ...(patch?.metadata ?? {}),
        logs: logLine
          ? [...((current.metadata.logs as string[] | undefined) ?? []), logLine]
          : (current.metadata.logs as string[] | undefined) ?? [],
      },
    };

    this.requests = this.requests.map((r) => (r.requestId === requestId ? updated : r));
    this.notify();
    return { ok: true, request: updated };
  }

  waitAtGate(
    requestId: string,
    runId: string,
    actionId?: string | null,
    waitingPrompt?: string,
  ): { ok: true; request: ApprovalRequest; resumeRef: string } | { ok: false; error: string } {
    const current = this.requests.find((r) => r.requestId === requestId);
    if (!current) {
      return { ok: false, error: `Request "${requestId}" not found.` };
    }
    if (['rejected', 'cancelled', 'expired', 'completed'].includes(current.status)) {
      return {
        ok: false,
        error: `Cannot enter WAITING state from "${current.status}".`,
      };
    }

    const resumeRef =
      current.resumeRef ||
      `resume://${current.source.system.toLowerCase().replace(/\s+/g, '-')}/${current.requestId}`;

    const nextGate: ApprovalGate = actionId ? 'G2' : current.approvalGate;
    const updatedActions = current.proposedActions.map((a) =>
      actionId && a.actionId === actionId ? { ...a, status: 'waiting_g2' as const, requiresGate: 'G2' as const } : a,
    );

    const res = this.applyInternalTransition(
      requestId,
      'waiting',
      {
        runId,
        actionId: actionId ?? current.actionId,
        approvalGate: nextGate,
        resumeRef,
        proposedActions: updatedActions,
        metadata: {
          ...current.metadata,
          waitingPrompt: waitingPrompt || current.metadata.waitingPrompt || 'Execution paused awaiting confirmation.',
        },
      },
      `[${new Date().toISOString().slice(11, 19)}] Execution entered WAITING (${nextGate}) at run ${runId}.`,
    );

    if (!res.ok) return res;

    EventService.emit({
      eventType: 'execution.waiting',
      requestId: res.request.requestId,
      taskId: res.request.taskId,
      workflowId: res.request.workflowId,
      runId,
      actionId: actionId ?? null,
      revision: res.request.revision,
      actor: res.request.source.system,
      actorType: 'agent',
      fromStatus: current.status,
      toStatus: 'waiting',
      summary: `${res.request.source.system} paused ${res.request.requestId} at Gate ${nextGate} (resumeRef: ${resumeRef}).`,
    });

    return { ok: true, request: res.request, resumeRef };
  }

  submitProduct(
    requestId: string,
    deliverable: NonNullable<ApprovalRequest['deliverable']>,
    actualCostUsd?: number,
  ): { ok: true; request: ApprovalRequest } | { ok: false; error: string } {
    const current = this.requests.find((r) => r.requestId === requestId);
    if (!current) {
      return { ok: false, error: `Request "${requestId}" not found.` };
    }
    if (['pending_approval', 'rejected', 'draft', 'cancelled', 'expired'].includes(current.status)) {
      return {
        ok: false,
        error: `Cannot submit deliverable for G3 Product Review while request is "${current.status}". G1/G2 approval is required first.`,
      };
    }

    const res = this.applyInternalTransition(
      requestId,
      'product_review',
      {
        approvalGate: 'G3',
        deliverable,
        actualCost:
          typeof actualCostUsd === 'number'
            ? { amount: actualCostUsd, currency: current.estimatedCost.currency }
            : current.actualCost,
      },
      `[${new Date().toISOString().slice(11, 19)}] Deliverable "${deliverable.title}" submitted for Gate G3 Product Review.`,
    );

    if (!res.ok) return res;

    EventService.emit({
      eventType: 'product.review.requested',
      requestId: res.request.requestId,
      taskId: res.request.taskId,
      workflowId: res.request.workflowId,
      runId: res.request.runId,
      revision: res.request.revision,
      actor: res.request.source.system,
      actorType: 'agent',
      fromStatus: current.status,
      toStatus: 'product_review',
      summary: `Deliverable "${deliverable.title}" awaiting Gate G3 Product Review.`,
    });

    return { ok: true, request: res.request };
  }

  cancel(requestId: string, reason = 'Cancelled by caller', actor = 'workspace-owner') {
    const current = this.requests.find((r) => r.requestId === requestId);
    if (!current) {
      return { ok: false as const, error: `Request "${requestId}" not found.` };
    }
    const res = this.applyInternalTransition(
      requestId,
      'cancelled',
      {},
      `[${new Date().toISOString().slice(11, 19)}] Cancelled by ${actor}: ${reason}`,
    );
    if (!res.ok) return res;

    EventService.emit({
      eventType: 'approval.request.revoked',
      requestId: current.requestId,
      taskId: current.taskId,
      revision: current.revision,
      actor,
      actorType: actor === 'workspace-owner' ? 'human' : 'agent',
      fromStatus: current.status,
      toStatus: 'cancelled',
      summary: `Request ${current.requestId} cancelled: ${reason}`,
    });

    return res;
  }

  toggleActionSelection(requestId: string, actionId: string, selected: boolean) {
    const current = this.requests.find((r) => r.requestId === requestId);
    if (!current) return;
    const nextActions = current.proposedActions.map((a) =>
      a.actionId === actionId ? { ...a, selected } : a,
    );
    this.requests = this.requests.map((r) =>
      r.requestId === requestId ? { ...r, proposedActions: nextActions } : r,
    );
    this.notify();
  }

  recordDecision(decision: ApprovalDecision) {
    const list = this.decisions[decision.requestId] ?? [];
    this.decisions[decision.requestId] = [decision, ...list];
    this.notify();
  }

  getDecisions(requestId: string): ApprovalDecision[] {
    return this.decisions[requestId] ?? [];
  }

  getLatestDecision(requestId: string): ApprovalDecision | null {
    return (this.decisions[requestId] ?? [])[0] ?? null;
  }

  // Queue & Operations controls
  moveQueueItem(requestId: string, direction: 'up' | 'down') {
    const queued = this.requests
      .filter((r) => r.status === 'queued')
      .sort((a, b) => (a.queuePosition ?? 999) - (b.queuePosition ?? 999));
    const idx = queued.findIndex((r) => r.requestId === requestId);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= queued.length) return;
    const swapped = [...queued];
    const [item] = swapped.splice(idx, 1);
    swapped.splice(targetIdx, 0, item);

    const posMap = new Map(swapped.map((r, i) => [r.requestId, i + 1]));
    this.requests = this.requests.map((r) =>
      posMap.has(r.requestId) ? { ...r, queuePosition: posMap.get(r.requestId)! } : r,
    );
    this.notify();
  }

  toggleQueuePause(requestId: string) {
    this.requests = this.requests.map((r) =>
      r.requestId === requestId ? { ...r, queuePaused: !r.queuePaused } : r,
    );
    this.notify();
  }

  startQueuedRequest(requestId: string) {
    if (this.settings.masterExecutionPaused) {
      return { ok: false as const, error: 'Master execution pause is active. Resume global execution first.' };
    }
    const current = this.getById(requestId);
    if (!current) return { ok: false as const, error: 'Request not found.' };
    const res = this.applyInternalTransition(
      requestId,
      'running',
      {
        queuePosition: null,
        queuePaused: false,
        runId: current.runId || `RUN-${Date.now().toString().slice(-4)}`,
      },
      `[${new Date().toISOString().slice(11, 19)}] Dispatched from Execution Queue -> RUNNING.`,
    );
    if (res.ok) {
      EventService.emit({
        eventType: 'execution.started',
        requestId: res.request.requestId,
        taskId: res.request.taskId,
        runId: res.request.runId,
        revision: res.request.revision,
        actor: 'Execution Queue',
        actorType: 'system',
        fromStatus: current.status,
        toStatus: 'running',
        summary: `Queued request ${res.request.requestId} started execution.`,
      });
    }
    return res;
  }

  completeOperation(requestId: string, sendToProductReview = true) {
    const current = this.getById(requestId);
    if (!current) return { ok: false as const, error: 'Request not found.' };
    const actualCostUsd = Number((current.estimatedCost.amount * 0.91).toFixed(2));
    if (sendToProductReview) {
      return this.submitProduct(
        requestId,
        {
          id: `DELIV-${current.requestId.replace('REQ-', '')}`,
          title: `${current.title} — Deliverable`,
          artifactType: 'Operation Output',
          summary: `Completed execution for ${current.title} within authorized constraints.`,
          files: current.affectedResources.length > 0 ? current.affectedResources : [`outputs/${current.requestId.toLowerCase()}.md`],
          previewContent: `Expected output fulfilled: ${current.expectedOutput}`,
          createdAt: new Date().toISOString(),
        },
        actualCostUsd,
      );
    }
    const res = this.applyInternalTransition(
      requestId,
      'completed',
      { actualCost: { amount: actualCostUsd, currency: current.estimatedCost.currency } },
      `[${new Date().toISOString().slice(11, 19)}] Operation marked COMPLETED ($${actualCostUsd.toFixed(2)} actual).`,
    );
    if (res.ok) {
      EventService.emit({
        eventType: 'execution.completed',
        requestId: res.request.requestId,
        taskId: res.request.taskId,
        runId: res.request.runId,
        revision: res.request.revision,
        actor: res.request.source.system,
        actorType: 'agent',
        fromStatus: current.status,
        toStatus: 'completed',
        summary: `Operation ${res.request.requestId} completed.`,
      });
    }
    return res;
  }

  failOperation(requestId: string, reason = 'Simulated execution timeout') {
    const current = this.getById(requestId);
    if (!current) return { ok: false as const, error: 'Request not found.' };
    const res = this.applyInternalTransition(
      requestId,
      'failed',
      {},
      `[${new Date().toISOString().slice(11, 19)}] FAILED: ${reason}`,
    );
    if (res.ok) {
      EventService.emit({
        eventType: 'execution.failed',
        requestId: res.request.requestId,
        taskId: res.request.taskId,
        runId: res.request.runId,
        revision: res.request.revision,
        actor: res.request.source.system,
        actorType: 'system',
        fromStatus: current.status,
        toStatus: 'failed',
        summary: `Operation ${res.request.requestId} failed: ${reason}`,
      });
    }
    return res;
  }

  archiveDeliverable(requestId: string) {
    const current = this.getById(requestId);
    if (!current?.deliverable) return;
    this.requests = this.requests.map((r) =>
      r.requestId === requestId && r.deliverable
        ? { ...r, deliverable: { ...r.deliverable, archived: true } }
        : r,
    );
    this.notify();
  }

  getMetrics() {
    this.checkExpirations(false);
    const list = this.requests;
    const pending = list.filter((r) => ['pending_approval', 'in_review', 'proposed'].includes(r.status)).length;
    const approved = list.filter((r) => r.status === 'approved').length;
    const rejected = list.filter((r) => r.status === 'rejected').length;
    const queued = list.filter((r) => ['queued', 'scheduled'].includes(r.status)).length;
    const active = list.filter((r) => ['running', 'verifying'].includes(r.status)).length;
    const waiting = list.filter((r) => r.status === 'waiting').length;
    const completed = list.filter((r) => r.status === 'completed').length;
    const failed = list.filter((r) => r.status === 'failed').length;
    const productReview = list.filter((r) => r.status === 'product_review').length;

    const authorizedApiCost = list
      .filter((r) =>
        ['approved', 'scheduled', 'queued', 'running', 'waiting', 'verifying', 'product_review', 'completed'].includes(
          r.status,
        ),
      )
      .reduce((acc, r) => acc + r.estimatedCost.amount, 0);

    const actualReportedCost = list.reduce(
      (acc, r) => acc + (r.actualCost?.amount ?? 0),
      0,
    );

    return {
      total: list.length,
      pending,
      approved,
      rejected,
      queued,
      active,
      waiting,
      completed,
      failed,
      productReview,
      authorizedApiCost,
      actualReportedCost,
      inboxCount: pending + waiting,
    };
  }

  resetAll() {
    this.requests = this.cloneSeed();
    this.decisions = {};
    this.settings = { ...DEFAULT_SETTINGS };
    EventService.reset();
    PermissionService.reset();
    this.notify();
  }
}

export const RequestService = new RequestServiceClass();
