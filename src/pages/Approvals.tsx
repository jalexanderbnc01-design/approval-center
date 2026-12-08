import { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Filter, Plus, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RequestInspector } from '@/components/workspace/RequestInspector';
import {
  ApprovalStatusBadge,
  GateBadge,
  PriorityBadge,
  RiskBadge,
  SourceSystemBadge,
} from '@/components/workspace/StatusBadges';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import {
  AGENT_SYSTEMS,
  PRIORITY_LEVELS,
  REQUEST_TYPES,
  REQUEST_TYPE_LABELS,
  RISK_LEVELS,
} from '@/schemas/ApprovalRequest';

const INBOX_STATUSES = [
  'pending_approval',
  'in_review',
  'waiting',
  'proposed',
  'deferred',
  'changes_requested',
];

export default function Approvals() {
  const [searchParams] = useSearchParams();
  const { requests, setBuilderOpen } = useWorkspaceCenter();

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [includeAllStatuses, setIncludeAllStatuses] = useState(false);

  const inboxRequests = useMemo(() => {
    return requests.filter((r) => {
      if (!includeAllStatuses && !INBOX_STATUSES.includes(r.status)) return false;
      if (sourceFilter !== 'all' && r.source.system !== sourceFilter) return false;
      if (riskFilter !== 'all' && r.risk !== riskFilter) return false;
      if (priorityFilter !== 'all' && r.priority !== priorityFilter) return false;
      if (typeFilter !== 'all' && r.requestType !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${r.requestId} ${r.taskId} ${r.title} ${r.description} ${r.source.system}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    requests,
    includeAllStatuses,
    sourceFilter,
    riskFilter,
    priorityFilter,
    typeFilter,
    search,
  ]);

  const initialParamId = searchParams.get('requestId');
  const [selectedId, setSelectedId] = useState<string | null>(initialParamId);

  useEffect(() => {
    if (initialParamId) {
      setSelectedId(initialParamId);
      return;
    }
    if (
      !selectedId ||
      !inboxRequests.some((r) => r.requestId === selectedId)
    ) {
      setSelectedId(inboxRequests[0]?.requestId ?? null);
    }
  }, [initialParamId, inboxRequests, selectedId]);

  const selectedRequest = useMemo(
    () =>
      requests.find((r) => r.requestId === selectedId) ??
      inboxRequests[0] ??
      null,
    [requests, selectedId, inboxRequests],
  );

  const pendingCount = requests.filter((r) =>
    ['pending_approval', 'in_review', 'proposed'].includes(r.status),
  ).length;
  const waitingCount = requests.filter((r) => r.status === 'waiting').length;

  return (
    <AppLayout fullBleed>
      {/* Top Subheader */}
      <div className="px-4 py-3 border-b border-border bg-card/80 flex flex-wrap items-center gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-primary" />
          <h1 className="text-sm font-semibold text-foreground">
            Pending Approvals — Human Confirmation Inbox
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Badge
            variant="outline"
            className="font-mono bg-status-pending/15 text-status-pending border-status-pending/35 rounded-sm"
          >
            {pendingCount} Pending G1
          </Badge>
          <Badge
            variant="outline"
            className="font-mono bg-status-change-requested/15 text-status-change-requested border-status-change-requested/35 rounded-sm"
          >
            {waitingCount} Waiting G2
          </Badge>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button
            size="sm"
            variant={includeAllStatuses ? 'secondary' : 'outline'}
            className="h-7 text-xs"
            onClick={() => setIncludeAllStatuses((v) => !v)}
          >
            <Filter className="h-3 w-3 mr-1" />
            {includeAllStatuses ? 'Inbox Only' : 'Show All Statuses'}
          </Button>
          <Button
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={() => setBuilderOpen(true)}
          >
            <Plus className="h-3 w-3" /> New Request
          </Button>
        </div>
      </div>

      {/* Resizable Split-Pane Interface (§06) */}
      <div className="flex-1 min-h-[calc(100vh-7.5rem)] flex flex-col">
        <ResizablePanelGroup direction="horizontal" className="flex-1 min-h-0">
          {/* Left Panel: Request List + Search + Filters */}
          <ResizablePanel defaultSize={36} minSize={24} maxSize={55} className="flex flex-col bg-background">
            <div className="p-3 border-b border-border space-y-2 shrink-0 bg-card/40">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search requests, IDs, agents..."
                  className="pl-8 h-8 text-xs bg-card"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <Select value={sourceFilter} onValueChange={setSourceFilter}>
                  <SelectTrigger className="h-7 text-[11px] bg-card">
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
                  <SelectTrigger className="h-7 text-[11px] bg-card">
                    <SelectValue placeholder="Request Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    {REQUEST_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {REQUEST_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={riskFilter} onValueChange={setRiskFilter}>
                  <SelectTrigger className="h-7 text-[11px] bg-card">
                    <SelectValue placeholder="Risk" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Risks</SelectItem>
                    {RISK_LEVELS.map((r) => (
                      <SelectItem key={r} value={r} className="capitalize">
                        {r} risk
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                  <SelectTrigger className="h-7 text-[11px] bg-card">
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Priorities</SelectItem>
                    {PRIORITY_LEVELS.map((p) => (
                      <SelectItem key={p} value={p} className="capitalize">
                        {p} priority
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-border">
              {inboxRequests.map((req) => {
                const isSelected = selectedRequest?.requestId === req.requestId;
                return (
                  <button
                    key={req.requestId}
                    type="button"
                    onClick={() => setSelectedId(req.requestId)}
                    className={`w-full text-left p-3.5 transition-colors space-y-2 ${
                      isSelected
                        ? 'bg-secondary/80 border-l-2 border-primary'
                        : 'hover:bg-secondary/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {req.requestId}
                        </span>
                        <GateBadge gate={req.approvalGate} compact />
                      </div>
                      <ApprovalStatusBadge status={req.status} />
                    </div>

                    <div className="text-xs font-semibold text-foreground leading-snug line-clamp-2">
                      {req.title}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <SourceSystemBadge system={req.source.system} />
                      <RiskBadge risk={req.risk} />
                      <span className="ml-auto flex items-center gap-2 text-[11px] font-mono text-muted-foreground tabular-nums">
                        <PriorityBadge priority={req.priority} />
                        <span>${req.estimatedCost.amount.toFixed(2)}</span>
                      </span>
                    </div>
                  </button>
                );
              })}

              {inboxRequests.length === 0 && (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  No requests match your current filters.
                </div>
              )}
            </div>
          </ResizablePanel>

          <ResizableHandle withHandle />

          {/* Right Panel: Dynamic Human Confirmation Inspector */}
          <ResizablePanel defaultSize={64} minSize={40} className="flex flex-col bg-card">
            <RequestInspector request={selectedRequest} />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </AppLayout>
  );
}
