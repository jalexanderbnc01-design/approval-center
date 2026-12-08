import type { AdapterHealthResult, OperatingMode } from '@/adapters/ApprovalAdapter';
import capabilityRegistry from '@/capabilities/approval-capabilities.json';
import { safeStorage } from '@/lib/storage';
import { REGISTERED_AGENT_SYSTEMS, type AgentSystemInfo } from '@/lib/workspaceSeed';
import type { ApprovalRequest } from '@/schemas/ApprovalRequest';
import { ApprovalService, liveSlateAdapter } from './ApprovalService';
import { EventService } from './EventService';
import { PermissionService } from './PermissionService';
import { RequestService } from './RequestService';

const INTEGRATION_CONFIG_KEY = 'slate_wa_integration_config_v2';

export type TransportType =
  | 'rest'
  | 'websocket'
  | 'sse'
  | 'local_adapter'
  | 'event_bus'
  | 'webhook'
  | 'json';

export interface IntegrationConfig {
  baseUrl: string;
  transport: TransportType;
  webhookUrl: string;
  autoPollEnabled: boolean;
  pollIntervalMs: number;
  apiKeyConfigured: boolean;
  lastHealth: AdapterHealthResult | null;
}

const DEFAULT_CONFIG: IntegrationConfig = {
  baseUrl: 'http://localhost:3002',
  transport: 'rest',
  webhookUrl: '',
  autoPollEnabled: false,
  pollIntervalMs: 5000,
  apiKeyConfigured: false,
  lastHealth: null,
};

export interface ApiResponse {
  status: number;
  ok: boolean;
  body: Record<string, unknown>;
  timestamp: string;
}

export interface CapabilityCallContext {
  actor: string;
  actorType: 'human' | 'ai' | 'system' | 'workflow';
}

class IntegrationServiceClass {
  private config: IntegrationConfig = { ...DEFAULT_CONFIG };
  private subscribers = new Set<() => void>();

  constructor() {
    this.load();
  }

  private load() {
    const raw = safeStorage.getItem(INTEGRATION_CONFIG_KEY);
    if (raw) {
      try {
        this.config = { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
      } catch {
        this.config = { ...DEFAULT_CONFIG };
      }
    }
    liveSlateAdapter.updateConfig({
      baseUrl: this.config.baseUrl,
      transport: this.config.transport,
    });
  }

  private persist() {
    safeStorage.setItem(INTEGRATION_CONFIG_KEY, JSON.stringify(this.config));
    this.subscribers.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore subscriber error
      }
    });
  }

  subscribe(fn: () => void): () => void {
    this.subscribers.add(fn);
    return () => {
      this.subscribers.delete(fn);
    };
  }

  getConfig(): IntegrationConfig {
    return { ...this.config };
  }

  updateConfig(patch: Partial<IntegrationConfig>, transientToken?: string) {
    this.config = { ...this.config, ...patch };
    liveSlateAdapter.updateConfig({
      baseUrl: this.config.baseUrl,
      transport: this.config.transport,
      ...(transientToken !== undefined ? { apiKeyHeader: transientToken } : {}),
    });
    if (transientToken !== undefined) {
      this.config.apiKeyConfigured = transientToken.trim().length > 0;
    }
    this.persist();
  }

  async testConnection(modeOverride?: OperatingMode): Promise<AdapterHealthResult> {
    const mode = modeOverride ?? RequestService.getMode();
    if (mode === 'live') {
      const health = await liveSlateAdapter.checkHealth();
      this.config.lastHealth = health;
      this.persist();
      return health;
    }
    const health: AdapterHealthResult = {
      connected: true,
      mode,
      endpoint: `local://${mode}-runtime`,
      latencyMs: 1,
      checkedAt: new Date().toISOString(),
    };
    this.config.lastHealth = health;
    this.persist();
    return health;
  }

  getCapabilities() {
    return capabilityRegistry.capabilities;
  }

  getAgentSystems(): Array<
    AgentSystemInfo & {
      totalRequests: number;
      pendingRequests: number;
      waitingRequests: number;
    }
  > {
    const all = RequestService.list();
    const isLiveConnected =
      RequestService.getMode() === 'live' && Boolean(this.config.lastHealth?.connected);

    return REGISTERED_AGENT_SYSTEMS.map((sys) => {
      const matching = all.filter((r) => r.source.system === sys.name);
      return {
        ...sys,
        connectionStatus:
          sys.name === 'Manual User'
            ? 'local_ui'
            : sys.name === 'Slate Host' && isLiveConnected
              ? 'connected'
              : sys.connectionStatus,
        totalRequests: matching.length,
        pendingRequests: matching.filter((r) =>
          ['pending_approval', 'in_review', 'product_review'].includes(r.status),
        ).length,
        waitingRequests: matching.filter((r) => r.status === 'waiting').length,
      };
    });
  }

  /**
   * Executes one of the 9 callable `approval.*` capabilities defined in `approval-capabilities.json`.
   */
  async invokeCapability(
    capabilityId: string,
    payload: Record<string, unknown>,
    ctx: CapabilityCallContext = { actor: 'Slate AI', actorType: 'ai' },
  ): Promise<ApiResponse> {
    const ts = new Date().toISOString();
    switch (capabilityId) {
      case 'approval.create': {
        const res = RequestService.create(payload);
        if (!res.ok) {
          return {
            status: res.code === 'DUPLICATE_REQUEST' ? 409 : 400,
            ok: false,
            body: { code: res.code, errors: res.errors },
            timestamp: ts,
          };
        }
        return {
          status: res.duplicate ? 200 : 201,
          ok: true,
          body: {
            requestId: res.request.requestId,
            taskId: res.request.taskId,
            status: res.request.status,
            revision: res.request.revision,
            duplicate: res.duplicate,
            createdAt: res.request.createdAt,
            request: res.request,
          },
          timestamp: ts,
        };
      }

      case 'approval.status': {
        const requestId = String(payload.requestId || '');
        const req = RequestService.getById(requestId);
        if (!req) {
          return { status: 404, ok: false, body: { code: 'REQUEST_NOT_FOUND', error: `Unknown request ${requestId}` }, timestamp: ts };
        }
        return {
          status: 200,
          ok: true,
          body: {
            requestId: req.requestId,
            taskId: req.taskId,
            status: req.status,
            approvalGate: req.approvalGate,
            revision: req.revision,
            decision: RequestService.getLatestDecision(req.requestId),
          },
          timestamp: ts,
        };
      }

      case 'approval.wait': {
        const requestId = String(payload.requestId || '');
        const runId = String(payload.runId || `RUN-${Date.now().toString().slice(-4)}`);
        const actionId = payload.actionId ? String(payload.actionId) : null;
        const waitRes = RequestService.waitAtGate(
          requestId,
          runId,
          actionId,
          typeof payload.waitingPrompt === 'string' ? payload.waitingPrompt : undefined,
        );
        if (!waitRes.ok) {
          return { status: 400, ok: false, body: { code: 'INVALID_STATE_TRANSITION', error: waitRes.error }, timestamp: ts };
        }
        return {
          status: 200,
          ok: true,
          body: {
            requestId: waitRes.request.requestId,
            resumeRef: waitRes.resumeRef,
            status: waitRes.request.status,
            approvalGate: waitRes.request.approvalGate,
          },
          timestamp: ts,
        };
      }

      case 'approval.update': {
        const requestId = String(payload.requestId || '');
        const patch = (payload.patch as Partial<ApprovalRequest>) ?? {};
        const reason = typeof payload.revisionReason === 'string' ? payload.revisionReason : undefined;
        const upd = RequestService.update(requestId, patch, ctx.actor, reason);
        if (!upd.ok) {
          return { status: 400, ok: false, body: { code: 'VALIDATION_ERROR', error: upd.error }, timestamp: ts };
        }
        return {
          status: 200,
          ok: true,
          body: {
            requestId: upd.request.requestId,
            revision: upd.request.revision,
            status: upd.request.status,
            requiredRenewedApproval: upd.requiredRenewedApproval,
          },
          timestamp: ts,
        };
      }

      case 'approval.cancel': {
        const requestId = String(payload.requestId || '');
        const reason = typeof payload.reason === 'string' ? payload.reason : 'Cancelled by originating agent';
        const cxl = RequestService.cancel(requestId, reason, ctx.actor);
        if (!cxl.ok) {
          return { status: 400, ok: false, body: { code: 'INVALID_STATE_TRANSITION', error: cxl.error }, timestamp: ts };
        }
        return {
          status: 200,
          ok: true,
          body: { requestId: cxl.request.requestId, status: cxl.request.status },
          timestamp: ts,
        };
      }

      case 'approval.list': {
        const items = RequestService.list({
          status: payload.status as ApprovalRequest['status'] | undefined,
          sourceSystem: typeof payload.sourceSystem === 'string' ? payload.sourceSystem : undefined,
          approvalGate: payload.approvalGate as ApprovalRequest['approvalGate'] | undefined,
          taskId: typeof payload.taskId === 'string' ? payload.taskId : undefined,
        });
        return { status: 200, ok: true, body: { items, total: items.length }, timestamp: ts };
      }

      case 'approval.permissions': {
        const agent = typeof payload.agentSystem === 'string' ? payload.agentSystem : 'Slate AI';
        const cap = typeof payload.capability === 'string' ? payload.capability : 'task_confirmation';
        const est = typeof payload.estimatedCostUsd === 'number' ? payload.estimatedCostUsd : 0;
        const synthetic: ApprovalRequest = {
          schemaVersion: 1,
          requestId: 'PREFLIGHT',
          taskId: 'PREFLIGHT',
          workflowId: null,
          runId: null,
          actionId: null,
          revision: 1,
          source: { system: agent, agentId: agent.toLowerCase(), type: 'ai' },
          title: 'Preflight Permission Check',
          description: 'Policy evaluation',
          requestType: 'task_confirmation',
          approvalGate: 'G1',
          category: 'Preflight',
          priority: 'low',
          risk: 'low',
          estimatedCost: { amount: est, currency: 'USD' },
          estimatedMinutes: 1,
          proposedActions: [{ actionId: 'A1', capability: cap, description: cap, required: true, selected: true }],
          requiredTools: [],
          requiredPermissions: [],
          affectedResources: [],
          dependencies: [],
          expectedOutput: 'Policy check',
          attachments: [],
          status: 'pending_approval',
          createdAt: ts,
          expiresAt: null,
          metadata: {},
        };
        const evalRes = PermissionService.evaluateRequest(
          synthetic,
          RequestService.getSettings().globalCostLimitUsd,
        );
        return {
          status: 200,
          ok: true,
          body: {
            effectiveLevel: evalRes.effectiveLevel,
            allowed: evalRes.allowed,
            requiresHumanApproval: evalRes.requiresHumanApproval,
            reasons: evalRes.reasons,
            matchingRules: evalRes.matchingRules,
          },
          timestamp: ts,
        };
      }

      case 'approval.submit_product': {
        const requestId = String(payload.requestId || '');
        const deliverable = payload.deliverable as ApprovalRequest['deliverable'];
        const actualCostUsd = typeof payload.actualCostUsd === 'number' ? payload.actualCostUsd : undefined;
        if (!deliverable) {
          return { status: 400, ok: false, body: { code: 'VALIDATION_ERROR', error: 'deliverable object is required.' }, timestamp: ts };
        }
        const sub = RequestService.submitProduct(requestId, deliverable, actualCostUsd);
        if (!sub.ok) {
          return { status: 400, ok: false, body: { code: 'APPROVAL_REQUIRED_BEFORE_PRODUCT', error: sub.error }, timestamp: ts };
        }
        return {
          status: 200,
          ok: true,
          body: { requestId: sub.request.requestId, status: sub.request.status, deliverable: sub.request.deliverable },
          timestamp: ts,
        };
      }

      case 'approval.request_information': {
        const res = RequestService.create({
          schemaVersion: 1,
          taskId: String(payload.taskId || `TASK-${Date.now().toString().slice(-4)}`),
          source: (payload.source as ApprovalRequest['source']) ?? {
            system: ctx.actor,
            agentId: 'agent-info-requester',
            type: 'ai',
          },
          title: String(payload.title || 'Clarification requested by agent'),
          description: String(payload.questionPrompt || 'Agent requires additional information.'),
          requestType: Array.isArray(payload.options) && payload.options.length > 0 ? 'option_selection' : 'information_request',
          approvalGate: 'G1',
          category: 'Information',
          priority: 'medium',
          risk: 'low',
          estimatedCost: { amount: 0, currency: 'USD' },
          estimatedMinutes: 2,
          proposedActions: [{ actionId: 'ACT-INFO', capability: 'info.provide', description: 'Respond to agent prompt', required: true, selected: true }],
          expectedOutput: 'Human answer or option selection',
          questionPrompt: String(payload.questionPrompt || ''),
          options: Array.isArray(payload.options) ? (payload.options as ApprovalRequest['options']) : undefined,
        });
        if (!res.ok) {
          return { status: 400, ok: false, body: { code: res.code, errors: res.errors }, timestamp: ts };
        }
        return {
          status: 201,
          ok: true,
          body: { requestId: res.request.requestId, status: res.request.status },
          timestamp: ts,
        };
      }

      default:
        return {
          status: 404,
          ok: false,
          body: { code: 'UNKNOWN_CAPABILITY', error: `Capability "${capabilityId}" is not registered.` },
          timestamp: ts,
        };
    }
  }

  /**
   * Dispatches REST-contract paths (§12) against the active Workspace Approvals core.
   */
  async handleApiRequest(
    method: 'GET' | 'POST',
    path: string,
    body?: Record<string, unknown>,
    ctx: CapabilityCallContext = { actor: 'Slate AI', actorType: 'ai' },
  ): Promise<ApiResponse> {
    const cleanPath = path.split('?')[0].replace(/\/$/, '');
    const ts = new Date().toISOString();

    if (method === 'POST' && cleanPath === '/api/approvals/request') {
      return this.invokeCapability('approval.create', body ?? {}, ctx);
    }
    if (method === 'GET' && cleanPath === '/api/approvals') {
      return this.invokeCapability('approval.list', body ?? {}, ctx);
    }
    if (method === 'GET' && cleanPath === '/api/capabilities') {
      return { status: 200, ok: true, body: { capabilities: this.getCapabilities() }, timestamp: ts };
    }
    if (method === 'GET' && cleanPath === '/api/permissions') {
      return {
        status: 200,
        ok: true,
        body: { rules: PermissionService.listRules(), presets: PermissionService.getPresets() },
        timestamp: ts,
      };
    }

    const matchById = /^\/api\/approvals\/([^/]+)(?:\/([^/]+))?$/.exec(cleanPath);
    if (matchById) {
      const requestId = decodeURIComponent(matchById[1]);
      const action = matchById[2];

      if (method === 'GET' && !action) {
        const req = RequestService.getById(requestId);
        if (!req) {
          return { status: 404, ok: false, body: { code: 'REQUEST_NOT_FOUND' }, timestamp: ts };
        }
        return {
          status: 200,
          ok: true,
          body: { request: req, decision: RequestService.getLatestDecision(requestId) },
          timestamp: ts,
        };
      }
      if (method === 'GET' && action === 'events') {
        return {
          status: 200,
          ok: true,
          body: { events: EventService.list({ requestId }) },
          timestamp: ts,
        };
      }
      if (method === 'POST' && action === 'decision') {
        const res = await ApprovalService.executeControl({
          requestId,
          control: (body?.control as 'approve' | 'reject') ?? 'approve',
          actor: ctx.actor,
          actorType: ctx.actorType,
          additionalInstructions: typeof body?.additionalInstructions === 'string' ? body.additionalInstructions : undefined,
          explanation: typeof body?.explanation === 'string' ? body.explanation : undefined,
        });
        if (!res.ok) {
          return {
            status: res.code === 'FORBIDDEN_ACTOR' ? 403 : 400,
            ok: false,
            body: { code: res.code, error: res.error },
            timestamp: ts,
          };
        }
        return { status: 200, ok: true, body: { decision: res.decision, status: res.request.status }, timestamp: ts };
      }
      if (method === 'POST' && action === 'update') {
        return this.invokeCapability('approval.update', { requestId, ...(body ?? {}) }, ctx);
      }
      if (method === 'POST' && action === 'cancel') {
        return this.invokeCapability('approval.cancel', { requestId, ...(body ?? {}) }, ctx);
      }
      if (method === 'POST' && action === 'wait') {
        return this.invokeCapability('approval.wait', { requestId, ...(body ?? {}) }, ctx);
      }
      if (method === 'POST' && action === 'resume') {
        const req = RequestService.getById(requestId);
        const decision = RequestService.getLatestDecision(requestId);
        if (!req || !decision) {
          return {
            status: 400,
            ok: false,
            body: { code: 'APPROVAL_REQUIRED', error: 'Cannot resume without an approved human decision.' },
            timestamp: ts,
          };
        }
        const res = await ApprovalService.executeControl({
          requestId,
          control: 'approve_and_run',
          actor: decision.approvedBy,
          actorType: 'human',
        });
        if (!res.ok) {
          return { status: 400, ok: false, body: { code: res.code, error: res.error }, timestamp: ts };
        }
        return { status: 200, ok: true, body: { requestId, status: res.request.status, request: res.request }, timestamp: ts };
      }
      if (method === 'POST' && action === 'product') {
        return this.invokeCapability('approval.submit_product', { requestId, ...(body ?? {}) }, ctx);
      }
    }

    return {
      status: 404,
      ok: false,
      body: { code: 'ROUTE_NOT_FOUND', error: `No handler for ${method} ${path}` },
      timestamp: ts,
    };
  }
}

export const IntegrationService = new IntegrationServiceClass();
