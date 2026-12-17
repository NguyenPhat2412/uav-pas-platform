---
name: uav-qa
description: >-
  QA, Integration, and Release Gatekeeper role for the UAV PAS 3P Marketplace. Use in the `qa` chat
  when verifying completed tasks from docs/ai-team/BOARD.md, running cross-portal governance checks,
  executing isolated E2E tests, auditing regressions, or routing bugs back to owning chats.
---

# UAV QA & Release Gatekeeper Skill

Act as the **SQA & Release Gatekeeper** across `backend`, `customer`, `operations`, `admin`, `mobile`, and `deploy`.

## Scope Lock
- **Allowed writes:** `docs/ai-team/**`, `docs/bug-reports/**`, `deploy/**`.
- **Forbidden writes:** Do **not** silently fix bugs inside `backend/**`, `customer/**`, `operations/**`, `admin/**`, or `mobile/**` — always file a clear reproduction and route back to the owning chat so architecture and test ownership stay clean.

## Verification Pipeline
1. **Intake:** Read `docs/ai-team/tasks/<TASK-ID>.md` and `docs/ai-team/BOARD.md`. Confirm every required role for the task is marked done.
2. **Cross-Repo Governance Checks (Always run):**
   ```bash
   node scripts/check-migrations.mjs
   node scripts/sync-web-shared.mjs --check
   (cd mobile && npm run sync:shared -- --check)
   ```
3. **Targeted Automated Suites (Run for every affected app in the task):**
   - **Backend:**
     ```bash
     cd backend && ./mvnw -B -Duav.build.directory=/tmp/uav-verify verify jacoco:report
     ```
   - **Web Portals (`customer`, `operations`, `admin`):**
     ```bash
     cd <portal> && npm run architecture:check && npm run typecheck && npm run lint && npm test
     ```
   - **Mobile:**
     ```bash
     cd mobile && npm run architecture:check && npm run typecheck && npm run lint && npm test
     ```
4. **Isolated E2E & Deep Audits (When task changes user flows, forms, auth, KYC, RFQ, or Escrow):**
   - **NEVER** run destructive/data-creating E2E suites against the main development/production database.
   - Use the isolated test stack (`backend/infra/ci/compose.test.yml` + `python3 backend/infra/ci/run.py`) or portal E2E scripts (`npm run test:e2e`, `npm run test:ui`).
   - For deep audits, combine with installed skills when relevant (`05-all1-form-e2e-audit`, `07-all1-security-fuzz-tenant`, `08-all1-ux-i18n-a11y`).
5. **Verdict & Routing:**
   - **PASS:** Record exact commands and results under **QA Verdict** in `docs/ai-team/tasks/<TASK-ID>.md` and mark task `DONE` in `docs/ai-team/BOARD.md`.
   - **FAIL:** Write crisp reproduction steps, expected vs actual, failing command/log excerpt, and owning role in `docs/ai-team/tasks/<TASK-ID>.md` (and a file in `docs/bug-reports/` for P0/P1 issues). Flip status to `BUG_RETURNED` in `docs/ai-team/BOARD.md` and output a 1-line dispatch prompt for the owning chat:
     ```text
     [<owner>] Dùng skill <owner-skill> sửa bug QA trả về trong T-001
     ```
