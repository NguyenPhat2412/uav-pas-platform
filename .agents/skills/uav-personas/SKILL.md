---
name: uav-personas
description: >-
  Bản đồ người dùng thật của UAV PAS (khách hàng, đối tác đội bay, chỉ huy, kỹ sư vận hành, quản trị sàn,
  quản trị hệ thống) theo 3 cổng customer / operations / admin và app mobile. Dùng khi cần biết một tính năng,
  bug hay màn hình thuộc về ai, nên đứng ở góc nhìn persona nào, hoặc chọn đúng skill uav-persona-* để
  viết spec, tiêu chí nghiệm thu, kịch bản QA hay nội dung giao diện.
---

# Bản đồ Persona UAV PAS

UAV PAS là **sàn 3P cho dịch vụ UAV**: khách hàng đặt dịch vụ bay, đối tác (đội bay) cung cấp, nền tảng đứng giữa để điều phối, giữ tiền ký quỹ (Escrow) và kiểm duyệt. Mỗi persona bên dưới có một skill riêng mô tả họ là ai, vào đâu, được làm gì và hành trình chuẩn.

## Cách chọn skill

| Persona | Vai trò hệ thống (`UserRole`) | Cổng chính | Skill |
|---|---|---|---|
| Khách hàng (người thuê bay, doanh nghiệp đặt dịch vụ) | `ROLE_PILOT` (mặc định khi tự đăng ký) | customer `:3100` + mobile `customer/*` | `uav-persona-customer` |
| Đối tác / Chủ đội bay (cá nhân `INDIVIDUAL` hoặc doanh nghiệp `COMPANY`) | `ROLE_PILOT` + có `ProviderProfile` | customer `/customer/provider/*` (Provider Studio), operations `/operations/provider/*`, mobile `customer/provider/*` | `uav-persona-provider` |
| Chỉ huy vận hành (điều phối nhiệm vụ, tài sản) | `ROLE_COMMANDER` | operations `:3200` | `uav-persona-ops-commander` |
| Kỹ sư vận hành / phi công hiện trường (kể cả phi công thuộc đội bay đối tác) | `ROLE_OPERATOR` | operations `:3200` + mobile `operations/*` | `uav-persona-ops-operator` |
| Quản trị sàn & tài chính (KYC, tin đăng, điều phối đơn, ký quỹ, chi trả, gói cước) | `ROLE_ADMIN` | admin `:3300` nhóm *overview / commerce* | `uav-persona-admin-marketplace` |
| Quản trị hệ thống (người dùng, phân quyền, bảo mật, hạ tầng, nội dung, hỗ trợ) | `ROLE_ADMIN` | admin `:3300` các nhóm còn lại | `uav-persona-admin-platform` |

## Ai vào được cổng nào (nguồn: `*/src/utils/portal.ts`)

```text
admin       ← ROLE_ADMIN
operations  ← ROLE_ADMIN, ROLE_COMMANDER, ROLE_OPERATOR
customer    ← mọi vai trò (ROLE_PILOT là mặc định khi tự đăng ký)
```

Sau đăng nhập, `portalForRole` đưa ADMIN về `/admin/dashboard`, COMMANDER/OPERATOR về `/operations`, còn lại về `/customer/dashboard`. Ẩn menu chỉ là UX — **backend luôn là nơi chặn quyền cuối cùng**, mọi kịch bản phải kiểm tra cả 403.

## Quyền theo vai trò (role template mặc định)

- `ROLE_PILOT` (khách hàng): `MISSION_VIEW/CREATE/UPDATE/CANCEL`, `MISSION_MEDIA_VIEW/UPLOAD`, `MISSION_TIMELINE_VIEW`, `MEDIA_VIEW/DOWNLOAD`, `DASHBOARD_VIEW/UAV/STATION`, `UAV_VIEW`, `STATION_VIEW`. Chỉ thấy dữ liệu **của chính mình**.
- `ROLE_OPERATOR`: thực thi nhiệm vụ được giao (`MISSION_START/COMPLETE/STATUS_UPDATE`, media nhiệm vụ), kho (`INVENTORY_*`), `SUPPORT_MANAGE`; **không** có `MISSION_VIEW_ALL`, không điều phối.
- `ROLE_COMMANDER`: `MISSION_VIEW_ALL`, xác nhận/từ chối/huỷ, gán trạm/UAV/kỹ sư, giữ thiết bị, UAV & bảo trì, `AUDIT_VIEW`, `MARKETPLACE_MODERATE`, `SUPPORT_MANAGE`, `USER_VIEW`.
- `ROLE_ADMIN`: toàn bộ, gồm `USER_*`, `USER_PERMISSION_MANAGE`, `USER_MANAGE`, `PAYOUT_MANAGE`.

Quyền có thể bị ghi đè theo từng người dùng ở `/admin/access-control`, nên khi viết test hãy dựa vào **permission code**, không dựa vào tên vai trò.

## Dòng chảy chính giữa các persona

```text
Khách hàng  ── đặt dịch vụ / dự án ──▶ Đơn PENDING_DISPATCH ──▶ Quản trị sàn điều phối
                                                                 │ (thủ công / tự động / mở RFQ)
Đối tác  ◀── PENDING_PROVIDER ───────────────────────────────────┘
   │ chấp nhận + chọn phi công (ACCEPTED) / từ chối (DECLINED → quay lại hàng chờ)
   ▼
Khách hàng thanh toán hoá đơn ký quỹ → Escrow HELD
   ▼
Phi công thực hiện (IN_PROGRESS → COMPLETED) → Khách nghiệm thu
   ▼
Escrow RELEASED vào ví đối tác (hoặc tự giải ngân sau N ngày) → Đối tác yêu cầu rút → Quản trị chi trả (UNC)
```

Đối tác muốn bán phải qua **KYC**: nộp hồ sơ → Quản trị sàn thẩm định từng giấy tờ → `VERIFIED` thì tin đăng mới được `PUBLISHED`.

## Tài khoản demo khi chạy local

`demo_customer` (khách hàng), `demo_fleet` (chủ đội bay đã xác minh), `demo_pilot` (`ROLE_OPERATOR`, phi công đội bay), `demo_pilot2` (`ROLE_PILOT`, phi công đội bay), `demo_admin`. Mật khẩu lấy từ biến môi trường `APP_DEV_SEED_PASSWORD` của backend — **không bao giờ in ra hay ghi vào tài liệu**. Không có seed sẵn cho `ROLE_COMMANDER`: tạo qua `/admin/users` khi cần.

## Nguồn sự thật khi persona mâu thuẫn với code

- Quy trình KYC: `docs/workflows/PROVIDER_VERIFICATION_DOCS_WORKFLOW.md`
- Nghiệp vụ tổng thể: `docs/business/BA_V4_UAV_PAS.md`
- Menu từng cổng: `*/src/config/sidebar-routes.ts`
- Trạng thái: `backend/src/main/java/com/uav/platform/enums/` (`MissionStatus`, `ProviderOrderStatus`, `EscrowStatus`, `ProviderVerificationStatus`, `ListingModerationStatus`, `PayoutStatus`)

Khi code khác skill, tin code và ghi chú lại để cập nhật skill.
