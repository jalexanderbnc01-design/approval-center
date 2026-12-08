import { useMemo, useState } from 'react';
import { Bot, CheckCircle2, Cpu, Plug, Search, Unplug, User, Workflow } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PermissionLevelBadge } from '@/components/workspace/StatusBadges';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import { IntegrationService } from '@/services/IntegrationService';

export default function Agents() {
  const navigate = useNavigate();
  const { requests, integrationConfig } = useWorkspaceCenter();
  const [search, setSearch] = useState('');

  const systems = useMemo(() => {
    void requests;
    void integrationConfig;
    const all = IntegrationService.getAgentSystems();
    if (!search.trim()) return all;
    const q = search.toLowerCase();
    return all.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.agentType.toLowerCase().includes(q),
    );
  }, [requests, integrationConfig, search]);

  const statusBadge = (
    status: 'disconnected' | 'unverified' | 'local_ui' | 'connected',
  ) => {
    if (status === 'connected') {
      return (
        <Badge
          variant="outline"
          className="text-[11px] bg-status-approved/15 text-status-approved border-status-approved/35 gap-1 rounded-sm"
        >
          <CheckCircle2 className="h-3 w-3" /> Verified Connected
        </Badge>
      );
    }
    if (status === 'local_ui') {
      return (
        <Badge
          variant="outline"
          className="text-[11px] bg-status-system/15 text-status-system border-status-system/35 gap-1 rounded-sm"
        >
          <User className="h-3 w-3" /> Local UI
        </Badge>
      );
    }
    if (status === 'unverified') {
      return (
        <Badge
          variant="outline"
          className="text-[11px] bg-status-pending/15 text-status-pending border-status-pending/35 gap-1 rounded-sm"
        >
          <Unplug className="h-3 w-3" /> Unverified
        </Badge>
      );
    }
    return (
      <Badge
        variant="outline"
        className="text-[11px] bg-muted text-muted-foreground border-border gap-1 rounded-sm"
      >
        <Unplug className="h-3 w-3" /> Disconnected
      </Badge>
    );
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Agents & Systems"
          description="Registry of all 19 AI agents, workflow orchestrators, and Slate services — connection states reflect live verification only"
        >
          <div className="flex items-center gap-2">
            <div className="relative w-60">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 19 registered systems..."
                className="pl-8 h-9 text-xs bg-card"
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-9 text-xs"
              onClick={() => navigate('/admin/integrations')}
            >
              <Plug className="h-3.5 w-3.5 mr-1.5" /> Integration Manager
            </Button>
          </div>
        </PageHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {systems.map((sys) => {
            const Icon =
              sys.agentType === 'ai'
                ? Bot
                : sys.agentType === 'workflow'
                  ? Workflow
                  : sys.agentType === 'human'
                    ? User
                    : Cpu;

            return (
              <Card key={sys.id} className="border-border bg-card flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-sm bg-secondary border border-border">
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-semibold">{sys.name}</CardTitle>
                        <CardDescription className="text-[11px] uppercase font-mono">
                          {sys.agentType}
                        </CardDescription>
                      </div>
                    </div>
                    {statusBadge(sys.connectionStatus)}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 flex-1 flex flex-col text-xs">
                  <p className="text-muted-foreground">{sys.role}</p>

                  <div className="text-[11px] font-mono text-muted-foreground bg-background/60 p-2 border border-border rounded-sm">
                    {sys.connectionNote}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {sys.requestCapabilities.map((cap) => (
                      <Badge
                        key={cap}
                        variant="secondary"
                        className="text-[10px] font-mono rounded-sm"
                      >
                        {cap}
                      </Badge>
                    ))}
                  </div>

                  <div className="mt-auto pt-3 border-t border-border flex items-center justify-between gap-2">
                    <PermissionLevelBadge level={sys.defaultPermissionMode} showMode={false} />
                    <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {sys.totalRequests} req · {sys.pendingRequests} pend ·{' '}
                      {sys.waitingRequests} wait
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
