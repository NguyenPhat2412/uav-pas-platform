# UAV PAS — AI Team Coordination Board

> **Single Source of Truth** cho đội ngũ AI Agent của sàn 3P UAV PAS (`lead`, `backend`, `customer`, `operations`, `admin`, `mobile`, `qa`).
> Quy chuẩn phối hợp: [.agents/rules/uav-marketplace-protocol.md](../../.agents/rules/uav-marketplace-protocol.md).

## Active Tasks

| Task ID | Tiêu đề | Trạng thái | Backend | Customer | Operations | Admin | Mobile | QA | Blocker / Ghi chú |
|---|---|---|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — | — | — | Chưa có task active |

## Quy ước trạng thái
- **Task Status:** `TODO` → `BE_DOING` → `READY_FOR_CLIENT` → `CLIENT_DOING` → `READY_FOR_QA` → `DONE` (ngoại lệ: `BLOCKED`, `BUG_RETURNED`).
- **Role Cell:** `—` (không liên quan) · `TODO` · `DOING` · `BLOCKED` · `DONE`.

## Completed Archive

| Task ID | Tiêu đề | Hoàn thành | Link phiếu |
|---|---|---|---|
| `T-001` | Đồng bộ Shared Web Modules, `SystemTable` & UI Parity sau chỉnh sửa `operations` | `DONE` (QA PASS) | [T-001.md](tasks/T-001.md) |
| `T-002` | Đồng bộ OpenAPI Contract & Verify Backend cho 3 endpoint Listing Cover Upload | `DONE` (QA PASS) | [T-002.md](tasks/T-002.md) |
