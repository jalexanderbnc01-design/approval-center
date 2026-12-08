import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Coins,
  Cpu,
  Edit3,
  Eye,
  FileCode,
  FileText,
  Info,
  Layers,
  ListChecks,
  Mail,
  MessageSquarePlus,
  PackageCheck,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Terminal,
  Wrench,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import type { ApprovalDecision, ConfirmationControl } from '@/schemas/ApprovalDecision';
import type { ApprovalRequest } from '@/schemas/ApprovalRequest';
import type { DryRunResult } from '@/services/ApprovalService';
import { EventService } from '@/services/EventService';
import { PermissionService } from '@/services/PermissionService';
import { RequestService } from '@/services/RequestService';
import {
  ApprovalStatusBadge,
  GateBadge,
  PermissionLevelBadge,
  PriorityBadge,
  RequestTypeBadge,
  RiskBadge,
  SourceSystemBadge,
} from './StatusBadges';

interface RequestInspectorProps {
  request: ApprovalRequest | null;
}

export function RequestInspector({ request }: RequestInspectorProps) {
  const { executeControl, toggleActionSelection, settings } = useWorkspaceCenter();

  const [instructions, setInstructions] = useState('');
  const [explanation, setExplanation] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [modifyOpen, setModifyOpen] = useState(false);
  const [modifiedCost, setModifiedCost] = useState('0');
  const [dryRunResult, setDryRunResult] = useState<DryRunResult | null>(null);
  const [lastDecision, setLastDecision] = useState<ApprovalDecision | null>(null);
  const [requiredWarning, setRequiredWarning] = useState<string | null>(null);
  const [pendingSensitiveControl, setPendingSensitiveControl] =
    useState<ConfirmationControl | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!request) return;
    setInstructions(request.additionalInstructions || '');
    setExplanation('');
    setSelectedOptionId(
      (request.metadata?.selectedOptionId as string) ||
        request.options?.find((o) => o.recommended)?.optionId ||
        request.options?.[0]?.optionId ||
        '',
    );
    setAnswerText((request.metadata?.answerText as string) || '');
    setScheduledFor(request.scheduledFor ? request.scheduledFor.slice(0, 16) : '');
    setModifiedCost(String(request.estimatedCost.amount));
    setModifyOpen(false);
    setDryRunResult(null);
    setRequiredWarning(null);
    setLastDecision(RequestService.getLatestDecision(request.requestId));
  }, [request]);

  const requestEvents = useMemo(
    () => (request ? EventService.list({ requestId: request.requestId }) : []),
    [request],
  );

  const policyEval = useMemo(
    () =>
      request
        ? PermissionService.evaluateRequest(request, settings.globalCostLimitUsd)
        : null,
    [request, settings.globalCostLimitUsd],
  );

  if (!request) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <ShieldAlert className="h-10 w-10 mb-3 opacity-40" />
        <p className="text-sm font-medium text-foreground">Select a request to inspect</p>
        <p className="text-xs mt-1 max-w-sm">
          Choose an approval request on the left to review its execution plan, proposed actions, risk assessment, and authorization controls.
        </p>
      </div>
    );
  }

  const approvedActionIds = request.proposedActions
    .filter((a) => a.selected !== false)
    .map((a) => a.actionId);
  const excludedActionIds = request.proposedActions
    .filter((a) => a.selected === false)
    .map((a) => a.actionId);

  const isTerminal = ['rejected', 'cancelled', 'completed', 'expired'].includes(
    request.status,
  );
  const canRevoke = ['approved', 'scheduled', 'queued', 'waiting'].includes(
    request.status,
  );
  const isSensitive =
    request.risk === 'high' ||
    request.risk === 'critical' ||
    request.approvalGate === 'G2' ||
    [
      'terminal_command',
      'system_modification',
      'email_message_sending',
      'code_execution',
      'api_expenditure',
    ].includes(request.requestType);

  const runControl = async (
    control: ConfirmationControl,
    confirmedSensitive = false,
    routeInvalidSelectionToRevision = false,
  ) => {
    setRequiredWarning(null);
    setIsSubmitting(true);
    try {
      const res = await executeControl({
        requestId: request.requestId,
        control,
        approvedActionIds,
        excludedActionIds,
        additionalInstructions: instructions,
        explanation,
        selectedOptionId: selectedOptionId || undefined,
        answerText: answerText || undefined,
        scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : undefined,
        modifiedCostUsd: modifyOpen ? Number.parseFloat(modifiedCost) || 0 : undefined,
        confirmedSensitive,
        routeInvalidSelectionToRevision,
      });

      if (!res.ok) {
        if (res.requiresExplicitConfirmation) {
          setPendingSensitiveControl(control);
          return;
        }
        if (res.requiresRevision) {
          setRequiredWarning(res.error);
          toast.warning('Required action deselected', { description: res.error });
          return;
        }
        toast.error('Action blocked', { description: res.error });
        return;
      }

      if (res.dryRun) {
        setDryRunResult(res.dryRun);
        toast.info('Dry run complete', {
          description: `${res.dryRun.steps.length} actions analyzed with zero side effects.`,
        });
      } else {
        setLastDecision(res.decision);
        toast.success(res.message);
      }
      if (control === 'modify') setModifyOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleControlClick = (control: ConfirmationControl) => {
    const isApproval = [
      'approve',
      'approve_and_run',
      'approve_and_schedule',
      'approve_and_queue',
      'approve_selected',
    ].includes(control);

    if (isApproval && settings.requireExplicitSensitiveConfirm && isSensitive) {
      // First check if required actions are omitted before asking sensitive confirm
      const missingRequired = request.proposedActions.filter(
        (a) => a.required && a.selected === false,
      );
      if (missingRequired.length > 0) {
        setRequiredWarning(
          `Required action(s) (${missingRequired.map((m) => m.actionId).join(', ')}) cannot be silently removed. Re-select them or return to ${request.source.system} for revision.`,
        );
        return;
      }
      setPendingSensitiveControl(control);
      return;
    }
    void runControl(control, !settings.requireExplicitSensitiveConfirm);
  };

  const renderTypeSpecificPanel = () => {
    const meta = request.metadata ?? {};
    if (request.requestType === 'code_execution' || request.requestType === 'file_modification') {
      const diffLines = Array.isArray(meta.diffLines) ? (meta.diffLines as string[]) : null;
      return (
        <div className="border border-border bg-background/70 rounded-sm p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <FileCode className="h-3.5 w-3.5 text-status-system" />
            <span>Code / File Patch Preview</span>
          </div>
          {diffLines ? (
            <pre className="text-[11px] font-mono overflow-x-auto leading-relaxed p-2 bg-card border border-border rounded-sm">
              {diffLines.map((line, i) => (
                <div
                  key={i}
                  className={
                    line.startsWith('+')
                      ? 'text-status-approved'
                      : line.startsWith('-')
                        ? 'text-status-rejected'
                        : 'text-muted-foreground'
                  }
                >
                  {line}
                </div>
              ))}
            </pre>
          ) : (
            <p className="text-xs text-muted-foreground font-mono">
              Target files: {request.affectedResources.join(', ') || 'Workspace paths'}
            </p>
          )}
        </div>
      );
    }

    if (request.requestType === 'terminal_command') {
      const cmds = Array.isArray(meta.commands) ? (meta.commands as string[]) : [];
      return (
        <div className="border border-border bg-background/80 rounded-sm p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Terminal className="h-3.5 w-3.5 text-status-pending" />
            <span>Terminal Command Preview</span>
          </div>
          <pre className="text-xs font-mono text-status-approved bg-black/50 p-2.5 border border-border rounded-sm overflow-x-auto">
            {cmds.length > 0 ? cmds.map((c) => `$ ${c}`).join('\n') : `$ ${request.description}`}
          </pre>
        </div>
      );
    }

    if (request.requestType === 'email_message_sending' && meta.emailPreview) {
      const ep = meta.emailPreview as {
        from?: string;
        to?: string;
        subject?: string;
        body?: string;
      };
      return (
        <div className="border border-border bg-background/70 rounded-sm p-3 space-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-medium text-foreground mb-1">
            <Mail className="h-3.5 w-3.5 text-status-change-requested" />
            <span>Outbound Message Preview</span>
          </div>
          <div>
            <span className="text-muted-foreground">From:</span>{' '}
            <span className="font-mono">{ep.from}</span>
          </div>
          <div>
            <span className="text-muted-foreground">To:</span>{' '}
            <span className="font-mono">{ep.to}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Subject:</span>{' '}
            <span className="font-medium text-foreground">{ep.subject}</span>
          </div>
          <div className="mt-2 p-2.5 bg-card border border-border rounded-sm whitespace-pre-wrap text-muted-foreground">
            {ep.body}
          </div>
        </div>
      );
    }

    if (request.requestType === 'option_selection' && request.options?.length) {
      return (
        <div className="border border-border bg-background/70 rounded-sm p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Layers className="h-3.5 w-3.5 text-status-ai" />
            <span>Select Proposed Option</span>
          </div>
          <div className="space-y-2">
            {request.options.map((opt) => {
              const active = selectedOptionId === opt.optionId;
              return (
                <button
                  key={opt.optionId}
                  type="button"
                  onClick={() => setSelectedOptionId(opt.optionId)}
                  className={`w-full text-left p-2.5 border rounded-sm transition-colors ${
                    active
                      ? 'border-primary bg-primary/10'
                      : 'border-border bg-card hover:border-border-hover'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {opt.optionId}: {opt.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {opt.recommended && (
                        <Badge
                          variant="outline"
                          className="text-[10px] border-primary/40 text-primary bg-primary/10 rounded-sm"
                        >
                          Recommended
                        </Badge>
                      )}
                      {typeof opt.estimatedCostUsd === 'number' && (
                        <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                          ${opt.estimatedCostUsd.toFixed(2)}/mo
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{opt.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (request.requestType === 'information_request') {
      return (
        <div className="border border-status-system/30 bg-status-system/5 rounded-sm p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Info className="h-3.5 w-3.5 text-status-system" />
            <span>Agent Question</span>
          </div>
          <p className="text-xs text-foreground">
            {request.questionPrompt || request.description}
          </p>
          <Textarea
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            placeholder="Provide your answer to resume the waiting agent..."
            rows={2}
            className="text-xs bg-card border-border"
          />
        </div>
      );
    }

    if (request.deliverable) {
      return (
        <div className="border border-status-product-review/40 bg-status-product-review/5 rounded-sm p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <PackageCheck className="h-3.5 w-3.5 text-status-product-review" />
              <span>Gate G3 Deliverable: {request.deliverable.title}</span>
            </div>
            <Badge variant="outline" className="text-[10px] font-mono rounded-sm">
              {request.deliverable.artifactType}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">{request.deliverable.summary}</p>
          <div className="p-2.5 bg-card border border-border rounded-sm text-xs font-mono text-foreground whitespace-pre-wrap">
            {request.deliverable.previewContent}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {request.deliverable.files.map((f) => (
              <Badge key={f} variant="secondary" className="text-[10px] font-mono rounded-sm">
                {f}
              </Badge>
            ))}
          </div>
        </div>
      );
    }

    if (request.requestType === 'calendar_modification') {
      return (
        <div className="border border-border bg-background/70 rounded-sm p-3 flex items-center gap-3 text-xs">
          <Calendar className="h-4 w-4 text-status-scheduled shrink-0" />
          <div>
            <div className="font-medium text-foreground">Calendar Change Scope</div>
            <div className="text-muted-foreground">
              {request.affectedResources.join(', ')}{' '}
              {request.scheduledFor ? `· Scheduled: ${new Date(request.scheduledFor).toLocaleString()}` : ''}
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  const executionLogs = Array.isArray(request.metadata?.logs)
    ? (request.metadata.logs as string[])
    : [];

  return (
    <div className="h-full flex flex-col overflow-hidden bg-card">
      {/* Sticky Inspector Header */}
      <div className="p-4 border-b border-border space-y-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground">
            {request.requestId}
          </span>
          <span className="text-muted-foreground/40">·</span>
          <span className="font-mono text-xs text-muted-foreground">
            {request.taskId}
          </span>
          <Badge variant="outline" className="font-mono text-[10px] rounded-sm">
            rev #{request.revision}
          </Badge>
          <GateBadge gate={request.approvalGate} />
          <ApprovalStatusBadge status={request.status} />
          <div className="ml-auto flex items-center gap-2">
            <RiskBadge risk={request.risk} />
            <PriorityBadge priority={request.priority} />
          </div>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground leading-snug">
              {request.title}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">{request.description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <SourceSystemBadge system={request.source.system} />
          <span className="font-mono text-[11px] text-muted-foreground">
            agent: {request.source.agentId}
          </span>
          <RequestTypeBadge requestType={request.requestType} />
          {policyEval && <PermissionLevelBadge level={policyEval.effectiveLevel} />}
          <span className="ml-auto font-mono text-xs text-foreground tabular-nums flex items-center gap-1">
            <Coins className="h-3.5 w-3.5 text-muted-foreground" />
            Est ${request.estimatedCost.amount.toFixed(2)}
            {request.actualCost ? ` · Actual $${request.actualCost.amount.toFixed(2)}` : ''}
          </span>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Waiting G2 Banner */}
        {request.status === 'waiting' && (
          <div className="p-3 border border-status-pending/40 bg-status-pending/10 rounded-sm flex items-start gap-2.5">
            <Clock className="h-4 w-4 text-status-pending shrink-0 mt-0.5 animate-pulse" />
            <div className="text-xs space-y-1">
              <div className="font-semibold text-status-pending">
                Execution Paused at Gate {request.approvalGate} (Waiting for Human Authorization)
              </div>
              <div className="text-muted-foreground">
                {(request.metadata?.waitingPrompt as string) ||
                  `Action ${request.actionId || ''} paused cleanly. Approving resumes from this checkpoint without restarting prior completed steps.`}
              </div>
              {request.resumeRef && (
                <div className="font-mono text-[11px] text-muted-foreground">
                  resumeRef: {request.resumeRef}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Policy Alert */}
        {policyEval && !policyEval.allowed && (
          <div className="p-3 border border-status-rejected/40 bg-status-rejected/10 rounded-sm flex items-start gap-2.5 text-xs text-status-rejected">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Policy Constraint Active</div>
              <div>{policyEval.reasons.join(' ')}</div>
            </div>
          </div>
        )}

        {/* Type-specific dynamic panel */}
        {renderTypeSpecificPanel()}

        {/* Proposed Execution Actions (Checkbox Selection) */}
        <div className="border border-border rounded-sm bg-background/50">
          <div className="px-3 py-2 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <ListChecks className="h-3.5 w-3.5" />
              <span>Proposed Actions ({approvedActionIds.length}/{request.proposedActions.length})</span>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Required steps cannot be silently omitted
            </span>
          </div>
          <div className="divide-y divide-border/70">
            {request.proposedActions.map((act) => {
              const checked = act.selected !== false;
              return (
                <label
                  key={act.actionId}
                  className="flex items-start gap-3 p-2.5 hover:bg-secondary/40 cursor-pointer text-xs"
                >
                  <Checkbox
                    checked={checked}
                    disabled={isTerminal}
                    onCheckedChange={(v) =>
                      toggleActionSelection(request.requestId, act.actionId, Boolean(v))
                    }
                    className="mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {act.actionId}
                      </span>
                      <span className="font-medium text-foreground">{act.description}</span>
                      {act.required && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 border-status-pending/40 text-status-pending rounded-sm"
                        >
                          Required
                        </Badge>
                      )}
                      {act.requiresGate === 'G2' && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 border-status-rejected/40 text-status-rejected rounded-sm"
                        >
                          G2 Gate
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-[11px] font-mono text-muted-foreground">
                      <span>cap: {act.capability}</span>
                      {act.tool && <span>tool: {act.tool}</span>}
                      {act.status && (
                        <span className="capitalize text-foreground/80">
                          step: {act.status.replace('_', ' ')}
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              );
            })}
            {request.proposedActions.length === 0 && (
              <div className="p-3 text-xs text-muted-foreground">
                No discrete sub-actions listed.
              </div>
            )}
          </div>
        </div>

        {/* Required action dropped error */}
        {requiredWarning && (
          <div className="p-3 border border-status-change-requested/50 bg-status-change-requested/10 rounded-sm space-y-2 text-xs">
            <div className="flex items-start gap-2 text-status-change-requested font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{requiredWarning}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-status-change-requested/50 text-status-change-requested"
                onClick={() => void runControl('request_changes', true, true)}
              >
                Return Plan to {request.source.system} for Revision
              </Button>
            </div>
          </div>
        )}

        {/* Details & History Tabs */}
        <Tabs defaultValue="context" className="w-full">
          <TabsList className="grid grid-cols-4 h-8 bg-secondary/70 rounded-sm">
            <TabsTrigger value="context" className="text-xs rounded-sm">
              Context & Risk
            </TabsTrigger>
            <TabsTrigger value="resources" className="text-xs rounded-sm">
              Tools & Scope
            </TabsTrigger>
            <TabsTrigger value="history" className="text-xs rounded-sm">
              History ({requestEvents.length + executionLogs.length})
            </TabsTrigger>
            <TabsTrigger value="json" className="text-xs rounded-sm">
              JSON
            </TabsTrigger>
          </TabsList>

          <TabsContent value="context" className="mt-3 space-y-2.5 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="p-2.5 border border-border rounded-sm bg-background/50">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                  Objective
                </div>
                <div className="text-foreground">
                  {request.objective || request.description}
                </div>
              </div>
              <div className="p-2.5 border border-border rounded-sm bg-background/50">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                  Reason for Request
                </div>
                <div className="text-foreground">
                  {request.reason || 'Human checkpoint triggered by policy'}
                </div>
              </div>
              <div className="p-2.5 border border-border rounded-sm bg-background/50">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                  Expected Output
                </div>
                <div className="text-foreground">{request.expectedOutput}</div>
              </div>
              <div className="p-2.5 border border-border rounded-sm bg-background/50">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                  Risk Assessment
                </div>
                <div className="text-foreground">
                  {request.riskAssessment || `${request.risk.toUpperCase()} risk operation`}
                </div>
              </div>
            </div>
            {request.attachments.length > 0 && (
              <div className="p-2.5 border border-border rounded-sm bg-background/50">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                  Attachments
                </div>
                <div className="flex flex-wrap gap-2">
                  {request.attachments.map((att) => (
                    <Badge
                      key={att.id}
                      variant="outline"
                      className="font-mono text-[11px] gap-1.5 rounded-sm"
                    >
                      <FileText className="h-3 w-3" />
                      {att.name} ({att.kind})
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="resources" className="mt-3 space-y-2.5 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="p-2.5 border border-border rounded-sm bg-background/50">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                  <Wrench className="h-3 w-3" /> Required Tools
                </div>
                <div className="flex flex-wrap gap-1">
                  {request.requiredTools.length > 0 ? (
                    request.requiredTools.map((t) => (
                      <Badge key={t} variant="secondary" className="font-mono text-[11px] rounded-sm">
                        {t}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-muted-foreground">None declared</span>
                  )}
                </div>
              </div>
              <div className="p-2.5 border border-border rounded-sm bg-background/50">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                  <ShieldAlert className="h-3 w-3" /> Required Permissions
                </div>
                <div className="flex flex-wrap gap-1">
                  {request.requiredPermissions.length > 0 ? (
                    request.requiredPermissions.map((p) => (
                      <Badge key={p} variant="outline" className="font-mono text-[11px] rounded-sm">
                        {p}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-muted-foreground">Read-only scope</span>
                  )}
                </div>
              </div>
              <div className="p-2.5 border border-border rounded-sm bg-background/50">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                  <Cpu className="h-3 w-3" /> Affected Resources
                </div>
                <div className="space-y-1 font-mono text-[11px] text-foreground">
                  {request.affectedResources.length > 0
                    ? request.affectedResources.map((res) => <div key={res}>{res}</div>)
                    : 'None'}
                </div>
              </div>
              <div className="p-2.5 border border-border rounded-sm bg-background/50">
                <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                  <Bot className="h-3 w-3" /> Dependencies & Method
                </div>
                <div className="text-foreground">
                  Method: {request.executionMethod || request.source.system}
                </div>
                <div className="text-muted-foreground mt-1">
                  Deps: {request.dependencies.join(', ') || 'None'}
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="history" className="mt-3 space-y-2 text-xs">
            {executionLogs.length > 0 && (
              <div className="p-2.5 border border-border rounded-sm bg-black/40 font-mono text-[11px] space-y-1">
                {executionLogs.map((l, i) => (
                  <div key={i} className="text-muted-foreground">
                    {l}
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-1.5">
              {requestEvents.map((ev) => (
                <div
                  key={ev.eventId}
                  className="p-2 border border-border rounded-sm bg-background/50 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono text-[11px] text-primary mr-2">
                      {ev.eventType}
                    </span>
                    <span className="text-foreground">{ev.summary}</span>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="json" className="mt-3 space-y-2">
            <div className="text-[11px] font-mono uppercase text-muted-foreground">
              Request Payload
            </div>
            <pre className="p-2.5 border border-border rounded-sm bg-black/40 text-[11px] font-mono overflow-x-auto max-h-56 text-foreground">
              {JSON.stringify(request, null, 2)}
            </pre>
            {lastDecision && (
              <>
                <div className="text-[11px] font-mono uppercase text-muted-foreground mt-2">
                  Latest Structured Decision Response
                </div>
                <pre className="p-2.5 border border-primary/30 rounded-sm bg-primary/5 text-[11px] font-mono overflow-x-auto max-h-56 text-foreground">
                  {JSON.stringify(lastDecision, null, 2)}
                </pre>
              </>
            )}
          </TabsContent>
        </Tabs>

        {/* Inline Modify Panel */}
        {modifyOpen && (
          <div className="p-3 border border-status-system/40 bg-status-system/5 rounded-sm space-y-2.5">
            <div className="text-xs font-semibold text-foreground">
              Modify Request Requirements (Creates New Revision)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <Label className="text-[11px]">Max Estimated Cost (USD)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={modifiedCost}
                  onChange={(e) => setModifiedCost(e.target.value)}
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px]">Schedule Execution For</Label>
                <Input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={() => void runControl('modify', true)}
                disabled={isSubmitting}
              >
                Save Revision
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs"
                onClick={() => setModifyOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Dry Run Preview Panel */}
        {dryRunResult && (
          <div className="p-3 border border-status-ai/40 bg-status-ai/10 rounded-sm space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-status-ai">
                <Eye className="h-4 w-4" />
                <span>Dry Run Simulation (Zero Side Effects)</span>
              </div>
              <span className="font-mono text-[11px] text-muted-foreground">
                Est Cost: ${dryRunResult.estimatedCostUsd.toFixed(2)}
              </span>
            </div>
            <div className="space-y-1">
              {dryRunResult.steps.map((s) => (
                <div
                  key={s.actionId}
                  className="flex items-center justify-between gap-2 p-1.5 bg-card border border-border rounded-sm"
                >
                  <div>
                    <span className="font-mono text-[11px] mr-2">{s.actionId}</span>
                    <span className={s.willExecute ? 'text-foreground' : 'line-through text-muted-foreground'}>
                      {s.description}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">{s.note}</span>
                </div>
              ))}
            </div>
            {dryRunResult.warnings.length > 0 && (
              <div className="text-status-pending text-[11px]">
                Warnings: {dryRunResult.warnings.join(' ')}
              </div>
            )}
          </div>
        )}

        {/* Additional Instructions & Decision Explanation */}
        {!isTerminal && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div>
              <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Additional Instructions (Passed to Agent)
              </Label>
              <Textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g. Only include business opportunities that require no initial investment."
                rows={2}
                className="mt-1 text-xs bg-background border-border"
              />
            </div>
            <div>
              <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Decision Explanation (Optional Audit Note)
              </Label>
              <Textarea
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Reason for approval, rejection, deferral, or requested revision..."
                rows={2}
                className="mt-1 text-xs bg-background border-border"
              />
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Controls Footer (All 14 Controls) */}
      <div className="p-3.5 border-t border-border bg-card space-y-2.5 shrink-0">
        {!isTerminal ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {request.requestType === 'option_selection' && (
                <Button
                  size="sm"
                  className="h-8 text-xs bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
                  disabled={isSubmitting}
                  onClick={() => handleControlClick('select_option')}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Select Option
                </Button>
              )}

              {request.requestType === 'information_request' && (
                <Button
                  size="sm"
                  className="h-8 text-xs bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
                  disabled={isSubmitting}
                  onClick={() => handleControlClick('provide_answer')}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Provide Answer
                </Button>
              )}

              <Button
                size="sm"
                className="h-8 text-xs bg-status-approved text-primary-foreground hover:bg-status-approved/90 gap-1.5"
                disabled={isSubmitting}
                onClick={() => handleControlClick('approve')}
              >
                <Check className="h-3.5 w-3.5" />
                Approve
              </Button>

              <Button
                size="sm"
                className="h-8 text-xs bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
                disabled={isSubmitting}
                onClick={() => handleControlClick('approve_and_run')}
              >
                <Play className="h-3.5 w-3.5" />
                Approve &amp; Run
              </Button>

              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs border-status-approved/40 text-status-approved hover:bg-status-approved/10"
                disabled={isSubmitting}
                onClick={() => handleControlClick('approve_and_queue')}
              >
                Approve &amp; Queue
              </Button>

              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs border-status-scheduled/40 text-status-scheduled hover:bg-status-scheduled/10"
                disabled={isSubmitting}
                onClick={() => handleControlClick('approve_and_schedule')}
              >
                Approve &amp; Schedule
              </Button>

              {excludedActionIds.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs border-status-approved/40 text-status-approved hover:bg-status-approved/10"
                  disabled={isSubmitting}
                  onClick={() => handleControlClick('approve_selected')}
                >
                  Approve Selected ({approvedActionIds.length})
                </Button>
              )}

              <Button
                size="sm"
                className="h-8 text-xs bg-status-rejected text-destructive-foreground hover:bg-status-rejected/90 gap-1.5 ml-auto"
                disabled={isSubmitting}
                onClick={() => handleControlClick('reject')}
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] border-border"
                disabled={isSubmitting}
                onClick={() => setModifyOpen((v) => !v)}
              >
                <Edit3 className="h-3 w-3 mr-1" />
                Modify
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] border-status-change-requested/40 text-status-change-requested hover:bg-status-change-requested/10"
                disabled={isSubmitting}
                onClick={() => handleControlClick('request_changes')}
              >
                <RotateCcw className="h-3 w-3 mr-1" />
                Request Changes
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] border-border"
                disabled={isSubmitting}
                onClick={() => handleControlClick('request_info')}
              >
                <MessageSquarePlus className="h-3 w-3 mr-1" />
                Request Information
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] border-border"
                disabled={isSubmitting}
                onClick={() => handleControlClick('defer')}
              >
                <Pause className="h-3 w-3 mr-1" />
                Defer
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] border-status-ai/40 text-status-ai hover:bg-status-ai/10"
                disabled={isSubmitting}
                onClick={() => handleControlClick('dry_run')}
              >
                <Code2 className="h-3 w-3 mr-1" />
                Dry Run
              </Button>
              {canRevoke && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px] border-status-rejected/40 text-status-rejected hover:bg-status-rejected/10"
                  disabled={isSubmitting}
                  onClick={() => handleControlClick('revoke')}
                >
                  Revoke Authorization
                </Button>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Request is in terminal status{' '}
              <strong className="text-foreground uppercase">{request.status}</strong>.
            </span>
            {lastDecision && (
              <span className="font-mono text-[11px]">
                Decision: {lastDecision.decision} by {lastDecision.approvedBy}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Explicit Confirmation Dialog for Sensitive / Irreversible Actions (§07) */}
      <AlertDialog
        open={Boolean(pendingSensitiveControl)}
        onOpenChange={(open) => !open && setPendingSensitiveControl(null)}
      >
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-foreground">
              <ShieldAlert className="h-5 w-5 text-status-change-requested" />
              Confirm Sensitive Authorization ({request.requestId})
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground space-y-2">
              <p>
                You are authorizing a <strong className="text-foreground uppercase">{request.risk}</strong>{' '}
                risk <strong className="text-foreground">{request.requestType.replace(/_/g, ' ')}</strong>{' '}
                request from <strong className="text-foreground">{request.source.system}</strong>.
              </p>
              <p className="font-mono text-[11px] p-2 bg-background border border-border rounded-sm">
                Resources: {request.affectedResources.join(', ') || 'Workspace scope'} · Est Cost: $
                {request.estimatedCost.amount.toFixed(2)}
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="text-xs bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => {
                const ctrl = pendingSensitiveControl;
                setPendingSensitiveControl(null);
                if (ctrl) void runControl(ctrl, true);
              }}
            >
              Confirm &amp; Authorize
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
