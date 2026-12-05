# CHƯƠNG 3. BẢN ĐỒ 4 NỀN TẢNG GIAO DIỆN VÀ 8 LUỒNG NGHIỆP VỤ END-TO-END

## 3.1 Tổng quan kiến trúc 4 nền tảng tách biệt

Để bảo đảm mỗi nhóm người dùng thao tác tập trung trên đúng không gian công việc, giảm nhiễu giao diện và cô lập ranh giới bảo mật, UAV PAS triển khai **4 nền tảng giao diện độc lập** dùng chung một lõi API nghiệp vụ:

| Nền tảng | Thư mục / Cổng mặc định | Đối tượng sử dụng chính | Số màn hình thực tế | Ngôn ngữ hỗ trợ |
|---|---|---|---:|---|
| **Website Công khai & Cổng Khách hàng** | `customer/` (`:3100`) | Khách vãng lai, Khách hàng 1P/3P, Nhà cung cấp 3P | **41** | Tiếng Việt, Anh, Nhật |
| **Cổng Vận hành & Điều phối** | `operations/` (`:3200`) | Điều phối viên, Phi công, Kỹ thuật viên bảo trì | **36** | Tiếng Việt, Anh, Nhật |
| **Cổng Quản trị Hệ thống** | `admin/` (`:3300`) | Quản trị hệ thống, Thẩm định đối tác, Kế toán, CSKH | **63** | Tiếng Việt, Anh, Nhật |
| **Ứng dụng Di động (iOS / Android)** | `mobile/` (`:8081` Expo) | Cả 3 vai trò: Khách hàng, Vận hành/Phi công, Quản trị | **57** | Tiếng Việt, Anh, Nhật |
| **Tổng cộng** | **4 nền tảng đồng bộ** | **Toàn bộ hệ sinh thái người dùng UAV PAS** | **197** | **Đồng bộ từ điển i18n** |

## 3.2 Danh mục đầy đủ 41 màn hình Website Công khai & Cổng Khách hàng (`customer/`)

| STT | Đường dẫn màn hình (Route) | Chức năng nghiệp vụ chính |
|---:|---|---|
| 1 | `/customer/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 2 | `/customer/register` | Đăng ký tài khoản mới |
| 3 | `/customer/billing` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 4 | `/customer/dashboard/analytics` | Phân tích số liệu hoạt động chi tiết |
| 5 | `/customer/dashboard` | Bảng tổng quan chỉ số điều hành theo vai trò |
| 6 | `/customer/missions/[id]/edit` | Chỉnh sửa thông tin nhiệm vụ đang ở trạng thái Nháp |
| 7 | `/customer/missions/[id]` | Chi tiết nhiệm vụ, timeline, bản đồ, thời tiết & tải Media |
| 8 | `/customer/missions/create` | Tạo mới yêu cầu nhiệm vụ bay (Bản nháp / Gửi duyệt) |
| 9 | `/customer/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 10 | `/customer/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 11 | `/customer/orders` | Quản lý đơn hàng dịch vụ, ký quỹ Escrow & nghiệm thu |
| 12 | `/customer/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 13 | `/customer/projects` | Quản lý dự án bay định kỳ / đa nhiệm vụ của khách hàng |
| 14 | `/customer/provider/fleet` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 15 | `/customer/provider/listings` | Đăng và quản lý tin dịch vụ bay / thuê UAV (3P) |
| 16 | `/customer/provider/onboarding` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 17 | `/customer/provider/orders` | Tiếp nhận, thực thi & bàn giao đơn hàng dịch vụ 3P |
| 18 | `/customer/provider/wallet` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 19 | `/customer/services/[slug]` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 20 | `/customer/services` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 21 | `/customer/training/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 22 | `/customer/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 23 | `/customer/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 24 | `/customer` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 25 | `/about` | Giới thiệu nền tảng UAV PAS |
| 26 | `/contact` | Liên hệ & gửi yêu cầu tư vấn công khai |
| 27 | `/credits` | Màn hình chức năng nghiệp vụ trong phân hệ credits |
| 28 | `/digital-twin` | Màn hình chức năng nghiệp vụ trong phân hệ digital-twin |
| 29 | `/faq` | Câu hỏi thường gặp về dịch vụ & an toàn bay |
| 30 | `/how-it-works` | Hướng dẫn quy trình đặt bay 4 bước |
| 31 | `/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 32 | `/` | Trang chủ / Màn hình khởi đầu của cổng |
| 33 | `/pricing` | Bảng giá dịch vụ & gói cước công khai |
| 34 | `/privacy` | Chính sách bảo mật dữ liệu cá nhân |
| 35 | `/providers/[slug]` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 36 | `/register` | Đăng ký tài khoản mới |
| 37 | `/services/[slug]` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 38 | `/services` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 39 | `/solutions/[slug]` | Giới thiệu giải pháp ứng dụng UAV theo ngành |
| 40 | `/solutions` | Giới thiệu giải pháp ứng dụng UAV theo ngành |
| 41 | `/terms` | Điều khoản sử dụng dịch vụ |

## 3.3 Danh mục đầy đủ 36 màn hình Cổng Vận hành & Điều phối (`operations/`)

| STT | Đường dẫn màn hình (Route) | Chức năng nghiệp vụ chính |
|---:|---|---|
| 1 | `/operations/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 2 | `/operations/assigned-missions` | Danh sách nhiệm vụ vận hành được phân công |
| 3 | `/operations/audit` | Tra cứu nhật ký kiểm toán bất biến (Audit Log) |
| 4 | `/operations/dispatch/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 5 | `/operations/dispatch` | Điều phối trạm, đội bay UAV, phi công & giữ chỗ thiết bị |
| 6 | `/operations/flight-ops` | Trung tâm điều hành bay trực tuyến, Telemetry & Replay 3D |
| 7 | `/operations/inventory` | Quản lý kho thiết bị (pin, camera, KV260), nhập/xuất/giữ chỗ |
| 8 | `/operations/maintenance` | Lập lịch bảo trì định kỳ, phiếu sửa chữa, vật tư & SOH |
| 9 | `/operations/media` | Quản lý tư liệu ảnh/video/PDF & bàn giao kết quả bay |
| 10 | `/operations/missions/[id]` | Chi tiết nhiệm vụ, timeline, bản đồ, thời tiết & tải Media |
| 11 | `/operations/missions/assigned` | Danh sách nhiệm vụ được giao cho phi công |
| 12 | `/operations/missions/dispatch` | Bảng điều phối & phân công tài nguyên cho nhiệm vụ |
| 13 | `/operations/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 14 | `/operations/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 15 | `/operations/orders` | Quản lý đơn hàng dịch vụ, ký quỹ Escrow & nghiệm thu |
| 16 | `/operations/overview` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 17 | `/operations/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 18 | `/operations/provider/fleet` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 19 | `/operations/provider/listings` | Đăng và quản lý tin dịch vụ bay / thuê UAV (3P) |
| 20 | `/operations/provider/onboarding` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 21 | `/operations/provider/orders/[missionId]/simulation` | Mô phỏng bay & tập dượt quỹ đạo 3D |
| 22 | `/operations/provider/orders` | Tiếp nhận, thực thi & bàn giao đơn hàng dịch vụ 3P |
| 23 | `/operations/provider/pilots` | Quản lý danh sách phi công của Nhà cung cấp 3P |
| 24 | `/operations/provider/wallet` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 25 | `/operations/sar-cockpit` | Điều phối & giám sát nhiệm vụ tìm kiếm cứu nạn (SAR AI) |
| 26 | `/operations/simulation` | Mô phỏng bay & tập dượt quỹ đạo 3D |
| 27 | `/operations/stations` | Quản lý trạm căn cứ UAV và sức chứa |
| 28 | `/operations/training/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 29 | `/operations/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 30 | `/operations/uavs` | Quản lý chi tiết đội bay UAV và lịch sử trạng thái |
| 31 | `/operations/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 32 | `/operations/admin/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 33 | `/operations/operations` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 34 | `/operations/operator/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 35 | `/operations` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 36 | `/page` | Màn hình chức năng nghiệp vụ trong phân hệ page |

## 3.4 Danh mục đầy đủ 63 màn hình Cổng Quản trị Hệ thống (`admin/`)

| STT | Đường dẫn màn hình (Route) | Chức năng nghiệp vụ chính |
|---:|---|---|
| 1 | `/admin/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 2 | `/admin/access-control` | Trung tâm kiểm soát truy cập & phân quyền hệ thống |
| 3 | `/admin/access-control/permissions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 4 | `/admin/access-control/role-matrix` | Ma trận phân quyền RBAC trực quan theo vai trò |
| 5 | `/admin/access-control/role-templates` | Quản lý mẫu vai trò hệ thống |
| 6 | `/admin/ai-router/conversations` | Quản trị định tuyến mô hình AI, nhật ký hội thoại & hạn mức |
| 7 | `/admin/ai-router` | Quản trị định tuyến mô hình AI, nhật ký hội thoại & hạn mức |
| 8 | `/admin/airspace` | Bản đồ vùng cấm bay, vùng hạn chế & quản lý giấy phép bay |
| 9 | `/admin/alerts` | Trung tâm cảnh báo hệ thống & an toàn bay |
| 10 | `/admin/audit-logs` | Tra cứu nhật ký kiểm toán bất biến (Audit Log) |
| 11 | `/admin/billing/invoices` | Quản lý hóa đơn thanh toán & xuất PDF |
| 12 | `/admin/billing/outbox` | Giám sát hàng đợi sự kiện tài chính & gửi lại giao dịch |
| 13 | `/admin/billing` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 14 | `/admin/billing/payouts` | Thẩm định và phê duyệt lệnh rút tiền Nhà cung cấp |
| 15 | `/admin/billing/plans` | Quản trị gói dịch vụ, bảng giá và hạn mức sử dụng |
| 16 | `/admin/billing/quotas` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 17 | `/admin/billing/transactions` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 18 | `/admin/dashboard` | Bảng tổng quan chỉ số điều hành theo vai trò |
| 19 | `/admin/device-keys` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 20 | `/admin/files` | Quản lý tệp tập trung & kiểm soát truy cập lưu trữ |
| 21 | `/admin/fleet-map` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 22 | `/admin/infrastructure/backups` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 23 | `/admin/infrastructure/database` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 24 | `/admin/infrastructure/deployment` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 25 | `/admin/infrastructure/email` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 26 | `/admin/infrastructure` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 27 | `/admin/infrastructure/storage` | Quản trị cụm Google Drive Storage Pool & di chuyển tệp |
| 28 | `/admin/marketplace/dispatch` | Điều phối trạm, đội bay UAV, phi công & giữ chỗ thiết bị |
| 29 | `/admin/marketplace/listings` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 30 | `/admin/marketplace/orders` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 31 | `/admin/marketplace` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 32 | `/admin/marketplace/payouts` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 33 | `/admin/marketplace/projects` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 34 | `/admin/marketplace/providers` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 35 | `/admin/marketplace/stats` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 36 | `/admin/notifications/modules` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 37 | `/admin/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 38 | `/admin/permissions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 39 | `/admin/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 40 | `/admin/reports` | Báo cáo tổng hợp hiệu suất, tài chính và vận hành |
| 41 | `/admin/role-matrix` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 42 | `/admin/role-templates` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 43 | `/admin/security` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 44 | `/admin/security/policy` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 45 | `/admin/security/secrets` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 46 | `/admin/security/sessions` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 47 | `/admin/services` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 48 | `/admin/settings` | Cấu hình tham số vận hành hệ thống & bảo mật |
| 49 | `/admin/support` | Chat hỗ trợ khách hàng 5 trạng thái & câu trả lời nhanh |
| 50 | `/admin/system-health` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 51 | `/admin/training/admin` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 52 | `/admin/training/customer` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 53 | `/admin/training/learn/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 54 | `/admin/training/operations` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 55 | `/admin/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 56 | `/admin/translations` | Giám sát SLA Intelligence & cảnh báo vi phạm cam kết |
| 57 | `/admin/uavs` | Quản lý chi tiết đội bay UAV và lịch sử trạng thái |
| 58 | `/admin/users/[id]` | Quản trị danh sách tài khoản, khóa/mở khóa & phân quyền |
| 59 | `/admin/users` | Quản trị danh sách tài khoản, khóa/mở khóa & phân quyền |
| 60 | `/admin/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 61 | `/admin/webhooks` | Quản trị đăng ký Webhook tích hợp ngoài & log gửi |
| 62 | `/admin` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 63 | `/page` | Màn hình chức năng nghiệp vụ trong phân hệ page |

## 3.5 Danh mục đầy đủ 57 màn hình Ứng dụng Di động (`mobile/`)

| STT | Đường dẫn màn hình (Route) | Chức năng nghiệp vụ chính |
|---:|---|---|
| 1 | `/forgot-password` | Khôi phục / Đặt lại mật khẩu qua OTP |
| 2 | `/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 3 | `/register` | Đăng ký tài khoản mới |
| 4 | `/support` | Chat hỗ trợ khách hàng 5 trạng thái & câu trả lời nhanh |
| 5 | `/verify` | Xác thực tài khoản / OTP |
| 6 | `/+not-found` | Màn hình chức năng nghiệp vụ trong phân hệ +not-found |
| 7 | `/customer/account` | Thiết lập tài khoản, ngôn ngữ & tùy chọn cá nhân |
| 8 | `/customer/home` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 9 | `/customer/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 10 | `/customer/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 11 | `/customer/services` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 12 | `/customer/account-more` | Thiết lập tài khoản, ngôn ngữ & tùy chọn cá nhân |
| 13 | `/customer/assistant` | Trợ lý AI hội thoại hỗ trợ nghiệp vụ bay & tra cứu |
| 14 | `/customer/billing` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 15 | `/customer/invoices/[id]` | Tra cứu chi tiết hóa đơn & tải biên lai PDF |
| 16 | `/customer/marketplace/[slug]` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 17 | `/customer/marketplace/subscribe` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 18 | `/customer/mission/[id]/edit` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 19 | `/customer/mission/[id]` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 20 | `/customer/mission/create` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 21 | `/customer/orders/[id]/tracking` | Quản lý đơn hàng dịch vụ, ký quỹ Escrow & nghiệm thu |
| 22 | `/customer/orders` | Quản lý đơn hàng dịch vụ, ký quỹ Escrow & nghiệm thu |
| 23 | `/customer/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 24 | `/customer/projects/[id]/edit` | Quản lý dự án bay định kỳ / đa nhiệm vụ của khách hàng |
| 25 | `/customer/projects/[id]` | Quản lý dự án bay định kỳ / đa nhiệm vụ của khách hàng |
| 26 | `/customer/projects/create` | Quản lý dự án bay định kỳ / đa nhiệm vụ của khách hàng |
| 27 | `/customer/provider/fleet` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 28 | `/customer/provider` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 29 | `/customer/provider/listings` | Đăng và quản lý tin dịch vụ bay / thuê UAV (3P) |
| 30 | `/customer/provider/onboarding` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 31 | `/customer/provider/orders` | Tiếp nhận, thực thi & bàn giao đơn hàng dịch vụ 3P |
| 32 | `/customer/provider/pilots` | Quản lý danh sách phi công của Nhà cung cấp 3P |
| 33 | `/customer/provider/wallet` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 34 | `/customer/providers/[slug]` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 35 | `/customer/security` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 36 | `/customer/support` | Chat hỗ trợ khách hàng 5 trạng thái & câu trả lời nhanh |
| 37 | `/customer/training/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 38 | `/customer/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 39 | `/customer/training/lesson/[id]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 40 | `/customer/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 41 | `/` | Trang chủ / Màn hình khởi đầu của cổng |
| 42 | `/operations/account` | Thiết lập tài khoản, ngôn ngữ & tùy chọn cá nhân |
| 43 | `/operations/fleet` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 44 | `/operations/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 45 | `/operations/sar` | Điều phối & giám sát nhiệm vụ tìm kiếm cứu nạn (SAR AI) |
| 46 | `/operations/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 47 | `/operations/admin-quick` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 48 | `/operations/assistant` | Trợ lý AI hội thoại hỗ trợ nghiệp vụ bay & tra cứu |
| 49 | `/operations/mission/[id]` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 50 | `/operations/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 51 | `/operations/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 52 | `/operations/sar/[missionId]` | Điều phối & giám sát nhiệm vụ tìm kiếm cứu nạn (SAR AI) |
| 53 | `/operations/security` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 54 | `/operations/support` | Chat hỗ trợ khách hàng 5 trạng thái & câu trả lời nhanh |
| 55 | `/operations/training/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 56 | `/operations/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 57 | `/operations/training/lesson/[id]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |

## 3.6 Đặc tả 8 luồng nghiệp vụ End-to-End cốt lõi

Toàn bộ hoạt động vận hành của nền tảng UAV PAS xoay quanh **8 chuỗi quy trình liên phòng ban (End-to-End)** sau đây, mỗi luồng đều có kiểm soát trạng thái, kiểm tra điều kiện an toàn và ghi nhận kiểm toán.

### 3.6.1 Luồng E2E-01 — Đặt lịch, Điều phối, Thực thi và Bàn giao Nhiệm vụ bay 1P

![H09. Luồng Nghiệp vụ End-to-End: Đặt lịch, Điều phối & Bàn giao Nhiệm vụ bay 1P](../figures_v4/H09_flow_1p_mission.png)

- **Bước 1 — Khởi tạo bản nháp (`DRAFT`):** Khách hàng chọn loại dịch vụ bay (khảo sát, quay chụp, thu thập dữ liệu, thuê UAV), chọn dự án (nếu có), nhập vị trí tọa độ trên bản đồ, khung giờ dự kiến và mô tả yêu cầu. Hệ thống lưu bản nháp cho phép chỉnh sửa nhiều lần trước khi gửi.
- **Bước 2 — Gửi duyệt yêu cầu (`PENDING_CONFIRMATION`):** Khách hàng gửi duyệt. Hệ thống kiểm tra hợp lệ các trường bắt buộc, đối chiếu hạn mức gói dịch vụ (`UserQuota`) và đẩy thông báo nhóm `MISSION` tới bộ phận điều phối.
- **Bước 3 — Kiểm tra an toàn tiền phi & Xác nhận (`CONFIRMED`):** Điều phối viên rà soát phạm vi, kiểm tra vùng cấm bay/hạn chế (Airspace) và dự báo thời tiết/chỉ số Kp. Nếu không khả thi hoặc sai quy định, điều phối viên từ chối (`REJECTED`) kèm lý do bắt buộc; nếu đạt thì xác nhận (`CONFIRMED`).
- **Bước 4 — Phân công tài nguyên & Giữ chỗ kho (`RESOURCE_RESERVED` → `READY`):** Điều phối viên gán Trạm căn cứ, UAV (trạng thái `AVAILABLE`, không trùng ca bay), Phi công được chỉ định và giữ chỗ pin/camera/KV260 tại kho. Khi đủ 4 điều kiện (Trạm, UAV, Phi công, Giấy phép bay hợp lệ), nhiệm vụ chuyển `READY`.
- **Bước 5 — Thực thi bay & Ghi Telemetry (`IN_PROGRESS`):** Trước khi bấm Bắt đầu bay, hệ thống tái kiểm tra an toàn thời tiết; nếu `NO_GO` thì khóa cất cánh và tạo cảnh báo. Khi `GO`/`CAUTION`, phi công được phân công khởi động ca bay, hệ thống ghi chuỗi Telemetry thời gian thực.
- **Bước 6 — Nộp tư liệu Geotagged & Nghiệm thu (`COMPLETED`):** Phi công tải lên ảnh/video/báo cáo kết quả gắn tọa độ địa lý và mã băm toàn vẹn; đóng nhiệm vụ. Hệ thống tự động hoàn trả thiết bị giữ chỗ về kho, sinh Chứng nhận Nghiệm thu tự động, ghi Audit Log và cấp quyền tải có thời hạn cho đúng khách hàng sở hữu.

### 3.6.2 Luồng E2E-02 — Sàn Giao dịch 3P, Báo giá Cạnh tranh (RFQ) và Ví Ký quỹ (Escrow)

![H10. Luồng Nghiệp vụ Sàn Giao dịch Dịch vụ bay 3P, Báo giá RFQ & Ví Ký quỹ (Escrow)](../figures_v4/H10_flow_3p_marketplace.png)

- **Bước 1 — Khám phá dịch vụ hoặc phát hành RFQ:** Khách hàng tìm kiếm tin đăng đã duyệt (`PUBLISHED`) theo loại hình (`FLIGHT_SERVICE`, `WET_LEASE`, `DRY_LEASE`) và mô hình giá (`PER_HOUR`, `PER_HECTARE`, `PER_DAY`, `PER_PACKAGE`), hoặc phát hành yêu cầu báo giá mở (`OPEN_RFQ`).
- **Bước 2 — Chào giá cạnh tranh (`MissionBid`):** Các Nhà cung cấp đã xác minh (`VERIFIED`) xem yêu cầu RFQ và nộp đề xuất giá, tiến độ và đội bay dự kiến (`PENDING`). NCC có thể rút báo giá (`WITHDRAWN`) trước khi khách chọn.
- **Bước 3 — Đặt đơn & Ký quỹ an toàn (`UNFUNDED` → `HELD`):** Khách hàng chọn tin đăng hoặc chấp nhận một báo giá (`ACCEPTED` — các báo giá còn lại tự động chuyển `REJECTED`), tạo đơn hàng 3P và quét mã VietQR thanh toán. Khi ngân hàng báo IPN thành công, tiền được khóa tại Ví Ký quỹ (`HELD`).
- **Bước 4 — Thực hiện dịch vụ & Bàn giao:** NCC xác nhận tiếp nhận đơn (`ACCEPTED`), phân công phi công và UAV thuộc đội bay riêng, thực hiện bay theo đúng quy định an toàn không phận và tải sản phẩm bàn giao lên hệ thống.
- **Bước 5 — Nghiệm thu, Giải ngân & Rút tiền (`RELEASED` → `PAID`):** Khách hàng xác nhận nghiệm thu đạt (hoặc hệ thống xử lý sau thời hạn đối soát không khiếu nại). Tiền ký quỹ được giải ngân (`RELEASED`) vào số dư khả dụng trên `ProviderWallet` sau khi khấu trừ phí nền tảng; NCC gửi lệnh rút tiền và Kế toán/Admin duyệt chi (`PAID`). Nếu có tranh chấp (`DISPUTED`), Admin phân xử hoàn tiền (`REFUNDED`) hoặc giải ngân một phần/toàn bộ.

### 3.6.3 Luồng E2E-03 — Kiểm tra An toàn Tiền phi (Không phận & Thời tiết NOAA Kp)

![H11. Quy trình Đánh giá An toàn Tiền phi: Kiểm tra Vùng cấm bay & Thời tiết (GO / CAUTION / NO_GO)](../figures_v4/H11_flow_preflight_safety.png)

- **Bước 1 — Kiểm tra hình học Không phận:** Khi khách hàng, NCC hoặc điều phối viên chọn tọa độ và độ cao bay, hệ thống đối chiếu điểm/vùng bay với danh mục `airspace_zones` (`CIRCLE`/`POLYGON`). Vùng `PROHIBITED` chặn ngay lập tức; vùng `RESTRICTED` bắt buộc chuyển trạng thái phép bay sang `PENDING` và yêu cầu tải giấy phép được duyệt (`VERIFIED`).
- **Bước 2 — Thu thập dữ liệu Thời tiết & Địa từ:** Hệ thống truy vấn nhà cung cấp thời tiết cấu hình (Open-Meteo hoặc OpenWeatherMap có API key mã hóa AES-256-GCM) kết hợp chỉ số bão từ Kp từ NOAA và lưu đệm (`weather_observations_cache`) nhằm tối ưu hiệu năng.
- **Bước 3 — Chấm điểm An toàn & Phân loại 4 mức:** Đánh giá tổng hợp tốc độ gió, gió giật, lượng mưa, tầm nhìn và chỉ số Kp thành 4 mức: `GO` (an toàn bay), `CAUTION` (cảnh báo lưu ý), `NO_GO` (nguy hiểm — cấm bay) hoặc `UNAVAILABLE` (mất nguồn dữ liệu). Đồng thời đề xuất các khung giờ bay đẹp trong nhiều ngày tiếp theo.
- **Bước 4 — Cưỡng chế chặn cất cánh & Cảnh báo khẩn:** Khi kết quả là `NO_GO`, hệ thống tự động khóa nút bắt đầu bay, sinh `AdminAlert` và đẩy thông báo nhóm `AIRSPACE` (nhóm an toàn bị khóa không cho tắt nhầm) tới điều phối viên và quản trị viên.

### 3.6.4 Luồng E2E-04 — Đăng ký và Thẩm định Hồ sơ Pháp lý Nhà cung cấp (KYC 8 Giấy tờ)

![H12. Quy trình Đăng ký & Thẩm định Hồ sơ Pháp lý Nhà cung cấp (8 Loại Giấy tờ)](../figures_v4/H12_flow_provider_kyc.png)

- **Bước 1 — Khởi tạo hồ sơ NCC (`DRAFT`):** Người dùng đăng ký trở thành Nhà cung cấp (loại hình Cá nhân `INDIVIDUAL` hoặc Doanh nghiệp `COMPANY`), khai báo mã số thuế, thông tin liên hệ và tài khoản ngân hàng nhận tiền.
- **Bước 2 — Nộp đủ 8 nhóm chứng từ pháp lý:** NCC tải lên bộ chứng từ gồm: `IDENTITY_CARD`, `BUSINESS_LICENSE` (với DN), `PILOT_CERTIFICATE`, `UAV_REGISTRATION`, `INSURANCE_POLICY`, `FLIGHT_OPERATION_PERMIT`, `PLATFORM_FEE_AGREEMENT` và `TAX_SETTLEMENT_DOSSIER`.
- **Bước 3 — Thẩm định từng chứng từ (`PENDING_REVIEW`):** Chuyên viên thẩm định có quyền `MARKETPLACE_MODERATE` xem trực tiếp tài liệu qua bộ xem an toàn, chấm `APPROVED` hoặc `REJECTED` kèm lý do rõ ràng cho từng loại giấy tờ.
- **Bước 4 — Kích hoạt quyền kinh doanh (`VERIFIED`):** Khi toàn bộ giấy tờ bắt buộc đạt `APPROVED`, hồ sơ NCC chuyển `VERIFIED`, hệ thống tự động khởi tạo `ProviderWallet`, mở quyền đăng tin dịch vụ, quản lý phi công/UAV riêng và ghi nhận Audit Log. Nếu bị từ chối hoặc vi phạm nghiêm trọng, Admin chuyển `REJECTED` hoặc đình chỉ `SUSPENDED`.

### 3.6.5 Luồng E2E-05 — Dự báo Sức khỏe Đội bay (SOH), Bảo trì Định kỳ và Sửa chữa

![H13. Quy trình Dự báo Sức khỏe Đội bay (SOH), Bảo trì Định kỳ & Sửa chữa Vật tư](../figures_v4/H13_flow_maintenance_soh.png)

- **Bước 1 — Theo dõi giờ bay & Chỉ số SOH:** Sau mỗi nhiệm vụ hoàn thành hoặc phiên mô phỏng/Telemetry, hệ thống tích lũy giờ bay, số chu kỳ pin và các cảnh báo bất thường để ước tính sức khỏe thiết bị (SOH).
- **Bước 2 — Cảnh báo lịch bảo trì định kỳ (`UPCOMING` → `DUE` → `OVERDUE`):** Khi UAV chạm ngưỡng giờ bay hoặc chu kỳ lịch bảo dưỡng, hệ thống chuyển trạng thái đến hạn (`DUE`) hoặc quá hạn (`OVERDUE`), phát cảnh báo nhóm `MAINTENANCE`.
- **Bước 3 — Mở phiếu sửa chữa & Khóa điều phối UAV:** Kỹ thuật viên mở phiếu sửa chữa (`RepairStatus: OPEN`), hệ thống tự động chuyển UAV sang `MAINTENANCE` để chặn điều phối viên gán UAV vào nhiệm vụ mới.
- **Bước 4 — Xuất vật tư, Sửa chữa & Nghiệm thu (`IN_PROGRESS` → `COMPLETED`):** Kỹ thuật viên xuất linh kiện thay thế từ kho (`repair_materials`), cập nhật chi phí vật tư, thực hiện kiểm tra an toàn sau sửa và đóng phiếu (`COMPLETED`), đưa UAV trở lại trạng thái `AVAILABLE`.

### 3.6.6 Luồng E2E-06 — Điều phối Cứu hộ Tìm kiếm (SAR), Edge AI (KV260) và Replay 3D

![H14. Quy trình Cứu hộ Tìm kiếm (SAR), Xử lý AI Biên (KV260 Edge) & Giả lập Quỹ đạo 3D](../figures_v4/H14_flow_sar_edge_3d.png)

- **Bước 1 — Khởi tạo nhiệm vụ SAR khẩn cấp:** Chỉ huy/điều phối tạo nhiệm vụ SAR mức ưu tiên `URGENT`, khoanh vùng tìm kiếm, đánh dấu vị trí nhìn thấy cuối cùng (`last_known_location`) và kích hoạt trạng thái `SEARCHING`.
- **Bước 2 — Tập dượt mô phỏng 3D đa khung thân:** Phi công có thể chạy giả lập bay 3D theo đúng khung thân (`QUADCOPTER_RTK`, `HEXACOPTER_SAR`, `VTOL_FIXED_WING`) và địa hình khu vực trước khi triển khai thực tế.
- **Bước 3 — Xử lý AI biên & Đệm ngoại tuyến (`KV260_EDGE` / `CLOUD_GPU`):** Tác nhân biên `Edge Agent` kết nối bộ điều khiển bay qua MAVLink, chạy mô hình `OBJECT_DETECTION_YOLOV8S` / `PERSON_SEARCH` / `THERMAL_ANOMALY`. Nếu khu vực cứu hộ mất sóng di động, dữ liệu được lưu tạm vào `offline_spool` và tự động đồng bộ bù ngay khi có mạng.
- **Bước 4 — Định vị mục tiêu, Báo động khẩn & Phát lại Replay 3D:** Khi AI phát hiện đối tượng khả nghi, hệ thống phát cảnh báo `CRITICAL` thuộc nhóm `SAR` (bắt buộc hiển thị, không cho tắt), chuyển trạng thái `TARGET_LOCATED` → `RESCUED`, lưu toàn bộ lịch sử để phát lại Replay 3D phục vụ rút kinh nghiệm.

### 3.6.7 Luồng E2E-07 — Thanh toán VietQR, Xác nhận IPN Tự động, Hạn mức và Hóa đơn PDF

![H15. Quy trình Thanh toán VietQR, Xác nhận IPN Tự động, Hạn mức & Hóa đơn PDF](../figures_v4/H15_flow_payment_billing.png)

- **Bước 1 — Khởi tạo hóa đơn & Sinh mã VietQR động:** Khi khách hàng nâng cấp gói dịch vụ (`ServicePlan`) hoặc thanh toán đơn hàng, hệ thống tạo hóa đơn `PENDING` và sinh mã VietQR động gắn mã tham chiếu duy nhất.
- **Bước 2 — Tiếp nhận IPN & Chống gạch nợ trùng lặp:** Sau khi khách hàng chuyển khoản, cổng thanh toán gửi Webhook IPN về hệ thống. Lõi xử lý xác thực chữ ký, kiểm tra tính duy nhất của mã giao dịch (Idempotency) để bảo đảm không bao giờ cộng trùng hạn mức hay ghi có trùng ví.
- **Bước 3 — Kích hoạt quyền lợi & Xuất Hóa đơn PDF:** Hóa đơn chuyển `PAID`, hệ thống cập nhật `UserQuota` (hoặc khóa tiền vào Escrow nếu là đơn 3P), sinh tệp Hóa đơn PDF chuẩn để khách hàng tải về và gửi thông báo nhóm `BILLING`. Trường hợp khách chuyển khoản thủ công thiếu mã tham chiếu, quản trị viên tài chính thực hiện đối soát và xác nhận kèm nhật ký kiểm toán.

### 3.6.8 Luồng E2E-08 — Cụm Lưu trữ Google Drive Pool, Thông báo 9 Nhóm và Chat 5 Trạng thái

![H16. Luồng Lưu trữ Google Drive Pool, Trung tâm Thông báo 9 Nhóm & Chat Hỗ trợ 5 Trạng thái](../figures_v4/H16_flow_storage_notif_chat.png)

- **Bước 1 — Lưu trữ phân tán & Xem tệp không gãy liên kết:** Quản trị viên kết nối nhiều tài khoản Google Drive vào cụm `StoragePool` (hỗ trợ OAuth2 hoặc Service Account), chọn chiến lược phân bổ (`MOST_FREE_SPACE`, `MODULE_PRIORITY`, `ROUND_ROBIN`). Khi di chuyển tệp từ kho cũ sang kho mới, `StorageGateway` giữ nguyên đường dẫn truy cập công khai/bảo vệ và hỗ trợ xem trực tiếp ảnh/video/PDF ngay trong trình duyệt và Mobile.
- **Bước 2 — Điều phối Thông báo 9 nhóm có khóa an toàn:** Mọi sự kiện hệ thống được phân loại về đúng 9 nhóm (`SAR`, `AIRSPACE`, `MISSION`, `MARKETPLACE`, `BILLING`, `SUPPORT`, `MAINTENANCE`, `STORAGE`, `SYSTEM`) theo 3 mức độ (`INFO`, `ACTION`, `CRITICAL`). Quản trị viên cấu hình khóa bảo vệ đối với `SAR` và `AIRSPACE` để người dùng không thể tắt nhầm; các nhóm khác cho phép cá nhân hóa theo từng tài khoản và đẩy đồng thời dạng nổi màn hình (toast kèm âm thanh) và Push Web/iOS/Android.
- **Bước 3 — Giao tiếp Chat Hỗ trợ & Trợ lý AI 5 trạng thái:** Tin nhắn khách hàng gửi hiển thị tức thì ở trạng thái `1. Đang gửi` giúp gõ liên tiếp mượt mà; khi mất kết nối tự chuyển `5. Không gửi được · Thử lại` ngay dưới bong bóng tin; khi máy chủ xác nhận chuyển `2. Đã gửi`, đối phương trực tuyến chuyển `3. Đã nhận` và khi mở đọc chuyển `4. Đã xem` kèm tên người đọc và thời điểm chính xác.
