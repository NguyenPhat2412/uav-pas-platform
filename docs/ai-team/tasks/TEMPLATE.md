# <TASK-ID>: <Tên ngắn gọn của tính năng / bug>

- **Status:** `TODO`
- **Priority:** `P1` (`P0` | `P1` | `P2`)
- **Affected Roles:** `backend` | `customer` | `operations` | `admin` | `mobile` | `qa`
- **Impact Flags:**
  - DB Migration (`V<N>__*.sql`): `Yes / No`
  - OpenAPI (`api-contract/openapi.json`): `Yes / No`
  - Shared Web Modules (`scripts/sync-web-shared.mjs`): `Yes (source: ...) / No`
  - Mobile Shared Sync (`cd mobile && npm run sync:shared`): `Yes / No`

---

## 1. Spec & Acceptance Criteria (Owner: `lead`)
- **Bối cảnh nghiệp vụ (3P Marketplace):**
- **Yêu cầu cụ thể:**
  1.
- **Acceptance Criteria:**
  - [ ] AC1:
  - [ ] AC2:
- **Thứ tự thực thi:** `backend` → `customer` / `operations` / `admin` → `mobile` → `qa`

---

## 1b. Persona Review & UAT (Owners: chat vị trí — xem `agents/`)
> Chỉ các vị trí bị ảnh hưởng mới điền. Trước code: câu chuyện người dùng + tiêu chí. Sau QA PASS: UAT theo vai.

| Vị trí | Câu chuyện / tiêu chí bổ sung | UAT | Người chấm chéo |
|---|---|---|---|
| `khach-hang` | | `—` | `doi-tac` |
| `doi-tac` | | `—` | `khach-hang` |
| `chi-huy` | | `—` | `ky-su` |
| `ky-su` | | `—` | `chi-huy` |
| `quan-tri-san` | | `—` | `quan-tri-he-thong` |
| `quan-tri-he-thong` | | `—` | `quan-tri-san` |

---

## 2. Backend Handoff (Owner: `backend`)
- **Status:** `TODO`
- **Migration:** `None` / `V__...sql`
- **Endpoints & Permissions:**
  | Method | Path (`ApiRoutes`) | Permission / Role | Request DTO | Response DTO |
  |---|---|---|---|---|
  | | | | | |
- **Error Codes / Edge Cases:**
- **Verification Output:**
  - `node scripts/check-migrations.mjs`:
  - `./mvnw -B -Duav.build.directory=/tmp/uav-verify verify jacoco:report`:
  - `api-contract/openapi.json` & `postman_collection.json` updated: `Yes / No`

---

## 3. Client Implementation Notes (Owners: `customer`, `operations`, `admin`, `mobile`)
### `customer`
- **Status:** `—`
- **Files Changed / Shared Synced:**
- **Verification (`architecture:check`, `typecheck`, `lint`, `test`, `sync-web-shared --check`):**

### `operations`
- **Status:** `—`
- **Files Changed / Shared Synced:**
- **Verification:**

### `admin`
- **Status:** `—`
- **Files Changed:**
- **Verification:**

### `mobile`
- **Status:** `—`
- **Synced `src/shared/`:** `Yes / No`
- **Files Changed:**
- **Verification (`sync:shared --check`, `architecture:check`, `typecheck`, `lint`, `test`):**

---

## 4. Blockers / Cross-Chat Requests
- *(Ghi rõ chat bị chặn, chat cần xử lý và hành động cụ thể)*

---

## 5. QA Verdict (Owner: `qa`)
- **Status:** `TODO`
- **Checks Run:**
  - [ ] `node scripts/check-migrations.mjs`
  - [ ] `node scripts/sync-web-shared.mjs --check`
  - [ ] `cd mobile && npm run sync:shared -- --check`
  - [ ] Targeted unit/contract/E2E suites
- **Result:** `PASS` / `FAIL`
- **Bugs Returned (if any):**
