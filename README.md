# UAV PAS Platform (`main`)

Nền tảng điều phối & cung ứng dịch vụ bay UAV gồm website công khai, 3 cổng Web độc lập ở cấp thư mục cao nhất (`customer/`, `operations/`, `admin/`), ứng dụng di động React Native (`mobile/`) và Backend Spring Boot 4.1 (Java 21).

`main` là nhánh tích hợp đầy đủ (chứa toàn bộ mã nguồn và pipeline CI/CD). 8 nhánh chuyên biệt bên dưới được **tách cô lập** từ `main` bằng `./scripts/sync-branches.sh --push` — mỗi nhánh trên GitHub chỉ chứa đúng thư mục thuộc phạm vi của mảng đó để dễ phân công và quản lý:

| Nhánh / Thư mục | Phạm vi | Cổng mặc định |
|---|---|---|
| `backend/` (`backend`) | REST API, nghiệp vụ điều phối, thanh toán SePay/VietQR, Escrow & giải ngân, thời tiết, mô phỏng bay, MCP server, kiểm thử Java | `:8080` |
| `customer/` (`customer`) | Website công khai (`/`) và Cổng Khách hàng (`/customer/*`) | `:3100` |
| `operations/` (`operations`) | Cổng Vận hành, Kênh Đối tác đội bay, điều phối nhiệm vụ 3 bước và mô phỏng bay (`/operations/*`) | `:3200` |
| `admin/` (`admin`) | Cổng Quản trị hệ thống, thẩm định KYC, đối soát giao dịch, giải ngân đối tác (`/admin/*`) | `:3300` |
| `mobile/` | Ứng dụng di động React Native (Expo SDK 54 / iOS & Android) cho Khách hàng, Đối tác & Vận hành | `:8081` |
| `database` | Flyway migration, bảng và cấu hình hệ thống | `:5500` |
| `ba` | Quy tắc nghiệp vụ và luồng xử lý | — |
| `testcase` | Bộ kiểm thử và kết quả | — |

## Các hạng mục chính đã hoàn thiện (12/2026)

1. **Kiến trúc đa cổng chuẩn hoá & đồng bộ UI (`SystemTable` + 204 module dùng chung):**
   - Frontend phân tách theo tầng `src/{api,hooks,components,types,utils}/<tên>`, kiểm soát ranh giới bằng `check-architecture.mjs` và đồng bộ tự động qua `scripts/sync-web-shared.mjs`.
   - Thống nhất bảng dữ liệu (`SystemTable` + `SystemTablePagination`), hộp thoại tạo/sửa (`ModalDialog`), chọn vị trí trên bản đồ, tải ảnh bìa trực tiếp lên Cloudflare R2, và gỡ toàn bộ khối 3D giả lập thừa trên màn chi tiết nhiệm vụ/UAV.
   - Đầy đủ đa ngôn ngữ `vi` / `en` / `ja` với kiểm tra đối xứng key tự động (100% parity).
2. **Thanh toán VietQR · SePay tự động & luồng Ký quỹ / Giải ngân 2 chiều:**
   - **Khách hàng → Sàn:** Sinh mã VietQR động kèm webhook SePay tự động đối soát (`POST /api/v1/billing/webhook/sepay`), cập nhật trạng thái hoá đơn `PAID` tức thì trên Web & Mobile, hiển thị tổng tiền đã thanh toán trên Tổng quan cả 3 cổng và nút **Về đơn vừa đặt** trên Mobile ngay sau khi thanh toán.
   - **Sàn → Đối tác (Escrow & Giải ngân):** Ví đối tác trên Web (`/operations/provider/wallet`) và Mobile đồng bộ tính năng **Yêu cầu rút tiền**; Admin (`/admin/billing/payouts`) có tổng quan 4 chỉ số tài chính (**Đã thu 30 ngày**, **Đang tạm giữ ký quỹ**, **Khả dụng chờ giải ngân**, **Đã giải ngân**) cùng popup **Tạo lệnh giải ngân** (nhập mã UNC chốt `PAID` ngay hoặc tạo `PENDING` chờ duyệt).
3. **Điều phối nhiệm vụ & Kênh Đối tác thông suốt:**
   - Màn chi tiết nhiệm vụ Vận hành theo wizard 3 bước (`1. Thông tin & Vùng bay` → `2. Điều phối & Chuẩn bị` → `3. Thực hiện & Bàn giao`), chọn được kỹ sư từ đội bay đối tác, hỗ trợ tiếp nhận/bắt đầu/hoàn thành bàn giao liền mạch cho chủ đội bay & kỹ sư được giao.
   - Khi đối tác đã xác minh xác nhận nhiệm vụ, hệ thống tự đồng bộ đơn sang **Đơn được giao** (`/operations/provider/orders`) và liên kết hoá đơn đã thanh toán vào ký quỹ đối tác.
4. **Thời tiết an toàn bay, MCP Server & Kiểm định chất lượng:**
   - Đánh giá điều kiện bay (`GO` / `CAUTION` / `NO_GO`) từ Open-Meteo / OpenWeatherMap & chỉ số từ trường Kp; mã hoá bí mật bằng AES-256-GCM.
   - Tích hợp Streamable HTTP MCP Server phân quyền RBAC cho trợ lý AI kết nối Cổng Quản trị & Vận hành.
   - Chất lượng mã nguồn được kiểm định bằng **JaCoCo** và **SonarQube** (`sonar-maven-plugin`).

## Kết quả kiểm chứng mới nhất

| Mảng | Kết quả kiểm thử & chất lượng |
|---|---|
| **Backend (`backend/`)** | `1.735+` unit & integration tests PASS (`0` failures), Spotless sạch; **SonarQube**: `0` Bugs (**Rating A**), `0` Vulnerabilities (**Rating A**), `0` Security Hotspots, `0` Blocker/Critical Smells (**Rating A**), Duplication `0,6%`, Line Coverage `94,2%` / Overall `89,3%` (`91,0%` trên khối code chính) |
| **Customer (`customer/`)** | `409/409` Vitest tests + `49/49` contract tests PASS, `tsc --noEmit` 0 lỗi |
| **Operations (`operations/`)** | `499/499` Vitest tests + `29/29` contract tests (mảng vận hành & đối tác) PASS, `tsc --noEmit` 0 lỗi |
| **Admin (`admin/`)** | `47/47` marketplace & payout suites + `51/52` contract tests PASS, `tsc --noEmit` 0 lỗi |
| **Mobile (`mobile/`)** | `45/45` billing & marketplace suites + `23/23` contract tests PASS, `sync:shared` 82 files, `tsc --noEmit` 0 lỗi, đã kiểm thử trên iPhone 17 Pro Simulator |

## Chạy, kiểm thử và quét SonarQube

```bash
# Backend: kiểm thử + JaCoCo
cd backend
./mvnw -B spotless:apply
./mvnw -B verify jacoco:report

# Quét SonarQube local (Docker sonarqube:community ở cổng 9005)
./mvnw -B sonar:sonar \
  -Dsonar.host.url=http://localhost:9005 \
  -Dsonar.projectKey=uav-pas-backend \
  -Dsonar.token="$SONAR_TOKEN" \
  -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml

# 3 Cổng Web độc lập (Customer :3100, Operations :3200, Admin :3300)
cd customer && npm run dev     # http://localhost:3100
cd operations && npm run dev   # http://localhost:3200
cd admin && npm run dev        # http://localhost:3300

# Đồng bộ module dùng chung & kiểm thử từng cổng
node scripts/sync-web-shared.mjs --check
for p in customer operations admin; do
  (cd "$p" && npm run typecheck && npm run lint && npm test)
done

# Mobile (Expo React Native)
cd mobile && npm run sync:shared && npx tsc --noEmit && npx expo start --dev-client --port 8081

# Đồng bộ 8 nhánh chuyên biệt từ main lên GitHub
./scripts/sync-branches.sh --push
```

Biến môi trường mẫu nằm ở `.env.example`, hướng dẫn triển khai production ở `deploy/DEPLOY.md`, và tài liệu chi tiết hệ thống tại [docs/README.md](docs/README.md).
