# UAV PAS — AI Team Coordination Board

> **Single Source of Truth** cho đội ngũ AI Agent của sàn 3P UAV PAS (`lead`, `backend`, `customer`, `operations`, `admin`, `mobile`, `qa`).
> Quy chuẩn phối hợp: [.agents/rules/uav-marketplace-protocol.md](../../.agents/rules/uav-marketplace-protocol.md). · Danh bạ máy đọc: [ROSTER.json](ROSTER.json) · Hồ sơ vị trí: [agents/](agents/).

## Văn phòng AI — 13 đoạn chat

| Khối | Vai trò | Skill | Nơi chạy | Lệnh gọi nhanh |
|---|---|---|---|---|
| Kỹ thuật | `lead`, `backend`, `customer`, `operations`, `admin`, `mobile`, `qa` | `uav-lead`, `uav-backend`, `uav-portal`, `uav-mobile`, `uav-qa` | Antigravity | xem [README.md](README.md) mục 2 |
| Khách hàng | `khach-hang` | `uav-persona-customer` | Claude · mục *UAV PAS · Văn phòng AI* | `[khach-hang] Dùng skill uav-persona-customer review T-xxx` |
| Khách hàng | `doi-tac` | `uav-persona-provider` | Claude | `[doi-tac] Dùng skill uav-persona-provider review T-xxx` |
| Vận hành | `chi-huy` | `uav-persona-ops-commander` | Claude | `[chi-huy] Dùng skill uav-persona-ops-commander review T-xxx` |
| Vận hành | `ky-su` | `uav-persona-ops-operator` | Claude | `[ky-su] Dùng skill uav-persona-ops-operator review T-xxx` |
| Quản trị | `quan-tri-san` | `uav-persona-admin-marketplace` | Claude | `[quan-tri-san] Dùng skill uav-persona-admin-marketplace review T-xxx` |
| Quản trị | `quan-tri-he-thong` | `uav-persona-admin-platform` | Claude | `[quan-tri-he-thong] Dùng skill uav-persona-admin-platform review T-xxx` |

Thứ tự chuẩn: `lead` → chat vị trí bị ảnh hưởng (Persona Review) → `backend` → cổng web → `mobile` → `qa` → chat vị trí (UAT) → `DONE`. Thay `review` bằng `uat` khi giao bước UAT.

## Active Tasks

| Task ID | Tiêu đề | Trạng thái | Backend | Customer | Operations | Admin | Mobile | QA | Persona | Blocker / Ghi chú |
|---|---|---|---|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — | — | — | — | Chưa có task active |

## Quy ước trạng thái
- **Task Status:** `TODO` → `BE_DOING` → `READY_FOR_CLIENT` → `CLIENT_DOING` → `READY_FOR_QA` → `DONE` (ngoại lệ: `BLOCKED`, `BUG_RETURNED`).
- **Role Cell:** `—` (không liên quan) · `TODO` · `DOING` · `BLOCKED` · `DONE`.

## Completed Archive

| Task ID | Tiêu đề | Hoàn thành | Link phiếu |
|---|---|---|---|
| `T-001` | Đồng bộ Shared Web Modules, `SystemTable` & UI Parity sau chỉnh sửa `operations` | `DONE` (QA PASS) | [T-001.md](tasks/T-001.md) |
| `T-002` | Đồng bộ OpenAPI Contract & Verify Backend cho 3 endpoint Listing Cover Upload | `DONE` (QA PASS) | [T-002.md](tasks/T-002.md) |
