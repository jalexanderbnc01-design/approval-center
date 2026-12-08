import { useState } from 'react';
import { Check, Sliders } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PermissionLevelBadge } from '@/components/workspace/StatusBadges';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import type { ApprovalPreset } from '@/schemas/PermissionRule';
import { PermissionService } from '@/services/PermissionService';

export default function Presets() {
  const { presets, updateSettings, refresh } = useWorkspaceCenter();
  const [activePresetId, setActivePresetId] = useState<string>('preset-strict');

  const applyPreset = (preset: ApprovalPreset) => {
    setActivePresetId(preset.id);
    PermissionService.saveRule({
      id: 'rule-preset-baseline',
      name: `Active Preset: ${preset.name}`,
      targetAgent: 'All Systems',
      capability: '*',
      level: preset.defaultLevel,
      allowedPaths: [],
      externalDestinations: [],
      maxCostUsd: preset.maxCostUsd,
      maxFrequencyPerHour: 10,
      maxDurationSec: 300,
      allowRead: true,
      allowWrite: preset.allowWrite,
      allowCommunication: preset.allowCommunication,
      allowPublishing: preset.allowPublishing,
      expiresAt: null,
      isActive: true,
      updatedAt: new Date().toISOString(),
    });
    updateSettings({
      globalCostLimitUsd: Math.max(preset.maxCostUsd, 5),
      requireExplicitSensitiveConfirm: preset.requireG2ForSensitive,
    });
    refresh();
    toast.success(`Applied "${preset.name}"`, {
      description: `Baseline policy updated to ${preset.defaultLevel} with $${preset.maxCostUsd.toFixed(2)} rule cap.`,
    });
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Approval Presets"
          description="One-click governance profiles configuring default autonomy levels, gate requirements, and spend caps"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {presets.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <Card
                key={preset.id}
                className={`border bg-card ${
                  isActive ? 'border-primary' : 'border-border'
                }`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Sliders className="h-4 w-4 text-primary" />
                        {preset.name}
                      </CardTitle>
                      <CardDescription className="text-xs mt-1">
                        {preset.description}
                      </CardDescription>
                    </div>
                    <PermissionLevelBadge level={preset.defaultLevel} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <div className="p-2 border border-border rounded-sm bg-background/50">
                      Max Rule Cost: ${preset.maxCostUsd.toFixed(2)}
                    </div>
                    <div className="p-2 border border-border rounded-sm bg-background/50">
                      G2 Sensitive: {preset.requireG2ForSensitive ? 'Required' : 'Optional'}
                    </div>
                    <div className="p-2 border border-border rounded-sm bg-background/50">
                      Write Scope: {preset.allowWrite ? 'Permitted' : 'Approval Only'}
                    </div>
                    <div className="p-2 border border-border rounded-sm bg-background/50">
                      External Comm: {preset.allowCommunication ? 'Permitted' : 'Blocked'}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    {isActive ? (
                      <Badge
                        variant="outline"
                        className="border-primary/40 bg-primary/10 text-primary rounded-sm"
                      >
                        <Check className="h-3 w-3 mr-1" /> Active Profile
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">Ready to apply</span>
                    )}
                    <Button
                      size="sm"
                      variant={isActive ? 'secondary' : 'default'}
                      className="h-8 text-xs"
                      onClick={() => applyPreset(preset)}
                    >
                      {isActive ? 'Re-Apply Preset' : 'Apply Preset'}
                    </Button>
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
