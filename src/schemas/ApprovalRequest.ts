import { z } from 'zod';

export const REQUEST_TYPES = [
  'task_confirmation',
  'execution_plan_confirmation',
  'workflow_confirmation',
  'action_authorization',
  'file_modification',
  'code_execution',
  'terminal_command',
  'api_expenditure',
  'email_message_sending',
  'calendar_modification',
  'automation_activation',
  'information_request',
  'option_selection',
  'permission_request',
  'product_review',
  'system_modification',
] as const;

export type RequestType = (typeof REQUEST_TYPES)[number];

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  task_confirmation: 'Task Confirmation',
  execution_plan_confirmation: 'Execution Plan Confirmation',
  workflow_confirmation: 'Workflow Confirmation',
  action_authorization: 'Action Authorization',
  file_modification: 'File Modification',
  code_execution: 'Code Execution',
  terminal_command: 'Terminal Command',
  api_expenditure: 'API Expenditure',
  email_message_sending: 'Email / Message Sending',
  calendar_modification: 'Calendar Modification',
  automation_activation: 'Automation Activation',
  information_request: 'Information Request',
  option_selection: 'Option Selection',
  permission_request: 'Permission Request',
  product_review: 'Product Review',
  system_modification: 'System Modification',
};

export const AGENT_SYSTEMS = [
  'Slate AI',
  'Ollama',
  'OpenClaw',
  'LangGraph',
  'Flow Deck',
  'Slate Regimen',
  'Automation Manager',
  'System Intelligence',
  'Slate Notes',
  'File Browser',
  'Smart Sheets',
  'OSIRIS',
  'Shopify Control',
  'Slate Host',
  'Career Engine',
  'n8n',
  'Codex',
  'External AI Agent',
  'Manual User',
] as const;

export type AgentSystemName = (typeof AGENT_SYSTEMS)[number];

export const APPROVAL_GATES = ['G1', 'G2', 'G3'] as const;
export type ApprovalGate = (typeof APPROVAL_GATES)[number];

export const APPROVAL_STATUSES = [
  'draft',
  'proposed',
  'pending_approval',
  'in_review',
  'changes_requested',
  'approved',
  'scheduled',
  'queued',
  'running',
  'waiting',
  'verifying',
  'product_review',
  'completed',
  'rejected',
  'deferred',
  'blocked',
  'failed',
  'cancelled',
  'expired',
] as const;

export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const PRIORITY_LEVELS = ['critical', 'high', 'medium', 'low'] as const;
export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];

export const RISK_LEVELS = ['critical', 'high', 'medium', 'low'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const proposedActionSchema = z.object({
  actionId: z.string().min(1),
  capability: z.string().min(1),
  description: z.string().min(1),
  required: z.boolean(),
  selected: z.boolean().optional().default(true),
  tool: z.string().optional(),
  risk: z.enum(RISK_LEVELS).optional(),
  status: z
    .enum(['pending', 'running', 'waiting_g2', 'completed', 'failed', 'skipped'])
    .optional(),
  requiresGate: z.enum(APPROVAL_GATES).optional(),
});

export type ProposedAction = z.infer<typeof proposedActionSchema>;

export const requestSourceSchema = z.object({
  system: z.string().min(1),
  agentId: z.string().min(1),
  type: z.enum(['ai', 'system', 'workflow', 'human']),
});

export type RequestSource = z.infer<typeof requestSourceSchema>;

export const estimatedCostSchema = z.object({
  amount: z.number().min(0),
  currency: z.string().min(3).max(6).default('USD'),
});

export const attachmentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['diff', 'document', 'log', 'json', 'image', 'spreadsheet', 'url']),
  pathOrUrl: z.string().optional(),
  summary: z.string().optional(),
});

export const alternativeOptionSchema = z.object({
  optionId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  estimatedCostUsd: z.number().min(0).optional(),
  risk: z.enum(RISK_LEVELS).optional(),
  recommended: z.boolean().optional(),
});

export const approvalRequestSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  requestId: z.string().min(1),
  taskId: z.string().min(1),
  workflowId: z.string().nullable().default(null),
  runId: z.string().nullable().default(null),
  actionId: z.string().nullable().default(null),
  revision: z.number().int().min(1).default(1),
  idempotencyKey: z.string().optional(),
  resumeRef: z.string().nullable().optional(),
  source: requestSourceSchema,
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().min(1, 'Description is required').max(2000),
  objective: z.string().optional(),
  reason: z.string().optional(),
  requestType: z.enum(REQUEST_TYPES),
  approvalGate: z.enum(APPROVAL_GATES),
  category: z.string().min(1),
  priority: z.enum(PRIORITY_LEVELS),
  risk: z.enum(RISK_LEVELS),
  estimatedCost: estimatedCostSchema,
  actualCost: estimatedCostSchema.optional(),
  estimatedMinutes: z.number().min(0).default(5),
  proposedActions: z.array(proposedActionSchema).default([]),
  requiredTools: z.array(z.string()).default([]),
  requiredPermissions: z.array(z.string()).default([]),
  affectedResources: z.array(z.string()).default([]),
  dependencies: z.array(z.string()).default([]),
  expectedOutput: z.string().min(1, 'Expected output is required'),
  riskAssessment: z.string().optional(),
  executionMethod: z.string().optional(),
  scheduledFor: z.string().nullable().optional(),
  queuePosition: z.number().int().nullable().optional(),
  queuePaused: z.boolean().optional(),
  attachments: z.array(attachmentSchema).default([]),
  options: z.array(alternativeOptionSchema).optional(),
  questionPrompt: z.string().optional(),
  deliverable: z
    .object({
      id: z.string(),
      title: z.string(),
      artifactType: z.string(),
      summary: z.string(),
      files: z.array(z.string()),
      previewContent: z.string(),
      createdAt: z.string(),
      archived: z.boolean().optional(),
    })
    .nullable()
    .optional(),
  additionalInstructions: z.string().optional(),
  status: z.enum(APPROVAL_STATUSES).default('pending_approval'),
  createdAt: z.string().nullable().default(null),
  updatedAt: z.string().nullable().optional(),
  expiresAt: z.string().nullable().default(null),
  metadata: z.record(z.unknown()).default({}),
});

export type ApprovalRequest = z.infer<typeof approvalRequestSchema>;

export const incomingApprovalRequestSchema = approvalRequestSchema
  .omit({ requestId: true, createdAt: true, updatedAt: true })
  .extend({
    requestId: z.string().optional(),
    createdAt: z.string().nullable().optional(),
  });

export type IncomingApprovalRequest = z.infer<typeof incomingApprovalRequestSchema>;

export function validateApprovalRequest(input: unknown):
  | { valid: true; data: ApprovalRequest }
  | { valid: false; errors: string[] } {
  const parsed = approvalRequestSchema.safeParse(input);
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

export function validateIncomingApprovalRequest(input: unknown):
  | { valid: true; data: IncomingApprovalRequest }
  | { valid: false; errors: string[] } {
  const parsed = incomingApprovalRequestSchema.safeParse(input);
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
