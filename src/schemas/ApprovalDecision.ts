import { z } from 'zod';

export const CONFIRMATION_CONTROLS = [
  'approve',
  'approve_and_run',
  'approve_and_schedule',
  'approve_and_queue',
  'approve_selected',
  'reject',
  'modify',
  'request_changes',
  'request_info',
  'defer',
  'select_option',
  'provide_answer',
  'revoke',
  'dry_run',
] as const;

export type ConfirmationControl = (typeof CONFIRMATION_CONTROLS)[number];

export const DECISION_VALUES = [
  'approved',
  'approved_selected',
  'rejected',
  'changes_requested',
  'info_requested',
  'deferred',
  'option_selected',
  'answer_provided',
  'revoked',
  'dry_run',
] as const;

export type DecisionValue = (typeof DECISION_VALUES)[number];

export const EXECUTION_MODES = [
  'authorize_only',
  'run_now',
  'schedule',
  'queue',
  'wait_revision',
  'none',
] as const;

export type ExecutionMode = (typeof EXECUTION_MODES)[number];

export const approvalDecisionSchema = z.object({
  requestId: z.string().min(1),
  taskId: z.string().min(1),
  workflowId: z.string().nullable().default(null),
  runId: z.string().nullable().default(null),
  actionId: z.string().nullable().default(null),
  revision: z.number().int().min(1),
  decision: z.enum(DECISION_VALUES),
  control: z.enum(CONFIRMATION_CONTROLS),
  approvedBy: z.string().min(1),
  deciderType: z.literal('human').default('human'),
  approvedActions: z.array(z.string()).default([]),
  excludedActions: z.array(z.string()).default([]),
  additionalInstructions: z.string().default(''),
  explanation: z.string().default(''),
  selectedOptionId: z.string().nullable().optional(),
  answerText: z.string().nullable().optional(),
  scheduledFor: z.string().nullable().optional(),
  executionMode: z.enum(EXECUTION_MODES),
  constraints: z
    .object({
      maximumCost: z.number().min(0).default(0),
      externalPublishingAllowed: z.boolean().default(false),
      requireG2ForSensitiveActions: z.boolean().default(true),
    })
    .default({
      maximumCost: 0,
      externalPublishingAllowed: false,
      requireG2ForSensitiveActions: true,
    }),
  decidedAt: z.string().nullable(),
});

export type ApprovalDecision = z.infer<typeof approvalDecisionSchema>;

export function validateApprovalDecision(input: unknown):
  | { valid: true; data: ApprovalDecision }
  | { valid: false; errors: string[] } {
  const parsed = approvalDecisionSchema.safeParse(input);
  if (parsed.success) {
    return { valid: true, data: parsed.data };
  }
  return {
    valid: false,
    errors: parsed.error.errors.map(
      (e) => `${e.path.join('.') || 'root'}: ${e.message}`,
    ),
  };
}
