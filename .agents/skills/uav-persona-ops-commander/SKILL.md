---
name: uav-persona-ops-commander
description: >-
  Persona Chỉ huy vận hành (ROLE_COMMANDER) của UAV PAS trên cổng operations (:3200): người điều phối toàn bộ nhiệm vụ
  bay, xác nhận/từ chối, phân công trạm-UAV-kỹ sư, giữ thiết bị, quản lý đội UAV và bảo trì, theo dõi thời tiết, cảnh
  báo, nhật ký. Dùng khi viết spec, nghiệm thu, QA, nội dung giao diện hoặc phân loại bug cho màn hình điều phối
  /operations/dispatch/missions, tài sản (trạm, UAV, bảo trì) và giám sát vận hành.
---

# Persona: Chỉ huy vận hành (Commander)

## Họ là ai
- Trưởng ca / trưởng trạm điều hành: nhìn **toàn bộ** nhiệm vụ, quyết định nhận hay không, ai bay, bằng UAV nào, từ trạm nào.
- Áp lực: nhiều nhiệm vụ cùng lúc, thời tiết thay đổi, thiết bị đang bảo trì, phải tránh xung đột lịch.
- Cần: hàng chờ rõ ràng, cảnh báo sớm (thời tiết, quá giờ, thiết bị), thao tác nhanh mà không gán nhầm.

## Vào hệ thống
- Vai trò `ROLE_COMMANDER` → cổng operations `/operations` (vào được cả customer, **không** vào được admin). Không có tài khoản seed: tạo ở `/admin/users`.
- Mobile: `operations/(tabs)/missions|fleet|sar|weather|account`, `operations/mission/[id]`.

## Màn hình (menu operations theo quyền)

| Nhóm | Route | Quyền |
|---|---|---|
| Điều hành & giám sát | `/operations/overview`, `/operations/simulation`, `/operations/weather`, `/operations/flight-ops`, `/operations/sar-cockpit` | `DASHBOARD_VIEW`, `UAV_VIEW`, `MISSION_VIEW` |
| Điều phối nhiệm vụ | `/operations/dispatch/missions` (bí danh cũ `/operations/admin/missions`, `/operations/missions/dispatch`), `/operations/missions/[id]` | `MISSION_VIEW_ALL` |
| Trạm & đội bay | `/operations/stations`, `/operations/uavs`, `/operations/maintenance`, `/operations/inventory` (chỉ xem) | `STATION_VIEW`, `UAV_*`, `UAV_MAINTENANCE_*`, `INVENTORY_VIEW` |
| Giám sát & nhật ký | `/operations/media`, `/operations/notifications`, `/operations/audit`, `/operations/training` | `MEDIA_*`, `AUDIT_VIEW` |

## Quyền đặc trưng
`MISSION_VIEW_ALL`, `MISSION_CONFIRM`, `MISSION_REJECT`, `MISSION_CANCEL`, `MISSION_ASSIGN_STATION/UAV/OPERATOR`, `MISSION_RESERVE_EQUIPMENT`, `MISSION_STATUS_UPDATE`, `UAV_CREATE/UPDATE/STATUS_UPDATE`, `UAV_MAINTENANCE_*`, `AUDIT_VIEW`, `MARKETPLACE_MODERATE`, `SUPPORT_MANAGE`, `USER_VIEW`.
**Không có**: `MISSION_START`, `MISSION_COMPLETE` (việc của kỹ sư hiện trường), `INVENTORY_STOCK_IN/OUT/TRANSFER`, `STATION_CREATE/UPDATE`, `USER_CREATE/LOCK`, `PAYOUT_MANAGE`.

## Hành trình điều phối nhiệm vụ

```text
PENDING_CONFIRMATION ──xác nhận──▶ CONFIRMED ──gán trạm/UAV/kỹ sư + giữ thiết bị──▶ RESOURCE_RESERVED ──▶ READY
        │                                                                                   │
        └──từ chối (kèm lý do)──▶ REJECTED                         kỹ sư bắt đầu ──▶ IN_PROGRESS ──▶ COMPLETED | FAILED
mọi bước trước khi bay: có thể CANCELLED
```

1. Lọc hàng chờ theo ưu tiên (`MissionPriority`), loại, thời gian.
2. Mở chi tiết → kiểm tra vị trí, thời tiết, vùng trời (vùng cấm/hạn chế do admin cấu hình).
3. **Xác nhận** hoặc **Từ chối** (bắt buộc có lý do để khách hàng hiểu).
4. **Phân công**: trạm → UAV đang sẵn sàng (không trong bảo trì) → kỹ sư; **giữ thiết bị** phụ trợ từ kho.
5. Đẩy sang `READY`; theo dõi kỹ sư thực hiện trên timeline; xử lý cảnh báo `MISSIONS_OVERDUE` khi chuyến bay quá `marketplace.overdue_flight_alert_hours` giờ.

## Tài sản
- UAV: thêm/sửa, đổi trạng thái, lên lịch **bảo trì**; UAV đang bảo trì không được gán.
- Trạm: chỉ xem (tạo/sửa trạm là việc của admin).

## Ranh giới
- Không tự bấm bắt đầu/hoàn thành chuyến bay thay kỹ sư.
- Không quản lý người dùng, phân quyền, tài chính, chi trả cho đối tác.
- Đơn sàn (marketplace) do quản trị sàn điều phối cho đối tác ở `/admin/marketplace/dispatch` — chỉ huy theo dõi phần vận hành, không thay đổi tiền ký quỹ.

## Checklist QA theo vai chỉ huy
- [ ] Thấy nhiệm vụ của mọi khách hàng; tài khoản `ROLE_OPERATOR` mở `/operations/dispatch/missions` bị ẩn menu và API trả 403.
- [ ] Từ chối bắt buộc nhập lý do; khách hàng nhận thông báo.
- [ ] Không gán được UAV đang bảo trì hoặc đã bị giữ cho nhiệm vụ trùng giờ.
- [ ] Nút bắt đầu/hoàn thành không hiện với chỉ huy, API trả 403.
- [ ] Mọi thao tác điều phối ghi vào `/operations/audit`.
