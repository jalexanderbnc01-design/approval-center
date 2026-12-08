import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { OperatingMode } from '@/adapters/ApprovalAdapter';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ApprovalRequestBuilder } from '@/components/workspace/ApprovalRequestBuilder';
import {
  WorkspaceCenterProvider,
  type WorkspaceUserIdentity,
} from '@/contexts/WorkspaceCenterContext';
import { ThemeProvider } from '@/hooks/useTheme';
import ActiveOperations from '@/pages/ActiveOperations';
import Approvals from '@/pages/Approvals';
import ApprovedRequests from '@/pages/ApprovedRequests';
import Completed from '@/pages/Completed';
import Dashboard from '@/pages/Dashboard';
import ExecutionQueue from '@/pages/ExecutionQueue';
import ProductReview from '@/pages/ProductReview';
import Profile from '@/pages/Profile';
import Requests from '@/pages/Requests';
import Agents from '@/pages/admin/Agents';
import AuditLog from '@/pages/admin/AuditLog';
import Integrations from '@/pages/admin/Integrations';
import Permissions from '@/pages/admin/Permissions';
import Presets from '@/pages/admin/Presets';
import Settings from '@/pages/admin/Settings';
import type { ApprovalDecision } from '@/schemas/ApprovalDecision';
import type { ApprovalEvent } from '@/schemas/ApprovalEvent';

export interface WorkspaceApprovalCenterProps {
  userIdentity?: WorkspaceUserIdentity;
  initialMode?: OperatingMode;
  embedded?: boolean;
  onDecisionEmitted?: (decision: ApprovalDecision) => void;
  onEventEmitted?: (event: ApprovalEvent) => void;
}

const queryClient = new QueryClient();

/**
 * Embeddable root component for Slate Workspace (§23).
 * - Boots directly without a standalone login wall
 * - Supports host-provided user identity, operating mode, and callbacks
 * - Avoids hardcoded viewport dimensions for seamless container embedding
 */
export function WorkspaceApprovalCenter({
  userIdentity,
  initialMode,
  embedded = false,
  onDecisionEmitted,
  onEventEmitted,
}: WorkspaceApprovalCenterProps) {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="slate-workspace-theme">
      <QueryClientProvider client={queryClient}>
        <WorkspaceCenterProvider
          userIdentity={userIdentity}
          initialMode={initialMode}
          embedded={embedded}
          onDecisionEmitted={onDecisionEmitted}
          onEventEmitted={onEventEmitted}
        >
          <TooltipProvider>
            <Sonner />
            <BrowserRouter>
              <ApprovalRequestBuilder />
              <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/requests" element={<Requests />} />
                <Route path="/approvals" element={<Approvals />} />
                <Route path="/approved" element={<ApprovedRequests />} />
                <Route path="/queue" element={<ExecutionQueue />} />
                <Route path="/active" element={<ActiveOperations />} />
                <Route path="/product-review" element={<ProductReview />} />
                <Route path="/completed" element={<Completed />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/admin/agents" element={<Agents />} />
                <Route path="/admin/permissions" element={<Permissions />} />
                <Route path="/admin/presets" element={<Presets />} />
                <Route path="/admin/audit" element={<AuditLog />} />
                <Route path="/admin/integrations" element={<Integrations />} />
                <Route path="/admin/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </BrowserRouter>
          </TooltipProvider>
        </WorkspaceCenterProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
