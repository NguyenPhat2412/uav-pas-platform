# CHƯƠNG 6. ĐẶC TẢ GIAO DIỆN VÀ TRẢI NGHIỆM NGƯỜI DÙNG TRÊN 4 NỀN TẢNG (24 MÀN HÌNH XƯƠNG SỐNG)

## 6.1 Nguyên tắc thiết kế giao diện và chuẩn tương tác chung

Toàn bộ `197` màn hình trải trên 3 cổng Web (`customer`, `operations`, `admin`) và ứng dụng Di động (`mobile`) tuân thủ 6 chuẩn trải nghiệm thống nhất:

1. **Tách biệt không gian theo vai trò:** Mỗi cổng có thanh điều hướng, bảng tổng quan và ngôn ngữ nghiệp vụ riêng, giúp giảm tối đa thao tác nhầm lẫn giữa khách hàng, điều phối viên và quản trị viên.
2. **Thiết kế ưu tiên bảng dữ liệu & thao tác nhanh (Table-First Operations):** Mọi danh sách tài nguyên, nhiệm vụ, đơn hàng, hóa đơn và nhật ký đều hỗ trợ tìm kiếm tức thì, lọc đa điều kiện, phân trang và giữ nguyên trạng thái bộ lọc khi điều hướng quay lại.
3. **Đầy đủ 4 trạng thái giao diện chuẩn:** Mọi màn hình đều xử lý rõ ràng 4 trạng thái: *(i) Đang tải dữ liệu (Loading Skeleton)*, *(ii) Danh sách trống có gợi ý hành động (Empty State)*, *(iii) Thông báo lỗi tiếng Việt dễ hiểu kèm nút Thử lại (Error Recovery)* và *(iv) Phản hồi tức thì khi bấm thao tác (Optimistic / Pending state)*.
4. **An toàn thao tác nhạy cảm:** Các thao tác khóa tài khoản, hủy nhiệm vụ, từ chối hồ sơ, từ chối rút tiền và xóa dữ liệu đều yêu cầu hộp thoại xác nhận kèm lý do bắt buộc.
5. **Đa ngôn ngữ liền mạch (`VI / EN / JA`):** Toàn bộ nhãn, nút bấm, thông báo kiểm tra hợp lệ và trạng thái nghiệp vụ hỗ trợ chuyển đổi tức thì giữa Tiếng Việt, Tiếng Anh và Tiếng Nhật.
6. **Đồng bộ Web — Mobile:** Ứng dụng di động dùng chung hợp đồng dữ liệu và bộ từ điển với bản Web, tối ưu thao tác một tay cho phi công hiện trường và khách hàng đặt bay.

---

## 6.2 Nhóm 1 — Website Công khai và Cổng Khách hàng (`UI01` – `UI07`)

### 6.2.1 `UI01` — Trang Bảng giá và Gói dịch vụ Công khai (`/pricing`)
![UI01. Màn hình Bảng giá & Gói dịch vụ Công khai trên Cổng Khách hàng](../ui_v4/UI01_public_pricing.png)
- **Mục tiêu:** Trình bày minh bạch các gói dịch vụ bay 1P, hạn mức sử dụng và dẫn hướng khách truy cập chuyển sang đăng ký/đặt bay.
- **Thành phần & Hành động chính:** Thẻ so sánh gói dịch vụ, bảng quyền lợi theo hạn mức nhiệm vụ/lưu trữ, nút kêu gọi hành động (CTA) *Bắt đầu sử dụng* / *Liên hệ tư vấn*, thanh chuyển đổi ngôn ngữ `VI/EN/JA`.
- **Trạng thái & Ràng buộc:** Hiển thị giá bằng VND rõ ràng; khách chưa đăng nhập bấm chọn gói được điều hướng sang Đăng nhập và quay lại đúng bước thanh toán sau khi xác thực (`BR-05`).

### 6.2.2 `UI02` — Trang Chi tiết Dịch vụ Khảo sát trên không (`/services/aerial-inspection`)
![UI02. Màn hình Chi tiết Dịch vụ Khảo sát trên không](../ui_v4/UI02_public_service_detail.png)
- **Mục tiêu:** Giới thiệu quy trình khảo sát hạ tầng/địa hình bằng UAV, sản phẩm bàn giao Geotagged và chuyển thẳng sang biểu mẫu tạo nhiệm vụ với dịch vụ được chọn sẵn.
- **Thành phần & Hành động chính:** Mô tả phạm vi kỹ thuật, quy trình 4 bước, danh mục đầu ra tiêu chuẩn, nút *Đặt dịch vụ này ngay*.
- **Trạng thái & Ràng buộc:** Nội dung tải tĩnh kết hợp danh mục dịch vụ hoạt động từ máy chủ; tự động ẩn các gói đã ngừng cung cấp.

### 6.2.3 `UI03` — Màn hình Đăng nhập và Xác thực Tài khoản (`/login`)
![UI03. Màn hình Đăng nhập & Xác thực Tài khoản](../ui_v4/UI03_auth_login.png)
- **Mục tiêu:** Cung cấp cửa ngõ xác thực an toàn bằng email/mật khẩu, OAuth (Google/Apple) và bước xác minh 2FA TOTP khi tài khoản có bật bảo mật hai lớp.
- **Thành phần & Hành động chính:** Ô nhập email, ô mật khẩu có nút ẩn/hiện, liên kết *Quên mật khẩu*, nút đăng nhập nhanh, hộp nhập mã OTP 6 chữ số (khi cần).
- **Trạng thái & Ràng buộc:** Kiểm tra định dạng email ngay trên trình duyệt; vô hiệu hóa nút bấm trong lúc đang gửi yêu cầu; hiển thị lỗi rõ ràng khi sai thông tin hoặc tài khoản bị khóa (`BR-02`, `BR-03`).

### 6.2.4 `UI04` — Dashboard Tổng quan Khách hàng (`/customer/dashboard`)
![UI04. Màn hình Dashboard Tổng quan Cổng Khách hàng](../ui_v4/UI04_customer_dashboard.png)
- **Mục tiêu:** Cho khách hàng cái nhìn toàn cảnh về số nhiệm vụ đang chờ duyệt, đang bay, đã hoàn thành, hạn mức gói còn lại và lối tắt tạo yêu cầu mới.
- **Thành phần & Hành động chính:** Các thẻ KPI cá nhân, bảng nhiệm vụ gần nhất, lối tắt *Tạo nhiệm vụ*, *Sàn 3P*, *Học viện*, biểu tượng chuông thông báo 9 nhóm và nút mở Chat hỗ trợ.
- **Trạng thái & Ràng buộc:** Chỉ hiển thị dữ liệu thuộc sở hữu của khách hàng đang đăng nhập (`BR-10`); khách hàng mới chưa có nhiệm vụ thấy màn hình Empty State kèm hướng dẫn đặt bay đầu tiên.

### 6.2.5 `UI05` — Biểu mẫu Tạo yêu cầu Nhiệm vụ bay (`/customer/missions/create`)
![UI05. Màn hình Tạo mới Yêu cầu Nhiệm vụ bay (Bản nháp / Gửi duyệt)](../ui_v4/UI05_customer_mission_create.png)
- **Mục tiêu:** Thu thập đầy đủ thông tin nhiệm vụ bay 1P (dịch vụ, dự án, vị trí tọa độ, khung giờ, yêu cầu đặc thù) và tích hợp kiểm tra sơ bộ không phận — thời tiết.
- **Thành phần & Hành động chính:** Chọn loại dịch vụ, chọn tọa độ/địa điểm bay đã lưu, bộ chọn thời gian bắt đầu — kết thúc, hộp cảnh báo vùng cấm bay/thời tiết, hai nút tách biệt *Lưu nháp* và *Gửi duyệt*.
- **Trạng thái & Ràng buộc:** Kiểm tra `scheduled_end > scheduled_start`, chặn gửi duyệt khi tọa độ cắt vùng `PROHIBITED` (`BR-38`) hoặc hết hạn mức gói (`BR-70`).

### 6.2.6 `UI06` — Danh sách Nhiệm vụ và Theo dõi Bàn giao (`/customer/missions`)
![UI06. Màn hình Quản lý Danh sách Nhiệm vụ & Theo dõi Tiến độ Khách hàng](../ui_v4/UI06_customer_missions_list.png)
- **Mục tiêu:** Cho phép khách hàng lọc, tìm kiếm, sửa bản nháp, hủy yêu cầu trước khi bay và mở chi tiết để tải tư liệu Geotagged + Chứng nhận Nghiệm thu.
- **Thành phần & Hành động chính:** Thanh tìm kiếm theo mã/tiêu đề, bộ lọc 10 trạng thái, bảng danh sách có huy hiệu trạng thái rõ ràng, hành động nhanh *Xem chi tiết*, *Sửa nháp*, *Hủy*, *Tải bàn giao*.
- **Trạng thái & Ràng buộc:** Nút *Sửa* chỉ hiển thị khi `DRAFT`; nút *Hủy* tự động ẩn khi nhiệm vụ đã bước sang `IN_PROGRESS` hoặc trạng thái kết thúc (`BR-19`, `BR-24`).

### 6.2.7 `UI07` — Thanh toán VietQR, Hạn mức và Hóa đơn (`/customer/billing`)
![UI07. Màn hình Thanh toán VietQR, Hạn mức Gói cước & Hóa đơn Khách hàng](../ui_v4/UI07_customer_billing.png)
- **Mục tiêu:** Theo dõi hạn mức sử dụng gói dịch vụ, thực hiện thanh toán hóa đơn bằng mã VietQR động và tải biên lai PDF.
- **Thành phần & Hành động chính:** Thanh tiến độ hạn mức (`UserQuota`), bảng lịch sử hóa đơn (`PENDING`/`PAID`/`FAILED`), hộp hiển thị mã VietQR kèm nội dung chuyển khoản sao chép một chạm, nút *Tải PDF*.
- **Trạng thái & Ràng buộc:** Tự động cập nhật trạng thái từ `PENDING` sang `PAID` ngay khi nhận tín hiệu IPN hợp lệ; hiển thị cảnh báo khi mức tiêu thụ đạt 80% và 100% (`BR-65`, `BR-70`).

---

## 6.3 Nhóm 2 — Cổng Vận hành, Điều phối và Phi công (`UI08` – `UI13`)

### 6.3.1 `UI08` — Tổng quan Vận hành & Trạm Mặt đất (`/operations`)
![UI08. Màn hình Tổng quan Cổng Vận hành & Điều phối](../ui_v4/UI08_operations_overview.png)
- **Mục tiêu:** Cung cấp trung tâm chỉ huy nhanh về số nhiệm vụ chờ xác nhận, ca bay đang thực thi, tỷ lệ UAV sẵn sàng, cảnh báo bảo trì quá hạn và nhiệm vụ SAR khẩn cấp.
- **Thành phần & Hành động chính:** Thẻ tổng hợp đội bay/trạm/kho, danh sách nhiệm vụ ưu tiên cao, lối tắt vào *Điều phối*, *Trung tâm bay 3D*, *Cứu hộ SAR* và *Bảo trì*.
- **Trạng thái & Ràng buộc:** Nhiệm vụ SAR mức `URGENT` và cảnh báo thời tiết `NO_GO` luôn được ghim nổi bật ở đầu trang (`BR-32`, `BR-44`).

### 6.3.2 `UI09` — Bảng Điều phối và Phân công Nhiệm vụ (`/operations/dispatch/missions`)
![UI09. Màn hình Điều phối & Phân công Trạm, UAV, Phi công và Thiết bị](../ui_v4/UI09_operations_dispatch.png)
- **Mục tiêu:** Cho điều phối viên duyệt/từ chối yêu cầu, gán Trạm, UAV, Phi công, giữ chỗ thiết bị kho và chuyển trạng thái `READY`.
- **Thành phần & Hành động chính:** Bộ lọc theo trạng thái/trạm/ưu tiên, bảng phân công trực quan, hộp chọn UAV/Phi công chỉ hiển thị nguồn lực không trùng lịch, hộp xác nhận từ chối bắt buộc nhập lý do.
- **Trạng thái & Ràng buộc:** Chặn chuyển `READY` khi thiếu tài nguyên hoặc thiếu giấy phép vùng hạn chế; tự động cảnh báo xung đột ca bay (`BR-20`, `BR-22`).

### 6.3.3 `UI10` — Danh sách Nhiệm vụ được giao cho Phi công (`/operations/assigned-missions`)
![UI10. Màn hình Nhiệm vụ được phân công cho Phi công / Nhân sự Vận hành](../ui_v4/UI10_operations_assigned.png)
- **Mục tiêu:** Hiển thị danh sách ca bay riêng của phi công đăng nhập để thực hiện kiểm tra tiền phi, bấm Bắt đầu bay, theo dõi Telemetry và nộp kết quả.
- **Thành phần & Hành động chính:** Danh sách nhiệm vụ gắn `operator_id` của phi công, nút *Kiểm tra thời tiết*, *Bắt đầu bay*, *Tải lên Media bàn giao*, *Hoàn thành* hoặc *Báo sự cố*.
- **Trạng thái & Ràng buộc:** Khóa nút *Bắt đầu bay* khi thời tiết `NO_GO`; chỉ đúng phi công được giao mới có quyền thực thi (`BR-23`, `BR-44`).

### 6.3.4 `UI11` — Quản lý Kho Thiết bị và Giữ chỗ Phụ kiện (`/operations/inventory`)
![UI11. Màn hình Quản lý Kho Thiết bị, Tồn khả dụng & Giữ chỗ](../ui_v4/UI11_operations_inventory.png)
- **Mục tiêu:** Kiểm soát chính xác tổng tồn, số lượng đang giữ chỗ và tồn khả dụng của pin, camera, thiết bị biên KV260 và cảm biến theo từng trạm.
- **Thành phần & Hành động chính:** Bảng tồn kho lọc theo trạm/loại thiết bị, các thao tác *Nhập kho*, *Xuất kho*, *Luân chuyển trạm*, *Xem lịch sử biến động*.
- **Trạng thái & Ràng buộc:** Ngăn nhập số lượng âm hoặc xuất vượt tồn khả dụng; cảnh báo tô đậm các mặt hàng xuống dưới ngưỡng tồn tối thiểu (`BR-15`, `BR-16`).

### 6.3.5 `UI12` — Quản lý Bảo trì Định kỳ và Phiếu Sửa chữa (`/operations/maintenance`)
![UI12. Màn hình Lập lịch Bảo trì Định kỳ, Phiếu Sửa chữa & SOH](../ui_v4/UI12_operations_maintenance.png)
- **Mục tiêu:** Theo dõi lịch bảo trì (`UPCOMING`/`DUE`/`OVERDUE`), mở và xử lý phiếu sửa chữa, xuất vật tư linh kiện và kiểm soát sức khỏe đội bay (SOH).
- **Thành phần & Hành động chính:** Danh sách lịch định kỳ, bảng phiếu sửa chữa, nút *Mở phiếu sửa*, *Thêm vật tư kho*, *Đóng phiếu nghiệm thu*, biểu đồ tóm tắt trạng thái đội bay.
- **Trạng thái & Ràng buộc:** Tự động chuyển UAV sang `MAINTENANCE` khi mở phiếu; bắt buộc nhập biên bản kết luận trước khi đóng `COMPLETED` (`BR-48`, `BR-49`).

### 6.3.6 `UI13` — Quản lý Kho Media và Bàn giao Dữ liệu bay (`/operations/media`)
![UI13. Màn hình Kho Tư liệu Media & Bàn giao Kết quả bay](../ui_v4/UI13_operations_media.png)
- **Mục tiêu:** Cho phép phi công và điều phối viên tải lên, phân loại (`INPUT`, `FLIGHT_DATA`, `OUTPUT`, `DOCUMENT`), kiểm tra mã băm và xem trực tiếp ảnh/video/PDF kết quả bay.
- **Thành phần & Hành động chính:** Vùng kéo thả tải tệp kèm thanh tiến trình, bộ lọc theo nhiệm vụ/loại tệp, trình xem trực tiếp trong ứng dụng, thông tin dung lượng và quyền truy cập.
- **Trạng thái & Ràng buộc:** Kiểm tra MIME type và dung lượng tối đa trước khi tải; hiển thị trạng thái xác nhận lưu trữ thành công trên R2/Drive Pool (`BR-72`, `BR-73`).

---

## 6.4 Nhóm 3 — Cổng Quản trị Hệ thống (`UI14` – `UI20`)

### 6.4.1 `UI14` — Dashboard Quản trị Hệ thống (`/admin`)
![UI14. Màn hình Dashboard Tổng quan Cổng Quản trị Hệ thống](../ui_v4/UI14_admin_dashboard.png)
- **Mục tiêu:** Tổng hợp chỉ số toàn nền tảng (người dùng, đội bay, nhiệm vụ 1P/3P, doanh thu, cảnh báo SLA, dung lượng Storage Pool) phục vụ ra quyết định điều hành.
- **Thành phần & Hành động chính:** Các thẻ chỉ số tổng hợp, biểu đồ xu hướng nhiệm vụ/doanh thu, danh sách cảnh báo `AdminAlert` mới nhất, thanh điều hướng nhanh tới 16 phân hệ quản trị.
- **Trạng thái & Ràng buộc:** Số liệu tổng hợp trực tiếp từ cơ sở dữ liệu thật (không dùng số liệu giả); tự động ẩn các phân khu không thuộc quyền của tài khoản quản trị đang đăng nhập (`BR-95`).

### 6.4.2 `UI15` — Quản trị Tài khoản Người dùng (`/admin/users`)
![UI15. Màn hình Quản trị Danh sách & Chi tiết Tài khoản Người dùng](../ui_v4/UI15_admin_users.png)
- **Mục tiêu:** Quản lý vòng đời toàn bộ tài khoản người dùng (Khách hàng, NCC, Điều phối, Phi công, Quản trị), khóa/mở khóa và xem quyền hiệu lực.
- **Thành phần & Hành động chính:** Tìm kiếm theo email/tên, lọc theo vai trò/trạng thái khóa, nút *Tạo tài khoản*, *Khóa/Mở khóa*, *Quản lý quyền chi tiết*.
- **Trạng thái & Ràng buộc:** Ẩn/chặn nút tự khóa chính tài khoản đang đăng nhập và kích hoạt bảo vệ `AccessRecoveryGuard` với quản trị viên cuối cùng (`BR-09`).

### 6.4.3 `UI16` — Trung tâm Kiểm soát Truy cập & Ma trận Quyền (`/admin/access-control`)
![UI16. Màn hình Kiểm soát Truy cập & Cấu hình 58 Quyền RBAC](../ui_v4/UI16_admin_access_control.png)
- **Mục tiêu:** Cung cấp bảng quản trị trực quan cho 8 nhóm (58 mã quyền `PermissionCode`), hỗ trợ gán/thu hồi ngoại lệ theo từng tài khoản và đối chiếu ma trận vai trò.
- **Thành phần & Hành động chính:** Bảng nhóm quyền theo 8 miền, công tắc bật/tắt ghi đè (`GRANT`/`REVOKE`), thanh tìm kiếm mã quyền, tóm tắt thay đổi trước khi bấm *Lưu*.
- **Trạng thái & Ràng buộc:** Mọi thay đổi đều ghi nhận chi tiết cũ — mới vào `AuditLog` (`BR-08`, `BR-12`).

### 6.4.4 `UI17` — Quản lý Mẫu Vai trò (`RoleTemplate`) (`/admin/access-control/role-templates`)
![UI17. Màn hình Quản lý Mẫu Vai trò Hệ thống (Role Templates)](../ui_v4/UI17_admin_role_templates.png)
- **Mục tiêu:** Định nghĩa và duy trì các bộ quyền mẫu chuẩn hóa cho từng chức danh vận hành, giảm thiểu sai sót cấp quyền thủ công.
- **Thành phần & Hành động chính:** Danh sách mẫu vai trò kèm số lượng mã quyền, biểu mẫu tạo/sửa mẫu, nút áp dụng nhanh cho tài khoản nhân sự.
- **Trạng thái & Ràng buộc:** Không cho phép xóa mẫu vai trò hệ thống cốt lõi đang có tài khoản sử dụng.

### 6.4.5 `UI18` — Quản trị Tài chính, Hóa đơn và Đối soát (`/admin/billing`)
![UI18. Màn hình Quản trị Tài chính, Hóa đơn & Duyệt Rút tiền](../ui_v4/UI18_admin_billing.png)
- **Mục tiêu:** Theo dõi toàn bộ hóa đơn VietQR, đối soát chuyển khoản thủ công, phê duyệt lệnh rút tiền NCC (`Payout`) và giám sát `Billing Outbox`.
- **Thành phần & Hành động chính:** Các tab *Hóa đơn*, *Gói cước*, *Lệnh rút tiền NCC*, *Outbox*; nút *Xác nhận thanh toán*, *Duyệt chi* / *Từ chối hoàn ví* kèm nhập mã tham chiếu ngân hàng.
- **Trạng thái & Ràng buộc:** Yêu cầu quyền `PAYOUT_MANAGE` cho thao tác duyệt rút tiền; ghi bút toán sổ cái bất biến (`BR-67`, `BR-69`).

### 6.4.6 `UI19` — Báo cáo Thống kê và Hiệu suất Hệ thống (`/admin/reports`)
![UI19. Màn hình Báo cáo Thống kê Tổng hợp & Hiệu suất Vận hành](../ui_v4/UI19_admin_reports.png)
- **Mục tiêu:** Cung cấp số liệu tổng hợp theo kỳ (tỷ lệ hoàn thành nhiệm vụ, doanh thu 1P/3P, chi phí bảo trì, tỷ lệ đạt SLA) và hỗ trợ xuất tệp báo cáo.
- **Thành phần & Hành động chính:** Bộ lọc khoảng ngày/trạm/nhóm dịch vụ, bảng thống kê và nút xuất tệp chuẩn UTF-8.
- **Trạng thái & Ràng buộc:** Đảm bảo công thức tính tỷ lệ hoàn thành tách bạch nhiệm vụ nháp và nhiệm vụ bị hủy (`BR-95`).

### 6.4.7 `UI20` — Tra cứu Nhật ký Kiểm toán Bất biến (`/admin/audit-logs`)
![UI20. Màn hình Tra cứu Nhật ký Kiểm toán Hệ thống (Audit Logs)](../ui_v4/UI20_admin_audit_logs.png)
- **Mục tiêu:** Cho phép quản trị viên và kiểm toán viên truy vết mọi thao tác trọng yếu (đăng nhập, phân quyền, khóa tài khoản, duyệt KYC, duyệt chi, sửa cấu hình).
- **Thành phần & Hành động chính:** Bộ lọc theo tác nhân, 16 loại hành động, đối tượng và khung thời gian; hộp xem chi tiết so sánh giá trị trước — sau.
- **Trạng thái & Ràng buộc:** Chế độ **chỉ đọc tuyệt đối** (không có nút sửa hoặc xóa bản ghi) (`BR-90`).

---

## 6.5 Nhóm 4 — Ứng dụng Di động Đa vai trò (`UI21` – `UI24`)

*(Mỗi hình dưới đây ghép 3 màn hình di động chuẩn hóa thể hiện hành trình liền mạch trên iOS & Android cho đủ 3 vai trò)*

### 6.5.1 `UI21` — Mobile Khách hàng: Đăng nhập · Tổng quan · Danh sách Nhiệm vụ
![UI21. Ứng dụng Di động — Hành trình Khách hàng (Đăng nhập · Tổng quan · Nhiệm vụ)](../ui_v4/UI21_mobile_customer_core.png)
- **Mục tiêu:** Đảm bảo khách hàng đăng nhập nhanh, theo dõi trạng thái nhiệm vụ và điều hướng qua thanh tab dưới gọn gàng.
- **Ràng buộc:** Tự động đồng bộ hợp đồng dữ liệu và ngôn ngữ `VI/EN/JA` với bản Web; hỗ trợ điều hướng sâu (deep link) khi bấm từ thông báo đẩy.

### 6.5.2 `UI22` — Mobile Khách hàng: Tạo yêu cầu · Bàn giao kết quả · Thanh toán
![UI22. Ứng dụng Di động — Đặt bay, Nhận bàn giao & Thanh toán Khách hàng](../ui_v4/UI22_mobile_customer_flow.png)
- **Mục tiêu:** Cho phép tạo yêu cầu bay ngay tại hiện trường khảo sát, xem trực tiếp ảnh bàn giao và mở mã VietQR thanh toán thuận tiện trên điện thoại.
- **Ràng buộc:** Giữ nguyên dữ liệu đang nhập khi mất sóng ngắn hạn; hiển thị rõ thông báo kiểm tra đầu vào theo từng trường.

### 6.5.3 `UI23` — Mobile Vận hành & Phi công: Điều phối · Nhiệm vụ được giao · Bảo trì
![UI23. Ứng dụng Di động — Điều phối viên, Phi công & Kỹ thuật Bảo trì](../ui_v4/UI23_mobile_operations.png)
- **Mục tiêu:** Hỗ trợ phi công và kỹ thuật viên ngoài hiện trường nhận lệnh bay, kiểm tra thời tiết `GO/NO_GO`, báo hoàn thành và cập nhật phiếu bảo trì mọi lúc mọi nơi.
- **Ràng buộc:** Chỉ hiển thị tác vụ đúng thẩm quyền; cảnh báo thời tiết `NO_GO` và `SAR` hiện nổi toàn chiều ngang màn hình.

### 6.5.4 `UI24` — Mobile Quản trị & Trung tâm Thông báo: Dashboard · Phân quyền · Thông báo
![UI24. Ứng dụng Di động — Quản trị nhanh, Kiểm soát truy cập & Trung tâm Thông báo 9 nhóm](../ui_v4/UI24_mobile_admin_notifications.png)
- **Mục tiêu:** Giúp quản trị viên xử lý nhanh cảnh báo khẩn, theo dõi chỉ số hệ thống, nhận thông báo 9 nhóm và trả lời Chat hỗ trợ 5 trạng thái ngay trên điện thoại.
- **Ràng buộc:** Thu hồi tự động `PushDeviceToken` ngay khi đăng xuất (`BR-82`); đồng bộ trạng thái *Đã đọc* tức thì với bản Web.
