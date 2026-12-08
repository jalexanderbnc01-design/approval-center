import { safeStorage } from '@/lib/storage';
import { INITIAL_APPROVAL_PRESETS, INITIAL_PERMISSION_RULES } from '@/lib/workspaceSeed';
import type { ApprovalRequest } from '@/schemas/ApprovalRequest';
import {
  ApprovalPreset,
  PERMISSION_LEVEL_META,
  PermissionLevel,
  PermissionRule,
  permissionRuleSchema,
} from '@/schemas/PermissionRule';

const RULES_STORAGE_KEY = 'slate_wa_permission_rules_v2';

export interface PermissionEvaluation {
  allowed: boolean;
  requiresHumanApproval: boolean;
  effectiveLevel: PermissionLevel;
  reasons: string[];
  matchingRules: PermissionRule[];
}

class PermissionServiceClass {
  private rules: PermissionRule[] = [];

  constructor() {
    this.load();
  }

  private load() {
    const raw = safeStorage.getItem(RULES_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as PermissionRule[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.rules = parsed;
          return;
        }
      } catch {
        // Fallback to seed rules
      }
    }
    this.rules = [...INITIAL_PERMISSION_RULES];
  }

  private persist() {
    safeStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(this.rules));
  }

  listRules(): PermissionRule[] {
    return [...this.rules];
  }

  getPresets(): ApprovalPreset[] {
    return INITIAL_APPROVAL_PRESETS;
  }

  saveRule(input: PermissionRule): PermissionRule {
    const normalized = permissionRuleSchema.parse({
      ...input,
      updatedAt: new Date().toISOString(),
    });
    const idx = this.rules.findIndex((r) => r.id === normalized.id);
    if (idx >= 0) {
      this.rules[idx] = normalized;
    } else {
      this.rules = [normalized, ...this.rules];
    }
    this.persist();
    return normalized;
  }

  deleteRule(ruleId: string): void {
    this.rules = this.rules.filter((r) => r.id !== ruleId);
    this.persist();
  }

  reset(): void {
    this.rules = [...INITIAL_PERMISSION_RULES];
    this.persist();
  }

  /**
   * Authoritative permission check.
   * - Defaults to L1 (Manual Approval) when no explicit permissive rule applies.
   * - Enforces L0 blocks, expiration, cost limits, file paths, and communication/publishing restrictions.
   * - Never allows AI requests to override permission rules.
   */
  evaluateRequest(request: ApprovalRequest, globalCostLimitUsd?: number): PermissionEvaluation {
    const now = Date.now();
    const activeRules = this.rules.filter((r) => {
      if (!r.isActive) return false;
      if (r.expiresAt && new Date(r.expiresAt).getTime() < now) return false;
      const matchesAgent =
        r.targetAgent === 'All Systems' || r.targetAgent === request.source.system;
      if (!matchesAgent) return false;

      const capabilities = request.proposedActions.map((a) => a.capability);
      const matchesCapability =
        r.capability === '*' ||
        r.capability === request.requestType ||
        capabilities.some((c) => c === r.capability || c.startsWith(r.capability));
      return matchesCapability;
    });

    const reasons: string[] = [];

    if (
      typeof globalCostLimitUsd === 'number' &&
      request.estimatedCost.amount > globalCostLimitUsd
    ) {
      return {
        allowed: false,
        requiresHumanApproval: true,
        effectiveLevel: 'L0',
        reasons: [
          `Estimated cost $${request.estimatedCost.amount.toFixed(2)} exceeds configured workspace ceiling ($${globalCostLimitUsd.toFixed(2)}).`,
        ],
        matchingRules: activeRules,
      };
    }

    if (activeRules.some((r) => r.level === 'L0')) {
      return {
        allowed: false,
        requiresHumanApproval: true,
        effectiveLevel: 'L0',
        reasons: ['Blocked by L0 policy rule for this agent or capability.'],
        matchingRules: activeRules,
      };
    }

    for (const rule of activeRules) {
      if (request.estimatedCost.amount > rule.maxCostUsd) {
        reasons.push(
          `Cost $${request.estimatedCost.amount.toFixed(2)} exceeds rule "${rule.name}" limit ($${rule.maxCostUsd.toFixed(2)}).`,
        );
        return {
          allowed: false,
          requiresHumanApproval: true,
          effectiveLevel: 'L1',
          reasons,
          matchingRules: activeRules,
        };
      }

      if (
        request.requestType === 'email_message_sending' &&
        !rule.allowCommunication
      ) {
        return {
          allowed: false,
          requiresHumanApproval: true,
          effectiveLevel: 'L0',
          reasons: [`Rule "${rule.name}" forbids external communication.`],
          matchingRules: activeRules,
        };
      }

      if (
        request.requestType === 'file_modification' &&
        rule.allowedPaths.length > 0 &&
        request.affectedResources.length > 0
      ) {
        const outsidePath = request.affectedResources.find(
          (res) => !rule.allowedPaths.some((prefix) => res.startsWith(prefix)),
        );
        if (outsidePath && !rule.allowWrite) {
          reasons.push(
            `Resource "${outsidePath}" is outside allowed paths (${rule.allowedPaths.join(', ')}).`,
          );
          return {
            allowed: false,
            requiresHumanApproval: true,
            effectiveLevel: 'L1',
            reasons,
            matchingRules: activeRules,
          };
        }
      }
    }

    // Determine effective level (strictest matching rule, default L1 Manual Approval)
    const order: PermissionLevel[] = ['L0', 'L1', 'L2', 'L3', 'L4'];
    let effectiveLevel: PermissionLevel = 'L1';
    if (activeRules.length > 0) {
      effectiveLevel = activeRules.reduce<PermissionLevel>((strictest, r) => {
        return order.indexOf(r.level) < order.indexOf(strictest)
          ? r.level
          : strictest;
      }, 'L4');
    }

    // High/critical risk or external publishing always demands manual review
    const requiresHumanApproval =
      effectiveLevel === 'L0' ||
      effectiveLevel === 'L1' ||
      effectiveLevel === 'L2' ||
      request.risk === 'high' ||
      request.risk === 'critical' ||
      request.approvalGate === 'G3';

    reasons.push(
      `Effective policy: ${effectiveLevel} (${PERMISSION_LEVEL_META[effectiveLevel].mode}).`,
    );

    return {
      allowed: true,
      requiresHumanApproval,
      effectiveLevel,
      reasons,
      matchingRules: activeRules,
    };
  }

  /**
   * Security invariant (§11): AI agents may never self-approve sensitive requests.
   */
  canActorDecide(actorType: 'human' | 'ai' | 'system' | 'workflow'): {
    allowed: boolean;
    reason?: string;
  } {
    if (actorType !== 'human') {
      return {
        allowed: false,
        reason:
          'Security boundary violation: AI agents and automated systems cannot self-approve requests. Explicit human authorization is required.',
      };
    }
    return { allowed: true };
  }
}

export const PermissionService = new PermissionServiceClass();
