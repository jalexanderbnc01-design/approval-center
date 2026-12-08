# Slate Workspace Integration Guide

## 1. Embedding `WorkspaceApprovalCenter`

Mount `WorkspaceApprovalCenter` inside Slate Workspace without standalone login walls:

```tsx
import { WorkspaceApprovalCenter } from '@/components/WorkspaceApprovalCenter';

export function SlateApprovalsView() {
  return (
    <WorkspaceApprovalCenter
      embedded
      initialMode="live"
      userIdentity={{
        name: 'Workspace Owner',
        email: 'owner@slateworkspace.io',
        role: 'admin',
      }}
      onDecisionEmitted={(decision) => {
        // Forward structured decision JSON to Slate Host bus
      }}
      onEventEmitted={(event) => {
        // Stream lifecycle event to Slate Workspace telemetry
      }}
    />
  );
}
```

## 2. Host Server Contract

- Default Slate Host endpoint: `http://localhost:3002` (configurable in `/admin/integrations` or via `IntegrationService.updateConfig`).
- Supported transports: REST, WebSocket, SSE, LocalAdapter, EventBus, Webhook, JSON.
- Live health check calls `GET {baseUrl}/api/health`. Workspace Approvals never marks Live connected unless verified and never silently falls back to Simulation when Live fails.

## 3. Single Service Layer

All UI views, simulators, and API handlers communicate exclusively through:
- `RequestService` (`src/services/RequestService.ts`)
- `ApprovalService` (`src/services/ApprovalService.ts`)
- `PermissionService` (`src/services/PermissionService.ts`)
- `EventService` (`src/services/EventService.ts`)
- `IntegrationService` (`src/services/IntegrationService.ts`)

Adapters (`src/adapters/SimulationAdapter.ts` and `src/adapters/SlateAdapter.ts`) implement `ApprovalAdapter` (`src/adapters/ApprovalAdapter.ts`) cleanly.
