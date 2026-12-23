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

## 4. Skill persona — góc nhìn người dùng thật
Bộ skill `uav-persona-*` trong `.agents/skills/` mô tả từng nhóm người dùng (ai, vào cổng nào, quyền gì, hành trình chuẩn, ranh giới, checklist QA). Dùng kèm skill kỹ thuật khi viết spec, tiêu chí nghiệm thu hoặc kiểm thử theo vai.

| Persona | Skill |
|---|---|
| Bản đồ chung, chọn persona | `uav-personas` |
| Khách hàng | `uav-persona-customer` |
| Đối tác / Chủ đội bay | `uav-persona-provider` |
| Chỉ huy vận hành | `uav-persona-ops-commander` |
| Kỹ sư vận hành / phi công | `uav-persona-ops-operator` |
| Quản trị sàn & tài chính | `uav-persona-admin-marketplace` |
| Quản trị hệ thống | `uav-persona-admin-platform` |

Ví dụ: `Dùng skill uav-lead + uav-persona-provider viết tiêu chí nghiệm thu cho luồng nộp hồ sơ KYC`, `Dùng skill uav-qa + uav-persona-customer verify T-002`.

## 5. Văn phòng AI — chat vị trí trong app Claude
6 chat vị trí (Khách hàng, Đối tác đội bay, Chỉ huy vận hành, Kỹ sư vận hành, Quản trị sàn, Quản trị hệ thống) đã được tạo trong mục sidebar **UAV PAS · Văn phòng AI** của app Claude (Code tab), mỗi chat nạp hồ sơ trong [agents/](agents/) và skill persona tương ứng. ID từng chat nằm trong [ROSTER.json](ROSTER.json); bảng gọi nhanh ở [BOARD.md](BOARD.md).
- Giao việc: mở đúng chat rồi dán lệnh `[<vai-trò>] Dùng skill <skill> review T-xxx` (trước khi code) hoặc `... uat T-xxx` (sau khi QA PASS).
- Kết quả ghi vào mục `1b. Persona Review & UAT` của phiếu và cột **Persona** trên BOARD. Chat vị trí không sửa code.
- Chấm chéo theo cặp: `khach-hang` ↔ `doi-tac`, `chi-huy` ↔ `ky-su`, `quan-tri-san` ↔ `quan-tri-he-thong`.
