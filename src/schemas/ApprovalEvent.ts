import { z } from 'zod';
import { APPROVAL_STATUSES } from './ApprovalRequest';

export const APPROVAL_EVENT_TYPES = [
  'approval.request.created',
  'approval.request.updated',
  'approval.request.pending',
  'approval.request.approved',
  'approval.request.rejected',
  'approval.request.deferred',
  'approval.request.expired',
  'approval.request.revoked',
  'approval.changes.requested',
  'approval.information.provided',
  'execution.requested',
  'execution.started',
  'execution.waiting',
  'execution.resumed',
  'execution.completed',
  'execution.failed',
  'product.review.requested',
  'product.approved',
  'product.rejected',
] as const;

export type ApprovalEventType = (typeof APPROVAL_EVENT_TYPES)[number];

export const approvalEventSchema = z.object({
  eventId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  eventType: z.enum(APPROVAL_EVENT_TYPES),
  timestamp: z.string().min(1),
  requestId: z.string().min(1),
  taskId: z.string().min(1),
  workflowId: z.string().nullable().default(null),
  runId: z.string().nullable().default(null),
  actionId: z.string().nullable().default(null),
  revision: z.number().int().min(1).default(1),
  actor: z.string().min(1),
  actorType: z.enum(['human', 'agent', 'system']),
  fromStatus: z.enum(APPROVAL_STATUSES).optional(),
  toStatus: z.enum(APPROVAL_STATUSES).optional(),
  summary: z.string().min(1),
  payload: z.record(z.unknown()).default({}),
});

export type ApprovalEvent = z.infer<typeof approvalEventSchema>;
