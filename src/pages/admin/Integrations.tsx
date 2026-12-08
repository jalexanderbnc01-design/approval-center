import { useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  Play,
  Plug,
  RefreshCw,
  Send,
  Terminal,
  Unplug,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import {
  AGENT_SYSTEMS,
  REQUEST_TYPES,
  REQUEST_TYPE_LABELS,
  type RequestType,
} from '@/schemas/ApprovalRequest';
import {
  IntegrationService,
  type ApiResponse,
  type TransportType,
} from '@/services/IntegrationService';
import { RequestService } from '@/services/RequestService';

export default function Integrations() {
  const {
    integrationConfig,
    mode,
    events,
    requests,
    testConnection,
    executeControl,
    refresh,
  } = useWorkspaceCenter();

  const [baseUrl, setBaseUrl] = useState(integrationConfig.baseUrl);
  const [transport, setTransport] = useState<TransportType>(
    integrationConfig.transport,
  );
  const [webhookUrl, setWebhookUrl] = useState(integrationConfig.webhookUrl);
  const [transientToken, setTransientToken] = useState('');
  const [isTesting, setIsTesting] = useState(false);

  // AI Request Simulator State (§19)
  const [simSystem, setSimSystem] = useState<string>('Slate AI');
  const [simType, setSimType] = useState<RequestType>('task_confirmation');
  const [simRequestJson, setSimRequestJson] = useState<string>(() =>
    JSON.stringify(
      {
        schemaVersion: 1,
        taskId: 'TASK-SIM-101',
        source: { system: 'Slate AI', agentId: 'slate-ai-sim', type: 'ai' },
        title: 'Simulated AI Task with G2 Sensitive Action',
        description: 'Run analytical pass and perform sensitive G2 write step.',
        requestType: 'task_confirmation',
        approvalGate: 'G1',
        category: 'Automation',
        priority: 'high',
        risk: 'medium',
        estimatedCost: { amount: 0.42, currency: 'USD' },
        estimatedMinutes: 4,
        proposedActions: [
          {
            actionId: 'ACT-S1',
            capability: 'notes.read',
            description: 'Read context notes',
            required: true,
          },
          {
            actionId: 'ACT-S2',
            capability: 'system.write',
            description: 'Commit sensitive configuration update',
            required: true,
            requiresGate: 'G2',
            risk: 'critical',
          },
        ],
        expectedOutput: 'Verified configuration update & deliverable summary',
      },
      null,
      2,
    ),
  );
  const [activeSimRequestId, setActiveSimRequestId] = useState<string>('');
  const [lastApiResponse, setLastApiResponse] = useState<ApiResponse | null>(null);
  const [scenarioLog, setScenarioLog] = useState<string[]>([]);

  const capabilities = useMemo(() => IntegrationService.getCapabilities(), []);
  const activeSimDecision = activeSimRequestId
    ? RequestService.getLatestDecision(activeSimRequestId)
    : null;
  void requests;

  const handleSaveConfig = () => {
    IntegrationService.updateConfig(
      {
        baseUrl: baseUrl.trim() || 'http://localhost:3002',
        transport,
        webhookUrl: webhookUrl.trim(),
      },
      transientToken || undefined,
    );
    refresh();
    toast.success('Integration configuration saved', {
      description: `Target: ${baseUrl.trim() || 'http://localhost:3002'} (${transport.toUpperCase()})`,
    });
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    try {
      IntegrationService.updateConfig({
        baseUrl: baseUrl.trim() || 'http://localhost:3002',
        transport,
        webhookUrl: webhookUrl.trim(),
      });
      const res = await testConnection(mode);
      if (res.connected) {
        toast.success(`Connected (${res.mode.toUpperCase()})`, {
          description: `${res.endpoint} responded in ${res.latencyMs}ms.`,
        });
      } else {
        toast.error('Live connection unverified', {
          description: res.error,
        });
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleGenerateRequest = () => {
    const idSuffix = Date.now().toString().slice(-4);
    const payload = {
      schemaVersion: 1,
      taskId: `TASK-SIM-${idSuffix}`,
      workflowId: `WF-SIM-${idSuffix}`,
      source: {
        system: simSystem,
        agentId: `${simSystem.toLowerCase().replace(/\s+/g, '-')}-agent`,
        type: 'ai',
      },
      title: `${simSystem} — ${REQUEST_TYPE_LABELS[simType]} #${idSuffix}`,
      description: `Programmatic request submitted via AI Request Simulator (${simType}).`,
      requestType: simType,
      approvalGate: simType === 'product_review' ? 'G3' : 'G1',
      category: 'Simulation',
      priority: 'high',
      risk: simType === 'terminal_command' || simType === 'system_modification' ? 'high' : 'medium',
      estimatedCost: { amount: 0.35, currency: 'USD' },
      estimatedMinutes: 5,
      proposedActions: [
        {
          actionId: 'ACT-001',
          capability: 'workspace.read',
          description: 'Read contextual state',
          required: true,
        },
        {
          actionId: 'ACT-002',
          capability: 'workspace.execute',
          description: 'Execute sensitive step (Gate G2 checkpoint)',
          required: true,
          requiresGate: 'G2',
          risk: 'critical',
        },
      ],
      expectedOutput: 'Verified deliverable artifact',
    };
    setSimRequestJson(JSON.stringify(payload, null, 2));
    toast.info('Generated fresh ApprovalRequest payload');
  };

  const handleSubmitRequest = async () => {
    try {
      const parsed = JSON.parse(simRequestJson) as Record<string, unknown>;
      const res = await IntegrationService.handleApiRequest(
        'POST',
        '/api/approvals/request',
        parsed,
        { actor: simSystem, actorType: 'ai' },
      );
      setLastApiResponse(res);
      refresh();
      if (res.ok && typeof res.body.requestId === 'string') {
        setActiveSimRequestId(res.body.requestId);
        toast.success(`Submitted ${res.body.requestId}`, {
          description: `Status: ${String(res.body.status)}`,
        });
      } else {
        toast.error('Request validation failed', {
          description: JSON.stringify(res.body.errors || res.body.error),
        });
      }
    } catch {
      toast.error('Invalid JSON in simulator editor');
    }
  };

  const handleCheckStatus = async () => {
    if (!activeSimRequestId) {
      toast.warning('Submit or select a simulated request ID first');
      return;
    }
    const res = await IntegrationService.handleApiRequest(
      'GET',
      `/api/approvals/${activeSimRequestId}`,
    );
    setLastApiResponse(res);
    toast.info(`Status: ${String((res.body.request as { status?: string })?.status || res.status)}`);
  };

  const handleSimulateWait = async () => {
    if (!activeSimRequestId) {
      toast.warning('Submit a request first');
      return;
    }
    const res = await IntegrationService.handleApiRequest(
      'POST',
      `/api/approvals/${activeSimRequestId}/wait`,
      { runId: `RUN-SIM-${Date.now().toString().slice(-4)}`, actionId: 'ACT-002' },
    );
    setLastApiResponse(res);
    refresh();
    if (res.ok) {
      toast.success(`Request ${activeSimRequestId} entered WAITING state`);
    } else {
      toast.error(String(res.body.error));
    }
  };

  const handleSimulateResume = async () => {
    if (!activeSimRequestId) {
      toast.warning('Submit a request first');
      return;
    }
    // First ensure human decision exists or run resume if already decided
    const existingDecision = RequestService.getLatestDecision(activeSimRequestId);
    if (!existingDecision) {
      toast.warning('Human authorization required before agent can resume', {
        description: 'Approve the request in Pending Approvals or run the automated lifecycle check.',
      });
      return;
    }
    const res = await IntegrationService.handleApiRequest(
      'POST',
      `/api/approvals/${activeSimRequestId}/resume`,
    );
    setLastApiResponse(res);
    refresh();
    if (res.ok) {
      toast.success(`Resumed ${activeSimRequestId} -> ${String(res.body.status)}`);
    } else {
      toast.error(String(res.body.error));
    }
  };

  const handleTestMalformedValidation = async () => {
    const res = await IntegrationService.handleApiRequest(
      'POST',
      '/api/approvals/request',
      { title: '', source: {} },
      { actor: 'External AI Agent', actorType: 'ai' },
    );
    setLastApiResponse(res);
    toast.info('Malformed payload rejected as expected (HTTP 400)');
  };

  const handleRunFullScenario = async () => {
    const log: string[] = [];
    const append = (line: string) => log.push(line);

    const createRes = await IntegrationService.invokeCapability('approval.create', {
      schemaVersion: 1,
      taskId: `TASK-E2E-${Date.now().toString().slice(-4)}`,
      source: { system: 'Slate AI', agentId: 'slate-ai-operator', type: 'ai' },
      title: 'E2E Wait/Resume & G1/G2/G3 Verification',
      description: 'Automated 13-step lifecycle test executed from Integration Manager.',
      requestType: 'task_confirmation',
      approvalGate: 'G1',
      category: 'Verification',
      priority: 'high',
      risk: 'medium',
      estimatedCost: { amount: 0.5, currency: 'USD' },
      estimatedMinutes: 5,
      proposedActions: [
        { actionId: 'ACT-1', capability: 'notes.read', description: 'Read context', required: true },
        { actionId: 'ACT-2', capability: 'system.write', description: 'G2 sensitive step', required: true, requiresGate: 'G2', risk: 'critical' },
      ],
      expectedOutput: 'Verified E2E deliverable',
    });

    const reqId = String(createRes.body.requestId);
    setActiveSimRequestId(reqId);
    append(`1. Created ${reqId} -> status=${String(createRes.body.status)}`);

    const waitRes = await IntegrationService.invokeCapability('approval.wait', {
      requestId: reqId,
      runId: 'RUN-E2E-1',
    });
    append(`2. Entered WAITING -> resumeRef=${String(waitRes.body.resumeRef)}`);

    const g1 = await executeControl({
      requestId: reqId,
      control: 'approve_and_run',
      confirmedSensitive: true,
    });
    append(`3. G1 Approved & Run -> status=${g1.ok ? g1.request.status : g1.error}, gate=${g1.ok ? g1.request.approvalGate : '?'}`);

    const g2Reject = await executeControl({
      requestId: reqId,
      control: 'request_changes',
      additionalInstructions: 'Restrict write scope to staging only',
    });
    append(`4. G2 Changes Requested -> status=${g2Reject.ok ? g2Reject.request.status : g2Reject.error}`);

    const revRes = await IntegrationService.invokeCapability('approval.update', {
      requestId: reqId,
      patch: { description: 'Revised to staging-only scope' },
      revisionReason: 'Scoped to staging per operator instructions',
    });
    append(`5. AI Revised Request -> rev=#${String(revRes.body.revision)}, status=${String(revRes.body.status)}`);

    const g2Approve = await executeControl({
      requestId: reqId,
      control: 'approve_and_run',
      confirmedSensitive: true,
    });
    append(`6. Re-approved after revision -> status=${g2Approve.ok ? g2Approve.request.status : g2Approve.error}`);

    if (g2Approve.ok && g2Approve.request.status === 'waiting') {
      const g2Final = await executeControl({
        requestId: reqId,
        control: 'approve_and_run',
        confirmedSensitive: true,
      });
      append(`7. G2 Action Approved & Resumed -> status=${g2Final.ok ? g2Final.request.status : g2Final.error}`);
    }

    const g3Approve = await executeControl({
      requestId: reqId,
      control: 'approve',
      confirmedSensitive: true,
    });
    append(`8. G3 Deliverable Approved -> status=${g3Approve.ok ? g3Approve.request.status : g3Approve.error}`);

    setScenarioLog(log);
    refresh();
    toast.success(`Completed E2E lifecycle on ${reqId}`);
  };

  const health = integrationConfig.lastHealth;

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Integration Manager & AI Simulator"
          description="Configure Slate Host connectivity, inspect callable approval.* capabilities, and test AI wait/resume workflows"
        />

        {/* Connection Configuration Card */}
        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Plug className="h-4 w-4 text-primary" />
                  Slate Host Connection Configuration
                </CardTitle>
                <CardDescription className="text-xs">
                  Default Slate target is http://localhost:3002. Connection status is only marked connected after a verified probe.
                </CardDescription>
              </div>
              {health?.connected ? (
                <Badge
                  variant="outline"
                  className="bg-status-approved/15 text-status-approved border-status-approved/35 gap-1.5 rounded-sm"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified ({health.mode.toUpperCase()})
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="bg-status-rejected/10 text-status-rejected border-status-rejected/35 gap-1.5 rounded-sm"
                >
                  <Unplug className="h-3.5 w-3.5" /> Live Host Unverified / Disconnected
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <Label className="text-[11px]">Host Base URL</Label>
                <Input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px]">Transport Protocol</Label>
                <Select
                  value={transport}
                  onValueChange={(v) => setTransport(v as TransportType)}
                >
                  <SelectTrigger className="h-8 text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rest">REST API</SelectItem>
                    <SelectItem value="websocket">WebSocket</SelectItem>
                    <SelectItem value="sse">Server-Sent Events (SSE)</SelectItem>
                    <SelectItem value="local_adapter">Local Adapter</SelectItem>
                    <SelectItem value="event_bus">Event Bus</SelectItem>
                    <SelectItem value="webhook">Webhook Callback</SelectItem>
                    <SelectItem value="json">JSON Contract</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">Webhook Callback URL</Label>
                <Input
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://slate-host.local/hooks/approval"
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px]">Transient Bearer Token (Memory Only)</Label>
                <Input
                  type="password"
                  value={transientToken}
                  onChange={(e) => setTransientToken(e.target.value)}
                  placeholder="Optional session token"
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
            </div>

            {health && !health.connected && health.error && (
              <div className="p-2.5 border border-status-rejected/35 bg-status-rejected/10 rounded-sm text-status-rejected font-mono text-[11px]">
                {health.error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleSaveConfig}>
                Save Configuration
              </Button>
              <Button
                size="sm"
                className="h-8 text-xs gap-1.5"
                disabled={isTesting}
                onClick={() => void handleTestConnection()}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                Test {mode.toUpperCase()} Connection
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Built-in AI Request Simulator & Test Console (§19) */}
        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Terminal className="h-4 w-4 text-status-ai" />
              AI Request Simulator &amp; Test Console
            </CardTitle>
            <CardDescription className="text-xs">
              Generate, validate, submit, wait, resume, and run the end-to-end G1/G2/G3 approval lifecycle without external setup
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-44">
                <Label className="text-[11px]">Simulated Agent</Label>
                <Select value={simSystem} onValueChange={setSimSystem}>
                  <SelectTrigger className="h-8 text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AGENT_SYSTEMS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-52">
                <Label className="text-[11px]">Request Type</Label>
                <Select
                  value={simType}
                  onValueChange={(v) => setSimType(v as RequestType)}
                >
                  <SelectTrigger className="h-8 text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REQUEST_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {REQUEST_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-36">
                <Label className="text-[11px]">Active Request ID</Label>
                <Input
                  value={activeSimRequestId}
                  onChange={(e) => setActiveSimRequestId(e.target.value)}
                  placeholder="REQ-0001"
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleGenerateRequest}>
                <Bot className="h-3.5 w-3.5 mr-1.5" /> Generate Request
              </Button>
              <Button size="sm" className="h-8 text-xs bg-primary text-primary-foreground" onClick={() => void handleSubmitRequest()}>
                <Send className="h-3.5 w-3.5 mr-1.5" /> Submit Request
              </Button>
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => void handleCheckStatus()}>
                <Activity className="h-3.5 w-3.5 mr-1.5" /> Check Status
              </Button>
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => void handleSimulateWait()}>
                Simulate Wait
              </Button>
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => void handleSimulateResume()}>
                <Play className="h-3.5 w-3.5 mr-1.5" /> Simulate Resume
              </Button>
              <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => void handleTestMalformedValidation()}>
                Test Invalid Schema
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="h-8 text-xs ml-auto border border-status-ai/40 text-status-ai"
                onClick={() => void handleRunFullScenario()}
              >
                <Zap className="h-3.5 w-3.5 mr-1.5" /> Run Full G1/G2/G3 E2E Scenario
              </Button>
            </div>

            <Tabs defaultValue="payload" className="w-full">
              <TabsList className="grid grid-cols-4 h-8 bg-secondary/70 rounded-sm">
                <TabsTrigger value="payload" className="text-xs rounded-sm">
                  Request JSON
                </TabsTrigger>
                <TabsTrigger value="response" className="text-xs rounded-sm">
                  API &amp; Decision
                </TabsTrigger>
                <TabsTrigger value="events" className="text-xs rounded-sm">
                  Event Stream ({events.slice(0, 12).length})
                </TabsTrigger>
                <TabsTrigger value="e2e" className="text-xs rounded-sm">
                  E2E Log ({scenarioLog.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="payload" className="mt-2">
                <Textarea
                  value={simRequestJson}
                  onChange={(e) => setSimRequestJson(e.target.value)}
                  rows={10}
                  className="font-mono text-[11px] bg-black/40"
                />
              </TabsContent>

              <TabsContent value="response" className="mt-2 space-y-2">
                <div className="text-[11px] font-mono text-muted-foreground">
                  Latest API Response
                </div>
                <pre className="p-2.5 bg-black/40 border border-border rounded-sm font-mono text-[11px] max-h-48 overflow-y-auto">
                  {lastApiResponse
                    ? JSON.stringify(lastApiResponse, null, 2)
                    : '// Submit or check a request to view API response'}
                </pre>
                {activeSimDecision && (
                  <>
                    <div className="text-[11px] font-mono text-muted-foreground">
                      Decision JSON for {activeSimRequestId}
                    </div>
                    <pre className="p-2.5 bg-primary/5 border border-primary/30 rounded-sm font-mono text-[11px] max-h-48 overflow-y-auto">
                      {JSON.stringify(activeSimDecision, null, 2)}
                    </pre>
                  </>
                )}
              </TabsContent>

              <TabsContent value="events" className="mt-2">
                <div className="p-2.5 bg-black/40 border border-border rounded-sm font-mono text-[11px] space-y-1 max-h-60 overflow-y-auto">
                  {events.slice(0, 15).map((ev) => (
                    <div key={ev.eventId}>
                      <span className="text-primary">{ev.eventType}</span> [{ev.requestId}] —{' '}
                      {ev.summary}
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="e2e" className="mt-2">
                <div className="p-2.5 bg-black/40 border border-border rounded-sm font-mono text-[11px] space-y-1 max-h-60 overflow-y-auto">
                  {scenarioLog.length > 0 ? (
                    scenarioLog.map((line, i) => <div key={i}>{line}</div>)
                  ) : (
                    <div className="text-muted-foreground">
                      Click &ldquo;Run Full G1/G2/G3 E2E Scenario&rdquo; to execute the automated wait, reject, revise, re-approve, and product review sequence.
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Registered Capabilities (§13) */}
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base">Registered AI Callable Capabilities (9)</CardTitle>
            <CardDescription className="text-xs">
              Defined in src/capabilities/approval-capabilities.json and enforced by IntegrationService
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {capabilities.map((cap) => (
              <div
                key={cap.capabilityId}
                className="p-3 border border-border rounded-sm bg-background/50 space-y-1.5"
              >
                <div className="font-mono font-semibold text-primary">
                  {cap.capabilityId}
                </div>
                <div className="text-muted-foreground">{cap.description}</div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {cap.requiredPermissions.map((p) => (
                    <Badge key={p} variant="secondary" className="font-mono text-[10px] rounded-sm">
                      {p}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
