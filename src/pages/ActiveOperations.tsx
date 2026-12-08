import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Play,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { RequestInspector } from '@/components/workspace/RequestInspector';
import {
  ApprovalStatusBadge,
  GateBadge,
  RiskBadge,
  SourceSystemBadge,
} from '@/components/workspace/StatusBadges';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import { RequestService } from '@/services/RequestService';

export default function ActiveOperations() {
  const { requests, executeControl, refresh } = useWorkspaceCenter();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeItems = useMemo(
    () => requests.filter((r) => ['running', 'waiting', 'verifying'].includes(r.status)),
    [requests],
  );

  const selectedRequest = useMemo(
    () => requests.find((r) => r.requestId === selectedId) ?? null,
    [requests, selectedId],
  );

  const handleResumeG2 = async (requestId: string) => {
    const res = await executeControl({
      requestId,
      control: 'approve_and_run',
      confirmedSensitive: true,
    });
    if (!res.ok) {
      toast.error('Unable to resume G2 operation', { description: res.error });
      return;
    }
    toast.success(res.message);
  };

  const handleFinishToReview = (requestId: string) => {
    const res = RequestService.completeOperation(requestId, true);
    if (!res.ok) {
      toast.error('Failed to submit deliverable', { description: res.error });
      return;
    }
    refresh();
    toast.success(`${requestId} finished execution -> Gate G3 Product Review`);
  };

  const handleFail = (requestId: string) => {
    const res = RequestService.failOperation(requestId, 'Operator halted active operation');
    if (!res.ok) {
      toast.error('Cannot mark failed', { description: res.error });
      return;
    }
    refresh();
    toast.warning(`${requestId} marked failed`);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Active Operations"
          description="Monitor running AI executions, step logs, and Gate G2 mid-execution checkpoints"
        />

        <div className="space-y-4">
          {activeItems.length > 0 ? (
            activeItems.map((req) => {
              const logs = Array.isArray(req.metadata?.logs)
                ? (req.metadata.logs as string[])
                : [];
              const completedSteps = req.proposedActions.filter(
                (a) => a.status === 'completed',
              ).length;
              return (
                <Card key={req.requestId} className="border-border bg-card">
                  <CardHeader className="pb-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            {req.requestId}
                          </span>
                          {req.runId && (
                            <Badge variant="outline" className="font-mono text-[10px] rounded-sm">
                              {req.runId}
                            </Badge>
                          )}
                          <SourceSystemBadge system={req.source.system} />
                          <GateBadge gate={req.approvalGate} />
                          <RiskBadge risk={req.risk} />
                          <ApprovalStatusBadge status={req.status} />
                        </div>
                        <CardTitle className="text-base">{req.title}</CardTitle>
                        <CardDescription className="text-xs">
                          {completedSteps}/{req.proposedActions.length} steps completed ·{' '}
                          {req.executionMethod || req.source.agentId}
                        </CardDescription>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => setSelectedId(req.requestId)}
                        >
                          Inspect
                        </Button>
                        {req.status === 'waiting' ? (
                          <Button
                            size="sm"
                            className="h-8 text-xs bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
                            onClick={() => void handleResumeG2(req.requestId)}
                          >
                            <Play className="h-3.5 w-3.5" /> Approve G2 &amp; Resume
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            className="h-8 text-xs bg-status-product-review text-primary-foreground hover:bg-status-product-review/90 gap-1.5"
                            onClick={() => handleFinishToReview(req.requestId)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Complete &rarr; G3 Review
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs border-status-rejected/40 text-status-rejected hover:bg-status-rejected/10"
                          onClick={() => handleFail(req.requestId)}
                        >
                          <XCircle className="h-3.5 w-3.5 mr-1" /> Abort
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {req.status === 'waiting' && (
                      <div className="p-2.5 border border-status-pending/40 bg-status-pending/10 rounded-sm text-xs flex items-center gap-2 text-status-pending">
                        <Clock className="h-4 w-4 shrink-0 animate-pulse" />
                        <span>
                          {(req.metadata?.waitingPrompt as string) ||
                            `Paused at Gate G2 (${req.actionId || 'sensitive action'}) without losing completed steps.`}
                        </span>
                      </div>
                    )}

                    {/* Step Progress Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {req.proposedActions.map((act) => (
                        <div
                          key={act.actionId}
                          className="p-2 border border-border rounded-sm bg-background/60 text-xs"
                        >
                          <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                            <span>{act.actionId}</span>
                            <span className="uppercase">{act.status || 'pending'}</span>
                          </div>
                          <div className="font-medium text-foreground mt-0.5 truncate">
                            {act.description}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Execution Logs */}
                    {logs.length > 0 && (
                      <div className="p-2.5 bg-black/50 border border-border rounded-sm font-mono text-[11px] text-muted-foreground space-y-0.5 max-h-32 overflow-y-auto">
                        {logs.slice(-6).map((line, i) => (
                          <div key={i}>{line}</div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card className="border-border bg-card">
              <CardContent className="p-8">
                <EmptyState
                  icon={Activity}
                  title="No active operations running"
                  description="Approve & Run a request or start one from the Execution Queue to monitor live progress here."
                />
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Sheet
        open={Boolean(selectedRequest)}
        onOpenChange={(open) => !open && setSelectedId(null)}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 bg-card border-border flex flex-col"
        >
          <SheetTitle className="sr-only">
            {selectedRequest?.title || 'Request Inspector'}
          </SheetTitle>
          <RequestInspector request={selectedRequest} />
        </SheetContent>
      </Sheet>
    </AppLayout>
  );
}
