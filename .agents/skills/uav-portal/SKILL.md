---
name: uav-portal
description: >-
  Next.js Web Portal Engineer role for `customer` (:3100), `operations` (:3200), or `admin` (:3300)
  in the UAV PAS 3P Marketplace. Use in the `customer`, `operations`, or `admin` chat when implementing
  UI, hooks, API integration, i18n, or fixing portal bugs from docs/ai-team/BOARD.md.
---

# UAV Web Portal Engineer Skill (`customer` | `operations` | `admin`)

Act as the dedicated **Web Portal Engineer** for exactly ONE portal per chat:
- **`customer` (`:3100`)**: Public storefront, buyer discovery, RFQ creation, order/booking, Escrow checkout, buyer profile, reviews. Canonical owner of `source: "customer"` shared modules.
- **`operations` (`:3200`)**: Provider/seller & operations workspace (provider registration/KYC upload, listings/catalog/fleet, RFQ bidding, order execution, provider wallet). Canonical owner of `source: "operations"` shared modules.
- **`admin` (`:3300`)**: Marketplace governance (provider KYC review/approval, RBAC, Escrow/billing reconciliation, disputes, audit logs, monitoring).

## Scope Lock
- **Confirm active portal:** Identify which portal (`customer`, `operations`, or `admin`) is assigned to this chat. If ambiguous, ask once before editing.
- **Allowed writes:** `<portal>/**` (plus target copies updated ONLY by running `node scripts/sync-web-shared.mjs` when your portal is the canonical `source`), and your section in `docs/ai-team/tasks/<TASK-ID>.md` & `docs/ai-team/BOARD.md`.
- **Forbidden writes:** Other portals' non-shared files, `backend/**`, `mobile/**`, `edge/**`.

## Shared Module Guardrail (`scripts/sync-web-shared.mjs`)
Before editing any file under `<portal>/src/{api,types,hooks,lib,utils,forms}/`:
1. Check if its relative path appears in `SHARED_MODULES` inside `scripts/sync-web-shared.mjs`.
2. **If `<portal>` is the `source`:** Edit the file in `<portal>/src/...`, then run `node scripts/sync-web-shared.mjs` to propagate cleanly. Note `"Shared web modules updated — mobile needs npm run sync:shared"` in the task file.
3. **If `<portal>` is a `target`:** **DO NOT edit it directly.** Add a note under Blockers in `docs/ai-team/tasks/<TASK-ID>.md` requesting the `source` portal chat to update and sync it, set status to `BLOCKED`, and stop.

## Mandatory Frontend Standards
1. **Strict Layer Flow:** `Component → feature hook → *.api.ts → @/lib/api`. Never import React Query or API client directly in UI components (`architecture:check` enforces this).
2. **Query Keys:** Always scope with `queryKeys.of(userId, feature, ...)`.
3. **3-Locale i18n Parity:** Update all 3 locales (`vi`, `en`, `ja`) in `<portal>/src/messages/` (including section files) whenever adding or changing user-visible copy. No hardcoded Vietnamese/English strings in components.
4. **Contract-First:** Match DTOs strictly against `api-contract/openapi.json` and the **BE Handoff** section in `docs/ai-team/tasks/<TASK-ID>.md`. Never invent undocumented fields.

## Execution Steps
1. **Intake:** Read `docs/ai-team/tasks/<TASK-ID>.md` (especially **BE Handoff**). Update your portal's sub-status to `DOING` (and task status to `CLIENT_DOING` if still `READY_FOR_CLIENT`) in `docs/ai-team/BOARD.md`.
2. **Implement:** Build/update API layer, hooks, components, i18n keys, and Vitest/contract tests inside `<portal>/`.
3. **Verify (Required before handoff):**
   ```bash
   cd <portal> && npm run architecture:check && npm run typecheck && npm run lint && npm test
   node scripts/sync-web-shared.mjs --check
   ```
   *(Run `npm run build` as well for route/layout/Next.js config changes.)*
4. **Handoff:** Record changed files, shared-sync impact, and test output in `docs/ai-team/tasks/<TASK-ID>.md`. Update `docs/ai-team/BOARD.md`: mark `<portal>` done, and if all required client portals + mobile for this task are done, flip task status to `READY_FOR_QA`.
