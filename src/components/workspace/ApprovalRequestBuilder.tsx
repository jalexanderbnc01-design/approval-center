import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import {
  AGENT_SYSTEMS,
  APPROVAL_GATES,
  type ApprovalGate,
  PRIORITY_LEVELS,
  type PriorityLevel,
  type ProposedAction,
  REQUEST_TYPES,
  REQUEST_TYPE_LABELS,
  type RequestType,
  RISK_LEVELS,
  type RiskLevel,
  validateIncomingApprovalRequest,
} from '@/schemas/ApprovalRequest';

export function ApprovalRequestBuilder() {
  const { builderOpen, setBuilderOpen, createRequest } = useWorkspaceCenter();

  const [system, setSystem] = useState<string>('Slate AI');
  const [agentId, setAgentId] = useState('slate-ai-operator');
  const [sourceType, setSourceType] = useState<'ai' | 'system' | 'workflow' | 'human'>('ai');
  const [requestType, setRequestType] = useState<RequestType>('task_confirmation');
  const [approvalGate, setApprovalGate] = useState<ApprovalGate>('G1');
  const [title, setTitle] = useState('Generate Q2 Growth Automation Plan');
  const [description, setDescription] = useState(
    'Analyze workspace usage metrics and propose a low-cost Q2 growth plan.',
  );
  const [category, setCategory] = useState('Business');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [risk, setRisk] = useState<RiskLevel>('low');
  const [estimatedCost, setEstimatedCost] = useState('0.35');
  const [estimatedMinutes, setEstimatedMinutes] = useState('8');
  const [expectedOutput, setExpectedOutput] = useState(
    'Structured execution brief in Slate Notes',
  );
  const [executionMethod, setExecutionMethod] = useState('Slate AI Multi-Step Planner');
  const [permissionsText, setPermissionsText] = useState('notes:read, notes:create');
  const [resourcesText, setResourcesText] = useState('Slate Notes / Q2-Growth-Plan.md');
  const [actions, setActions] = useState<ProposedAction[]>([
    {
      actionId: 'ACT-001',
      capability: 'notes.read',
      description: 'Read workspace historical notes',
      required: true,
      selected: true,
      tool: 'slate_notes_read',
    },
    {
      actionId: 'ACT-002',
      capability: 'notes.create',
      description: 'Create Q2 plan document',
      required: true,
      selected: true,
      tool: 'slate_notes_write',
    },
  ]);

  const [showJson, setShowJson] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [validationState, setValidationState] = useState<
    { valid: true } | { valid: false; errors: string[] } | null
  >(null);

  const builtPayload = useMemo(() => {
    const taskId = `TASK-${Date.now().toString().slice(-4)}`;
    return {
      schemaVersion: 1 as const,
      taskId,
      workflowId: null,
      runId: null,
      actionId: null,
      revision: 1,
      source: {
        system,
        agentId: agentId.trim() || 'workspace-agent',
        type: sourceType,
      },
      title: title.trim(),
      description: description.trim(),
      objective: description.trim(),
      requestType,
      approvalGate,
      category: category.trim() || 'General',
      priority,
      risk,
      estimatedCost: {
        amount: Math.max(0, Number.parseFloat(estimatedCost) || 0),
        currency: 'USD',
      },
      estimatedMinutes: Math.max(0, Number.parseInt(estimatedMinutes, 10) || 1),
      proposedActions: actions,
      requiredTools: Array.from(
        new Set(actions.map((a) => a.tool).filter((t): t is string => Boolean(t))),
      ),
      requiredPermissions: permissionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      affectedResources: resourcesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      dependencies: [],
      expectedOutput: expectedOutput.trim(),
      executionMethod: executionMethod.trim(),
      attachments: [],
      status: 'pending_approval' as const,
      expiresAt: null,
      metadata: {},
    };
  }, [
    system,
    agentId,
    sourceType,
    requestType,
    approvalGate,
    title,
    description,
    category,
    priority,
    risk,
    estimatedCost,
    estimatedMinutes,
    actions,
    permissionsText,
    resourcesText,
    expectedOutput,
    executionMethod,
  ]);

  const handleValidate = () => {
    const res = validateIncomingApprovalRequest(builtPayload);
    if (res.valid) {
      setValidationState({ valid: true });
      toast.success('Schema validation passed', {
        description: 'Request payload conforms to ApprovalRequest v1 schema.',
      });
    } else {
      setValidationState({ valid: false, errors: res.errors });
      toast.error('Validation failed', { description: res.errors[0] });
    }
  };

  const handleSubmit = (asDraft: boolean) => {
    const res = createRequest(builtPayload, { asDraft });
    if (!res.ok) {
      setValidationState({ valid: false, errors: res.errors });
      toast.error('Cannot submit request', { description: res.errors[0] });
      return;
    }
    toast.success(
      asDraft
        ? `Draft ${res.request.requestId} saved`
        : `Request ${res.request.requestId} submitted`,
      {
        description: `${res.request.source.system} · Gate ${res.request.approvalGate}`,
      },
    );
    setBuilderOpen(false);
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(importJsonText) as Record<string, unknown>;
      const check = validateIncomingApprovalRequest(parsed);
      if (!check.valid) {
        setValidationState({ valid: false, errors: check.errors });
        toast.error('Invalid request JSON', { description: check.errors[0] });
        return;
      }
      const d = check.data;
      setSystem(d.source.system);
      setAgentId(d.source.agentId);
      setSourceType(d.source.type);
      setRequestType(d.requestType);
      setApprovalGate(d.approvalGate);
      setTitle(d.title);
      setDescription(d.description);
      setCategory(d.category);
      setPriority(d.priority);
      setRisk(d.risk);
      setEstimatedCost(String(d.estimatedCost.amount));
      setEstimatedMinutes(String(d.estimatedMinutes));
      setExpectedOutput(d.expectedOutput);
      setPermissionsText(d.requiredPermissions.join(', '));
      setResourcesText(d.affectedResources.join(', '));
      setActions(d.proposedActions);
      setValidationState({ valid: true });
      toast.success('JSON imported into builder');
    } catch {
      toast.error('Malformed JSON string');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(builtPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `approval-request-${builtPayload.taskId.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Request JSON exported');
  };

  const addAction = () => {
    const nextIdx = actions.length + 1;
    setActions([
      ...actions,
      {
        actionId: `ACT-${String(nextIdx).padStart(3, '0')}`,
        capability: 'workspace.action',
        description: 'Additional proposed step',
        required: false,
        selected: true,
        tool: 'workspace_tool',
      },
    ]);
  };

  return (
    <Dialog open={builderOpen} onOpenChange={setBuilderOpen}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            Request Builder — Submit Approval Request
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Create, validate, import, or submit a structured ApprovalRequest into Workspace Approvals.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          {/* Source & Classification */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-[11px]">Requesting System</Label>
              <Select value={system} onValueChange={setSystem}>
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AGENT_SYSTEMS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px]">Request Type (16 Supported)</Label>
              <Select
                value={requestType}
                onValueChange={(v) => setRequestType(v as RequestType)}
              >
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REQUEST_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {REQUEST_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px]">Approval Gate</Label>
              <Select
                value={approvalGate}
                onValueChange={(v) => setApprovalGate(v as ApprovalGate)}
              >
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {APPROVAL_GATES.map((g) => (
                    <SelectItem key={g} value={g}>
                      {g === 'G1'
                        ? 'G1 — Task Approval'
                        : g === 'G2'
                          ? 'G2 — Action Approval'
                          : 'G3 — Product Review'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <Label className="text-[11px]">Agent ID</Label>
              <Input
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                className="h-8 text-xs font-mono mt-1"
              />
            </div>
            <div>
              <Label className="text-[11px]">Source Kind</Label>
              <Select
                value={sourceType}
                onValueChange={(v) =>
                  setSourceType(v as 'ai' | 'system' | 'workflow' | 'human')
                }
              >
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ai">AI Agent</SelectItem>
                  <SelectItem value="system">System Service</SelectItem>
                  <SelectItem value="workflow">Workflow Engine</SelectItem>
                  <SelectItem value="human">Human Operator</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px]">Priority</Label>
              <Select
                value={priority}
                onValueChange={(v) => setPriority(v as PriorityLevel)}
              >
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITY_LEVELS.map((p) => (
                    <SelectItem key={p} value={p} className="capitalize">
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px]">Risk Level</Label>
              <Select value={risk} onValueChange={(v) => setRisk(v as RiskLevel)}>
                <SelectTrigger className="h-8 text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RISK_LEVELS.map((r) => (
                    <SelectItem key={r} value={r} className="capitalize">
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Task Name & Objective */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Label className="text-[11px]">Task Name / Request Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-8 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-[11px]">Category</Label>
              <Input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-8 text-xs mt-1"
              />
            </div>
          </div>

          <div>
            <Label className="text-[11px]">Objective &amp; Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="text-xs mt-1"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <Label className="text-[11px]">Estimated Cost (USD)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                className="h-8 text-xs font-mono mt-1"
              />
            </div>
            <div>
              <Label className="text-[11px]">Est. Minutes</Label>
              <Input
                type="number"
                min="0"
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="h-8 text-xs font-mono mt-1"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[11px]">Expected Output</Label>
              <Input
                value={expectedOutput}
                onChange={(e) => setExpectedOutput(e.target.value)}
                className="h-8 text-xs mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-[11px]">Required Permissions (comma-separated)</Label>
              <Input
                value={permissionsText}
                onChange={(e) => setPermissionsText(e.target.value)}
                className="h-8 text-xs font-mono mt-1"
              />
            </div>
            <div>
              <Label className="text-[11px]">Affected Resources (comma-separated)</Label>
              <Input
                value={resourcesText}
                onChange={(e) => setResourcesText(e.target.value)}
                className="h-8 text-xs font-mono mt-1"
              />
            </div>
          </div>

          {/* Proposed Actions Editor */}
          <div className="border border-border rounded-sm p-3 space-y-2 bg-background/50">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Proposed Actions ({actions.length})
              </span>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={addAction}>
                <Plus className="h-3 w-3 mr-1" /> Add Action
              </Button>
            </div>
            <div className="space-y-2">
              {actions.map((act, idx) => (
                <div
                  key={act.actionId + idx}
                  className="grid grid-cols-12 gap-2 items-center p-2 border border-border rounded-sm bg-card"
                >
                  <Input
                    value={act.capability}
                    onChange={(e) => {
                      const next = [...actions];
                      next[idx] = { ...act, capability: e.target.value };
                      setActions(next);
                    }}
                    placeholder="capability"
                    className="col-span-3 h-7 text-[11px] font-mono"
                  />
                  <Input
                    value={act.description}
                    onChange={(e) => {
                      const next = [...actions];
                      next[idx] = { ...act, description: e.target.value };
                      setActions(next);
                    }}
                    placeholder="description"
                    className="col-span-5 h-7 text-[11px]"
                  />
                  <label className="col-span-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Checkbox
                      checked={act.required}
                      onCheckedChange={(v) => {
                        const next = [...actions];
                        next[idx] = { ...act, required: Boolean(v) };
                        setActions(next);
                      }}
                    />
                    Required
                  </label>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="col-span-1 h-7 w-7 text-muted-foreground hover:text-status-rejected"
                    onClick={() => setActions(actions.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Validation Output */}
          {validationState && (
            <div
              className={`p-2.5 border rounded-sm text-xs ${
                validationState.valid
                  ? 'border-status-approved/40 bg-status-approved/10 text-status-approved'
                  : 'border-status-rejected/40 bg-status-rejected/10 text-status-rejected'
              }`}
            >
              {validationState.valid ? (
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Schema validation passed. Ready to submit.</span>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="font-semibold">Validation Errors:</div>
                  {validationState.errors.map((err) => (
                    <div key={err} className="font-mono text-[11px]">
                      • {err}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Optional JSON Import / Preview */}
          {showJson && (
            <div className="space-y-2 border border-border rounded-sm p-3 bg-background/60">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-muted-foreground">
                  JSON Payload &amp; Import
                </span>
                <Badge variant="outline" className="text-[10px] font-mono rounded-sm">
                  schemaVersion: 1
                </Badge>
              </div>
              <pre className="p-2 bg-black/40 border border-border rounded-sm text-[11px] font-mono max-h-36 overflow-y-auto">
                {JSON.stringify(builtPayload, null, 2)}
              </pre>
              <Textarea
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder="Paste ApprovalRequest JSON here to import into builder..."
                rows={3}
                className="text-[11px] font-mono"
              />
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleImportJson}>
                <Upload className="h-3 w-3 mr-1" /> Apply Imported JSON
              </Button>
            </div>
          )}

          {/* Builder Actions Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleValidate}>
              Validate Request
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-xs"
              onClick={() => setShowJson((v) => !v)}
            >
              <FileJson className="h-3.5 w-3.5 mr-1.5" />
              {showJson ? 'Hide JSON' : 'Import / Preview JSON'}
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleExportJson}>
              <Download className="h-3.5 w-3.5 mr-1.5" /> Export JSON
            </Button>

            <div className="ml-auto flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                className="h-8 text-xs"
                onClick={() => handleSubmit(true)}
              >
                Save Draft
              </Button>
              <Button
                size="sm"
                className="h-8 text-xs bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
                onClick={() => handleSubmit(false)}
              >
                <Send className="h-3.5 w-3.5" /> Submit Request
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
