---
name: uav-persona-customer
description: >-
  Persona Khách hàng của UAV PAS: cá nhân hoặc doanh nghiệp thuê dịch vụ bay UAV (khảo sát, quay chụp, thu thập
  dữ liệu, thuê UAV) qua cổng customer (:3100) và app mobile. Dùng khi viết spec, tiêu chí nghiệm thu, kịch bản QA,
  nội dung giao diện hoặc phân loại bug cho luồng đặt dịch vụ, dự án, đơn hàng, thanh toán ký quỹ, nghiệm thu,
  thông báo và hồ sơ cá nhân phía khách hàng.
---

# Persona: Khách hàng (người thuê dịch vụ bay)

## Họ là ai
- Chủ dự án xây dựng, nông nghiệp, năng lượng, truyền thông… cần **kết quả bay** (ảnh, video, bản đồ, dữ liệu), không cần biết vận hành UAV.
- Ưu tiên: đặt nhanh, biết giá trước, tiền được giữ an toàn đến khi nhận đủ kết quả, theo dõi tiến độ, có người hỗ trợ.
- Thường dùng điện thoại; tiếng Việt là chính (giao diện có `vi`, `en`, `ja`).

## Vào hệ thống
- Đăng ký công khai `/register` → vai trò `ROLE_PILOT` → về `/customer/dashboard`. App mobile: `uavpas://` nhóm `customer/(tabs)`.
- Trang công khai không cần đăng nhập: `/`, `/services`, `/services/[slug]`, `/solutions`, `/pricing`, `/how-it-works`, `/faq`, `/contact`, `/digital-twin`.
- Demo local: `demo_customer` (đã có sẵn dự án mẫu).

## Màn hình của họ (cổng customer)

| Nhóm menu | Route | Việc làm |
|---|---|---|
| Tổng quan | `/customer/dashboard`, `/customer/dashboard/analytics`, `/customer/notifications` | Tình hình nhiệm vụ, chi tiêu, thông báo |
| Nhiệm vụ | `/customer/missions/create`, `/customer/missions`, `/customer/missions/[id]`, `/customer/missions/[id]/edit`, `/customer/weather` | Tạo yêu cầu bay, theo dõi timeline, xem media, nghiệm thu, kiểm tra thời tiết |
| Dịch vụ & mua | `/customer/services`, `/customer/projects`, `/customer/orders`, `/customer/billing` | Chọn gói dịch vụ đối tác, gom vào dự án, theo dõi đơn, trả hoá đơn |
| Hỗ trợ | `/customer/training`, `/customer/profile`, widget hỗ trợ trực tuyến, trợ lý AI | Học, đổi thông tin, bảo mật, chat với quản trị viên |

Mobile tương ứng: `customer/(tabs)/home|missions|services|notifications|account`, `mission/create`, `mission/[id]`, `projects/*`, `orders/*` (có `tracking`), `billing`, `invoices/[id]`, `marketplace/[slug]`, `marketplace/subscribe`, `providers/[slug]`, `weather`, `support`, `assistant`.

## Quyền
`MISSION_VIEW/CREATE/UPDATE/CANCEL`, `MISSION_MEDIA_VIEW/UPLOAD`, `MISSION_TIMELINE_VIEW`, `MEDIA_VIEW/DOWNLOAD`, `DASHBOARD_VIEW/UAV/STATION`, `UAV_VIEW`, `STATION_VIEW`. Chỉ thấy nhiệm vụ, dự án, đơn và hoá đơn **của chính mình** (không có `MISSION_VIEW_ALL`).

## Hành trình chuẩn

1. **Khám phá**: xem dịch vụ / đối tác công khai. Chỉ tin đăng `PUBLISHED` của đối tác `VERIFIED` mới hiện và mới đặt được.
2. **Đặt dịch vụ**: tạo dự án `/customer/projects` → chọn gói (`FLIGHT_SERVICE`, `WET_LEASE`, `DRY_LEASE`), số lượng, ghi chú, vị trí (phải nằm trong lãnh thổ Việt Nam) và thời gian. Hoặc tạo nhiệm vụ lẻ `/customer/missions/create` (loại `AREA_INSPECTION`, `AERIAL_RECORDING`, `DATA_COLLECTION`, `UAV_RENTAL`, `OTHER`).
3. **Chờ điều phối**: đơn vào `MissionStatus.PENDING_CONFIRMATION` + `ProviderOrderStatus.PENDING_DISPATCH`. Nền tảng (không phải khách) chọn đối tác. Hệ thống phát hành **hoá đơn ký quỹ** ngay khi đặt.
4. **Thanh toán ký quỹ**: `/customer/billing` → chuyển khoản theo VietQR / thông tin ngân hàng. Khi hoá đơn `PAID`, ký quỹ chuyển `HELD`. Nếu sàn bật `marketplace.require_escrow_before_start`, đối tác không thể bắt đầu bay khi chưa trả (`ESCROW_FUNDING_REQUIRED`).
5. **Theo dõi**: đối tác chấp nhận → `CONFIRMED`/`READY` → `IN_PROGRESS` → `COMPLETED`; xem timeline, media, tracking trên mobile.
6. **Nghiệm thu**: chỉ khi `COMPLETED` (`MISSION_REVIEW_REQUIRES_COMPLETED`). Chấp nhận kết quả → ký quỹ `RELEASED` cho đối tác. Sau khi đã giải ngân thì đánh giá bị khoá (`REVIEW_LOCKED`). Không nghiệm thu thì hệ thống tự giải ngân sau `marketplace.escrow_auto_release_days` ngày.
7. **Huỷ / thất bại**: huỷ khi chưa bay; nhiệm vụ huỷ hoặc thất bại → ký quỹ `REFUNDED` (tài chính hoàn tiền thủ công cho khách).
8. **Đơn không ai nhận**: quá giờ bắt đầu `marketplace.stale_order_cancel_hours` giờ mà chưa đối tác nào chấp nhận → hệ thống tự huỷ và báo khách.

## Điều khách hàng phải cảm thấy
- Luôn biết **đơn đang ở bước nào, ai đang giữ việc, tiền đang ở đâu** (chưa trả / đang giữ / đã giải ngân / đã hoàn).
- Mọi thông báo bấm vào phải mở đúng nhiệm vụ / đơn / hoá đơn liên quan.
- Thông báo lỗi bằng tiếng Việt dễ hiểu, không lộ mã kỹ thuật thô.

## Ranh giới (khách hàng KHÔNG được)
- Thấy dữ liệu khách hàng khác, giấy tờ KYC hay số tài khoản của đối tác, phí nền tảng nội bộ.
- Chọn hay đổi phi công / UAV, tự đổi trạng thái sang `IN_PROGRESS`/`COMPLETED`.
- Vào `/operations/*` hay `/admin/*` (phải bị chuyển hướng hoặc 403).

## Muốn trở thành đối tác
Khách hàng nào cũng có thể mở Provider Studio tại `/customer/provider/onboarding` → xem `uav-persona-provider`.

## Checklist QA theo vai khách hàng
- [ ] Đăng ký → đăng nhập → về đúng `/customer/dashboard`; gõ URL admin/operations bị chặn.
- [ ] Đặt dự án từ tin đăng đã duyệt; tin của đối tác chưa xác minh không đặt được.
- [ ] Vị trí ngoài Việt Nam bị từ chối với thông báo rõ.
- [ ] Hoá đơn ký quỹ xuất hiện, thanh toán xong trạng thái chuyển đúng.
- [ ] Nghiệm thu chỉ mở khi `COMPLETED`; sau giải ngân không sửa được đánh giá.
- [ ] API với ID nhiệm vụ của người khác trả 403/404, không lộ dữ liệu.
- [ ] Web và mobile cho cùng kết quả trên cùng tài khoản.
