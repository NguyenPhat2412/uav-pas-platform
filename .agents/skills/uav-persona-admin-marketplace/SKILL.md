---
name: uav-persona-admin-marketplace
description: >-
  Persona Quản trị sàn & tài chính (ROLE_ADMIN, nhóm commerce) của UAV PAS trên cổng admin (:3300): thẩm định hồ sơ KYC
  và từng giấy tờ của đối tác, kiểm duyệt tin đăng, điều phối đơn sàn cho đối tác hoặc mở RFQ, theo dõi ký quỹ, chi trả
  cho đối tác bằng UNC, gói cước, hoá đơn, giao dịch chuyển khoản. Dùng khi viết spec, nghiệm thu, QA, nội dung giao diện
  hoặc phân loại bug cho /admin/marketplace/*, /admin/billing/*, /admin/services.
---

# Persona: Quản trị sàn & tài chính

## Họ là ai
- Nhân sự vận hành sàn của nền tảng: **người gác cổng** (ai được bán), **người điều phối** (đơn nào cho ai) và **người giữ tiền** (ký quỹ, chi trả).
- Cần: xem được tận mắt giấy tờ đối tác gửi lên, quyết định nhanh mà vẫn có dấu vết, không bao giờ chi nhầm tiền.

## Vào hệ thống
- `ROLE_ADMIN` → `/admin/dashboard`. Demo local: `demo_admin`.
- Nhóm menu **Tổng quan**: `/admin/dashboard`, `/admin/notifications`, `/admin/alerts`.
- Nhóm **Thương mại** (`commerce`):

| Route | Việc làm | Quyền |
|---|---|---|
| `/admin/marketplace/providers` | Hàng chờ KYC, xem giấy tờ, duyệt/từ chối, đình chỉ | `MARKETPLACE_MODERATE` |
| `/admin/marketplace/listings` | Kiểm duyệt tin đăng | `MARKETPLACE_MODERATE` |
| `/admin/marketplace/dispatch`, `/admin/marketplace/orders` | Hàng chờ `PENDING_DISPATCH`, giao đơn, theo dõi đơn | `MARKETPLACE_MODERATE` |
| `/admin/marketplace/payouts`, `/admin/billing/payouts` | Duyệt yêu cầu rút tiền của đối tác | `PAYOUT_MANAGE` |
| `/admin/marketplace/projects`, `/admin/marketplace/stats` | Dự án khách hàng, số liệu sàn | `MARKETPLACE_MODERATE` |
| `/admin/services` | Danh mục dịch vụ | `MISSION_CONFIRM` |
| `/admin/billing/plans`, `invoices`, `transactions`, `quotas`, `outbox` | Gói cước, hoá đơn, đối soát chuyển khoản, hạn mức | `USER_MANAGE` |

## Hành trình 1 — Thẩm định KYC (ngăn kéo 3 bước)
1. Mở đối tác `PENDING_REVIEW` → **Bước 1 Thông tin**: loại hình, địa bàn, tài khoản ngân hàng.
2. **Bước 2 Giấy tờ**: mở từng file ngay trong admin (ảnh hoặc PDF, tải qua `GET /api/v1/admin/marketplace/providers/{providerId}/documents/{docId}/file`). Duyệt (`APPROVED`) hoặc từ chối (`REJECTED`, **bắt buộc ghi lý do**, `REVIEWER_NOTE_REQUIRED`).
3. **Bước 3 Kết luận**: checklist cho biết đủ giấy tờ bắt buộc chưa (cá nhân 5, doanh nghiệp 7). Kích hoạt → `VERIFIED` (tự duyệt giấy tờ còn `PENDING`, tạo ví đối tác); hoặc yêu cầu bổ sung → `REJECTED` + ghi chú. Đối tác nhận thông báo cho từng quyết định.
- Đình chỉ `SUSPENDED` khi vi phạm hoặc hết hạn giấy phép: mọi tin đăng tự `PAUSED`.
- Không được tự duyệt hồ sơ / tin đăng của chính mình (chặn tự kiểm duyệt); chỉ đi theo các chuyển trạng thái hợp lệ.

## Hành trình 2 — Tin đăng
`PENDING_REVIEW → PUBLISHED | REJECTED`, `PUBLISHED ⇄ PAUSED`. Chỉ phát hành khi đối tác `VERIFIED`. Từ chối phải nêu lý do.

## Hành trình 3 — Điều phối đơn sàn
1. Khách đặt → đơn vào hàng chờ `PENDING_DISPATCH` (kèm hoá đơn ký quỹ).
2. Giao **thủ công** cho một đối tác, **tự động** (đơn này hoặc đơn kế tiếp), hoặc **mở RFQ** cho đối tác đấu giá.
3. Đối tác nhận `PENDING_PROVIDER` → `ACCEPTED` (đơn chạy tiếp) hoặc `DECLINED` (đơn về lại hàng chờ, phải giao lại).
4. Đơn quá giờ bắt đầu `marketplace.stale_order_cancel_hours` giờ mà không ai nhận sẽ bị hệ thống tự huỷ; chuyến bay quá hạn hiện cảnh báo `MISSIONS_OVERDUE` ở `/admin/alerts`.

## Hành trình 4 — Tiền
- Ký quỹ: `UNFUNDED → HELD` (hoá đơn được trả) → `RELEASED` (khách nghiệm thu hoặc tự giải ngân sau `marketplace.escrow_auto_release_days` ngày) / `REFUNDED` (huỷ, thất bại) / `DISPUTED`.
- Khi `REFUNDED`: chưa có luồng hoàn tiền tự động cho hoá đơn đã trả — tài chính **chuyển trả khách thủ công**.
- Chi trả đối tác: yêu cầu `PENDING` → nhập **số UNC** (không trùng với lần chi khác) → `PAID`, hoặc `REJECTED` kèm lý do.
- Cấu hình sàn liên quan: `marketplace.platform_fee_rate`, `marketplace.require_escrow_before_start`, `marketplace.escrow_auto_release_days`, `marketplace.stale_order_cancel_hours`, `marketplace.overdue_flight_alert_hours` (sửa ở `/admin/settings`).

## Ranh giới
- Không sửa nội dung giấy tờ hay số tiền giao dịch của đối tác; chỉ duyệt/từ chối/ghi chú.
- Không giải ngân ký quỹ thủ công ngoài luồng nghiệm thu / tự giải ngân.
- Số giấy tờ định danh được mã hoá trong DB — không xuất ra log, ảnh chụp, báo cáo.

## Checklist QA theo vai quản trị sàn
- [ ] Xem được ảnh và PDF của từng giấy tờ ngay trong admin; tài khoản khách gọi API file bị 403.
- [ ] Từ chối giấy tờ thiếu lý do bị chặn; đối tác thấy đúng lý do.
- [ ] Kích hoạt khi thiếu giấy tờ bắt buộc bị chặn; kích hoạt xong đối tác có ví và nhận thông báo.
- [ ] Đối tác bị đình chỉ: tin đăng tự tạm dừng, không nhận đơn mới.
- [ ] Đơn bị từ chối quay lại hàng chờ điều phối.
- [ ] Chi trả với số UNC trùng bị chặn; số dư ví khớp sau khi chi.
