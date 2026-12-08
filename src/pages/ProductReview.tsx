import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  PackageCheck,
  RotateCcw,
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
import { Textarea } from '@/components/ui/textarea';
import { RequestInspector } from '@/components/workspace/RequestInspector';
import {
  ApprovalStatusBadge,
  GateBadge,
  SourceSystemBadge,
} from '@/components/workspace/StatusBadges';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import { RequestService } from '@/services/RequestService';

export default function ProductReview() {
  const { requests, executeControl, refresh } = useWorkspaceCenter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const deliverables = useMemo(
    () => requests.filter((r) => r.status === 'product_review' && !r.deliverable?.archived),
    [requests],
  );

  const selectedRequest = useMemo(
    () => requests.find((r) => r.requestId === selectedId) ?? null,
    [requests, selectedId],
  );

  const handleDecision = async (
    requestId: string,
    control: 'approve' | 'request_changes' | 'reject',
  ) => {
    const res = await executeControl({
      requestId,
      control,
      additionalInstructions: notesById[requestId] || '',
      explanation: notesById[requestId] || '',
      confirmedSensitive: true,
    });
    if (!res.ok) {
      toast.error('Review action failed', { description: res.error });
      return;
    }
    toast.success(res.message);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Product Review (Gate G3)"
          description="Verify final deliverables, artifacts, and cost reports before marking tasks complete"
        />

        {deliverables.length > 0 ? (
          <div className="space-y-4">
            {deliverables.map((req) => (
              <Card key={req.requestId} className="border-border bg-card">
                <CardHeader>
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {req.requestId}
                        </span>
                        <SourceSystemBadge system={req.source.system} />
                        <GateBadge gate="G3" />
                        <ApprovalStatusBadge status={req.status} />
                      </div>
                      <CardTitle className="text-base">
                        {req.deliverable?.title || req.title}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {req.deliverable?.summary || req.description}
                      </CardDescription>
                    </div>

                    <div className="text-xs font-mono text-right shrink-0">
                      <div>Est: ${req.estimatedCost.amount.toFixed(2)}</div>
                      {req.actualCost && (
                        <div className="text-status-approved">
                          Actual: ${req.actualCost.amount.toFixed(2)}
                        </div>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {req.deliverable && (
                    <div className="p-3 border border-border rounded-sm bg-background/70 space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {req.deliverable.files.map((f) => (
                          <Badge
                            key={f}
                            variant="secondary"
                            className="font-mono text-[11px] rounded-sm"
                          >
                            {f}
                          </Badge>
                        ))}
                      </div>
                      <pre className="text-xs font-mono text-foreground whitespace-pre-wrap p-2 bg-card border border-border rounded-sm">
                        {req.deliverable.previewContent}
                      </pre>
                    </div>
                  )}

                  <Textarea
                    value={notesById[req.requestId] || ''}
                    onChange={(e) =>
                      setNotesById({ ...notesById, [req.requestId]: e.target.value })
                    }
                    placeholder="Optional G3 review feedback or revision notes..."
                    rows={2}
                    className="text-xs bg-background"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      className="h-8 text-xs bg-status-approved text-primary-foreground hover:bg-status-approved/90 gap-1.5"
                      onClick={() => void handleDecision(req.requestId, 'approve')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve Deliverable
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs border-status-change-requested/40 text-status-change-requested hover:bg-status-change-requested/10 gap-1.5"
                      onClick={() => void handleDecision(req.requestId, 'request_changes')}
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Request Revision
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 text-xs bg-status-rejected text-destructive-foreground hover:bg-status-rejected/90 gap-1.5"
                      onClick={() => void handleDecision(req.requestId, 'reject')}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs ml-auto"
                      onClick={() => {
                        RequestService.archiveDeliverable(req.requestId);
                        refresh();
                        toast.info(`Archived ${req.requestId} deliverable`);
                      }}
                    >
                      <Archive className="h-3.5 w-3.5 mr-1.5" /> Archive
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs"
                      onClick={() => setSelectedId(req.requestId)}
                    >
                      Full Details
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border-border bg-card">
            <CardContent className="p-8">
              <EmptyState
                icon={PackageCheck}
                title="No deliverables awaiting G3 review"
                description="Completed AI tasks submitted for final product inspection will appear here."
              />
            </CardContent>
          </Card>
        )}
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
