import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useWorkspaceApprovals } from '@/contexts/WorkspaceApprovalsContext';
import {
  ApprovalGate,
  PriorityLevel,
  REQUEST_SOURCE_SYSTEMS,
  RequestSourceSystem,
  RiskLevel,
  WORKSPACE_CATEGORIES,
  WorkspaceCategory,
} from '@/types/workspaceApprovals';

interface NewWorkspaceRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CREATABLE_CATEGORIES = WORKSPACE_CATEGORIES.filter((c): c is WorkspaceCategory => c !== 'All Categories');

export function NewWorkspaceRequestDialog({ open, onOpenChange }: NewWorkspaceRequestDialogProps) {
  const { createRequest, mode } = useWorkspaceApprovals();
  const [taskName, setTaskName] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [source, setSource] = useState<RequestSourceSystem>('Manual User Request');
  const [category, setCategory] = useState<WorkspaceCategory>('AI Operations');
  const [approvalGate, setApprovalGate] = useState<ApprovalGate>('G1');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [risk, setRisk] = useState<RiskLevel>('medium');
  const [objective, setObjective] = useState('');
  const [reason, setReason] = useState('');
  const [expectedDeliverable, setExpectedDeliverable] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('0.10');
  const [stepsText, setStepsText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const costNum = Number(estimatedCost);
    if (!taskName.trim()) {
      setError('Task name is required.');
      return;
    }
    if (!shortDescription.trim()) {
      setError('Short description is required.');
      return;
    }
    if (Number.isNaN(costNum) || costNum < 0) {
      setError('Estimated API cost must be 0 or greater.');
      return;
    }

    setSubmitting(true);
    const created = await createRequest({
      taskName,
      shortDescription,
      source,
      category,
      approvalGate,
      priority,
      risk,
      objective,
      reason,
      expectedDeliverable,
      estimatedCostUsd: costNum,
      estimatedDurationSec: 90,
      executionMethod: source === 'Manual User Request' ? 'Manual Trigger' : `${source} Runtime`,
      assignedAgent: source,
      stepTitles: stepsText.split('\n'),
    });
    setSubmitting(false);

    if (created) {
      setTaskName('');
      setShortDescription('');
      setObjective('');
      setReason('');
      setExpectedDeliverable('');
      setStepsText('');
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Workspace Approval Request</DialogTitle>
          <DialogDescription>
            Submit a task proposal into {mode === 'simulation' ? 'Simulation Mode' : 'Live Workspace Approvals'}. Approval and execution remain separate steps.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-xs text-status-rejected bg-status-rejected/10 border border-status-rejected/30 px-3 py-2">{error}</p>}

          <div className="space-y-1.5">
            <Label htmlFor="wa-task-name">Task Name</Label>
            <Input id="wa-task-name" value={taskName} onChange={(e) => setTaskName(e.target.value)} placeholder="e.g., Rotate staging webhook signing key" required />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wa-short-desc">Short Description</Label>
            <Input id="wa-short-desc" value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} placeholder="Concise summary shown in inbox and tables" required />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Source System</Label>
              <Select value={source} onValueChange={(v) => setSource(v as RequestSourceSystem)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REQUEST_SOURCE_SYSTEMS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as WorkspaceCategory)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CREATABLE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Approval Gate</Label>
              <Select value={approvalGate} onValueChange={(v) => setApprovalGate(v as ApprovalGate)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="G1">G1 — Task</SelectItem>
                  <SelectItem value="G2">G2 — Action</SelectItem>
                  <SelectItem value="G3">G3 — Product</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as PriorityLevel)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Risk Level</Label>
              <Select value={risk} onValueChange={(v) => setRisk(v as RiskLevel)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="wa-cost">Est. API Cost (USD)</Label>
              <Input id="wa-cost" type="number" step="0.01" min="0" value={estimatedCost} onChange={(e) => setEstimatedCost(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wa-deliverable">Expected Deliverable</Label>
              <Input id="wa-deliverable" value={expectedDeliverable} onChange={(e) => setExpectedDeliverable(e.target.value)} placeholder="e.g., Verification report" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wa-objective">Task Objective & Reason</Label>
            <Textarea id="wa-objective" rows={2} value={objective} onChange={(e) => setObjective(e.target.value)} placeholder="What this request aims to achieve and why now..." />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wa-steps">Proposed Execution Steps (one per line)</Label>
            <Textarea id="wa-steps" rows={3} value={stepsText} onChange={(e) => setStepsText(e.target.value)} placeholder={"1. Snapshot current configuration\n2. Apply staged update\n3. Run verification check"} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Proposal'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}