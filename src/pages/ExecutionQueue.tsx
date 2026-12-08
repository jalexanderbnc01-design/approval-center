import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ListOrdered,
  Pause,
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
  PriorityBadge,
  RiskBadge,
  SourceSystemBadge,
} from '@/components/workspace/StatusBadges';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import { RequestService } from '@/services/RequestService';

export default function ExecutionQueue() {
  const { requests, settings, executeControl, refresh } = useWorkspaceCenter();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const queued = useMemo(() => {
    return requests
      .filter((r) => r.status === 'queued')
      .sort((a, b) => (a.queuePosition ?? 999) - (b.queuePosition ?? 999));
  }, [requests]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.requestId === selectedId) ?? null,
    [requests, selectedId],
  );

  const handleStart = (requestId: string) => {
    const res = RequestService.startQueuedRequest(requestId);
    if (!res.ok) {
      toast.error('Cannot start queued operation', { description: res.error });
      return;
    }
    refresh();
    toast.success(`${requestId} started execution`);
  };

  const handleCancel = async (requestId: string) => {
    const res = await executeControl({ requestId, control: 'revoke' });
    if (!res.ok) {
      toast.error('Cannot revoke', { description: res.error });
      return;
    }
    toast.success(`${requestId} removed from queue`);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Execution Queue"
          description="Manage authorized operations awaiting execution order and dispatch"
        />

        {settings.masterExecutionPaused && (
          <div className="p-3 border border-status-rejected/40 bg-status-rejected/10 rounded-sm text-xs text-status-rejected">
            Master Execution Pause is active. Queued operations cannot start until global execution is resumed in the header.
          </div>
        )}

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base">Ordered Queue ({queued.length})</CardTitle>
            <CardDescription className="text-xs">
              Reorder priority, pause individual items, or dispatch immediately
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {queued.length > 0 ? (
              queued.map((req, idx) => (
                <div
                  key={req.requestId}
                  className="p-4 border border-border rounded-sm bg-background/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="h-8 w-8 rounded-sm bg-secondary border border-border flex items-center justify-center font-mono text-xs font-semibold shrink-0">
                      #{idx + 1}
                    </div>
                    <div
                      className="space-y-1.5 cursor-pointer flex-1 min-w-0"
                      onClick={() => setSelectedId(req.requestId)}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {req.requestId}
                        </span>
                        <SourceSystemBadge system={req.source.system} />
                        <GateBadge gate={req.approvalGate} compact />
                        <RiskBadge risk={req.risk} />
                        <PriorityBadge priority={req.priority} />
                        <ApprovalStatusBadge status={req.status} />
                        {req.queuePaused && (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-status-pending/40 text-status-pending rounded-sm"
                          >
                            Item Paused
                          </Badge>
                        )}
                      </div>
                      <div className="text-sm font-medium text-foreground truncate">
                        {req.title}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Est {req.estimatedMinutes}m · Est Cost ${req.estimatedCost.amount.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      size="icon"
                      variant="outline"
                      className="h-8 w-8"
                      disabled={idx === 0}
                      onClick={() => {
                        RequestService.moveQueueItem(req.requestId, 'up');
                        refresh();
                      }}
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      className="h-8 w-8"
                      disabled={idx === queued.length - 1}
                      onClick={() => {
                        RequestService.moveQueueItem(req.requestId, 'down');
                        refresh();
                      }}
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => {
                        RequestService.toggleQueuePause(req.requestId);
                        refresh();
                      }}
                    >
                      <Pause className="h-3.5 w-3.5 mr-1" />
                      {req.queuePaused ? 'Resume' : 'Pause'}
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 text-xs bg-primary text-primary-foreground hover:bg-primary/90"
                      disabled={Boolean(req.queuePaused) || settings.masterExecutionPaused}
                      onClick={() => handleStart(req.requestId)}
                    >
                      <Play className="h-3.5 w-3.5 mr-1" /> Run Now
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs border-status-rejected/40 text-status-rejected hover:bg-status-rejected/10"
                      onClick={() => void handleCancel(req.requestId)}
                    >
                      <XCircle className="h-3.5 w-3.5 mr-1" /> Cancel
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState
                icon={ListOrdered}
                title="Execution queue is empty"
                description="Use Approve & Queue on a pending request to enqueue operations here."
              />
            )}
          </CardContent>
        </Card>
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
