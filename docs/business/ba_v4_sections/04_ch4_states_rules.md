# CHƯƠNG 4. MÁY TRẠNG THÁI (STATE MACHINES) VÀ DANH MỤC QUY TẮC NGHIỆP VỤ (BR)

## 4.1 Đặc tả 5 máy trạng thái cốt lõi

Từ **68 tập giá trị Enum** được định nghĩa trong lõi nghiệp vụ (`commit 76a96828`), hệ thống cưỡng chế **5 máy trạng thái chuyển đổi nghiêm ngặt**. Mọi yêu cầu nhảy cóc trạng thái hoặc đảo ngược trạng thái kết thúc đều bị từ chối ở cấp nghiệp vụ (`409 Conflict` / `422 Unprocessable Entity`).

### 4.1.1 Máy trạng thái 1 — Vòng đời Nhiệm vụ bay (`MissionStatus`)

![H17. Sơ đồ Trạng thái Vòng đời Nhiệm vụ bay (MissionStatus)](../figures_v4/H17_state_mission.png)

| Trạng thái nguồn | Trạng thái đích hợp lệ | Tác nhân được phép | Điều kiện tiên quyết & Tác động nghiệp vụ |
|---|---|---|---|
| `DRAFT` | `PENDING_CONFIRMATION`, `CANCELLED` | Khách hàng sở hữu | Đủ thông tin bắt buộc & còn hạn mức gói dịch vụ (`UserQuota`). |
| `PENDING_CONFIRMATION` | `CONFIRMED`, `REJECTED`, `CANCELLED` | Điều phối viên / Khách hàng | Khi từ chối (`REJECTED`) bắt buộc nhập lý do; ghi sự kiện timeline. |
| `CONFIRMED` | `RESOURCE_RESERVED`, `CANCELLED` | Điều phối viên | Gán Trạm, UAV (`AVAILABLE`), Phi công & giữ chỗ thiết bị kho không xung đột. |
| `RESOURCE_RESERVED` | `READY`, `CANCELLED` | Điều phối viên | Đủ tài nguyên, giấy phép bay hợp lệ (nếu vào vùng hạn chế) → mở sẵn sàng. |
| `READY` | `IN_PROGRESS`, `CANCELLED` | Phi công được giao / Điều phối | Tái kiểm tra thời tiết không thuộc `NO_GO`; UAV chuyển sang `IN_MISSION`. |
| `IN_PROGRESS` | `COMPLETED`, `FAILED` | Phi công được giao / Điều phối | Khi `COMPLETED` hoặc `FAILED`: tự động hoàn trả kho giữ chỗ, giải phóng UAV và sinh chứng nhận/báo cáo sự cố. |
| `COMPLETED`, `CANCELLED`, `REJECTED`, `FAILED` | *(Trạng thái kết thúc)* | Không ai được chuyển ngược | Đóng băng dữ liệu nhiệm vụ; chỉ cho phép tra cứu, tải Media hợp lệ và xuất báo cáo kiểm toán. |

### 4.1.2 Máy trạng thái 2 — Đơn hàng Sàn 3P & Ví Ký quỹ (`ProviderOrderStatus` & `EscrowStatus`)

![H18. Sơ đồ Trạng thái Đơn hàng Sàn 3P & Ví Ký quỹ (EscrowStatus)](../figures_v4/H18_state_order_escrow.png)

| Tập trạng thái | Chuỗi chuyển đổi hợp lệ | Ràng buộc khóa dòng tiền & Nghiệm thu |
|---|---|---|
| `ProviderOrderStatus` | `PENDING_DISPATCH / OPEN_RFQ` → `PENDING_PROVIDER` → `ACCEPTED` hoặc `DECLINED` | Nếu NCC từ chối (`DECLINED`) hoặc quá hạn phản hồi, hệ thống mở điều chuyển sang NCC khác hoặc hoàn ký quỹ cho khách hàng. |
| `EscrowStatus` | `UNFUNDED` → `HELD` → `RELEASED` (hoặc `HELD` → `DISPUTED` → `REFUNDED` / `RELEASED`) | Tuyệt đối không giải ngân khi chưa đạt `HELD` và chưa có xác nhận nghiệm thu/quyết định phân xử tranh chấp của Admin. |

### 4.1.3 Máy trạng thái 3 — Đội bay UAV, Phiếu Sửa chữa & Lịch Bảo trì

![H19. Sơ đồ Trạng thái Đội bay UAV, Phiếu Sửa chữa & Lịch Bảo trì](../figures_v4/H19_state_uav_maintenance.png)

- **Đội bay (`UavStatus`):** `AVAILABLE` ↔ `IN_MISSION` (tự động đồng bộ theo nhiệm vụ); `AVAILABLE / IN_MISSION` → `MAINTENANCE` (khi mở phiếu sửa chữa hoặc quá hạn bảo trì nghiêm trọng); `MAINTENANCE` → `AVAILABLE` (chỉ khi đóng phiếu sửa `COMPLETED`); `MAINTENANCE / AVAILABLE` → `RETIRED` (ngưng khai thác vĩnh viễn).
- **Phiếu sửa chữa (`RepairStatus`):** `OPEN` → `IN_PROGRESS` → `COMPLETED` (hoặc `OPEN` → `CANCELLED`). Không cho đóng phiếu `COMPLETED` khi chưa ghi nhận kết luận kiểm thử an toàn.
- **Lịch bảo trì (`DueStatus`):** Hệ thống tự động cập nhật theo giờ bay/ngày đến hạn: `UPCOMING` → `DUE` → `OVERDUE` (hoặc tạm ngưng `PAUSED` có lý do).

### 4.1.4 Máy trạng thái 4 — Hóa đơn Thanh toán & Lệnh Rút tiền Nhà cung cấp

![H20. Sơ đồ Trạng thái Hóa đơn Thanh toán & Lệnh Rút tiền Nhà cung cấp](../figures_v4/H20_state_invoice_payout.png)

- **Hóa đơn (`InvoiceStatus`):** `PENDING` → `PAID` (qua IPN hợp lệ hoặc đối soát chuyển khoản ngân hàng) | `FAILED` | `CANCELLED`. Hóa đơn đã `PAID` là bất biến, không được xóa hay sửa số tiền.
- **Lệnh rút tiền (`PayoutStatus`):** `PENDING` → `PAID` (Admin có quyền `PAYOUT_MANAGE` duyệt chi và gắn mã tham chiếu ngân hàng) hoặc `PENDING` → `REJECTED` (bắt buộc nêu lý do và tự động cộng trả lại số dư khả dụng trên `ProviderWallet` kèm bản ghi sổ cái `WalletTransaction`).

### 4.1.5 Máy trạng thái 5 — Chat Hỗ trợ 5 Trạng thái & Phê duyệt Giấy phép bay

![H21. Sơ đồ Trạng thái Chat Hỗ trợ 5 Trạng thái & Phê duyệt Giấy phép bay](../figures_v4/H21_state_chat_permit.png)

- **Tin nhắn hỗ trợ & AI (5 trạng thái):** `1. SENDING (Đang gửi)` → `2. SENT (Đã gửi)` → `3. DELIVERED (Đã nhận)` → `4. READ (Đã xem — hiển thị tên người đọc + thời điểm)`; nếu lỗi mạng: `SENDING` → `5. FAILED (Không gửi được)` kèm nút *Thử lại* giữ nguyên `client_msg_id` chống gửi trùng.
- **Giấy phép bay (`FlightPermitStatus`):** `NOT_REQUIRED` (ngoài vùng hạn chế) | `PENDING` (chạm vùng `RESTRICTED`) → `SUBMITTED` → `VERIFIED` hoặc `REJECTED`.

---

## 4.2 Danh mục 96 quy tắc nghiệp vụ bắt buộc (`BR-01` đến `BR-96`)

Toàn bộ 96 quy tắc nghiệp vụ dưới đây được phân nhóm theo đủ **16 miền nghiệp vụ** làm chuẩn cưỡng chế cho phát triển và kiểm thử tự động:

### Miền M01 — Danh tính, Hồ sơ & Bảo mật 2FA (`BR-01` – `BR-06`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-01` | Địa chỉ email đăng ký phải duy nhất toàn hệ thống (so sánh không phân biệt chữ hoa/thường); không cho tạo trùng tài khoản. |
| `BR-02` | Tài khoản bị khóa (`locked = true`) hoặc chưa kích hoạt bị chặn đăng nhập ngay lập tức và bị thu hồi toàn bộ phiên hiện hành (`RefreshToken`). |
| `BR-03` | Khi người dùng bật xác thực hai lớp (TOTP 2FA), hệ thống bắt buộc xác minh mã OTP 6 chữ số ở mọi lần đăng nhập mới và cấp đúng 10 mã khôi phục dùng một lần. |
| `BR-04` | Liên kết hoặc mã OTP đặt lại mật khẩu có thời hạn hiệu lực ngắn, chỉ dùng một lần và vô hiệu hóa mọi phiên đăng nhập cũ sau khi đổi mật khẩu thành công. |
| `BR-05` | Sau khi đăng nhập từ một liên kết nội bộ bị chặn xác thực, hệ thống tự động chuyển hướng về đúng trang đích ban đầu nếu thuộc cùng miền an toàn (chống Open Redirect). |
| `BR-06` | Khóa thiết bị Edge (`DeviceKey`) chỉ cấp phạm vi tối thiểu (`TELEMETRY_WRITE`), có ngày hết hạn và có thể thu hồi tức thì (`REVOKED`) mà không ảnh hưởng tài khoản người dùng. |

### Miền M02 — Phân quyền RBAC & Cô lập Dữ liệu (`BR-07` – `BR-12`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-07` | Mọi hành động nghiệp vụ phải kiểm tra quyền từ tập 58 mã `PermissionCode` tại lõi xử lý; việc ẩn nút trên giao diện không thay thế kiểm tra quyền phía máy chủ. |
| `BR-08` | Quyền gán trực tiếp ở cấp tài khoản (`UserPermission` với `GRANT`/`REVOKE`) có độ ưu tiên cao hơn tập quyền kế thừa từ Mẫu Vai trò (`RoleTemplate`). |
| `BR-09` | Cấm quản trị viên tự khóa tài khoản của chính mình hoặc tự gỡ quyền quản trị nếu đó là tài khoản quản trị hoạt động cuối cùng (`AccessRecoveryGuard`). |
| `BR-10` | Khách hàng bị chặn tuyệt đối khi truy cập dữ liệu nhiệm vụ, hóa đơn, dự án và tệp Media thuộc khách hàng khác (`Owner Isolation`). |
| `BR-11` | Đường dẫn cổng (`customer`, `operations`, `admin`) chỉ là ranh giới trải nghiệm; người dùng không đủ quyền truy cập cổng quản trị hoặc vận hành bị từ chối rõ ràng (`403`). |
| `BR-12` | Mọi thao tác cấp/thu hồi quyền, sửa mẫu vai trò và khóa/mở khóa tài khoản bắt buộc ghi nhận đầy đủ dữ liệu cũ — mới vào `AuditLog`. |

### Miền M03 — Đội bay UAV, Trạm căn cứ & Kho thiết bị (`BR-13` – `BR-18`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-13` | Số sê-ri (`serial_number`) của UAV và mã SKU thiết bị kho phải duy nhất; mỗi UAV thuộc một Trạm căn cứ (1P) hoặc một Nhà cung cấp (3P). |
| `BR-14` | Không cho phép ngưng hoạt động một Trạm căn cứ khi đang có nhiệm vụ ở trạng thái `READY` hoặc `IN_PROGRESS` gắn với trạm đó. |
| `BR-15` | Mọi biến động số lượng kho (`STOCK_IN`, `STOCK_OUT`, `RESERVE`, `RELEASE`, `TRANSFER`) phải ghi lịch sử `InventoryMovement` bất biến kèm người thực hiện. |
| `BR-16` | Số lượng đang giữ chỗ (`qty_reserved`) không bao giờ được vượt quá tổng tồn khả dụng (`qty_total`); thao tác giữ chỗ phải khóa đồng thời chống trừ âm kho. |
| `BR-17` | Thiết bị kho đang ở trạng thái `MAINTENANCE` hoặc `INACTIVE` không được xuất hiện trong danh sách giữ chỗ cho nhiệm vụ mới. |
| `BR-18` | Chuyển kho giữa hai trạm (`TRANSFER`) phải trừ trạm nguồn và cộng trạm đích trong cùng một giao dịch nguyên tử; nếu một vế lỗi phải hoàn tác toàn bộ. |

### Miền M04 — Đặt lịch & Điều phối Nhiệm vụ bay 1P (`BR-19` – `BR-26`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-19` | Chỉ nhiệm vụ ở trạng thái `DRAFT` mới cho phép khách hàng tự do chỉnh sửa toàn bộ nội dung; sau khi gửi duyệt chỉ cho xem hoặc hủy trước khi cất cánh. |
| `BR-20` | Một UAV hoặc một Phi công không thể được phân công vào hai nhiệm vụ có khoảng thời gian `[scheduled_start, scheduled_end]` giao nhau. |
| `BR-21` | Chỉ UAV có trạng thái `AVAILABLE` và không có phiếu sửa chữa mở mới đủ điều kiện được phân công vào nhiệm vụ bay. |
| `BR-22` | Điều phối viên chỉ được chuyển nhiệm vụ sang `READY` khi đã gán đủ Trạm, UAV, Phi công và giấy phép không phận đạt `NOT_REQUIRED` hoặc `VERIFIED`. |
| `BR-23` | Chỉ Phi công được phân công trực tiếp (`operator_id`) hoặc người có quyền điều phối cao nhất mới được bấm Bắt đầu (`IN_PROGRESS`) và Hoàn thành (`COMPLETED`). |
| `BR-24` | Khi nhiệm vụ chuyển `CANCELLED`, `REJECTED`, `COMPLETED` hoặc `FAILED`, hệ thống tự động giải phóng toàn bộ thiết bị kho đã giữ chỗ (`RELEASE`) và cập nhật trạng thái UAV. |
| `BR-25` | Mọi thay đổi trạng thái hoặc phân công/thay thế UAV/phi công đều bắt buộc ghi một sự kiện vào dòng thời gian `mission_events` (29 loại sự kiện). |
| `BR-26` | Nhiệm vụ ở trạng thái `COMPLETED` tự động tạo Chứng nhận Nghiệm thu điện tử đính kèm danh sách tệp bàn giao Geotagged và mã băm SHA-256. |

### Miền M05 — Telemetry, Giả lập 3D & Edge Agent (`BR-27` – `BR-31`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-27` | Bản tin Telemetry từ thiết bị Edge phải đính kèm `DeviceKey` hợp lệ còn hiệu lực; bản tin sai khóa hoặc vượt giới hạn tần suất bị loại bỏ và ghi cảnh báo an ninh. |
| `BR-28` | Khi mất kết nối Telemetry quá ngưỡng thời gian cấu hình trong lúc nhiệm vụ đang `IN_PROGRESS`, giao diện điều hành hiển thị nhãn cảnh báo tín hiệu cũ (`Telemetry Stale`). |
| `BR-29` | Tác nhân biên `Edge Agent` khi mất mạng phải tự động ghi đệm dữ liệu vào `offline_spool` và đồng bộ bù theo thứ tự thời gian (`recorded_at`) khi có kết nối lại. |
| `BR-30` | Phiên mô phỏng bay 3D (`simulation_run_logs`) tách biệt hoàn toàn với ca bay thực tế; dữ liệu mô phỏng không làm sai lệch báo cáo doanh thu hay giờ bay thương mại. |
| `BR-31` | Chế độ phát lại quỹ đạo 3D (Replay) phải tái dựng đúng đường bay, độ cao địa hình và mô hình khung thân (`RTK`/`SAR`/`VTOL`) của UAV đã thực hiện. |

### Miền M06 — Cứu hộ Tìm kiếm (SAR) & AI (`BR-32` – `BR-37`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-32` | Nhiệm vụ cứu hộ SAR mặc định mang độ ưu tiên cao nhất (`URGENT`), được ưu tiên hiển thị trên đầu bảng điều phối và bỏ qua hàng đợi duyệt thường. |
| `BR-33` | Mọi phát hiện mục tiêu từ AI (`OBJECT_DETECTION_YOLOV8S`, `PERSON_SEARCH`, `THERMAL_ANOMALY`) đều phải gắn độ tin cậy, tọa độ GPS và yêu cầu con người xác nhận trước khi chốt `TARGET_LOCATED`. |
| `BR-34` | Khi phát hiện mục tiêu SAR, hệ thống lập tức phát thông báo mức `CRITICAL` thuộc nhóm `SAR` tới chỉ huy và đội cứu hộ; cảnh báo này bị khóa không cho tắt. |
| `BR-35` | Tác vụ AI hỗ trợ chuyển đổi linh hoạt giữa nút xử lý biên (`KV260_EDGE`) và máy chủ đám mây (`CLOUD_GPU`) tùy băng thông và cấu hình nhiệm vụ. |
| `BR-36` | Trợ lý AI hội thoại (`AssistantConversation`) chỉ trả lời trong phạm vi dữ liệu mà người dùng đang đăng nhập được phép xem; không tiết lộ dữ liệu của tài khoản khác. |
| `BR-37` | Quản trị viên điều phối AI qua `AI Router` có quyền bật/tắt nhà cung cấp mô hình, giới hạn hạn mức token và thiết lập cơ chế dự phòng (`fallback`) khi một mô hình lỗi. |

### Miền M07 — Không phận (Airspace) & Giấy phép bay (`BR-38` – `BR-42`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-38` | Hệ thống cấm tuyệt đối tạo hoặc xác nhận nhiệm vụ bay có tọa độ/đường bay cắt vào vùng `PROHIBITED` (vùng cấm bay tuyệt đối). |
| `BR-39` | Nhiệm vụ cắt vào vùng hạn chế (`RESTRICTED`) hoặc vượt trần độ cao chuẩn tự động gán `FlightPermitStatus = PENDING` và bị chặn chuyển sang `READY` cho đến khi giấy phép đạt `VERIFIED`. |
| `BR-40` | Nhiệm vụ nằm trong vùng cảnh báo (`WARNING`) hiển thị cảnh báo nổi bật cho cả khách hàng và phi công nhưng không chặn luồng nếu người vận hành xác nhận đã nắm rủi ro. |
| `BR-41` | Chỉ Quản trị viên có quyền tạo, chỉnh sửa hình học (`CIRCLE`/`POLYGON`) hoặc vô hiệu hóa vùng không phận; mọi thay đổi đều lưu nhật ký kiểm toán. |
| `BR-42` | Khi giấy phép bay bị quản trị viên từ chối (`REJECTED`), hệ thống bắt buộc ghi lý do từ chối và thông báo ngay để khách hàng/NCC nộp bổ sung chứng từ hợp lệ. |

### Miền M08 — Thời tiết & An toàn Tiền phi (`BR-43` – `BR-47`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-43` | Mọi đánh giá an toàn thời tiết phải kết hợp cả dữ liệu khí tượng bề mặt (gió, mưa, tầm nhìn) và chỉ số bão từ địa cầu (NOAA Kp) ảnh hưởng tín hiệu GPS. |
| `BR-44` | Khi kết luận đánh giá là `NO_GO`, hệ thống tự động khóa thao tác bắt đầu bay và đồng thời sinh cảnh báo `AdminAlert` cho quản trị viên. |
| `BR-45` | Khi nhà cung cấp thời tiết mất kết nối và không còn dữ liệu đệm hợp lệ, hệ thống trả về `UNAVAILABLE` (tuyệt đối không tự giả định là `GO` để cho bay). |
| `BR-46` | Khóa API nhà cung cấp thời tiết thương mại (OpenWeatherMap) bắt buộc mã hóa AES-256-GCM khi lưu trữ và hỗ trợ chuyển dự phòng tự động sang Open-Meteo. |
| `BR-47` | Hệ thống tự động đề xuất các khung giờ bay đạt mức `GO` tốt nhất trong chuỗi dự báo nhiều ngày để khách hàng và NCC chủ động chọn lịch bay an toàn. |

### Miền M09 — Bảo trì Định kỳ, Sửa chữa & Sức khỏe SOH (`BR-48` – `BR-52`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-48` | Ngay khi mở phiếu sửa chữa (`RepairStatus: OPEN`), UAV tương ứng phải tự động chuyển trạng thái `MAINTENANCE` để loại khỏi danh sách sẵn sàng điều phối. |
| `BR-49` | Không cho phép đóng phiếu sửa chữa (`COMPLETED`) nếu chưa điền biên bản kết luận kỹ thuật và tổng hợp chi phí vật tư (`repair_materials`). |
| `BR-50` | Vật tư tiêu hao gắn vào phiếu sửa chữa tự động ghi nhận xuất kho (`STOCK_OUT`) tại trạm tương ứng nhằm bảo đảm tồn kho và chi phí khớp 100%. |
| `BR-51` | UAV có lịch bảo trì quá hạn (`OVERDUE`) phát cảnh báo nổi bật tại bảng điều phối và Dashboard SOH; cấu hình an toàn cho phép khóa điều phối tự động khi quá hạn nghiêm trọng. |
| `BR-52` | Chi phí bảo trì, linh kiện thay thế và giờ dừng máy của từng UAV được lưu lịch sử dài hạn phục vụ phân tích hiệu quả khai thác đội bay. |

### Miền M10 — Học viện Đào tạo An toàn bay (`BR-53` – `BR-57`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-53` | Chỉ các khóa học và bài giảng ở trạng thái đã xuất bản (`published = true`) mới hiển thị cho người học trên Cổng Khách hàng, Vận hành và Mobile. |
| `BR-54` | Tiến độ học tập được lưu độc lập theo từng cặp `(user_id, lesson_id)` và tự động tổng hợp tỷ lệ hoàn thành khóa học theo thời gian thực. |
| `BR-55` | Tài nguyên đính kèm bài giảng (slide, PDF, video hướng dẫn an toàn) được phục vụ qua cổng lưu trữ an toàn có kiểm tra phiên đăng nhập. |
| `BR-56` | Quản trị viên có quyền sắp xếp thứ tự chương/bài giảng và cập nhật nội dung mà không làm mất lịch sử tiến độ các bài người học đã hoàn thành trước đó. |
| `BR-57` | Người dùng mới và Phi công NCC được khuyến nghị hoàn thành khóa an toàn bay cơ bản; tiến độ hoàn thành hiển thị trên hồ sơ cá nhân. |

### Miền M11 — Sàn Giao dịch 3P, KYC NCC & Báo giá RFQ (`BR-58` – `BR-64`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-58` | Chỉ Nhà cung cấp đã hoàn tất thẩm định 8 nhóm giấy tờ và đạt trạng thái `VERIFIED` mới được phép xuất bản tin đăng và tham gia chào giá RFQ. |
| `BR-59` | Mọi tin đăng mới (`DRAFT` → `PENDING_REVIEW`) phải qua kiểm duyệt của Quản trị viên (`MARKETPLACE_MODERATE`) trước khi công khai (`PUBLISHED`). |
| `BR-60` | Khi hồ sơ NCC bị chuyển sang `SUSPENDED`, toàn bộ tin đăng đang `PUBLISHED` của NCC đó tự động ẩn/tạm dừng (`PAUSED`) và chặn nhận đơn mới. |
| `BR-61` | Trong một phiên RFQ (`OPEN_RFQ`), mỗi NCC chỉ được gửi 1 báo giá đang hiệu lực; khi khách hàng chọn 1 báo giá (`ACCEPTED`), mọi báo giá khác tự động chuyển `REJECTED`. |
| `BR-62` | Đơn hàng Sàn 3P chỉ được chuyển cho NCC thực thi sau khi khách hàng hoàn tất nạp tiền vào Ví Ký quỹ (`EscrowStatus = HELD`). |
| `BR-63` | Khách hàng chỉ được gửi đánh giá sao và nhận xét cho NCC sau khi đơn hàng/nhiệm vụ đã đạt trạng thái hoàn thành (`COMPLETED`) nhằm chống đánh giá ảo. |
| `BR-64` | Khi khách hàng mở tranh chấp (`DISPUTED`), dòng tiền ký quỹ bị đóng băng tự động cho đến khi Quản trị viên thẩm định bằng chứng và ra phán quyết cuối cùng. |

### Miền M12 — Thanh toán VietQR, Ví Ký quỹ & Hóa đơn (`BR-65` – `BR-71`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-65` | Mọi lệnh thanh toán VietQR phải sinh mã tham chiếu duy nhất; Webhook IPN trùng mã giao dịch ngân hàng phải xử lý idempotent (không ghi nhận thanh toán hai lần). |
| `BR-66` | Phí hoa hồng nền tảng (`platform_fee`) được tính minh bạch theo tỷ lệ cấu hình tại thời điểm chốt đơn và tách dòng riêng trên sổ cái `WalletTransaction`. |
| `BR-67` | Mọi thay đổi số dư trên `ProviderWallet` (giải ngân, trừ phí, rút tiền, hoàn tiền) bắt buộc ghi một bút toán sổ cái bất biến kèm `balance_after`. |
| `BR-68` | NCC không thể tạo lệnh rút tiền vượt quá số dư khả dụng (`balance_available`); số dư đang ký quỹ (`balance_pending_escrow`) không được phép rút. |
| `BR-69` | Khi Admin từ chối lệnh rút tiền (`REJECTED`), hệ thống tự động cộng hoàn đầy đủ số tiền tạm giữ về `balance_available` và gửi thông báo kèm lý do. |
| `BR-70` | Hạn mức sử dụng dịch vụ của khách hàng (`UserQuota`) được trừ khi tạo/kích hoạt yêu cầu hợp lệ và cảnh báo tự động khi sử dụng đạt ngưỡng 80% và 100%. |
| `BR-71` | Hóa đơn đã thanh toán (`PAID`) cho phép xuất tệp PDF chuẩn bất cứ lúc nào và không cho phép xóa khỏi hệ thống kế toán. |

### Miền M13 — Lưu trữ Media, R2/MinIO & Cụm Google Drive Pool (`BR-72` – `BR-77`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-72` | Mọi tệp riêng tư (`PRIVATE`/`PROTECTED`) chỉ được tải xuống hoặc xem trực tiếp thông qua đường dẫn ký tạm thời có thời hạn hoặc cổng `StorageGateway` có xác thực quyền sở hữu. |
| `BR-73` | Hệ thống kiểm tra phần mở rộng, MIME type, kích thước tối đa và tính mã băm SHA-256 khi xác nhận tải lên để bảo đảm tính toàn vẹn tệp. |
| `BR-74` | `StorageGateway` tự động định tuyến tệp vào tài khoản Drive phù hợp nhất theo chiến lược cấu hình (`MOST_FREE_SPACE`, `MODULE_PRIORITY`, `ROUND_ROBIN`) và bỏ qua node đang `DOWN` hoặc `QUOTA_FULL`. |
| `BR-75` | Khi Quản trị viên di chuyển tệp giữa các kho (R2 ↔ Google Drive hoặc giữa các node Drive), đường dẫn truy cập logic của người dùng phải giữ nguyên không bị gãy liên kết. |
| `BR-76` | Hệ thống hỗ trợ mở xem trực tiếp ảnh, video và tài liệu PDF ngay trong ứng dụng Web/Mobile mà không lộ mã định danh hoặc quyền truy cập gốc của tài khoản Google Drive. |
| `BR-77` | Tệp nháp tải lên nhưng không được xác nhận gắn vào bản ghi nghiệp vụ quá thời hạn cấu hình sẽ được tác vụ nền dọn dẹp tự động nhằm tiết kiệm dung lượng. |

### Miền M14 — Trung tâm Thông báo 9 Nhóm & Push (`BR-78` – `BR-82`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-78` | Mọi thông báo trong nền tảng phải được gán vào đúng 1 trong 9 nhóm chuẩn (`SAR`, `AIRSPACE`, `MISSION`, `MARKETPLACE`, `BILLING`, `SUPPORT`, `MAINTENANCE`, `STORAGE`, `SYSTEM`) và 1 trong 3 mức độ (`INFO`, `ACTION`, `CRITICAL`). |
| `BR-79` | Hai nhóm cảnh báo an toàn bắt buộc (`SAR` và `AIRSPACE`) được khóa bảo vệ ở tầng chính sách (`NotificationPolicy`); người dùng không thể tắt nhầm. |
| `BR-80` | Bảy nhóm còn lại cho phép từng người dùng tự bật/tắt theo từng kênh (Trong ứng dụng, Nổi màn hình, Đẩy thiết bị Push) tại trang tùy chọn cá nhân. |
| `BR-81` | Thông báo mới đẩy thời gian thực qua WebSocket hiển thị nổi ở góc màn hình kèm âm thanh nhẹ (nếu bật) và đồng bộ trạng thái đã đọc giữa Web và Mobile. |
| `BR-82` | Thiết bị Mobile đăng ký `PushDeviceToken` theo nền tảng (`IOS`/`ANDROID`/`WEB`) và tự động thu hồi token khi người dùng đăng xuất để tránh lộ thông báo cho người dùng sau. |

### Miền M15 — Chat Hỗ trợ 5 Trạng thái & Đa ngôn ngữ (`BR-83` – `BR-89`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-83` | Khi người dùng bấm gửi tin nhắn, giao diện hiển thị ngay trạng thái `Đang gửi` để cho phép gõ liên tiếp nhiều câu mà không bị chặn chờ phản hồi mạng. |
| `BR-84` | Nếu mất mạng hoặc gửi lỗi, tin nhắn chuyển `Không gửi được · Thử lại` ngay bên dưới; bấm Thử lại gửi cùng mã định danh tin nhắn để máy chủ chống lưu trùng lặp. |
| `BR-85` | Khi lưu thành công chuyển `Đã gửi`; khi đối phương trực tuyến qua WebSocket chuyển `Đã nhận`; khi đối phương mở xem hội thoại chuyển `Đã xem` kèm tên người đọc và giờ phút. |
| `BR-86` | Ảnh dán trực tiếp (paste) hoặc tải lên trong khung Chat hỗ trợ phải nhỏ hơn giới hạn dung lượng (≤ 6 MB) và đúng định dạng ảnh an toàn. |
| `BR-87` | Nhân viên CSKH/Admin có thể sử dụng bộ Câu trả lời nhanh (`support_quick_replies`) và chuyển tiếp hội thoại giữa các nhân viên mà vẫn giữ nguyên lịch sử. |
| `BR-88` | Toàn bộ 4 nền tảng hỗ trợ chuyển đổi 3 ngôn ngữ (`VI`, `EN`, `JA`); bản dịch quản trị động (`ui_translations`) có thể cập nhật tức thì mà không cần biên dịch lại ứng dụng. |
| `BR-89` | Khi khóa dịch chưa có ở ngôn ngữ đang chọn, hệ thống tự động dự phòng về ngôn ngữ mặc định (Tiếng Việt/Tiếng Anh) thay vì hiển thị mã khóa kỹ thuật thô. |

### Miền M16 — SLA Intelligence, Cảnh báo, Webhook & Audit (`BR-90` – `BR-96`)
| Mã | Nội dung quy tắc nghiệp vụ |
|---|---|
| `BR-90` | Nhật ký kiểm toán (`audit_logs`) chỉ cho phép thêm mới (Append-Only); cấm tuyệt đối mọi thao tác chỉnh sửa hoặc xóa bản ghi kiểm toán qua API ứng dụng. |
| `BR-91` | Hệ thống theo dõi thời gian phản hồi yêu cầu nhiệm vụ, thời gian thẩm định KYC và thời gian trả lời Chat hỗ trợ; tự động tạo `AdminAlert` khi sắp hoặc đã vượt ngưỡng SLA. |
| `BR-92` | Mọi thay đổi cấu hình hệ thống (`system_configurations`) phải ghi lại giá trị cũ — mới và người thực hiện vào `system_configuration_history`. |
| `BR-93` | Webhook gửi ra bên ngoài phải ký chữ ký xác thực bằng khóa bí mật mã hóa, tự động thử lại theo cơ chế lùi thời gian (exponential backoff) khi thất bại và lưu đầy đủ `webhook_delivery_logs`. |
| `BR-94` | Mọi tác vụ gửi thông báo, Webhook và đồng bộ bất đồng bộ quan trọng sử dụng mô hình hộp thư đi bền vững (Outbox) nhằm bảo đảm không mất sự kiện khi khởi động lại dịch vụ. |
| `BR-95` | Báo cáo tổng hợp và số liệu Dashboard phải lọc đúng theo phạm vi quyền của người xem và hỗ trợ xuất dữ liệu có bảng mã UTF-8 chuẩn tiếng Việt. |
| `BR-96` | Toàn bộ thao tác nâng cấp cơ sở dữ liệu trên môi trường vận hành bắt buộc chạy sao lưu `pg_dump` và kiểm tra tính toàn vẹn tệp nén trước khi thực thi kịch bản Flyway mới. |
