import { z } from 'zod';
import { AGENT_SYSTEMS } from './ApprovalRequest';

export const PERMISSION_LEVELS = ['L0', 'L1', 'L2', 'L3', 'L4'] as const;
export type PermissionLevel = (typeof PERMISSION_LEVELS)[number];

export const PERMISSION_LEVEL_META: Record<
  PermissionLevel,
  { code: PermissionLevel; mode: string; description: string }
> = {
  L0: {
    code: 'L0',
    mode: 'Blocked',
    description: 'All matching requests and actions are denied by policy.',
  },
  L1: {
    code: 'L1',
    mode: 'Manual Approval',
    description: 'Every request and sensitive action requires explicit human sign-off.',
  },
  L2: {
    code: 'L2',
    mode: 'Supervised Execution',
    description: 'Execution begins only after G1 approval; sensitive tools pause at G2.',
  },
  L3: {
    code: 'L3',
    mode: 'Restricted Automatic',
    description: 'Permitted within strict cost, path, frequency, and duration guardrails.',
  },
  L4: {
    code: 'L4',
    mode: 'Scoped Autonomous',
    description: 'Scoped execution permitted within verified backend authority boundaries.',
  },
};

export const permissionRuleSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, 'Rule name is required'),
  targetAgent: z.union([z.enum(AGENT_SYSTEMS), z.literal('All Systems')]),
  capability: z.string().min(1),
  level: z.enum(PERMISSION_LEVELS).default('L1'),
  allowedPaths: z.array(z.string()).default([]),
  externalDestinations: z.array(z.string()).default([]),
  maxCostUsd: z.number().min(0).default(1),
  maxFrequencyPerHour: z.number().int().min(1).default(5),
  maxDurationSec: z.number().int().min(10).default(300),
  allowRead: z.boolean().default(true),
  allowWrite: z.boolean().default(false),
  allowCommunication: z.boolean().default(false),
  allowPublishing: z.boolean().default(false),
  expiresAt: z.string().nullable().default(null),
  isActive: z.boolean().default(true),
  updatedAt: z.string(),
});

export type PermissionRule = z.infer<typeof permissionRuleSchema>;

export interface ApprovalPreset {
  id: string;
  name: string;
  description: string;
  defaultLevel: PermissionLevel;
  requireG2ForSensitive: boolean;
  requireG3ForDeliverables: boolean;
  maxCostUsd: number;
  allowWrite: boolean;
  allowCommunication: boolean;
  allowPublishing: boolean;
}
