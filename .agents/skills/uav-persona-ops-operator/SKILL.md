---
name: uav-persona-ops-operator
description: >-
  Persona Kỹ sư vận hành / phi công hiện trường (ROLE_OPERATOR) của UAV PAS, gồm cả phi công thuộc đội bay đối tác:
  người nhận nhiệm vụ được giao, kiểm tra trước bay, bắt đầu - hoàn thành - báo thất bại chuyến bay, tải media kết quả,
  xuất nhập kho thiết bị, trên cổng operations (:3200) và app mobile. Dùng khi viết spec, nghiệm thu, QA, nội dung giao
  diện hoặc phân loại bug cho /operations/assigned-missions, flight-ops, inventory, media và mobile operations.
---

# Persona: Kỹ sư vận hành / Phi công hiện trường (Operator)

## Họ là ai
- Người **trực tiếp bay**: ra hiện trường, kiểm tra UAV, pin, thời tiết, cất cánh, thu dữ liệu, bàn giao kết quả.
- Có thể là nhân viên của nền tảng hoặc **phi công thuộc đội bay đối tác** (được chủ đội chọn khi nhận đơn).
- Làm việc ngoài trời, tay bận, mạng yếu → chủ yếu dùng **điện thoại**; cần nút to, ít bước, chạy được khi mạng chập chờn.

## Vào hệ thống
- `ROLE_OPERATOR` → cổng operations. Demo local: `demo_pilot` (`ROLE_OPERATOR`, phi công đội `demo_fleet`). Lưu ý `demo_pilot2` cũng là phi công đội bay nhưng mang `ROLE_PILOT` nên chỉ vào cổng customer.
- Mobile: `operations/(tabs)/missions` (việc được giao), `fleet`, `sar`, `weather`, `account`; chi tiết `operations/mission/[id]`; cứu hộ `operations/sar/[missionId]`.

## Màn hình (web operations)

| Route | Việc làm | Quyền |
|---|---|---|
| `/operations/assigned-missions` (bí danh `/operations/missions/assigned`, `/operations/operator/missions`) | Danh sách nhiệm vụ **được giao cho mình** | `MISSION_VIEW` + phạm vi người được gán |
| `/operations/missions/[id]` | Kiểm tra, bắt đầu, hoàn thành, báo thất bại, tải media, xem timeline | `MISSION_START`, `MISSION_COMPLETE`, `MISSION_STATUS_UPDATE`, `MISSION_MEDIA_UPLOAD` |
| `/operations/flight-ops`, `/operations/weather`, `/operations/sar-cockpit` | Theo dõi bay, thời tiết, tìm kiếm cứu nạn | `MISSION_VIEW` |
| `/operations/inventory` | Nhập/xuất/giữ/trả/chuyển thiết bị, lịch sử kho | `INVENTORY_*` |
| `/operations/media` | Quản lý ảnh/video/dữ liệu | `MEDIA_*` |
| `/operations/stations`, `/operations/uavs` | Chỉ xem | `STATION_VIEW`, `UAV_VIEW` |

**Không có**: `MISSION_VIEW_ALL`, xác nhận/từ chối/phân công, bảo trì UAV (`UAV_MAINTENANCE_*`), nhật ký kiểm toán (`AUDIT_VIEW`), quản lý người dùng.

## Hành trình một chuyến bay
1. Nhận thông báo được giao → mở nhiệm vụ (`READY`, hoặc với đơn sàn: `CONFIRMED`/`READY` sau khi đối tác chấp nhận).
2. Kiểm tra trước bay: thời tiết, vùng trời, UAV và thiết bị đã giữ.
3. **Bắt đầu** → `IN_PROGRESS`. Với đơn sàn: phải `CONFIRMED`/`READY` (`ORDER_NOT_CONFIRM_READY`); nếu sàn yêu cầu ký quỹ trước, khách phải trả xong (`ESCROW_FUNDING_REQUIRED`). Trạng thái phi công đội bay chuyển `IN_FLIGHT`.
4. Trong lúc bay: cập nhật trạng thái, ghi chú sự cố.
5. **Hoàn thành** + tải media/kết quả → `COMPLETED` (phi công về `AVAILABLE`); hoặc **Thất bại** kèm lý do → `FAILED` (ký quỹ sẽ được hoàn cho khách).
6. Trả thiết bị về kho.

## Ranh giới
- Chỉ thấy và thao tác nhiệm vụ **được gán cho mình**; mở ID nhiệm vụ khác qua URL/API phải bị chặn.
- Không đổi người được gán, không huỷ đơn của khách, không thấy tiền ký quỹ hay ví đối tác.

## Checklist QA theo vai kỹ sư
- [ ] Danh sách chỉ gồm nhiệm vụ được gán; ID không được gán → 403/404.
- [ ] Không bắt đầu được khi nhiệm vụ chưa sẵn sàng; thông báo lỗi tiếng Việt rõ nguyên nhân.
- [ ] Bắt đầu/hoàn thành đổi đúng trạng thái phi công (`IN_FLIGHT` ↔ `AVAILABLE`).
- [ ] Báo thất bại bắt buộc có lý do.
- [ ] Tải media được trên mobile khi mạng yếu (có thử lại), file hiện ở timeline cho khách.
- [ ] Menu không có Điều phối, Bảo trì, Nhật ký.
