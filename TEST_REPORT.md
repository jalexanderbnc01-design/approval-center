# Workspace Approvals Test Report

## Automated Test Suite (`src/tests/workspaceApprovals.test.ts`)

Executed against bundled services & adapters (`RequestService`, `ApprovalService`, `PermissionService`, `EventService`, `IntegrationService`, `SimulationAdapter`, `SlateAdapter`):

- `[PASS]` Steps 1-5: AI submits G1 request -> enters WAITING -> human approves -> structured decision emitted
- `[PASS]` Steps 6-9: G2 changes requested -> AI revises (requires renewed approval) -> re-approved -> resumes without restarting Step 1 -> G3 Product Review
- `[PASS]` Steps 10-13: G3 Product Review approved -> Completed -> Audit log recorded -> Persistence verified
- `[PASS]` Edge case: Invalid request schema rejected cleanly (`400 VALIDATION_ERROR`)
- `[PASS]` Edge case: Duplicate request prevented via `idempotencyKey`
- `[PASS]` Edge case: Expired request blocked from approval/execution (`EXPIRED`)
- `[PASS]` Edge case: Rejected request blocked from invalid transitions & execution (`INVALID_STATE`)
- `[PASS]` Edge case: Required proposed actions cannot be silently removed (`REQUIRED_ACTION_OMITTED`)
- `[PASS]` Edge case: AI self-approval blocked (`FORBIDDEN_ACTOR`) & cost limit exceeded blocked (`POLICY_BLOCKED`)
- `[PASS]` Edge case: Missing connection in Live mode refuses silent simulation fallback (`LIVE_CONNECTION_FAILED`)
- `[PASS]` Edge case: Search & filter queries return accurate slices

**Result:** `11/11 passed`.
