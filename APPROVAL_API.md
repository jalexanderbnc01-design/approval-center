# Workspace Approvals REST & Capability API

All routes are implemented in `IntegrationService.handleApiRequest` (`src/services/IntegrationService.ts`) and map to the Live Slate Host contract (`http://localhost:3002`).

## Endpoints

| Method | Path | Purpose | Capability |
|---|---|---|---|
| `POST` | `/api/approvals/request` | Submit a new structured request | `approval.create` |
| `GET` | `/api/approvals` | List/filter requests (`status`, `sourceSystem`, `approvalGate`, `taskId`) | `approval.list` |
| `GET` | `/api/approvals/:id` | Fetch request + latest decision | `approval.status` |
| `POST` | `/api/approvals/:id/decision` | Record human decision (AI actors rejected `403`) | — |
| `POST` | `/api/approvals/:id/update` | Revise request (increments `revision`; material changes reset approval) | `approval.update` |
| `POST` | `/api/approvals/:id/cancel` | Withdraw active/pending request | `approval.cancel` |
| `POST` | `/api/approvals/:id/wait` | Enter `WAITING` checkpoint (`G1`/`G2`) and issue `resumeRef` | `approval.wait` |
| `POST` | `/api/approvals/:id/resume` | Resume execution using verified human decision | — |
| `POST` | `/api/approvals/:id/product` | Submit deliverable artifact for Gate `G3` review | `approval.submit_product` |
| `GET` | `/api/approvals/:id/events` | Retrieve deduplicated audit events for request | — |
| `GET` | `/api/capabilities` | Return callable `approval.*` capability registry | — |
| `GET` | `/api/permissions` | Return active L0–L4 rules and presets | `approval.permissions` |

## Security Boundaries

1. **No AI Self-Approval**: Decision endpoints enforce `PermissionService.canActorDecide(actorType)`, returning `403 FORBIDDEN_ACTOR` for non-human actors.
2. **Idempotency**: Duplicate `idempotencyKey` submissions return the existing request without creating duplicate records.
3. **Expiration**: Requests past `expiresAt` automatically transition to `expired` and block execution.
4. **Required Action Integrity**: Actions flagged `required: true` cannot be silently omitted; invalid selections must be returned to the agent via `request_changes`.
