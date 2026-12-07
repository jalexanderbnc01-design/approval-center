import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  ApprovalGate,
  AutonomyLevel,
  LifecycleStatus,
  PriorityLevel,
  RequestSourceSystem,
  RiskLevel,
  AUTONOMY_LEVELS,
} from '@/types/workspaceApprovals';
import { SYSTEM_AGENTS_REGISTRY } from '@/lib/workspaceSimulationData';
import { Bot, Cpu, User, Workflow } from 'lucide-react';

const LIFECYCLE_STYLES: Record<LifecycleStatus, { label: string; classes: string; dot: string }> = {
  DRAFT: { label: 'Draft', classes: 'bg-status-draft/15 text-status-draft border-status-draft/30', dot: 'bg-status-draft' },
  PROPOSED: { label: 'Proposed', classes: 'bg-status-ai/15 text-status-ai border-status-ai/30', dot: 'bg-status-ai' },
  PENDING_APPROVAL: { label: 'Pending Approval', classes: 'bg-status-pending/15 text-status-pending border-status-pending/30', dot: 'bg-status-pending' },
  IN_REVIEW: { label: 'In Review', classes: 'bg-status-in-review/15 text-status-in-review border-status-in-review/30', dot: 'bg-status-in-review' },
  CHANGES_REQUESTED: { label: 'Changes Requested', classes: 'bg-status-change-requested/15 text-status-change-requested border-status-change-requested/30', dot: 'bg-status-change-requested' },
  APPROVED: { label: 'Approved', classes: 'bg-status-approved/15 text-status-approved border-status-approved/30', dot: 'bg-status-approved' },
  SCHEDULED: { label: 'Scheduled', classes: 'bg-status-scheduled/15 text-status-scheduled border-status-scheduled/30', dot: 'bg-status-scheduled' },
  QUEUED: { label: 'Queued', classes: 'bg-status-queued/15 text-status-queued border-status-queued/30', dot: 'bg-status-queued' },
  RUNNING: { label: 'Running', classes: 'bg-status-running/15 text-status-running border-status-running/30', dot: 'bg-status-running animate-pulse' },
  WAITING: { label: 'Waiting (G2)', classes: 'bg-status-pending/20 text-status-pending border-status-pending/40', dot: 'bg-status-pending animate-pulse' },
  VERIFYING: { label: 'Verifying', classes: 'bg-status-system/15 text-status-system border-status-system/30', dot: 'bg-status-system' },
  PRODUCT_REVIEW: { label: 'Product Review', classes: 'bg-status-product-review/15 text-status-product-review border-status-product-review/30', dot: 'bg-status-product-review' },
  COMPLETED: { label: 'Completed', classes: 'bg-status-approved/20 text-status-approved border-status-approved/35', dot: 'bg-status-approved' },
  REJECTED: { label: 'Rejected', classes: 'bg-status-rejected/15 text-status-rejected border-status-rejected/30', dot: 'bg-status-rejected' },
  DEFERRED: { label: 'Deferred', classes: 'bg-status-deferred/15 text-status-deferred border-status-deferred/30', dot: 'bg-status-deferred' },
  BLOCKED: { label: 'Blocked', classes: 'bg-status-blocked/15 text-status-blocked border-status-blocked/30', dot: 'bg-status-blocked' },
  FAILED: { label: 'Failed', classes: 'bg-status-rejected/20 text-status-rejected border-status-rejected/40', dot: 'bg-status-rejected' },
  CANCELLED: { label: 'Cancelled', classes: 'bg-status-expired/15 text-status-expired border-status-expired/30', dot: 'bg-status-expired' },
  EXPIRED: { label: 'Expired', classes: 'bg-status-expired/15 text-status-expired border-status-expired/30', dot: 'bg-status-expired' },
};

export function LifecycleStatusBadge({ status, className }: { status: LifecycleStatus; className?: string }) {
  const cfg = LIFECYCLE_STYLES[status];
  return (
    <Badge variant="outline" className={cn('gap-1.5 font-medium text-[11px] px-2 py-0.5 whitespace-nowrap', cfg.classes, className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', cfg.dot)} />
      {cfg.label}
    </Badge>
  );
}

const GATE_STYLES: Record<ApprovalGate, string> = {
  G1: 'bg-status-system/15 text-status-system border-status-system/30',
  G2: 'bg-status-pending/15 text-status-pending border-status-pending/30',
  G3: 'bg-status-product-review/15 text-status-product-review border-status-product-review/30',
};

const GATE_SHORT: Record<ApprovalGate, string> = {
  G1: 'G1 Task',
  G2: 'G2 Action',
  G3: 'G3 Product',
};

export function GateBadge({ gate, compact = false, className }: { gate: ApprovalGate; compact?: boolean; className?: string }) {
  return (
    <Badge variant="outline" className={cn('font-mono text-[11px] px-1.5 py-0.5 whitespace-nowrap', GATE_STYLES[gate], className)}>
      {compact ? gate : GATE_SHORT[gate]}
    </Badge>
  );
}

const RISK_STYLES: Record<RiskLevel, string> = {
  critical: 'bg-status-rejected/20 text-status-rejected border-status-rejected/40',
  high: 'bg-status-change-requested/15 text-status-change-requested border-status-change-requested/35',
  medium: 'bg-status-pending/15 text-status-pending border-status-pending/30',
  low: 'bg-status-approved/15 text-status-approved border-status-approved/30',
};

export function RiskBadge({ risk, className }: { risk: RiskLevel; className?: string }) {
  return (
    <Badge variant="outline" className={cn('capitalize text-[11px] px-2 py-0.5 whitespace-nowrap', RISK_STYLES[risk], className)}>
      {risk}
    </Badge>
  );
}

const PRIORITY_STYLES: Record<PriorityLevel, string> = {
  critical: 'text-status-rejected font-semibold',
  high: 'text-status-change-requested font-medium',
  medium: 'text-status-pending',
  low: 'text-muted-foreground',
};

export function PriorityBadge({ priority, className }: { priority: PriorityLevel; className?: string }) {
  return <span className={cn('text-xs capitalize', PRIORITY_STYLES[priority], className)}>{priority}</span>;
}

export function SourceBadge({ source, className }: { source: RequestSourceSystem; className?: string }) {
  const entry = SYSTEM_AGENTS_REGISTRY.find((s) => s.id === source);
  const kind = entry?.kind ?? 'system';
  const Icon = kind === 'ai' ? Bot : kind === 'workflow' ? Workflow : kind === 'human' ? User : Cpu;
  const tone =
    kind === 'ai'
      ? 'text-status-ai bg-status-ai/10 border-status-ai/25'
      : kind === 'workflow'
        ? 'text-status-scheduled bg-status-scheduled/10 border-status-scheduled/25'
        : kind === 'human'
          ? 'text-foreground bg-secondary border-border'
          : 'text-status-system bg-status-system/10 border-status-system/25';

  return (
    <Badge variant="outline" className={cn('gap-1.5 text-[11px] font-medium px-2 py-0.5 whitespace-nowrap', tone, className)}>
      <Icon className="h-3 w-3 shrink-0" />
      {source}
    </Badge>
  );
}

const AUTONOMY_STYLES: Record<AutonomyLevel, string> = {
  L0: 'bg-status-rejected/15 text-status-rejected border-status-rejected/35',
  L1: 'bg-status-pending/15 text-status-pending border-status-pending/35',
  L2: 'bg-status-system/15 text-status-system border-status-system/35',
  L3: 'bg-status-ai/15 text-status-ai border-status-ai/35',
  L4: 'bg-status-approved/15 text-status-approved border-status-approved/35',
};

export function AutonomyBadge({ level, showLabel = true }: { level: AutonomyLevel; showLabel?: boolean }) {
  return (
    <Badge variant="outline" className={cn('font-mono text-[11px] px-2 py-0.5 whitespace-nowrap', AUTONOMY_STYLES[level])}>
      {showLabel ? `${level} · ${AUTONOMY_LEVELS[level].label}` : level}
    </Badge>
  );
}