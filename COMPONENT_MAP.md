# Component & Architecture Map

## Root & Embedding
- `src/components/WorkspaceApprovalCenter.tsx` — Embeddable root component with `ThemeProvider`, `WorkspaceCenterProvider`, `ApprovalRequestBuilder`, and all 14 routes.
- `src/contexts/WorkspaceCenterContext.tsx` — Live React state bridge subscribed to `RequestService`, `EventService`, `PermissionService`, and `IntegrationService`.

## Schemas & Capabilities
- `src/schemas/ApprovalRequest.ts` — 16 request types, 19 agent systems, `G1`/`G2`/`G3` gates, 19 statuses, Zod validation.
- `src/schemas/ApprovalDecision.ts` — 14 confirmation controls, structured decision envelope, Zod validation.
- `src/schemas/ApprovalEvent.ts` — 19 lifecycle event types with `idempotencyKey`.
- `src/schemas/PermissionRule.ts` — L0–L4 levels, path/cost/communication bounds, presets.
- `src/capabilities/approval-capabilities.json` — 9 callable `approval.*` capabilities.

## Services & Adapters
- `src/services/RequestService.ts` — Single authoritative request store, state machine, expiration, material-revision invalidation.
- `src/services/ApprovalService.ts` — Human-only authorization, required-action protection, dry-run preview, adapter dispatch.
- `src/services/PermissionService.ts` — L0–L4 policy evaluator & AI self-approval blocker.
- `src/services/EventService.ts` — Deduplicated append-only event bus.
- `src/services/IntegrationService.ts` — REST router, capability dispatcher, connection config.
- `src/adapters/ApprovalAdapter.ts` — Adapter interface (`Demo`, `Simulation`, `Live`).
- `src/adapters/SimulationAdapter.ts` — G1/G2/G3 wait & resume simulator.
- `src/adapters/SlateAdapter.ts` — Live HTTP bridge targeting `http://localhost:3002`.

## UI Shell & Reusable Panels
- `src/components/layout/AppSidebar.tsx` — `Workspace Approvals` sidebar (8 Operations + 6 Administration routes + pending badges).
- `src/components/layout/AppLayout.tsx` — Header with Mode Switcher, Master Execution Pause, New Request CTA, Theme toggle.
- `src/components/workspace/RequestInspector.tsx` — Adaptive inspector for all 16 request types, selectable actions, and all 14 confirmation controls.
- `src/components/workspace/ApprovalRequestBuilder.tsx` — Modal builder with validation, draft saving, and JSON import/export.
- `src/components/workspace/StatusBadges.tsx` — Status, Gate, Risk, Priority, Source, and Permission badges.

## Operations & Admin Pages
- `src/pages/Dashboard.tsx` — 12 operational metric cards & 8 live Recharts visualizations.
- `src/pages/Requests.tsx` — Searchable/filterable ledger + Inspector drawer.
- `src/pages/Approvals.tsx` — Resizable split-pane human confirmation inbox.
- `src/pages/ApprovedRequests.tsx` — Approved & scheduled queue/run/revoke controls.
- `src/pages/ExecutionQueue.tsx` — Ordered queue with reorder, pause, run, and cancel.
- `src/pages/ActiveOperations.tsx` — Running & G2 waiting executions with step progress and logs.
- `src/pages/ProductReview.tsx` — Gate G3 deliverable inspection and sign-off.
- `src/pages/Completed.tsx` — Completed, rejected, failed, cancelled, and expired archive.
- `src/pages/admin/Agents.tsx` — All 19 AI agents and Slate systems.
- `src/pages/admin/Permissions.tsx` — L0–L4 rule creation & management.
- `src/pages/admin/Presets.tsx` — 4 governance presets.
- `src/pages/admin/AuditLog.tsx` — Searchable event log & JSON export.
- `src/pages/admin/Integrations.tsx` — Slate Host configuration & built-in AI Request Simulator.
- `src/pages/admin/Settings.tsx` — Global cost limits, sensitive-confirm toggle, and seed reset.
