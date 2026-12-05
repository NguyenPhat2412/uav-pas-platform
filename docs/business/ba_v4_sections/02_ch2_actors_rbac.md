# CHƯƠNG 2. HỆ SINH THÁI TÁC NHÂN, VAI TRÒ VÀ MA TRẬN PHÂN QUYỀN (RBAC)

## 2.1 Phân loại tác nhân (Actors) trong hệ sinh thái UAV PAS

Hệ thống UAV PAS phục vụ **5 nhóm tác nhân chính** tương tác xuyên suốt 4 nền tảng giao diện (`customer`, `operations`, `admin`, `mobile`) và kênh tích hợp thiết bị/hệ thống ngoài:

| Mã tác nhân | Nhóm tác nhân | Vai trò cụ thể | Nền tảng truy cập | Mục tiêu nghiệp vụ chính |
|---|---|---|---|---|
| `ACT-01` | **Khách truy cập & Khách hàng** | Khách vãng lai (`Guest`), Khách hàng cá nhân/doanh nghiệp (`Customer`) | Web Công khai, Cổng Khách hàng (`:3100`), Mobile | Tìm hiểu dịch vụ/bảng giá; tạo & theo dõi nhiệm vụ bay 1P; tìm kiếm dịch vụ trên Sàn 3P & gửi báo giá RFQ; thanh toán VietQR; tải tư liệu bàn giao; học an toàn bay; nhắn tin hỗ trợ. |
| `ACT-02` | **Nhà cung cấp dịch vụ bay (3P)** | Chủ đơn vị cung cấp (`Provider` — Cá nhân/Doanh nghiệp), Phi công NCC (`Provider Pilot`) | Cổng Khách hàng/NCC (`:3100/customer/provider/*`), Mobile | Nộp 8 nhóm hồ sơ pháp lý (KYC); quản lý đội UAV riêng & phi công; đăng tin dịch vụ (`FLIGHT_SERVICE`, `WET_LEASE`, `DRY_LEASE`); chào giá RFQ; nhận đơn, thực thi bay & rút tiền từ Ví Ký quỹ. |
| `ACT-03` | **Đội ngũ Vận hành Nội bộ (1P)** | Điều phối viên (`Dispatcher` / `ROLE_COMMANDER`), Phi công vận hành (`Pilot` / `ROLE_PILOT` / `ROLE_OPERATOR`), Kỹ thuật viên bảo trì (`Maintenance Tech`) | Cổng Vận hành (`:3200`), Mobile (vai trò Ops) | Thẩm định & xác nhận nhiệm vụ 1P; kiểm tra thời tiết & vùng cấm bay; phân công Trạm/UAV/Phi công & giữ chỗ kho; điều khiển bay trực tuyến/giả lập 3D; xử lý cứu hộ SAR AI; lập lịch bảo trì định kỳ & đóng phiếu sửa chữa. |
| `ACT-04` | **Quản trị viên Hệ thống** | Quản trị toàn quyền (`Super Admin` / `ROLE_ADMIN`), Quản trị thẩm định đối tác, Quản trị tài chính — đối soát | Cổng Quản trị (`:3300`), Mobile (vai trò Admin) | Quản trị tài khoản & 58 mã quyền RBAC; phê duyệt hồ sơ NCC, tin đăng 3P & giấy phép bay; vẽ vùng cấm bay & cấu hình nguồn thời tiết; quản lý gói cước & duyệt rút tiền; quản trị Google Drive Pool, 9 nhóm thông báo, Chat hỗ trợ, AI Router, Học viện, đa ngôn ngữ & Audit Log. |
| `ACT-05` | **Hệ thống & Thiết bị Ngoài** | Thiết bị biên Edge (`KV260` / `DeviceKey`), Thời tiết (`Open-Meteo` / `OWM` / `NOAA Kp`), Ngân hàng (`VietQR` / `IPN`), Kho tệp (`R2` / `Google Drive`), AI & Webhook | Kênh tích hợp API / Webhook / WebSocket | Truyền Telemetry thời gian thực & kết quả nhận diện AI biên; cung cấp dự báo thời tiết & chỉ số bão từ Kp; xác nhận giao dịch thanh toán tự động; lưu trữ tệp dung lượng lớn; đẩy thông báo thiết bị. |

## 2.2 Mô hình vai trò và nguyên tắc phân quyền 3 tầng

UAV PAS áp dụng mô hình kiểm soát truy cập đa tầng thay vì chỉ kiểm tra tên vai trò tĩnh, bảo đảm tính linh hoạt khi mở rộng quy mô doanh nghiệp:

1. **Tầng 1 — Vai trò nền tảng (`UserRole`) & Hồ sơ ngữ cảnh:** Gồm 4 vai trò cốt lõi trong hệ thống (`ROLE_PILOT`, `ROLE_COMMANDER`, `ROLE_OPERATOR`, `ROLE_ADMIN`) kết hợp hồ sơ mở rộng Khách hàng và Hồ sơ Nhà cung cấp (`ProviderProfile` với trạng thái xác minh `VERIFIED`).
2. **Tầng 2 — Mẫu Vai trò (`RoleTemplate`):** Nhóm tập hợp các mã quyền theo chức danh vận hành (ví dụ: *Điều phối viên trưởng*, *Phi công khảo sát*, *Kỹ thuật viên bảo trì*, *Chuyên viên thẩm định sàn 3P*, *Kế toán đối soát*, *Nhân viên CSKH*).
3. **Tầng 3 — Quyền chi tiết ghi đè theo tài khoản (`UserPermission`):** Cho phép cấp bổ sung (`GRANT`) hoặc thu hồi ngoại lệ (`REVOKE`) từng mã trong **58 mã quyền (`PermissionCode`)** cho từng người dùng cụ thể mà không làm ảnh hưởng người dùng khác cùng mẫu vai trò.

> **Quy tắc bất biến về cổng truy cập:** Tên cổng giao diện (`customer`, `operations`, `admin`, `mobile`) **không tự động cấp thêm quyền**. Mọi yêu cầu nghiệp vụ đều được lõi xử lý kiểm tra đồng thời: *(i) phiên xác thực hợp lệ*, *(ii) mã quyền `PermissionCode` tương ứng*, và *(iii) quyền sở hữu dữ liệu (Data Ownership)*.

## 2.3 Danh mục đầy đủ 58 mã quyền chi tiết (`PermissionCode`)

Toàn bộ 58 mã quyền hiện hành trong lõi hệ thống (đối chiếu trực tiếp `PermissionCode.java` tại mốc `commit 76a96828`):

| Nhóm miền quyền | Số lượng | Danh sách mã quyền (`PermissionCode`) | Phạm vi áp dụng nghiệp vụ |
|---|---:|---|---|
| **1. Quản lý Tài khoản & Quyền** | 7 | `USER_VIEW`, `USER_CREATE`, `USER_UPDATE`, `USER_LOCK`, `USER_UNLOCK`, `USER_PERMISSION_MANAGE`, `USER_MANAGE` | Xem, tạo, cập nhật, khóa/mở khóa người dùng và gán/thu hồi quyền chi tiết. |
| **2. Quản lý Trạm căn cứ** | 4 | `STATION_VIEW`, `STATION_CREATE`, `STATION_UPDATE`, `STATION_STATUS_UPDATE` | Tra cứu, khởi tạo, cập nhật thông tin và bật/tắt trạng thái hoạt động trạm UAV. |
| **3. Quản lý Đội bay & Bảo trì** | 7 | `UAV_VIEW`, `UAV_CREATE`, `UAV_UPDATE`, `UAV_STATUS_UPDATE`, `UAV_MAINTENANCE_VIEW`, `UAV_MAINTENANCE_CREATE`, `UAV_MAINTENANCE_UPDATE` | Quản lý danh mục UAV, đổi trạng thái khai thác, lập lịch bảo trì và cập nhật phiếu sửa chữa. |
| **4. Quản lý Kho thiết bị** | 9 | `INVENTORY_VIEW`, `INVENTORY_ITEM_CREATE`, `INVENTORY_ITEM_UPDATE`, `INVENTORY_STOCK_IN`, `INVENTORY_STOCK_OUT`, `INVENTORY_RESERVE`, `INVENTORY_RELEASE`, `INVENTORY_TRANSFER`, `INVENTORY_HISTORY_VIEW` | Danh mục pin/camera/KV260/cảm biến; nhập kho, xuất kho, giữ chỗ, hoàn trả, luân chuyển trạm và xem lịch sử biến động. |
| **5. Quản lý Tư liệu Media** | 4 | `MEDIA_VIEW`, `MEDIA_UPLOAD`, `MEDIA_DOWNLOAD`, `MEDIA_DELETE` | Xem danh mục, tải lên, tải xuống qua URL có thời hạn và xóa tệp tư liệu. |
| **6. Tổng quan Dashboard** | 6 | `DASHBOARD_VIEW`, `DASHBOARD_USER`, `DASHBOARD_UAV`, `DASHBOARD_STATION`, `DASHBOARD_INVENTORY`, `DASHBOARD_MISSION` | Xem bảng tổng hợp chỉ số điều hành theo từng nhóm dữ liệu phân tách. |
| **7. Nhiệm vụ bay 1P** | 17 | `MISSION_VIEW`, `MISSION_VIEW_ALL`, `MISSION_CREATE`, `MISSION_UPDATE`, `MISSION_CANCEL`, `MISSION_CONFIRM`, `MISSION_REJECT`, `MISSION_ASSIGN_STATION`, `MISSION_ASSIGN_UAV`, `MISSION_ASSIGN_OPERATOR`, `MISSION_START`, `MISSION_RESERVE_EQUIPMENT`, `MISSION_COMPLETE`, `MISSION_STATUS_UPDATE`, `MISSION_MEDIA_VIEW`, `MISSION_MEDIA_UPLOAD`, `MISSION_TIMELINE_VIEW` | Toàn bộ vòng đời từ tạo/hủy/xác nhận/từ chối, phân công tài nguyên, giữ chỗ kho, bắt đầu bay, tải kết quả bàn giao, hoàn thành đến xem timeline sự kiện. |
| **8. Kiểm toán, Hỗ trợ & Sàn 3P** | 4 | `AUDIT_VIEW`, `SUPPORT_MANAGE`, `MARKETPLACE_MODERATE`, `PAYOUT_MANAGE` | Tra cứu nhật ký kiểm toán, xử lý hội thoại hỗ trợ khách hàng, thẩm định hồ sơ/tin đăng Sàn 3P và phê duyệt lệnh rút tiền NCC. |
| **Tổng cộng** | **58** | **Đầy đủ 8 cụm phân quyền chi tiết** | **Phủ trọn quyền quản trị, điều phối, vận hành và thương mại.** |

## 2.4 Ma trận phân quyền RBAC theo 16 miền nghiệp vụ

*(Quy ước: **X** = Toàn quyền miền; **V** = Chỉ xem / tra cứu; **O** = Chỉ thao tác dữ liệu thuộc sở hữu / được phân công; **P** = Thao tác một phần theo bước quy trình; **—** = Không có quyền)*

| Mã | Miền nghiệp vụ | Khách vãng lai | Khách hàng | Nhà cung cấp 3P | Điều phối viên | Phi công / Kỹ thuật | Quản trị viên |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `M01` | Danh tính, Hồ sơ & Bảo mật 2FA | P *(Đăng ký/nhập)* | O | O | O | O | **X** |
| `M02` | Phân quyền RBAC & Mẫu vai trò | — | — | — | V | — | **X** |
| `M03` | Đội bay UAV, Trạm & Kho thiết bị | — | — | O *(Đội bay riêng)* | **X** | V / P *(Bảo trì)* | **X** |
| `M04` | Đặt lịch & Điều phối Nhiệm vụ 1P | — | O *(Tạo/Hủy/Xem)* | — | **X** *(Duyệt/Gán)* | O *(Bay/Nộp KQ)* | **X** |
| `M05` | Telemetry, Giả lập 3D & Edge | — | V *(Nhiệm vụ mình)* | O *(Đơn 3P mình)* | **X** | O *(Bay/Replay)* | **X** |
| `M06` | Cứu hộ SAR AI & Trợ lý AI | — | P *(Trợ lý AI)* | P *(Trợ lý AI)* | **X** *(SAR)* | O *(Thực thi SAR)* | **X** |
| `M07` | Không phận & Giấy phép bay | — | V / O *(Nộp phép)* | V / O *(Nộp phép)* | V / P | V | **X** *(Vẽ/Duyệt)* |
| `M08` | Thời tiết & An toàn tiền phi | — | V *(Gợi ý giờ đẹp)* | V *(Gợi ý giờ đẹp)* | **X** *(Đánh giá)* | V | **X** *(Cấu hình)* |
| `M09` | Bảo trì định kỳ, Sửa chữa & SOH | — | — | O *(Đội bay riêng)* | **X** | O *(Thực hiện)* | **X** |
| `M10` | Học viện Đào tạo (E-Learning) | V *(Giới thiệu)* | O *(Học/Tiến độ)* | O *(Học/Tiến độ)* | O *(Học)* | O *(Học)* | **X** *(Soạn bài)* |
| `M11` | Sàn Giao dịch 3P, KYC & RFQ | V *(Tin công khai)* | O *(Đặt/RFQ)* | O *(KYC/Tin/Bid)* | V | — | **X** *(Duyệt)* |
| `M12` | Thanh toán QR, Escrow & Hóa đơn | — | O *(Trả QR/HĐ)* | O *(Ví/Rút tiền)* | — | — | **X** *(Đối soát)* |
| `M13` | Lưu trữ Media & Drive Pool | — | O *(Tải KQ mình)* | O *(Tải lên đơn 3P)* | P *(Quản lý file)* | O *(Nộp ảnh bay)* | **X** *(Drive Pool)* |
| `M14` | Trung tâm Thông báo 9 nhóm | — | O *(Tùy chọn)* | O *(Tùy chọn)* | O *(Tùy chọn)* | O *(Tùy chọn)* | **X** *(Chính sách)* |
| `M15` | Chat Hỗ trợ 5TT & Đa ngôn ngữ | P *(Chat/VI-EN-JA)* | O *(Chat hỗ trợ)* | O *(Chat hỗ trợ)* | P *(Trả lời nhanh)* | P | **X** *(CSKH/i18n)* |
| `M16` | SLA Intelligence, Audit & Webhook | — | — | — | V *(Audit ca bay)* | — | **X** |

## 2.5 Nguyên tắc cô lập dữ liệu và cơ chế bảo vệ quản trị

Để triệt tiêu hoàn toàn rủi ro rò rỉ dữ liệu chéo tài khoản và rủi ro mất quyền kiểm soát hệ thống, nền tảng cưỡng chế năm nguyên tắc nghiệp vụ sau:

1. **Cô lập sở hữu nhiệm vụ và tư liệu (Tenant / Owner Isolation):** Khách hàng chỉ được xem, sửa nháp, hủy và tải tệp Media của những nhiệm vụ có `customer_id` trùng với tài khoản đang đăng nhập. Mọi truy vấn mang mã nhiệm vụ hoặc mã tệp của khách hàng khác đều bị từ chối ở cấp lõi (`403 Forbidden`) dù có biết trước đường dẫn.
2. **Ràng buộc người thực thi nhiệm vụ (Assigned Operator Lock):** Chỉ phi công/nhân sự vận hành được phân công trực tiếp vào nhiệm vụ (`operator_id`) hoặc người có quyền điều phối cao nhất mới được phép bấm *Bắt đầu bay*, *Tải lên kết quả bay* và *Hoàn thành nhiệm vụ*. Người vận hành không được giao bị chặn thao tác.
3. **Cô lập dữ liệu Nhà cung cấp 3P:** Mỗi Nhà cung cấp chỉ thấy hồ sơ pháp lý (`provider_documents`), đội bay riêng (`uavs`), phi công riêng (`provider_pilots`), ví ký quỹ (`provider_wallets`) và lịch sử rút tiền (`provider_payouts`) của chính mình.
4. **Cơ chế chống tự khóa quản trị cuối cùng (`AccessRecoveryGuard`):** Hệ thống cấm quản trị viên tự khóa tài khoản của chính mình hoặc thu hồi quyền `USER_PERMISSION_MANAGE` / `ROLE_ADMIN` nếu đó là tài khoản quản trị hoạt động cuối cùng trong hệ thống, bảo đảm không bao giờ xảy ra tình trạng "mất chìa khóa quản trị".
5. **Bất biến hóa kiểm toán & cách ly bí mật tích hợp:** Mọi thay đổi quyền hạn, khóa tài khoản, duyệt hồ sơ NCC, duyệt rút tiền và thay đổi cấu hình hệ thống đều bắt buộc sinh bản ghi `AuditLog`. Khóa API nhà cung cấp thời tiết, khóa bí mật Webhook và thông tin xác thực nhạy cảm được mã hóa bằng **AES-256-GCM** trước khi lưu và không bao giờ hiển thị lại dưới dạng văn bản rõ trên giao diện.
