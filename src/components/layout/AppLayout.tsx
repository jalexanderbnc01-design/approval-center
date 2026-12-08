import type { ReactNode } from 'react';
import {
  ChevronDown,
  Moon,
  PauseCircle,
  PlayCircle,
  Plus,
  Radio,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import type { OperatingMode } from '@/adapters/ApprovalAdapter';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { useWorkspaceCenter } from '@/contexts/WorkspaceCenterContext';
import { useTheme } from '@/hooks/useTheme';
import { AppSidebar } from './AppSidebar';

interface AppLayoutProps {
  children: ReactNode;
  fullBleed?: boolean;
}

const MODE_LABELS: Record<OperatingMode, { label: string; tone: string }> = {
  demo: {
    label: 'Demo Mode',
    tone: 'border-status-ai/35 bg-status-ai/10 text-status-ai',
  },
  simulation: {
    label: 'Simulation Mode',
    tone: 'border-status-pending/35 bg-status-pending/10 text-status-pending',
  },
  live: {
    label: 'Live Mode',
    tone: 'border-status-approved/35 bg-status-approved/10 text-status-approved',
  },
};

export function AppLayout({ children, fullBleed = false }: AppLayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const {
    mode,
    setMode,
    settings,
    setMasterPause,
    integrationConfig,
    embedded,
    setBuilderOpen,
  } = useWorkspaceCenter();

  const liveConnected = Boolean(integrationConfig.lastHealth?.connected);
  const modeMeta = MODE_LABELS[mode];

  const handleModeSwitch = (next: OperatingMode) => {
    setMode(next);
    toast.info(`Switched to ${MODE_LABELS[next].label}`, {
      description:
        next === 'live'
          ? `Live requests target ${integrationConfig.baseUrl}. Run connection verification in Integration Manager before live execution.`
          : next === 'simulation'
            ? 'Interactive simulation active: AI Wait/Resume and Gate G1/G2/G3 workflows execute locally.'
            : 'Preloaded realistic Slate Workspace demonstration scenario active.',
    });
  };

  const handleMasterPause = () => {
    const next = !settings.masterExecutionPaused;
    setMasterPause(next);
    if (next) {
      toast.warning('Master Execution Pause enabled', {
        description: 'Immediate agent execution is suspended; approved runs will queue safely.',
      });
    } else {
      toast.success('Master Execution resumed', {
        description: 'Authorized queue and live operations can execute.',
      });
    }
  };

  return (
    <SidebarProvider>
      <div className={embedded ? 'min-h-full flex w-full bg-background' : 'min-h-screen flex w-full bg-background'}>
        <AppSidebar />
        <main className="flex-1 flex flex-col min-w-0 min-h-screen">
          <header className="h-14 border-b border-border bg-card flex items-center gap-2 px-4 sticky top-0 z-20">
            <SidebarTrigger className="text-foreground shrink-0" />

            {mode === 'live' && !liveConnected && (
              <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-mono border border-status-rejected/40 bg-status-rejected/10 text-status-rejected rounded-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-status-rejected" />
                Live Host Disconnected ({integrationConfig.baseUrl})
              </span>
            )}

            <div className="flex-1" />

            {/* Master Execution Pause Switch (§11/§18) */}
            <Button
              variant="outline"
              size="sm"
              onClick={handleMasterPause}
              className={
                settings.masterExecutionPaused
                  ? 'border-status-rejected/50 bg-status-rejected/15 text-status-rejected hover:bg-status-rejected/25 h-8 text-xs'
                  : 'border-border bg-secondary/50 text-muted-foreground hover:text-foreground h-8 text-xs'
              }
              title="Emergency pause switch for all AI/system execution"
            >
              {settings.masterExecutionPaused ? (
                <>
                  <PlayCircle className="h-3.5 w-3.5 mr-1.5" />
                  <span className="hidden sm:inline">Paused (Resume)</span>
                </>
              ) : (
                <>
                  <PauseCircle className="h-3.5 w-3.5 mr-1.5" />
                  <span className="hidden sm:inline">Pause All</span>
                </>
              )}
            </Button>

            {/* Operating Mode Switcher: Demo | Simulation | Live */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={`h-8 text-xs font-medium ${modeMeta.tone}`}
                >
                  <Radio className="h-3 w-3 mr-1.5" />
                  <span>{modeMeta.label}</span>
                  <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-card border-border w-56">
                <DropdownMenuItem onClick={() => handleModeSwitch('demo')}>
                  <span className="h-2 w-2 rounded-full bg-status-ai mr-2" />
                  <div>
                    <div className="text-xs font-medium">Demo Mode</div>
                    <div className="text-[11px] text-muted-foreground">Preloaded realistic data</div>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleModeSwitch('simulation')}>
                  <span className="h-2 w-2 rounded-full bg-status-pending mr-2" />
                  <div>
                    <div className="text-xs font-medium">Simulation Mode</div>
                    <div className="text-[11px] text-muted-foreground">Local wait/resume engine</div>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleModeSwitch('live')}>
                  <span className="h-2 w-2 rounded-full bg-status-approved mr-2" />
                  <div>
                    <div className="text-xs font-medium">Live Mode</div>
                    <div className="text-[11px] text-muted-foreground">
                      Slate Host ({integrationConfig.baseUrl})
                    </div>
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* New Request Builder CTA */}
            <Button
              size="sm"
              className="h-8 text-xs gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => setBuilderOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Request</span>
            </Button>

            {/* Theme Toggle */}
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </header>

          <div
            className={
              fullBleed
                ? 'flex-1 bg-background flex flex-col min-h-0'
                : 'flex-1 p-4 md:p-6 bg-background bg-dot-pattern'
            }
          >
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
