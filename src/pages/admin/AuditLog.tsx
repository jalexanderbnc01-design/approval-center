import { useMemo, useState } from 'react';
import { Download, History, Search } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import { APPROVAL_EVENT_TYPES } from '@/schemas/ApprovalEvent';

export default function AuditLog() {
  const { events } = useWorkspaceCenter();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const filtered = useMemo(() => {
    return events.filter((ev) => {
      if (typeFilter !== 'all' && ev.eventType !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return `${ev.eventId} ${ev.eventType} ${ev.requestId} ${ev.taskId} ${ev.actor} ${ev.summary}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [events, typeFilter, search]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `workspace-approvals-audit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} audit events`);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Audit Log"
          description="Append-only event ledger recording every submission, decision, state transition, wait/resume, and deliverable"
        >
          <Button variant="outline" size="sm" className="h-9 text-xs" onClick={handleExport}>
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export JSON ({filtered.length})
          </Button>
        </PageHeader>

        <Card className="border-border bg-card">
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Event Stream ({filtered.length})</CardTitle>
                <CardDescription className="text-xs">
                  Idempotent, deduplicated event history across Demo, Simulation, and Live operations
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search request, actor, summary..."
                    className="pl-8 h-8 text-xs"
                  />
                </div>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-8 w-52 text-xs">
                    <SelectValue placeholder="Event type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Event Types</SelectItem>
                    {APPROVAL_EVENT_TYPES.map((t) => (
                      <SelectItem key={t} value={t} className="font-mono text-xs">
                        {t}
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
                      <TableHead className="text-xs">Timestamp</TableHead>
                      <TableHead className="text-xs">Event Type</TableHead>
                      <TableHead className="text-xs">Request / Rev</TableHead>
                      <TableHead className="text-xs">Actor</TableHead>
                      <TableHead className="text-xs">Transition</TableHead>
                      <TableHead className="text-xs">Summary</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((ev) => (
                      <TableRow key={ev.eventId}>
                        <TableCell className="font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                          {new Date(ev.timestamp).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="font-mono text-[11px] text-primary border-primary/30 bg-primary/10 rounded-sm"
                          >
                            {ev.eventType}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs whitespace-nowrap">
                          {ev.requestId} · r{ev.revision}
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-medium">{ev.actor}</span>{' '}
                          <span className="text-[10px] font-mono text-muted-foreground">
                            ({ev.actorType})
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                          {ev.fromStatus ? `${ev.fromStatus} → ` : ''}
                          {ev.toStatus || '—'}
                        </TableCell>
                        <TableCell className="text-xs text-foreground max-w-md">
                          {ev.summary}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="p-8">
                <EmptyState
                  icon={History}
                  title="No audit events recorded yet"
                  description="Approve, reject, submit, or simulate a request to generate immutable audit events."
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
