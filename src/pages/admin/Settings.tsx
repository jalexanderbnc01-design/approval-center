import { useState } from 'react';
import { RotateCcw, Save, Settings as SettingsIcon } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import { RequestService } from '@/services/RequestService';

export default function Settings() {
  const { settings, updateSettings, refresh } = useWorkspaceCenter();
  const [costLimit, setCostLimit] = useState(String(settings.globalCostLimitUsd));
  const [pollSec, setPollSec] = useState(String(settings.autoRefreshIntervalSec));
  const [retentionDays, setRetentionDays] = useState(String(settings.retentionDays));
  const [requireSensitive, setRequireSensitive] = useState(
    settings.requireExplicitSensitiveConfirm,
  );
  const [requireRejectNote, setRequireRejectNote] = useState(
    settings.requireExplanationOnReject,
  );

  const handleSave = () => {
    updateSettings({
      globalCostLimitUsd: Math.max(0, Number.parseFloat(costLimit) || 0),
      autoRefreshIntervalSec: Math.max(3, Number.parseInt(pollSec, 10) || 15),
      retentionDays: Math.max(1, Number.parseInt(retentionDays, 10) || 90),
      requireExplicitSensitiveConfirm: requireSensitive,
      requireExplanationOnReject: requireRejectNote,
    });
    toast.success('Workspace Approvals settings saved');
  };

  const handleResetSeed = () => {
    RequestService.resetAll();
    refresh();
    toast.info('Workspace Approvals reset to initial seed state');
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Settings"
          description="Global authorization safeguards, API spend limits, confirmation rules, and retention policies"
        />

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <SettingsIcon className="h-4 w-4 text-primary" />
              Authorization &amp; Safety Guardrails
            </CardTitle>
            <CardDescription className="text-xs">
              Configure operational limits enforced by RequestService and ApprovalService
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label className="text-[11px]">Global Cost Ceiling (USD)</Label>
                <Input
                  type="number"
                  step="1"
                  min="0"
                  value={costLimit}
                  onChange={(e) => setCostLimit(e.target.value)}
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px]">Auto-Poll Interval (Seconds)</Label>
                <Input
                  type="number"
                  min="3"
                  value={pollSec}
                  onChange={(e) => setPollSec(e.target.value)}
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px]">Audit Retention (Days)</Label>
                <Input
                  type="number"
                  min="1"
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(e.target.value)}
                  className="h-8 text-xs font-mono mt-1"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={requireSensitive}
                  onCheckedChange={(v) => setRequireSensitive(Boolean(v))}
                />
                <span>
                  Require explicit confirmation dialog before executing high/critical risk or Gate G2 operations
                </span>
              </label>
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={requireRejectNote}
                  onCheckedChange={(v) => setRequireRejectNote(Boolean(v))}
                />
                <span>
                  Prompt for audit explanation when rejecting or revoking requests
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border">
              <Button size="sm" className="h-8 text-xs gap-1.5" onClick={handleSave}>
                <Save className="h-3.5 w-3.5" /> Save Settings
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs ml-auto border-status-rejected/40 text-status-rejected hover:bg-status-rejected/10 gap-1.5"
                onClick={handleResetSeed}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data to Seed
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
