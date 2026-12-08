import type { ApprovalDecision } from '@/schemas/ApprovalDecision';
import type { ApprovalGate, ApprovalRequest, ApprovalStatus } from '@/schemas/ApprovalRequest';
import type {
  AdapterHealthResult,
  ApprovalAdapter,
  ExecutionDispatchResult,
} from './ApprovalAdapter';

export interface SlateAdapterConfig {
  baseUrl: string;
  transport: 'rest' | 'websocket' | 'sse' | 'local_adapter' | 'event_bus' | 'webhook' | 'json';
  apiKeyHeader?: string;
}

/**
 * Live adapter connecting Workspace Approvals to an external Slate Host server
 * (default http://localhost:3002).
 *
 * Security & honesty invariants (§15, §19):
 * - NEVER claims connected unless a live health probe succeeds.
 * - NEVER silently falls back to simulation data if Live requests fail.
 */
export class SlateAdapter implements ApprovalAdapter {
  readonly mode = 'live' as const;
  private config: SlateAdapterConfig;

  constructor(config: SlateAdapterConfig) {
    this.config = config;
  }

  updateConfig(config: Partial<SlateAdapterConfig>) {
    this.config = { ...this.config, ...config };
  }

  getConfig(): SlateAdapterConfig {
    return { ...this.config };
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.config.apiKeyHeader) {
      headers['Authorization'] = `Bearer ${this.config.apiKeyHeader}`;
    }
    return headers;
  }

  async checkHealth(): Promise<AdapterHealthResult> {
    const started = performance.now();
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/api/health`;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(url, {
        method: 'GET',
        headers: this.buildHeaders(),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const latencyMs = Math.round(performance.now() - started);
      if (!res.ok) {
        return {
          connected: false,
          mode: 'live',
          endpoint: url,
          latencyMs,
          error: `Host responded with HTTP ${res.status} (${res.statusText || 'Error'}).`,
          checkedAt: new Date().toISOString(),
        };
      }
      return {
        connected: true,
        mode: 'live',
        endpoint: url,
        latencyMs,
        checkedAt: new Date().toISOString(),
      };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.name === 'AbortError'
            ? `Connection timed out after 2500ms (${url})`
            : err.message
          : 'Network error contacting Slate Host';
      return {
        connected: false,
        mode: 'live',
        endpoint: url,
        error: `Live connection failed: ${message}. Live execution remains disabled (no silent simulation fallback).`,
        checkedAt: new Date().toISOString(),
      };
    }
  }

  async dispatchDecision(
    request: ApprovalRequest,
    decision: ApprovalDecision,
  ): Promise<ExecutionDispatchResult> {
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/api/approvals/${encodeURIComponent(request.requestId)}/decision`;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(url, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(decision),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return {
          ok: false,
          status: request.status,
          logs: [`Live server error HTTP ${res.status}: ${text || res.statusText}`],
          error: `Slate Host rejected decision (HTTP ${res.status}): ${text || res.statusText}`,
        };
      }
      const data = (await res.json()) as {
        status?: ApprovalStatus;
        approvalGate?: ApprovalGate;
        logs?: string[];
      };
      return {
        ok: true,
        status: data.status ?? request.status,
        approvalGate: data.approvalGate ?? request.approvalGate,
        logs: data.logs ?? [`Decision transmitted to Slate Host at ${url}`],
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Slate Host';
      return {
        ok: false,
        status: request.status,
        logs: [`Live dispatch aborted: ${msg}`],
        error: `Live connection unavailable at ${url}: ${msg}. Cannot execute in Live mode without verified host connectivity.`,
      };
    }
  }

  async resumeExecution(
    request: ApprovalRequest,
    decision: ApprovalDecision,
  ): Promise<ExecutionDispatchResult> {
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/api/approvals/${encodeURIComponent(request.requestId)}/resume`;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(url, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify({
          requestId: request.requestId,
          resumeRef: request.resumeRef,
          decision,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) {
        return {
          ok: false,
          status: request.status,
          logs: [`Live resume failed: HTTP ${res.status}`],
          error: `Slate Host resume failed (HTTP ${res.status}).`,
        };
      }
      const data = (await res.json()) as { status?: ApprovalStatus; logs?: string[] };
      return {
        ok: true,
        status: data.status ?? 'running',
        logs: data.logs ?? [`Resumed live execution on Slate Host.`],
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Slate Host';
      return {
        ok: false,
        status: request.status,
        logs: [`Live resume aborted: ${msg}`],
        error: `Live connection unavailable at ${url}: ${msg}`,
      };
    }
  }

  async cancelExecution(
    request: ApprovalRequest,
    reason: string,
  ): Promise<{ ok: boolean; error?: string }> {
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/api/approvals/${encodeURIComponent(request.requestId)}/cancel`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) {
        return { ok: false, error: `HTTP ${res.status}` };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to reach Slate Host',
      };
    }
  }

  async pollStatus(
    request: ApprovalRequest,
  ): Promise<{ status: ApprovalStatus; gate: ApprovalGate; error?: string }> {
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/api/approvals/${encodeURIComponent(request.requestId)}`;
    try {
      const res = await fetch(url, { headers: this.buildHeaders() });
      if (!res.ok) {
        return { status: request.status, gate: request.approvalGate, error: `HTTP ${res.status}` };
      }
      const data = (await res.json()) as { status?: ApprovalStatus; approvalGate?: ApprovalGate };
      return {
        status: data.status ?? request.status,
        gate: data.approvalGate ?? request.approvalGate,
      };
    } catch (err) {
      return {
        status: request.status,
        gate: request.approvalGate,
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  }
}
