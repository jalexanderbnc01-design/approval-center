import { useMemo, useState } from 'react';
import { FileCheck, ListOrdered, Play, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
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

export default function ApprovedRequests() {
  const { requests, executeControl } = useWorkspaceCenter();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const items = useMemo(
    () => requests.filter((r) => ['approved', 'scheduled'].includes(r.status)),
    [requests],
  );

  const selectedRequest = useMemo(
    () => requests.find((r) => r.requestId === selectedId) ?? null,
    [requests, selectedId],
  );

  const handleDispatch = async (
    requestId: string,
    control: 'approve_and_run' | 'approve_and_queue' | 'revoke',
  ) => {
    const res = await executeControl({
      requestId,
      control,
      confirmedSensitive: true,
    });
    if (!res.ok) {
      toast.error('Action failed', { description: res.error });
      return;
    }
    toast.success(res.message);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Approved Requests"
          description="Authorized and scheduled operations awaiting dispatch or manual revocation"
        />

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base">Authorized Queue ({items.length})</CardTitle>
            <CardDescription className="text-xs">
              Requests authorized by a human operator that have not yet begun execution
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {items.length > 0 ? (
              items.map((req) => (
                <div
                  key={req.requestId}
                  className="p-4 border border-border rounded-sm bg-background/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div
                    className="space-y-1.5 cursor-pointer flex-1"
                    onClick={() => setSelectedId(req.requestId)}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {req.requestId}
                      </span>
                      <SourceSystemBadge system={req.source.system} />
                      <GateBadge gate={req.approvalGate} compact />
                      <RiskBadge risk={req.risk} />
                      <ApprovalStatusBadge status={req.status} />
                    </div>
                    <div className="text-sm font-medium text-foreground">{req.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {req.scheduledFor
                        ? `Scheduled for ${new Date(req.scheduledFor).toLocaleString()}`
                        : req.description}
                    </div>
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
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => void handleDispatch(req.requestId, 'approve_and_queue')}
                    >
                      <ListOrdered className="h-3.5 w-3.5 mr-1.5" /> Queue
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 text-xs bg-primary text-primary-foreground hover:bg-primary/90"
                      onClick={() => void handleDispatch(req.requestId, 'approve_and_run')}
                    >
                      <Play className="h-3.5 w-3.5 mr-1.5" /> Run Now
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs border-status-rejected/40 text-status-rejected hover:bg-status-rejected/10"
                      onClick={() => void handleDispatch(req.requestId, 'revoke')}
                    >
                      <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Revoke
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState
                icon={FileCheck}
                title="No approved requests waiting"
                description="Approved or scheduled items will appear here prior to execution."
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
