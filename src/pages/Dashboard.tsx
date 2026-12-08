import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Coins,
  FileCheck,
  FileText,
  ListOrdered,
  PackageCheck,
  Plus,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import { ApprovalStatusBadge, GateBadge, SourceSystemBadge } from '@/components/workspace/StatusBadges';

export default function Dashboard() {
  const navigate = useNavigate();
  const { requests, metrics, mode, setBuilderOpen } = useWorkspaceCenter();
  const [sourceFilter, setSourceFilter] = useState('all');

  const scopedRequests = useMemo(() => {
    if (sourceFilter === 'all') return requests;
    return requests.filter((r) => r.source.system === sourceFilter);
  }, [requests, sourceFilter]);

  const systemsList = useMemo(
    () => Array.from(new Set(requests.map((r) => r.source.system))),
    [requests],
  );

  // 8 Operational Charts derived dynamically from live RequestService data
  const volumeChartData = useMemo(() => {
    const buckets: Record<string, { label: string; requests: number; approved: number }> = {
      '-48h': { label: '-48h', requests: 0, approved: 0 },
      '-24h': { label: '-24h', requests: 0, approved: 0 },
      '-12h': { label: '-12h', requests: 0, approved: 0 },
      '-4h': { label: '-4h', requests: 0, approved: 0 },
      Now: { label: 'Now', requests: 0, approved: 0 },
    };
    const now = Date.now();
    for (const r of scopedRequests) {
      const ageHrs = r.createdAt
        ? (now - new Date(r.createdAt).getTime()) / 3600_000
        : 0;
      const key =
        ageHrs > 36
          ? '-48h'
          : ageHrs > 18
            ? '-24h'
            : ageHrs > 6
              ? '-12h'
              : ageHrs > 2
                ? '-4h'
                : 'Now';
      buckets[key].requests += 1;
      if (
        ['approved', 'queued', 'running', 'completed', 'product_review'].includes(
          r.status,
        )
      ) {
        buckets[key].approved += 1;
      }
    }
    return Object.values(buckets);
  }, [scopedRequests]);

  const statusChartData = useMemo(() => {
    const counts = [
      {
        label: 'Pending',
        count: scopedRequests.filter((r) =>
          ['pending_approval', 'in_review', 'proposed'].includes(r.status),
        ).length,
        fill: '#E5B454',
      },
      {
        label: 'Waiting G2',
        count: scopedRequests.filter((r) => r.status === 'waiting').length,
        fill: '#F97316',
      },
      {
        label: 'Active/Queue',
        count: scopedRequests.filter((r) =>
          ['approved', 'queued', 'scheduled', 'running'].includes(r.status),
        ).length,
        fill: '#60A5FA',
      },
      {
        label: 'Review G3',
        count: scopedRequests.filter((r) => r.status === 'product_review').length,
        fill: '#2DD4BF',
      },
      {
        label: 'Completed',
        count: scopedRequests.filter((r) => r.status === 'completed').length,
        fill: '#34D399',
      },
      {
        label: 'Rejected',
        count: scopedRequests.filter((r) =>
          ['rejected', 'failed', 'blocked'].includes(r.status),
        ).length,
        fill: '#E05252',
      },
    ];
    return counts;
  }, [scopedRequests]);

  const bySystemData = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of scopedRequests) {
      map.set(r.source.system, (map.get(r.source.system) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([system, count]) => ({ system, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [scopedRequests]);

  const byCategoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of scopedRequests) {
      map.set(r.category, (map.get(r.category) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([category, count]) => ({
      category,
      count,
    }));
  }, [scopedRequests]);

  const riskData = useMemo(() => {
    const levels: Array<{ risk: string; count: number; fill: string }> = [
      { risk: 'Low', count: 0, fill: '#34D399' },
      { risk: 'Medium', count: 0, fill: '#E5B454' },
      { risk: 'High', count: 0, fill: '#FB923C' },
      { risk: 'Critical', count: 0, fill: '#E05252' },
    ];
    for (const r of scopedRequests) {
      const idx =
        r.risk === 'low' ? 0 : r.risk === 'medium' ? 1 : r.risk === 'high' ? 2 : 3;
      levels[idx].count += 1;
    }
    return levels;
  }, [scopedRequests]);

  const executionActivityData = useMemo(
    () => [
      { gate: 'G1 Task', count: scopedRequests.filter((r) => r.approvalGate === 'G1').length },
      { gate: 'G2 Action', count: scopedRequests.filter((r) => r.approvalGate === 'G2').length },
      { gate: 'G3 Product', count: scopedRequests.filter((r) => r.approvalGate === 'G3').length },
    ],
    [scopedRequests],
  );

  const responseLatencyAndCostData = useMemo(() => {
    return scopedRequests.slice(0, 8).map((r) => ({
      id: r.requestId,
      estMinutes: r.estimatedMinutes,
      estCost: Number(r.estimatedCost.amount.toFixed(2)),
    }));
  }, [scopedRequests]);

  const workloadData = useMemo(() => {
    const aiCount = scopedRequests.filter((r) => r.source.type === 'ai').length;
    const wfCount = scopedRequests.filter((r) => r.source.type === 'workflow').length;
    const sysCount = scopedRequests.filter((r) => r.source.type === 'system').length;
    const humanCount = scopedRequests.filter((r) => r.source.type === 'human').length;
    return [
      { origin: 'AI Agents', count: aiCount },
      { origin: 'Workflows', count: wfCount },
      { origin: 'Systems', count: sysCount },
      { origin: 'Manual', count: humanCount },
    ];
  }, [scopedRequests]);

  const urgentInbox = useMemo(
    () =>
      requests
        .filter((r) =>
          ['pending_approval', 'in_review', 'waiting', 'product_review'].includes(
            r.status,
          ),
        )
        .slice(0, 5),
    [requests],
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Workspace Approvals"
          description={`Human-in-the-loop authorization & operation center (${mode.toUpperCase()} runtime)`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger className="h-9 w-48 text-xs bg-card border-border">
                <SelectValue placeholder="Filter by system" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Systems ({requests.length})</SelectItem>
                {systemsList.map((sys) => (
                  <SelectItem key={sys} value={sys}>
                    {sys}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-xs border-border"
              onClick={() => navigate('/approvals')}
            >
              Open Inbox ({metrics.inboxCount})
            </Button>
            <Button
              size="sm"
              className="h-9 text-xs gap-1.5"
              onClick={() => setBuilderOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" /> New Request
            </Button>
          </div>
        </PageHeader>

        {/* 12 Operational Statistics Cards (§21) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <MetricCard
            label="Total Requests"
            value={metrics.total}
            change={{ value: `${systemsList.length} active sources`, trend: 'neutral' }}
            icon={FileText}
            animationDelay="20ms"
          />
          <MetricCard
            label="Pending Approvals"
            value={metrics.pending}
            change={{
              value: metrics.pending > 0 ? 'Requires operator review' : 'Inbox clear',
              trend: metrics.pending > 3 ? 'down' : 'neutral',
            }}
            icon={Clock}
            animationDelay="40ms"
          />
          <MetricCard
            label="Waiting AI Agents (G2)"
            value={metrics.waiting}
            change={{
              value: metrics.waiting > 0 ? 'Paused mid-execution' : 'None waiting',
              trend: metrics.waiting > 0 ? 'down' : 'neutral',
            }}
            icon={Bot}
            animationDelay="60ms"
          />
          <MetricCard
            label="Products Awaiting Review"
            value={metrics.productReview}
            change={{ value: 'Gate G3 deliverables', trend: 'neutral' }}
            icon={PackageCheck}
            animationDelay="80ms"
          />

          <MetricCard
            label="Approved Requests"
            value={metrics.approved}
            change={{ value: 'Ready to queue/run', trend: 'up' }}
            icon={FileCheck}
            animationDelay="100ms"
          />
          <MetricCard
            label="Execution Queue"
            value={metrics.queued}
            change={{ value: 'Queued & scheduled', trend: 'neutral' }}
            icon={ListOrdered}
            animationDelay="120ms"
          />
          <MetricCard
            label="Active Operations"
            value={metrics.active}
            change={{ value: 'Running / verifying', trend: 'up' }}
            icon={Activity}
            animationDelay="140ms"
          />
          <MetricCard
            label="Completed"
            value={metrics.completed}
            change={{ value: 'Verified deliverables', trend: 'up' }}
            icon={CheckCircle2}
            animationDelay="160ms"
          />

          <MetricCard
            label="Rejected"
            value={metrics.rejected}
            change={{ value: 'Denied by policy/human', trend: 'neutral' }}
            icon={XCircle}
            animationDelay="180ms"
          />
          <MetricCard
            label="Failed Operations"
            value={metrics.failed}
            change={{
              value: metrics.failed > 0 ? 'Requires inspection' : '0 failures',
              trend: metrics.failed > 0 ? 'down' : 'neutral',
            }}
            icon={AlertTriangle}
            animationDelay="200ms"
          />
          <MetricCard
            label="Authorized API Cost"
            value={`$${metrics.authorizedApiCost.toFixed(2)}`}
            change={{ value: 'Estimated authorized spend', trend: 'neutral' }}
            icon={Coins}
            animationDelay="220ms"
          />
          <MetricCard
            label="Actual Reported Cost"
            value={`$${metrics.actualReportedCost.toFixed(2)}`}
            change={{ value: 'Settled agent execution', trend: 'up' }}
            icon={Coins}
            animationDelay="240ms"
          />
        </div>

        {/* Immediate Attention Strip */}
        {urgentInbox.length > 0 && (
          <Card className="border-border bg-card">
            <CardHeader className="py-3.5 px-5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">
                  Attention Required ({urgentInbox.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Pending G1 confirmations, paused G2 actions, and G3 deliverables
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => navigate('/approvals')}
              >
                Inspect in Split View
              </Button>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-border">
              {urgentInbox.map((item) => (
                <button
                  key={item.requestId}
                  type="button"
                  onClick={() =>
                    navigate(
                      item.status === 'product_review'
                        ? '/product-review'
                        : `/approvals?requestId=${item.requestId}`,
                    )
                  }
                  className="w-full px-5 py-2.5 flex flex-wrap items-center gap-3 text-left hover:bg-secondary/40 transition-colors text-xs"
                >
                  <span className="font-mono text-muted-foreground w-20 shrink-0">
                    {item.requestId}
                  </span>
                  <SourceSystemBadge system={item.source.system} />
                  <GateBadge gate={item.approvalGate} compact />
                  <span className="font-medium text-foreground flex-1 truncate">
                    {item.title}
                  </span>
                  <ApprovalStatusBadge status={item.status} />
                </button>
              ))}
            </CardContent>
          </Card>
        )}

        {/* 8 Operational Charts Grid (§21) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">1. Request Volume</CardTitle>
              <CardDescription className="text-xs">
                Submitted vs authorized throughput over recent intervals
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={volumeChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="requests" stroke="#60A5FA" fill="#60A5FA" fillOpacity={0.2} />
                  <Area type="monotone" dataKey="approved" stroke="#34D399" fill="#34D399" fillOpacity={0.25} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">2. Status Distribution</CardTitle>
              <CardDescription className="text-xs">
                Current distribution across approval &amp; execution states
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                    {statusChartData.map((entry) => (
                      <Cell key={entry.label} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">3. Requests by System</CardTitle>
              <CardDescription className="text-xs">
                Registered AI agents, workflows, and workspace services
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bySystemData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <YAxis type="category" dataKey="system" width={110} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#A78BFA" radius={[0, 2, 2, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">4. Requests by Category</CardTitle>
              <CardDescription className="text-xs">
                Operational domains under human governance
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byCategoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="category" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#34D399" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">5. Risk Distribution</CardTitle>
              <CardDescription className="text-xs">
                Requests grouped by assessed operational risk
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={riskData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="risk" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                    {riskData.map((r) => (
                      <Cell key={r.risk} fill={r.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">6. Execution Activity by Gate</CardTitle>
              <CardDescription className="text-xs">
                Checkpoints across G1 Task, G2 Action, and G3 Product Review
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={executionActivityData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="gate" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#60A5FA" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">7. Duration &amp; Cost Profile</CardTitle>
              <CardDescription className="text-xs">
                Estimated minutes &amp; USD expenditure per request
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={responseLatencyAndCostData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="id" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
                  <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="estMinutes" name="Est. Minutes" fill="#E5B454" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="estCost" name="Est. Cost ($)" fill="#34D399" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">8. AI &amp; System Workload</CardTitle>
              <CardDescription className="text-xs">
                Distribution by source type (AI agents, workflows, system services)
              </CardDescription>
            </CardHeader>
            <CardContent className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workloadData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="origin" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#2DD4BF" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
