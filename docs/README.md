# Tài liệu UAV PAS

## Cấu trúc dự án

```text
uav-pas-platform/
├── backend/        # Spring Boot (Java 21) + Flyway; infra/ci/ chứa stack kiểm thử cô lập
├── customer/       # Next.js: website công khai + cổng Khách hàng + Provider Studio (:3100)
├── operations/     # Next.js: cổng Vận hành — chỉ huy, kỹ sư, đối tác (:3200)
├── admin/          # Next.js: cổng Quản trị (:3300)
├── mobile/         # Expo (iOS/Android); src/shared/ sinh từ customer, không sửa tay
├── api-contract/   # openapi.json, Postman collection
├── deploy/         # docker-compose.prod.yml, nginx, DEPLOY.md
├── scripts/        # sync-web-shared, check-migrations, sinh tài liệu
├── .agents/        # skill & quy tắc cho đội AI agent
└── docs/           # tài liệu (bên dưới)
```

## Thư mục tài liệu

| Thư mục | Nội dung | Khi nào dùng |
|---|---|---|
| [ai-team/](ai-team/) | Bảng việc `BOARD.md`, phiếu việc `tasks/T-xxx.md`, hướng dẫn đội AI agent | Mỗi khi giao/nhận việc cho agent |
| [architecture/](architecture/) | Kiến trúc, quy tắc code bắt buộc ([CODING_STANDARDS_AND_RULES.md](architecture/CODING_STANDARDS_AND_RULES.md)) | Trước khi viết code |
| [business/](business/) | Đặc tả nghiệp vụ hiện hành [BA_V4_UAV_PAS.md](business/BA_V4_UAV_PAS.md) (+ bản .docx/.pdf, hình, mockup) | Khi cần quy tắc nghiệp vụ |
| [workflows/](workflows/) | Quy trình nghiệp vụ chi tiết ([KYC đối tác](workflows/PROVIDER_VERIFICATION_DOCS_WORKFLOW.md)) | Khi làm luồng tương ứng |
| [specs/](specs/) | Thiết kế tính năng **đang làm** — `YYYY-MM-DD-<tên>-design.md` | Trước khi code tính năng mới |
| [plans/](plans/) | Kế hoạch triển khai **đang làm** — `YYYY-MM-DD-<tên>.md` | Khi chia việc |
| [bug-reports/](bug-reports/) | Báo cáo rà lỗi — `YYYY-MM-DD-<phạm-vi>.md` | Sau mỗi đợt kiểm thử |
| [releases/](releases/) | Kế hoạch phát hành | Trước khi deploy |
| [archive/](archive/) | Tài liệu lịch sử, chỉ đọc (xem dưới) | Tra cứu lại |
| `work/` | Log và kết quả kiểm thử tạm của CI/local, git bỏ qua | Không chỉnh tay |

Quy tắc: tài liệu xong việc (spec đã làm xong, báo cáo đợt cũ) thì chuyển vào `archive/` thay vì để ở gốc.

## Lưu trữ (`archive/`)

| Thư mục | Nội dung |
|---|---|
| `archive/specs/`, `archive/plans/` | Thiết kế & kế hoạch tháng 10/2026 (auth, Phase 1–2, profile, handover, UI redesign) |
| `archive/reports/` | Báo cáo các mốc M1–M6, Phase 1, docops, báo cáo tuần 27/11 |
| `archive/business-v3/` | BA bản V3, ma trận truy vết V3 và bản PDF BA cũ |
| `archive/handoff/` | Bàn giao từ Antigravity |
| `archive/overnight/` | Bộ prompt và hợp đồng API của đợt chạy agent qua đêm |
| `archive/screenshots/` | Ảnh giao diện cũ |

Đường dẫn, cổng và số liệu trong `archive/` đúng **tại thời điểm viết**. Bằng chứng kiểm thử (`archive/reports/**/evidence/`) không lưu trong git.

## Chạy local

| Thành phần | Địa chỉ |
|---|---|
| Backend | http://localhost:18082 |
| Customer / Operations / Admin | http://localhost:3100 / :3200 / :3300 |
| Mobile (Metro) | :8081 |

Cấu hình riêng tư nằm trong `.env`, `backend/.env`, `<portal>/.env.local`, `mobile/.env.development.local` (git bỏ qua). Tạo từ các tệp `.env.example`.

```sh
(cd backend; set -a; . ./.env; set +a; ./mvnw spring-boot:run)   # backend
cd customer && npm ci && npm run dev                               # tương tự operations, admin
docker compose up -d --build                                       # toàn bộ stack, từ gốc dự án
```

## Kiểm tra

```sh
cd backend && ./mvnw -B -Duav.build.directory=/tmp/uav-verify test
cd <customer|operations|admin> && npm run architecture:check && npm run typecheck && npm run lint && npm test
cd mobile && npm run typecheck && npm test
node scripts/sync-web-shared.mjs --check
```

Stack kiểm thử cô lập: `backend/infra/ci/compose.test.yml`. Bộ E2E tạo dữ liệu chỉ chạy trên stack cô lập qua `python3 backend/infra/ci/run.py`, không dùng database chính.
