import { useState } from 'react';
import { Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { PermissionLevelBadge } from '@/components/workspace/StatusBadges';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import { AGENT_SYSTEMS, REQUEST_TYPES } from '@/schemas/ApprovalRequest';
import {
  PERMISSION_LEVELS,
  PERMISSION_LEVEL_META,
  type PermissionLevel,
  type PermissionRule,
} from '@/schemas/PermissionRule';
import { PermissionService } from '@/services/PermissionService';

export default function Permissions() {
  const { rules, refresh } = useWorkspaceCenter();

  const [name, setName] = useState('Scoped Sandbox Rule');
  const [targetAgent, setTargetAgent] = useState<PermissionRule['targetAgent']>('Slate AI');
  const [capability, setCapability] = useState('task_confirmation');
  const [level, setLevel] = useState<PermissionLevel>('L1');
  const [allowedPaths, setAllowedPaths] = useState('/notes, /workspace');
  const [maxCostUsd, setMaxCostUsd] = useState('2.50');
  const [allowWrite, setAllowWrite] = useState(false);
  const [allowCommunication, setAllowCommunication] = useState(false);
  const [allowPublishing, setAllowPublishing] = useState(false);

  const handleCreateRule = () => {
    if (!name.trim()) {
      toast.error('Rule name is required');
      return;
    }
    PermissionService.saveRule({
      id: `rule-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      targetAgent,
      capability: capability.trim() || '*',
      level,
      allowedPaths: allowedPaths
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      externalDestinations: [],
      maxCostUsd: Math.max(0, Number.parseFloat(maxCostUsd) || 0),
      maxFrequencyPerHour: 5,
      maxDurationSec: 300,
      allowRead: true,
      allowWrite,
      allowCommunication,
      allowPublishing,
      expiresAt: null,
      isActive: true,
      updatedAt: new Date().toISOString(),
    });
    refresh();
    toast.success(`Permission rule "${name.trim()}" saved`);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Permission Rules (L0–L4)"
          description="Define authoritative autonomy boundaries, cost ceilings, allowed paths, and communication locks"
        />

        {/* L0-L4 Legend */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {PERMISSION_LEVELS.map((lvl) => (
            <Card key={lvl} className="border-border bg-card">
              <CardHeader className="p-3.5 pb-1.5">
                <PermissionLevelBadge level={lvl} />
              </CardHeader>
              <CardContent className="p-3.5 pt-1 text-xs text-muted-foreground">
                {PERMISSION_LEVEL_META[lvl].description}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Create Rule Form */}
        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-primary" />
              Create Permission Rule
            </CardTitle>
            <CardDescription className="text-xs">
              AI agents cannot bypass or override active rules; strictest matching rule applies.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <Label className="text-[11px]">Rule Name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px]">Target Agent</Label>
                <Select
                  value={targetAgent}
                  onValueChange={(v) => setTargetAgent(v as PermissionRule['targetAgent'])}
                >
                  <SelectTrigger className="h-8 text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All Systems">All Systems</SelectItem>
                    {AGENT_SYSTEMS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">Request Type / Capability</Label>
                <Select value={capability} onValueChange={setCapability}>
                  <SelectTrigger className="h-8 text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="*">* (All Capabilities)</SelectItem>
                    {REQUEST_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">Permission Level</Label>
                <Select
                  value={level}
                  onValueChange={(v) => setLevel(v as PermissionLevel)}
                >
                  <SelectTrigger className="h-8 text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PERMISSION_LEVELS.map((l) => (
                      <SelectItem key={l} value={l}>
                        {l} — {PERMISSION_LEVEL_META[l].mode}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">Max Cost (USD)</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  value={maxCostUsd}
                  onChange={(e) => setMaxCostUsd(e.target.value)}
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <div className="flex-1 min-w-[220px]">
                <Label className="text-[11px]">Allowed Paths (comma-separated)</Label>
                <Input
                  value={allowedPaths}
                  onChange={(e) => setAllowedPaths(e.target.value)}
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
              <label className="flex items-center gap-1.5 pt-4">
                <Checkbox
                  checked={allowWrite}
                  onCheckedChange={(v) => setAllowWrite(Boolean(v))}
                />
                <span>Allow Write</span>
              </label>
              <label className="flex items-center gap-1.5 pt-4">
                <Checkbox
                  checked={allowCommunication}
                  onCheckedChange={(v) => setAllowCommunication(Boolean(v))}
                />
                <span>Allow Communication</span>
              </label>
              <label className="flex items-center gap-1.5 pt-4">
                <Checkbox
                  checked={allowPublishing}
                  onCheckedChange={(v) => setAllowPublishing(Boolean(v))}
                />
                <span>Allow Publishing</span>
              </label>
              <Button size="sm" className="h-8 text-xs mt-4" onClick={handleCreateRule}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Rule
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Active Rules Table */}
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base">Active Governance Rules ({rules.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Rule Name</TableHead>
                  <TableHead className="text-xs">Target Agent</TableHead>
                  <TableHead className="text-xs">Capability</TableHead>
                  <TableHead className="text-xs">Level</TableHead>
                  <TableHead className="text-xs">Max Cost</TableHead>
                  <TableHead className="text-xs">Restrictions</TableHead>
                  <TableHead className="text-xs text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs font-medium">{r.name}</TableCell>
                    <TableCell className="text-xs">{r.targetAgent}</TableCell>
                    <TableCell className="font-mono text-xs">{r.capability}</TableCell>
                    <TableCell>
                      <PermissionLevelBadge level={r.level} />
                    </TableCell>
                    <TableCell className="font-mono text-xs tabular-nums">
                      ${r.maxCostUsd.toFixed(2)}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      R:{r.allowRead ? 'Y' : 'N'} W:{r.allowWrite ? 'Y' : 'N'} Comm:
                      {r.allowCommunication ? 'Y' : 'N'} Pub:{r.allowPublishing ? 'Y' : 'N'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-status-rejected"
                        onClick={() => {
                          PermissionService.deleteRule(r.id);
                          refresh();
                          toast.info(`Deleted rule ${r.name}`);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
