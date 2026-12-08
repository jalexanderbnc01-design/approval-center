import { useMemo, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { RequestInspector } from '@/components/workspace/RequestInspector';
import {
  ApprovalStatusBadge,
  GateBadge,
  RiskBadge,
  SourceSystemBadge,
} from '@/components/workspace/StatusBadges';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';

const HISTORICAL_STATUSES = ['completed', 'rejected', 'failed', 'cancelled', 'expired'];

export default function Completed() {
  const { requests } = useWorkspaceCenter();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const items = useMemo(() => {
    return requests.filter((r) => {
      if (!HISTORICAL_STATUSES.includes(r.status)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return `${r.requestId} ${r.title} ${r.source.system} ${r.status}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [requests, search]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.requestId === selectedId) ?? null,
    [requests, selectedId],
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Completed & Historical Operations"
          description="Immutable archive of completed deliverables, rejected proposals, failed runs, and expired requests"
        />

        <Card className="border-border bg-card">
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Historical Record ({items.length})</CardTitle>
                <CardDescription className="text-xs">
                  Click any entry to review full audit trail and structured decision payload
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search completed/rejected..."
                  className="pl-8 h-8 text-xs"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {items.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">ID</TableHead>
                    <TableHead className="text-xs">System</TableHead>
                    <TableHead className="text-xs">Title</TableHead>
                    <TableHead className="text-xs">Gate</TableHead>
                    <TableHead className="text-xs">Risk</TableHead>
                    <TableHead className="text-xs text-right">Actual / Est</TableHead>
                    <TableHead className="text-xs">Outcome</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((req) => (
                    <TableRow
                      key={req.requestId}
                      className="cursor-pointer hover:bg-secondary/40"
                      onClick={() => setSelectedId(req.requestId)}
                    >
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {req.requestId}
                      </TableCell>
                      <TableCell>
                        <SourceSystemBadge system={req.source.system} />
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {req.title}
                      </TableCell>
                      <TableCell>
                        <GateBadge gate={req.approvalGate} compact />
                      </TableCell>
                      <TableCell>
                        <RiskBadge risk={req.risk} />
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        ${(req.actualCost?.amount ?? req.estimatedCost.amount).toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <ApprovalStatusBadge status={req.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="p-8">
                <EmptyState
                  icon={CheckCircle2}
                  title="No completed or historical records"
                  description="Completed deliverables and terminal requests will be archived here."
                />
              </div>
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
