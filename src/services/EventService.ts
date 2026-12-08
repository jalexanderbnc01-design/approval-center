import { safeStorage } from '@/lib/storage';
import { ApprovalEvent, ApprovalEventType, approvalEventSchema } from '@/schemas/ApprovalEvent';
import { ApprovalStatus } from '@/schemas/ApprovalRequest';

const EVENTS_STORAGE_KEY = 'slate_wa_events_v2';

type EventSubscriber = (event: ApprovalEvent) => void;

class EventServiceClass {
  private events: ApprovalEvent[] = [];
  private seenKeys = new Set<string>();
  private subscribers = new Set<EventSubscriber>();

  constructor() {
    this.load();
  }

  private load() {
    const raw = safeStorage.getItem(EVENTS_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as ApprovalEvent[];
        if (Array.isArray(parsed)) {
          this.events = parsed;
          this.seenKeys = new Set(parsed.map((e) => e.idempotencyKey));
          return;
        }
      } catch {
        // Fallback to seed event
      }
    }
    this.events = [];
    this.seenKeys.clear();
  }

  private persist() {
    safeStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(this.events.slice(0, 500)));
  }

  subscribe(fn: EventSubscriber): () => void {
    this.subscribers.add(fn);
    return () => {
      this.subscribers.delete(fn);
    };
  }

  emit(params: {
    eventType: ApprovalEventType;
    requestId: string;
    taskId: string;
    workflowId?: string | null;
    runId?: string | null;
    actionId?: string | null;
    revision?: number;
    actor: string;
    actorType: 'human' | 'agent' | 'system';
    fromStatus?: ApprovalStatus;
    toStatus?: ApprovalStatus;
    summary: string;
    payload?: Record<string, unknown>;
    idempotencyKey?: string;
  }): { event: ApprovalEvent; duplicate: boolean } {
    const key =
      params.idempotencyKey ||
      `${params.eventType}:${params.requestId}:${params.revision ?? 1}:${params.toStatus ?? ''}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`;

    if (this.seenKeys.has(key)) {
      const existing = this.events.find((e) => e.idempotencyKey === key)!;
      return { event: existing, duplicate: true };
    }

    const event: ApprovalEvent = approvalEventSchema.parse({
      eventId: `EVT-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      idempotencyKey: key,
      eventType: params.eventType,
      timestamp: new Date().toISOString(),
      requestId: params.requestId,
      taskId: params.taskId,
      workflowId: params.workflowId ?? null,
      runId: params.runId ?? null,
      actionId: params.actionId ?? null,
      revision: params.revision ?? 1,
      actor: params.actor,
      actorType: params.actorType,
      fromStatus: params.fromStatus,
      toStatus: params.toStatus,
      summary: params.summary,
      payload: params.payload ?? {},
    });

    this.seenKeys.add(key);
    this.events = [event, ...this.events].slice(0, 500);
    this.persist();

    this.subscribers.forEach((fn) => {
      try {
        fn(event);
      } catch {
        // Ignore subscriber errors
      }
    });

    return { event, duplicate: false };
  }

  list(filter?: { requestId?: string; eventType?: ApprovalEventType }): ApprovalEvent[] {
    return this.events.filter((e) => {
      if (filter?.requestId && e.requestId !== filter.requestId) return false;
      if (filter?.eventType && e.eventType !== filter.eventType) return false;
      return true;
    });
  }

  reset() {
    this.events = [];
    this.seenKeys.clear();
    safeStorage.removeItem(EVENTS_STORAGE_KEY);
  }
}

export const EventService = new EventServiceClass();
