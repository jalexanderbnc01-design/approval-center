import { useMemo, useState } from 'react';
import { FileText, Plus, Search } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  PriorityBadge,
  RequestTypeBadge,
  RiskBadge,
  SourceSystemBadge,
} from '@/components/workspace/StatusBadges';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import {
  AGENT_SYSTEMS,
  APPROVAL_STATUSES,
  REQUEST_TYPES,
  REQUEST_TYPE_LABELS,
} from '@/schemas/ApprovalRequest';

export default function Requests() {
  const { requests, setBuilderOpen } = useWorkspaceCenter();
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      if (sourceFilter !== 'all' && r.source.system !== sourceFilter) return false;
      if (typeFilter !== 'all' && r.requestType !== typeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${r.requestId} ${r.taskId} ${r.title} ${r.description} ${r.source.system} ${r.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, sourceFilter, typeFilter, statusFilter, search]);

  const activeRequest = useMemo(
    () => requests.find((r) => r.requestId === selectedRequestId) ?? null,
    [requests, selectedRequestId],
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="All Requests"
          description="Complete authorization ledger across all AI agents, workflows, and system services"
        >
          <Button size="sm" className="h-9 text-xs gap-1.5" onClick={() => setBuilderOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New Request
          </Button>
        </PageHeader>

        <Card className="border-border bg-card">
          <CardHeader className="pb-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Authorization Ledger</CardTitle>
                <CardDescription className="text-xs">
                  Showing {filtered.length} of {requests.length} requests — click any row to inspect or decide
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ID, title, agent..."
                    className="pl-8 h-8 text-xs"
                  />
                </div>
                <Select value={sourceFilter} onValueChange={setSourceFilter}>
                  <SelectTrigger className="h-8 w-40 text-xs">
                    <SelectValue placeholder="Source" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sources</SelectItem>
                    {AGENT_SYSTEMS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-8 w-44 text-xs">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Request Types</SelectItem>
                    {REQUEST_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {REQUEST_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-8 w-40 text-xs">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    {APPROVAL_STATUSES.map((st) => (
                      <SelectItem key={st} value={st} className="capitalize">
                        {st.replace(/_/g, ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filtered.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">ID</TableHead>
                      <TableHead className="text-xs">Source</TableHead>
                      <TableHead className="text-xs">Request</TableHead>
                      <TableHead className="text-xs">Type</TableHead>
                      <TableHead className="text-xs">Gate</TableHead>
                      <TableHead className="text-xs">Risk</TableHead>
                      <TableHead className="text-xs">Priority</TableHead>
                      <TableHead className="text-xs text-right">Est Cost</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((req) => (
                      <TableRow
                        key={req.requestId}
                        className="cursor-pointer hover:bg-secondary/40"
                        onClick={() => setSelectedRequestId(req.requestId)}
                      >
                        <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {req.requestId}
                        </TableCell>
                        <TableCell>
                          <SourceSystemBadge system={req.source.system} />
                        </TableCell>
                        <TableCell className="max-w-[280px]">
                          <div className="text-xs font-medium text-foreground truncate">
                            {req.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {req.category} · rev #{req.revision}
                          </div>
                        </TableCell>
                        <TableCell>
                          <RequestTypeBadge requestType={req.requestType} />
                        </TableCell>
                        <TableCell>
                          <GateBadge gate={req.approvalGate} compact />
                        </TableCell>
                        <TableCell>
                          <RiskBadge risk={req.risk} />
                        </TableCell>
                        <TableCell>
                          <PriorityBadge priority={req.priority} />
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          ${req.estimatedCost.amount.toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <ApprovalStatusBadge status={req.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="p-8">
                <EmptyState
                  icon={FileText}
                  title="No matching requests"
                  description="Adjust your search query or filters, or submit a new request."
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Sheet
        open={Boolean(activeRequest)}
        onOpenChange={(open) => !open && setSelectedRequestId(null)}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 bg-card border-border flex flex-col"
        >
          <SheetTitle className="sr-only">
            {activeRequest?.title || 'Request Inspector'}
          </SheetTitle>
          <RequestInspector request={activeRequest} />
        </SheetContent>
      </Sheet>
    </AppLayout>
  );
}
