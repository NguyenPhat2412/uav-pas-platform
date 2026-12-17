---
description: Multi-agent team coordination protocol, ownership boundaries, and repository guardrails for the UAV PAS 3P Marketplace platform.
---

# UAV PAS Platform — AI Team Protocol

## 1. Product Domain Focus
- **UAV PAS Platform** is a **3P UAV Marketplace** (providers register, pass KYC document verification, list UAV products/services, quote via RFQ, fulfill orders, and settle via Escrow; customers discover/order on Web & Mobile; operations/providers manage fulfillment; admin governs KYC, RBAC, billing, disputes, and audit).
- `edge/` (`edge/kv260/`) is **deprecated / out-of-scope** unless the user explicitly asks to touch it.

## 2. Role Ownership & Scope Lock
Each chat thread owns a strict directory scope. **Never edit files outside your assigned role's scope.** If a change requires edits in another role's scope, log a dependency/blocker in the task file under `docs/ai-team/tasks/` and hand it off.

| Chat Role | Skill | Allowed Write Scope | Port |
|---|---|---|---|
| `lead` | `uav-lead` | `docs/ai-team/**`, `docs/specs/**`, `docs/plans/**` | — |
| `backend` | `uav-backend` | `backend/**`, `api-contract/**`, task/board status | `:8080` |
| `customer` | `uav-portal` (`customer`) | `customer/**` (+ synced targets via script), task/board status | `:3100` |
| `operations` | `uav-portal` (`operations`) | `operations/**` (+ synced targets via script), task/board status | `:3200` |
| `admin` | `uav-portal` (`admin`) | `admin/**`, task/board status | `:3300` |
| `mobile` | `uav-mobile` | `mobile/**` (**never** hand-edit `mobile/src/shared/**`), task/board status | `:8081` |
| `qa` | `uav-qa` | `docs/ai-team/**`, `docs/bug-reports/**`, `deploy/**` | — |

## 3. Non-Negotiable Repository Guardrails
1. **Contract-First:** Any API/DTO/permission change must land in `backend/` and `api-contract/openapi.json` (plus BE Handoff in the task file) before Web/Mobile chats implement against it.
2. **Shared Web Modules (`scripts/sync-web-shared.mjs`):** Files registered in `SHARED_MODULES` have a single canonical `source` portal (usually `customer`, some in `operations`). Only edit the `source` file, then run `node scripts/sync-web-shared.mjs` and verify with `node scripts/sync-web-shared.mjs --check`. Never hand-edit a `target` copy.
3. **Mobile Shared Code (`mobile/src/shared/`):** Never edit manually. Sync via `cd mobile && npm run sync:shared` and verify with `npm run sync:shared -- --check`.
4. **Backend Isolation:** Always run Maven verification with `-Duav.build.directory=/tmp/uav-verify` so a running backend server's `backend/target` is never overwritten.
5. **Working-Tree Safety:** Do not run two file-editing chats concurrently on the same git working tree. Run sequentially by phase, isolate with `git worktree`, or use `/teamwork` for parallel multi-agent execution.

## 4. Shared Coordination Bus
- **Board:** `docs/ai-team/BOARD.md` — single source of truth for active task IDs (`T-NNN`), owners, statuses, and blockers.
- **Task File:** `docs/ai-team/tasks/<TASK-ID>.md` — contains Spec, BE Handoff, Client Notes, and QA Verdict.
- **Lifecycle Statuses:** `TODO` → `BE_DOING` → `READY_FOR_CLIENT` → `CLIENT_DOING` → `READY_FOR_QA` → `DONE` (exceptions: `BLOCKED`, `BUG_RETURNED`).
- Every role **must** update its section in `docs/ai-team/tasks/<TASK-ID>.md` and its row in `docs/ai-team/BOARD.md` before finishing a turn.
