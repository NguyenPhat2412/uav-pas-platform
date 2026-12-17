# Hướng dẫn vận hành Đội ngũ AI Agent (`uav-pas-platform`)

## 1. Danh sách đoạn chat trong Antigravity Sidebar
Giữ **7 đoạn chat cố định** dưới workspace `uav-pas-platform`:
1. **`lead`** *(tạo mới)* — Tech Lead chia việc, chốt spec, quản lý [BOARD.md](./BOARD.md)
2. **`backend`** *(tạo mới)* — Spring Boot 4.1, Hibernate Generic DAO, Flyway, OpenAPI
3. **`customer`** *(đã có)* — Storefront & cổng khách hàng (`:3100`), giữ bản gốc shared web (`source: "customer"`)
4. **`operations`** *(đã có)* — Cổng nhà cung cấp & vận hành (`:3200`)
5. **`admin`** *(đã có)* — Cổng quản trị sàn, KYC, Escrow, RBAC (`:3300`)
6. **`mobile`** *(đã có)* — Expo SDK 54 (`:8081`)
7. **`qa`** *(tạo mới)* — Kiểm thử chéo, governance checks, E2E cô lập, trả bug

## 2. Mẫu câu lệnh gọi nhanh cho từng chat (Copy & Paste)

| Chat | Câu lệnh mẫu |
|---|---|
| **`lead`** | `Dùng skill uav-lead phân rã yêu cầu sau và tạo task trên BOARD: <mô tả tính năng/bug>` |
| **`backend`** | `Dùng skill uav-backend nhận T-001` |
| **`customer`** | `Dùng skill uav-portal cho customer, nhận T-001` |
| **`operations`** | `Dùng skill uav-portal cho operations, nhận T-001` |
| **`admin`** | `Dùng skill uav-portal cho admin, nhận T-001` |
| **`mobile`** | `Dùng skill uav-mobile nhận T-001` |
| **`qa`** | `Dùng skill uav-qa verify T-001` |

## 3. Quy tắc tránh xung đột khi chạy
- **Việc hằng ngày / 1–2 mảng:** Chạy **tuần tự** từng chat theo thứ tự `lead → backend → customer/operations/admin → mobile → qa` (không bấm chạy ghi file song song 2 chat cùng lúc trên 1 nhánh git).
- **Tính năng lớn cần 3–5 agent code song song cùng lúc:** Mở 1 phiên `/teamwork` và giao phiếu `docs/ai-team/tasks/T-xxx.md` — các worker sẽ tự chạy trên workspace cô lập và vẫn dùng chung đúng bộ skill `.agents/skills/`.
