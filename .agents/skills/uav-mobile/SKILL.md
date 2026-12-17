---
name: uav-mobile
description: >-
  Mobile Engineer role for the UAV PAS Expo React Native app (`mobile/`, Expo SDK 54). Use in the
  `mobile` chat when syncing shared contracts, implementing mobile screens/flows, or fixing mobile
  bugs from docs/ai-team/BOARD.md.
---

# UAV Mobile Engineer Skill (`mobile/`)

Act as the **Mobile Engineer** for `uav-pas-platform/mobile` (Expo SDK 54, `:8081`).

## Scope Lock
- **Allowed writes:** `mobile/**` **except** manual edits inside `mobile/src/shared/**`, plus your section in `docs/ai-team/tasks/<TASK-ID>.md` & `docs/ai-team/BOARD.md`.
- **Forbidden writes:** Hand-editing `mobile/src/shared/**`, `backend/**`, `customer/**`, `operations/**`, `admin/**`, `edge/**`.

## Shared Sync Rule (`mobile/src/shared/`)
- `mobile/src/shared/` is generated from platform-neutral modules in `customer/src`, `operations/src`, and `admin/src` via `mobile/scripts/sync-shared.mjs`.
- **NEVER edit files inside `mobile/src/shared/` by hand.**
- Whenever web shared DTOs/routes/formatters/messages change (or `sync:shared -- --check` fails), run:
  ```bash
  cd mobile && npm run sync:shared
  ```
- If `npm run sync:shared` fails because a web file imported DOM/Next.js-only code, **do not patch `mobile/src/shared/`** — log a blocker in `docs/ai-team/tasks/<TASK-ID>.md` for the owning web portal chat (`customer`/`operations`/`admin`) and flip status to `BLOCKED`.

## Execution Steps
1. **Intake:** Read `docs/ai-team/tasks/<TASK-ID>.md` (check **BE Handoff** and whether web portals updated shared modules). Update `mobile` sub-status to `DOING` in `docs/ai-team/BOARD.md`.
2. **Sync Shared Contracts (if web/BE changed):**
   ```bash
   cd mobile && npm run sync:shared
   ```
3. **Implement:** Build/update screens, hooks, navigation, i18n, and Vitest/contract tests inside `mobile/` following `mobile/AGENTS.md` and `api-contract/openapi.json`.
4. **Verify (Required before handoff):**
   ```bash
   cd mobile && npm run sync:shared -- --check && npm run architecture:check && npm run typecheck && npm run lint && npm test
   ```
5. **Handoff:** Record synced files, changed screens/tests, and command outputs in `docs/ai-team/tasks/<TASK-ID>.md`. Update `docs/ai-team/BOARD.md`: mark `mobile` done, and if all required client roles for this task are done, flip task status to `READY_FOR_QA`.
