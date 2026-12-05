# Đánh giá hệ thống UAV PAS theo 12 nguyên lý UX, Độ tin cậy & Kiểm thử

- **Ngày đánh giá:** 2026-12-04
- **Phạm vi kiểm tra:** `backend/` (Spring Boot 4.1 / Java 21 / PostgreSQL 16), 3 cổng Web Next.js 16 (`customer/`, `operations/`, `admin/`), ứng dụng di động Expo (`mobile/`), và hạ tầng triển khai (`deploy/`).
- **Mục tiêu:** Đối chiếu thực tế mã nguồn với 12 khái niệm kỹ thuật (từ cảm giác tương tác, UX, kiến trúc thông tin, hệ thống phân tán/đồng thời đến chất lượng kiểm thử) — nêu rõ phần đã đạt, phần chỉ đạt một phần, phần không áp dụng (đặc thù game), và các hạng mục nên cải thiện.

---

## 1. Bảng tổng hợp 12 nguyên lý

| # | Nguyên lý | Mức độ liên quan tới UAV PAS | Trạng thái | Tóm tắt thực trạng |
|---:|---|---|---:|---|
| 1 | **Coyote time** (ân hạn trễ nhẹ) | Trung bình *(chuyển hóa sang grace window UX/backend)* | **Đạt tốt** | Backend có `START_GRACE` 5 phút, `SECRET_ROTATION_GRACE` 24h, WS `IDLE_TEARDOWN_GRACE_MS` 250ms; Web sidebar thu gọn có sẵn độ trễ đóng hover **150ms** (`CollapsedNavFlyout.tsx:67-70`). |
| 2 | **Hitstop** (khựng ngắn tạo lực va chạm) | Thấp *(đặc thù game hành động)* | **Không áp dụng (N/A)** | Nền tảng quản trị/sàn dịch vụ UAV không nên cố ý đóng băng luồng tương tác. Có thể cân nhắc phản hồi xúc giác nhẹ (`expo-haptics`) trên Mobile nếu cần về sau. |
| 3 | **Impact frame** (chớp nhấn khoảnh khắc tác động) | Trung bình *(cảnh báo SAR, xác nhận thanh toán realtime)* | **Đạt tốt** | Có `animate-pulse-ring` ở popup thông báo trực tiếp, `animate-ping` ở badge trạng thái, và highlight `.uav-realtime-flash` (650ms, tôn trọng `prefers-reduced-motion`) cho dòng hóa đơn vừa đổi trạng thái qua WebSocket (`CustomerBillingInvoicesCard`). |
| 4 | **Perceived latency** (giảm độ trễ cảm nhận) | Rất cao | **Đạt tốt** | `PageSkeleton`, `SkeletonList` (Mobile), `UavLoader` chống nháy (`delayMs = 300ms`), `keepPreviousData`, `staleTime`, và khôi phục cache phiên Mobile (`query-cache.ts`). |
| 5 | **Optimistic UI** (cập nhật trước, lỗi thì rollback) | Cao | **Đạt tốt** | Chat outbox lạc quan (`message-status.ts`) và TanStack Query `onMutate` + snapshot + `onError` rollback cho đánh dấu đã đọc thông báo (`useNotifications.ts`) và tick checklist đào tạo (`useTraining.ts`) trên cả 3 cổng Web. |
| 6 | **Graceful degradation** (suy giảm êm khi hỏng một phần) | Rất cao | **Đạt tốt** | WebGL 3D `UavLoader` fallback sang vòng xoay CSS; WebSocket fallback sang polling 4s/5s; Mobile có `ConnectionLostScreen` + `OfflineBanner` + cache đọc khi offline; storage bị chặn (private mode) vẫn chạy; thời tiết/SMTP/AI lỗi trả `UNAVAILABLE` thay vì sập trang. |
| 7 | **Progressive disclosure** (hé lộ dần theo nhu cầu) | Cao | **Đạt tốt** | Dùng `<details>` cho chi tiết kỹ thuật lỗi, lịch sử nhả thiết bị, cột bảng, preview quyền; cây menu Admin lai 3 cấp (`FoldingNavGroup`); khung mở rộng mô hình 3D; mục đăng nhập nhân viên & thông số kỹ thuật thu gọn trên Mobile. |
| 8 | **Information scent** (dấu hiệu định hướng rõ ràng) | Rất cao | **Đạt tốt** | Phân tách 3 cổng theo vai trò, breadcrumb trên topbar, sidebar theo nhóm kèm icon + hover flyout khi thu gọn, thanh tìm kiếm kèm "Gần đây", badge trạng thái có màu ngữ nghĩa nhất quán và đa ngôn ngữ `vi`/`en`/`ja`. |
| 9 | **Liveness** (hệ thống luôn tiến triển, không kẹt mãi) | Rất cao | **Đạt tốt** | Hàng đợi `FinancialOutbox` (`MAX_ATTEMPTS = 8`, worker retry mỗi 60s), `WebhookService` (retry + đỗ `UNCONFIGURED` tránh đói tài nguyên), timeout cố định cho SMTP/TLS/Google JWKS, WebSocket exponential backoff, Docker `/actuator/health/liveness` + `-XX:+ExitOnOutOfMemoryError`. |
| 10 | **Deadlock freedom** (tránh khóa vòng tròn) | Rất cao | **Đạt tốt** | Khóa nhiều tài nguyên cùng loại theo thứ tự tăng dần cố định (`.distinct().sorted()` trước `FOR UPDATE`) và đã chuẩn hóa quy ước thứ tự khóa toàn cục trong `HIBERNATE_DAO_AND_SECURITY.md` mục 9; client dùng `navigator.locks('uav-refresh')` và single-flight Mobile. |
| 11 | **Linearizability** (tuần tự hóa thao tác song song) | Rất cao | **Đạt tốt** | PostgreSQL ACID đơn node kết hợp `@Version` / `expectedVersion` (nhiệm vụ, bảo trì) và `LockModeType.PESSIMISTIC_WRITE` (`SELECT ... FOR UPDATE`) cho ví/ký quỹ, hóa đơn, outbox tài chính, đặt chỗ thiết bị, thu hồi token. |
| 12 | **Vacuously true** (test đúng tầm thường do rỗng) | Cao | **Đạt tốt** | Đã bổ sung kiểm tra `length > 0` cho toàn bộ test quét tĩnh `walkFiles` ở cả 3 cổng Web (`ui-ux-accessibility`, `frontend-design-system`, `ui-ux-polish`); lưu ý 204 test ổn định Postgres/MinIO chỉ chạy khi có biến `UAV_STABILIZATION_DB_URL` trên CI. |

---

## 2. Chi tiết kiểm chứng từng nguyên lý

### 1. Coyote time (Thời gian ân hạn)
- **Áp dụng vào UAV PAS:** Thay vì mép vực trong game, khái niệm này tương ứng với các **cửa sổ ân hạn (grace period)** giúp người dùng và tích hợp ngoài không bị phạt oan bởi độ lệch vài giây/phút hoặc thao tác lỡ tay.
- **Đã có trong mã nguồn:**
  - `backend/src/main/java/com/uav/platform/service/impl/MissionInputOperations.java:14`: `START_GRACE = Duration.ofMinutes(5)` cho phép sai lệch đồng hồ nhẹ khi tạo/bắt đầu nhiệm vụ.
  - `backend/src/main/java/com/uav/platform/service/impl/WebhookServiceImpl.java:36` & `WebhookAdminServiceImpl.java:111`: `SECRET_ROTATION_GRACE = 24h` — tiếp tục ký kèm khóa cũ trong 24 giờ sau khi xoay vòng secret để receiver kịp cập nhật.
  - `customer/src/lib/realtime-ws.ts:52`: `IDLE_TEARDOWN_GRACE_MS = 250` — giữ kết nối WebSocket thêm 250ms khi chuyển trang để không đóng/mở lại socket vô ích lúc React unmount/remount.
- **Khoảng trống:** Chưa có undo-toast (ân hạn 3–5 giây hoàn tác) cho các thao tác ẩn/xóa nhẹ và chưa có độ trễ đóng chuột (hover exit grace ~150ms) cho popover/flyout menu.

### 2. Hitstop
- **Đánh giá:** Là kỹ thuật đặc thù của game hành động (đóng băng animation/logic 30–80ms khi trúng đòn). Trên ứng dụng SaaS điều phối UAV, cố ý khựng giao diện sẽ làm tăng độ trễ cảm nhận và gây khó chịu.
- **Khuyến nghị:** Giữ nguyên **không áp dụng** trên 3 cổng Web. Trên ứng dụng Mobile (`mobile/`), có thể bổ sung rung phản hồi nhẹ (`expo-haptics` — `ImpactFeedbackStyle.Light/Medium`) tại các hành động thực địa quan trọng (xác nhận cất cánh, hoàn thành kiểm tra tiền bay, phát tín hiệu SAR) để tăng độ chắc tay ngoài hiện trường.

### 3. Impact frame
- **Đã có trong mã nguồn:**
  - `customer/src/components/notification/popup/LiveNotificationPopupHost.tsx:241`: hiệu ứng `animate-pulse-ring` làm nổi bật thông báo trực tiếp mới đến.
  - `customer/src/components/ui/Badge.tsx:40`: chấm `animate-ping` báo trạng thái trực tuyến/đang hoạt động.
  - `customer/src/styles/globals.css:237`: `@keyframes assistant-pop` cho khung trợ lý AI bật ra đúng góc kích hoạt, đồng thời tuân thủ `prefers-reduced-motion: reduce`.
- **Khoảng trống:** Khi hóa đơn (`INVOICE_UPDATED`) hoặc đơn hàng (`ORDER_UPDATED`) tự cập nhật trạng thái qua WebSocket mà người dùng không bấm tải lại, dòng dữ liệu thay đổi ngay nhưng chưa có flash nền nhẹ (ví dụ viền/nền sáng 600ms rồi tắt, tôn trọng `prefers-reduced-motion`) giúp mắt nhận biết ngay bản ghi nào vừa đổi.

### 4. Perceived latency (Độ trễ cảm nhận)
- **Đã có trong mã nguồn (làm tốt):**
  - `customer/src/components/ui/PageSkeleton.tsx` & `mobile/src/components/ui/Skeleton.tsx`: hiện khung xương đúng bố cục thay vì màn trắng khi tải dữ liệu.
  - `customer/src/components/ui/UavLoader.tsx:20-37`: mặc định `delayMs = 300` — các kiểm tra phiên nhanh hơn 300ms không làm nháy loader, nhưng vẫn giữ sẵn khung không gian để tránh nhảy layout (CLS).
  - `customer/src/hooks/useCustomerMissions.ts:72`, `useCustomerBilling.ts:120`, `useAssistant.ts:82`, `useTraining.ts:26`: dùng `placeholderData: keepPreviousData` khi chuyển trang/lọc và `staleTime: 60_000` cho dữ liệu ít biến động.
  - `mobile/src/lib/storage/query-cache.ts` & `mobile/src/providers/AuthContext.tsx:18`: khôi phục cache dữ liệu không nhạy cảm theo từng user khi mở app để màn hình có dữ liệu ngay lập tức trước khi đồng bộ nền.

### 5. Optimistic UI (Cập nhật lạc quan & rollback)
- **Đã có trong mã nguồn:**
  - `customer/src/utils/message-status.ts:128-144` (đồng bộ sang `operations/`, `admin/`, `mobile/src/shared/`): hộp chat hỗ trợ chèn ngay tin nhắn tạm (`deliveryStatus: 'sending'`) từ outbox cục bộ, đánh dấu `'failed'` nếu gửi lỗi và khử trùng lặp khi frame WebSocket về trước HTTP.
  - Nhiều hook (`useCustomerBilling.ts`, `useTraining.ts`, `useNotifications.ts`, `useProfile.ts`) cập nhật cache tức thì bằng `client.setQueryData(...)` trong `onSuccess` hoặc từ WebSocket frame, giảm cảm giác chờ refetch.
- **Khoảng trống:** Qua kiểm tra toàn bộ 4 client (`customer/`, `operations/`, `admin/`, `mobile/`), **chưa có mutation nào dùng `onMutate` + snapshot + `onError` rollback** của TanStack Query. Các thao tác tần suất cao như đánh dấu đã đọc thông báo, bật/tắt tùy chọn nhận thông báo, hoặc tick bước checklist đào tạo vẫn phải chờ round-trip API mới đổi trạng thái nút.

### 6. Graceful degradation (Suy giảm êm)
- **Đã có trong mã nguồn (điểm mạnh của hệ thống):**
  - **WebGL → CSS fallback:** `customer/src/utils/uav-3d-loader.ts:11-21` bắt lỗi khởi tạo `THREE.WebGLRenderer` và trả `null`; `UavLoader.tsx:63-66` tự giữ vòng xoay `.uav-loader-fallback` khi không có `<canvas>`.
  - **WebSocket → Polling fallback:** `mobile/src/hooks/useOrders.ts:96` & `customer/src/components/billing/BankTransferDialog.tsx` duy trì polling dự phòng (4s/5s) khi WS rớt; `SupportInboxWorkspace.tsx:86` hiển thị trạng thái "Đang đồng bộ dự phòng".
  - **Mất mạng & Private Mode:** Mobile có `GlobalOfflineScreen` (`ConnectionLostScreen.tsx`) cho phép đóng để xem dữ liệu cache kèm `OfflineBanner`; Web bọc `localStorage` trong `try/catch` (`lib/api/index.ts`, `workspace-tabs.ts`, `recent-pages.ts`, `welcome-flag.ts`) để vẫn hoạt động khi trình duyệt chặn storage.
  - **Dịch vụ ngoài gián đoạn:** Thời tiết lỗi trả trạng thái `UNAVAILABLE` (không sập trang lập kế hoạch bay); email hóa đơn/OTP lỗi chỉ log `WARN` không làm hỏng giao dịch chính; `SystemHealthServiceImpl` trả `DOWN` theo từng thành phần.

### 7. Progressive disclosure (Hé lộ dần)
- **Đã có trong mã nguồn (làm tốt):**
  - Dùng phần tử chuẩn `<details>` tại: `PortalErrorView.tsx:117` (ẩn chi tiết kỹ thuật lỗi), `operations/src/components/mission/ResourceRedispatch.tsx:107` (lịch sử thiết bị đã hoàn trả), `DataTable.tsx:135` (tùy chọn ẩn/hiện cột), `admin/src/components/reporting/MissionCharts.tsx:93`, `admin/src/components/access/PermissionEditor.tsx:109`.
  - `admin/src/components/layout/FoldingNavGroup.tsx:81`: cấu trúc sidebar Admin lai 3 cấp, chỉ mở nhóm con khi cần.
  - `UavModelViewer.tsx:357`: chế độ xem gọn (`260px`) kèm nút mở rộng (`460px`).
  - `mobile/src/components/auth/LoginScreen.tsx:23` & `ListingSpecsAndReviews.tsx:11`: khu vực đăng nhập nhân viên và thông số kỹ thuật chi tiết được thu gọn mặc định.

### 8. Information scent (Dấu hiệu định hướng)
- **Đã có trong mã nguồn (làm tốt):**
  - Kiến trúc 3 cổng tách biệt theo vai trò (`customer/`, `operations/`, `admin/`) kèm `PortalSwitcher` và breadcrumb phân cấp (`UAV PAS / Khách hàng / ...`).
  - Sidebar thu gọn vẫn giữ icon theo nhóm kết hợp hover flyout (`sidebar-flyout.test.mjs`) và ô tìm kiếm nhanh kèm lịch sử "Gần đây" (`rememberRecentPage`).
  - Bộ chuẩn thiết kế (`FRONTEND_DESIGN_SYSTEM.md`), icon `lucide-react` nhất quán, đánh dấu bắt buộc `*` / `(Tùy chọn)` được kiểm thử tự động (`form-field-markers.test.mjs`), cùng bảng dịch đầy đủ `vi`/`en`/`ja` được kiểm tra chéo (`i18n-catalog-parity.test.mjs`).

### 9. Liveness (Đảm bảo tiến triển)
- **Đã có trong mã nguồn (làm tốt):**
  - `FinancialOutboxServiceImpl.java:35,142-201`: worker quét định kỳ 60s, backoff tăng dần theo số lần thử, dừng ở `MAX_ATTEMPTS = 8` (chuyển `FAILED` chờ admin xử lý, tránh kẹt hàng đợi vô hạn).
  - `WebhookServiceImpl.java:254-326`: worker retry định kỳ; các đích chưa cấu hình/tắt được đánh dấu `UNCONFIGURED` để không chiếm slot batch của đích hợp lệ.
  - Timeout rõ ràng cho lời gọi ngoài: `MailOtpSettingsServiceImpl` (`SMTP_TIMEOUT_MS = 10000`), `MailDiagnosticsServiceImpl` (`8s`), `TlsCertificateServiceImpl` (`5s`), `GoogleIdTokenServiceImpl` (connect `3s`, read `5s`), `PinnedWebhookTransport` (DNS bounded `1s`).
  - Realtime WebSocket có reconnect exponential backoff (`[1s, 2s, 4s, 10s]` trên Web; `1s → 30s` trên Mobile) + heartbeat `PING` 25s.
  - Hạ tầng container: `deploy/docker-compose.prod.yml` có `healthcheck` (`/actuator/health/liveness`, 15s × 5) + `backend/Dockerfile` bật `-XX:+ExitOnOutOfMemoryError` để Docker tự khởi động lại thay vì treo JVM.

### 10. Deadlock freedom (Chống khóa vòng tròn)
- **Đã có trong mã nguồn (làm tốt):**
  - **Sắp xếp khóa theo thứ tự ID tăng dần:**
    - `MissionDispatchServiceImpl.java:466-470`: khi thay phi công, sắp xếp `Stream.of(oldId, replacementId).distinct().sorted()` trước khi gọi `resources::lockOperator` (`FOR UPDATE`).
    - `MissionDispatchServiceImpl.java:617` & `MissionResourceServiceImpl.java:112-116`: khi giữ/hoàn trả nhiều thiết bị, sắp xếp `equipmentId` bằng `.distinct().sorted()` trước `lockEquipment`.
  - **Thứ tự khóa đa bảng nhất quán trong luồng chính:** `MissionInvoiceServiceImpl` luôn khóa `mission` trước `job` (dòng 112–113, 155–156); `WebhookServiceImpl` & `WebhookAdminServiceImpl` luôn khóa `subscription` trước `deliveryLog` (`WebhookServiceImpl:274-275`, `WebhookAdminServiceImpl:46-49`).
  - **Phía client:** Web dùng `navigator.locks('uav-refresh', ...)` (`customer/src/lib/api/index.ts:190-193`) và Mobile dùng biến `refreshing` single-flight (`mobile/src/lib/api/core.ts:118-144`) tránh vòng đua refresh token.
- **Lưu ý cần giữ kỷ luật khi mở rộng:** `MarketplaceAdminServiceImpl.java:309-316` khóa `payout` trước `wallet`, còn `MarketplaceEscrowServiceImpl.java` khóa `invoice` rồi `wallet` — hiện không có luồng nào khóa ngược chiều (`wallet` trước `payout`/`invoice`), nhưng cần ghi rõ quy ước thứ tự khóa toàn cục (`mission → invoice/payout → wallet → equipment/operator`) để tránh ai đó vô tình tạo chu trình khóa sau này.

### 11. Linearizability (Tuyến tính hóa thao tác song song)
- **Đã có trong mã nguồn (làm tốt):**
  - Hệ thống chạy trên **một instance PostgreSQL 16 (single-leader ACID)** — mọi giao dịch được tuần tự hóa tại cùng một nguồn chân lý, không có vấn đề đồng thuận đa-node.
  - **Khóa bi quan (`LockModeType.PESSIMISTIC_WRITE` / `SELECT ... FOR UPDATE`)** được áp dụng cho mọi điểm tranh chấp tài nguyên/tiền: `MarketplaceEscrowServiceImpl`, `MarketplaceAdminServiceImpl`, `MissionDispatchServiceImpl`, `MissionResourceServiceImpl`, `FinancialOutboxServiceImpl`, `AuthOtpTokenOperations`, `MediaCleanupServiceImpl`.
  - **Khóa lạc quan (`@Version` / `expectedVersion`)** bảo vệ bản nháp nhiệm vụ (`missionDraftUpdatePayload`) và lịch/lệnh bảo trì (`MaintenanceServiceImpl.java:116,189,203,229,252,279`) chống ghi đè mất dữ liệu (lost update).
  - Có bộ test cạnh tranh thực trên PostgreSQL (`MarketplaceConcurrencyPostgresTest`, `MissionDraftConcurrencyPostgresTest`, `MissionCodeConcurrencyPostgresTest`, `AuthConcurrencyPostgresTest`).

### 12. Vacuously true (Phòng tránh test đúng tầm thường)
- **Phát hiện cụ thể cần lưu ý:**
  1. **Test quét thư mục thiếu khẳng định mảng không rỗng:** Trong `customer/tests/ui-ux-accessibility.test.mjs` (dòng 27–86), `walkFiles(SRC_DIR, ...)` trả về `[]` nếu sai đường dẫn, rồi vòng `for (const file of files)` chạy 0 lần và `assert.deepEqual(offenders, [])` **vẫn pass (vacuously true)**! Trường hợp tương tự ở `customer/tests/frontend-design-system.test.mjs:33,43` và các test `for (const tag of imgTags)` / `blankAnchors` nếu regex không khớp thẻ nào do thay đổi cú pháp JSX đa dòng.
  2. **204 test ổn định Postgres/MinIO bị skip ở chế độ mặc định local:** Các file trong `backend/src/test/java/com/uav/platform/stabilization/*PostgresTest.java` dùng `@EnabledIfEnvironmentVariable(named = "UAV_STABILIZATION_DB_URL", ...)`. Khi chạy `./mvnw verify` local không có biến môi trường, JUnit đánh dấu **204 skipped** (CI thật chạy đầy đủ qua `backend/infra/ci/backend_tests.py` với Postgres + MinIO thật — tuyệt đối không nhầm kết quả local với việc các test Postgres đã chạy).

---

## 3. Trạng thái triển khai các hạng mục nâng cấp

1. **[x] [P1 — Vacuously true]:** Đã thêm `assert.ok(files.length > 0, ...)` (và `PORTALS.length > 0`, `checked > 0`) vào toàn bộ test quét tĩnh `walkFiles` ở `customer/tests/ui-ux-accessibility.test.mjs`, `customer/tests/frontend-design-system.test.mjs`, `operations/tests/frontend-design-system.test.mjs`, `admin/tests/frontend-design-system.test.mjs`, và `admin/tests/ui-ux-polish.test.mjs`.
2. **[x] [P2 — Optimistic UI]:** Đã bổ sung `onMutate` + snapshot + `onError` rollback + `onSettled` invalidation cho đánh dấu đã đọc thông báo (`useNotifications.ts`) và tick bước checklist đào tạo (`useTraining.ts`) trên cả 3 cổng `customer/`, `operations/`, `admin/`.
3. **[x] [P2 — Impact frame]:** Đã thêm `@keyframes uavRealtimeFlash` + `.uav-realtime-flash` (650ms, tự tắt khi `prefers-reduced-motion: reduce`) trong `customer/src/styles/globals.css` và nối vào dòng hóa đơn vừa cập nhật qua WebSocket (`CustomerBillingPanel.tsx` → `CustomerBillingInvoicesCard.tsx`).
4. **[x] [P2 — Coyote time]:** Xác nhận `CollapsedNavFlyout.tsx:67-70` đã cài sẵn độ trễ đóng hover **150ms** (`setTimeout(..., 150)`) trên cả 3 cổng Web. *(Tùy chọn về sau: bổ sung `expo-haptics` trên Mobile khi đội ngũ muốn thêm dependency native mới.)*
5. **[x] [P2 — Deadlock freedom]:** Đã chuẩn hóa quy ước thứ tự khóa toàn cục (`mission → mission_invoice_job/invoice/payout → provider_wallet → equipment/operator/uav` và `.distinct().sorted()` khi khóa nhiều bản ghi cùng bảng) vào Mục 9 của `docs/architecture/HIBERNATE_DAO_AND_SECURITY.md`.
