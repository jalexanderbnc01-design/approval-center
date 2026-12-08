# Workspace Approvals — AI & System Authorization Center

Human-in-the-loop authorization, governance, and operation control plane built for **Slate Workspace**.

## Core Capabilities

- **Three Approval Gates (`G1`, `G2`, `G3`)**:
  - **G1 — Task Approval**: Confirm proposed AI/system execution plans before starting.
  - **G2 — Action Approval**: Pause mid-execution on sensitive or irreversible steps and resume cleanly without restarting prior completed steps.
  - **G3 — Product Review**: Inspect final deliverables, files, and actual API cost before completion.
- **16 Request Types**: Task confirmation, execution plan, workflow, action authorization, file modification, code execution, terminal command, API expenditure, email/message sending, calendar modification, automation activation, information request, option selection, permission request, product review, and system modification.
- **14 Confirmation Controls**: Approve, Approve & Run, Approve & Schedule, Approve & Queue, Approve Selected, Reject, Modify, Request Changes, Request Information, Defer, Select Option, Provide Answer, Revoke, and Dry Run.
- **Three Runtime Modes**:
  - `Demo`: Preloaded realistic Slate Workspace multi-agent scenario.
  - `Simulation`: Local AI Wait/Resume engine with G1/G2/G3 checkpoints and no external dependencies.
  - `Live`: Connects to Slate Host (`http://localhost:3002` by default) with explicit health checks and zero silent fallback to simulation.
- **L0–L4 Permission Governance**: Blocks AI self-approval, enforces spend ceilings, allowed paths, communication blocks, and expiration.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
