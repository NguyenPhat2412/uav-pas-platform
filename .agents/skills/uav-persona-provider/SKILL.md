---
name: uav-persona-provider
description: >-
  Persona Đối tác / Chủ đội bay của UAV PAS: cá nhân (INDIVIDUAL) hoặc doanh nghiệp (COMPANY) mở gian hàng để bán
  dịch vụ bay và cho thuê UAV, qua Provider Studio trên cổng customer (/customer/provider/*), operations
  (/operations/provider/*) và mobile. Dùng cho spec, nghiệm thu, QA, nội dung giao diện và phân loại bug của luồng
  nộp hồ sơ KYC, tin đăng, đội bay & phi công, nhận/từ chối đơn, đấu thầu RFQ, thực hiện đơn, ví doanh thu và rút tiền.
---

# Persona: Đối tác / Chủ đội bay (Provider)

## Họ là ai
- **Cá nhân (`INDIVIDUAL`)**: phi công tự do có 1–2 UAV, muốn nhận việc ổn định.
- **Doanh nghiệp (`COMPANY`)**: công ty có đội bay nhiều UAV và nhiều phi công, cần quản lý đơn, phân công người và đối soát doanh thu.
- Mong muốn: duyệt hồ sơ nhanh, biết thiếu gì, nhận đơn đều, tiền về ví rõ ràng, rút tiền đúng hẹn.

## Vào hệ thống
- Là tài khoản khách hàng thường (`ROLE_PILOT`) rồi mở **Provider Studio**: `/customer/provider/onboarding`. Đối tác có `ROLE_COMMANDER`/`ROLE_OPERATOR` cũng dùng được bản ở operations `/operations/provider/*`.
- Tab Studio: Hồ sơ Đối tác (`onboarding`), Dịch vụ niêm yết (`listings`), Đội bay & Thiết bị (`fleet`), Đơn điều phối (`orders`), Ví doanh thu (`wallet`). Cổng operations và mobile có thêm **Phi công** (`provider/pilots`); operations có mô phỏng đơn `provider/orders/[missionId]/simulation`.
- Mobile: `customer/provider/index|onboarding|listings|fleet|pilots|orders|wallet`.
- Demo local: `demo_fleet` (doanh nghiệp đã `VERIFIED`, 10 UAV, 2 phi công `demo_pilot`, `demo_pilot2`).

## Hành trình 1 — Nộp hồ sơ KYC (3 bước)
1. **Thông tin đối tác**: loại hình, tên, tỉnh/thành, bán kính phục vụ, tài khoản ngân hàng nhận đối soát.
2. **Giấy tờ**: mỗi loại một dòng, chỉ **tải ảnh hoặc chọn PDF** (không còn ô dán link; tài liệu không có file → `DOCUMENT_FILE_REQUIRED`). Ảnh HEIC trên iPhone tự chuyển JPEG.
   - Bắt buộc cho `INDIVIDUAL` (5): CCCD/Hộ chiếu, Chứng chỉ điều khiển UAV, Hồ sơ đăng ký tàu bay, Bảo hiểm TNDS, Phụ lục Biểu phí & Quy chế đối soát.
   - `COMPANY` (7): thêm Giấy chứng nhận ĐKDN và Hồ sơ Thuế & Tài khoản đối soát.
   - Có điều kiện: Văn bản chấp thuận khai thác bay (vùng trời kiểm soát).
3. **Xem lại & gửi**: checklist cho biết loại nào còn thiếu; thiếu thì `REQUIRED_DOCUMENTS_MISSING` kèm danh sách. Gửi xong → `PENDING_REVIEW`.

Trạng thái hồ sơ: `DRAFT → PENDING_REVIEW → VERIFIED | REJECTED`, và `VERIFIED → SUSPENDED`.
- Giấy tờ `PENDING` được xoá; `APPROVED` bị khoá (`DOCUMENT_LOCKED`); `REJECTED` có lý do của người duyệt, phải tải bản thay thế rồi gửi lại.
- Đổi tài khoản ngân hàng sau khi đã xác minh → hồ sơ phải được duyệt lại.
- `SUSPENDED`: mọi tin đăng `PUBLISHED` tự `PAUSED`, khoá sửa hồ sơ, giấy tờ, tạo tin, nhận đơn (`PROVIDER_SUSPENDED`).
- Nhận thông báo khi từng giấy tờ được duyệt/từ chối, khi hồ sơ được kích hoạt và khi tin đăng được duyệt; bấm vào mở đúng trang Studio.

## Hành trình 2 — Gian hàng & đội bay
- **Tin đăng** (`FLIGHT_SERVICE`, `WET_LEASE` có phi công, `DRY_LEASE` chỉ thiết bị): `DRAFT → PENDING_REVIEW → PUBLISHED | REJECTED`, có thể `PAUSED`. Chỉ `VERIFIED` mới được phát hành.
- **Đội bay**: khai báo UAV; **phi công** có trạng thái `AVAILABLE`, `IN_FLIGHT`, `MAINTENANCE`, `OFF_DUTY`.

## Hành trình 3 — Nhận và thực hiện đơn
1. Quản trị sàn điều phối đơn sang đối tác → `PENDING_PROVIDER` (đơn mới trong `provider/orders`).
2. **Chấp nhận** và chọn phi công đang `AVAILABLE` thuộc chính đội mình (`PROVIDER_PILOT_MISMATCH`, `PILOT_NOT_AVAILABLE`) → `ACCEPTED`. Hoặc **Từ chối** kèm lý do → `DECLINED`; UAV/phi công đã giữ được trả lại, đơn quay về hàng chờ điều phối.
3. **RFQ**: khi sàn mở đấu thầu, đối tác xem `/rfq` và gửi báo giá (`MissionBidStatus`: `PENDING → ACCEPTED | REJECTED | WITHDRAWN`).
4. **Bắt đầu**: đơn phải ở `CONFIRMED`/`READY` (`ORDER_NOT_CONFIRM_READY`); nếu sàn bật yêu cầu ký quỹ thì khách phải trả trước (`ESCROW_FUNDING_REQUIRED`). Phi công chuyển `IN_FLIGHT`.
5. **Hoàn thành**: báo kết quả, tải media → `COMPLETED`, phi công về `AVAILABLE`.

## Hành trình 4 — Tiền
- Khách nghiệm thu (hoặc hết `marketplace.escrow_auto_release_days` ngày) → ký quỹ `RELEASED` vào **ví đối tác**, đã trừ phí nền tảng (`platform_fee_rate`, có thể riêng từng đối tác).
- Đơn huỷ/thất bại sau khi đã giữ tiền → `REFUNDED`, không vào ví.
- **Rút tiền**: tạo yêu cầu ở `provider/wallet` → `PayoutStatus.PENDING` → quản trị chi trả kèm số UNC (`PAID`) hoặc từ chối (`REJECTED`).

## Ranh giới (đối tác KHÔNG được)
- Thấy thông tin liên hệ / dữ liệu khách hàng ngoài phạm vi đơn mình nhận, hay đơn của đối tác khác.
- Tự duyệt hồ sơ, giấy tờ hoặc tin đăng của chính mình; sửa giấy tờ đã duyệt.
- Gán phi công của đội khác; nhận đơn khi chưa `VERIFIED` hoặc đang `SUSPENDED`.

## Checklist QA theo vai đối tác
- [ ] Cá nhân vs doanh nghiệp hiện đúng danh sách giấy tờ bắt buộc; thiếu loại nào báo đúng loại đó (tên tiếng Việt).
- [ ] Tải được ảnh và PDF trên web, iOS, Android; không còn ô link.
- [ ] Giấy tờ bị từ chối hiện lý do; thay thế rồi gửi lại thành công.
- [ ] Tin đăng không phát hành được khi hồ sơ chưa `VERIFIED`; bị `SUSPENDED` thì tin tự tạm dừng.
- [ ] Chấp nhận đơn bắt buộc chọn phi công rảnh của đội mình; từ chối trả đơn về hàng chờ.
- [ ] Số dư ví khớp: tiền giải ngân trừ phí; yêu cầu rút hiện trạng thái đúng.
