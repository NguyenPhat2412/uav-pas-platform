# CHƯƠNG 9. YÊU CẦU PHI CHỨC NĂNG (NFR) VÀ HỢP ĐỒNG TÍCH HỢP HỆ THỐNG NGOÀI

## 9.1 Danh mục 28 yêu cầu phi chức năng (`NFR-01` đến `NFR-28`)

| Mã NFR | Nhóm chất lượng | Đặc tả yêu cầu phi chức năng định lượng | Trạng thái kiểm chứng hiện tại |
|---|---|---|---|
| `NFR-01` | Bảo mật xác thực | Mật khẩu băm một chiều an toàn; phiên truy cập dùng JWT ngắn hạn kèm Refresh Token có thể thu hồi tức thì khi khóa tài khoản hoặc đổi mật khẩu. | Đã kiểm chứng tự động |
| `NFR-02` | Bảo mật 2FA | Hỗ trợ TOTP 2FA chuẩn RFC 6238 cùng 10 mã khôi phục dùng một lần cho mọi vai trò, đặc biệt khuyến nghị bắt buộc với Quản trị viên và Tài chính. | Đã kiểm chứng |
| `NFR-03` | Mã hóa dữ liệu nhạy cảm | Toàn bộ khóa API thời tiết (OWM), khóa bí mật Webhook và dữ liệu PII nhạy cảm (`V68`) bắt buộc mã hóa bằng **AES-256-GCM** trước khi ghi CSDL. | Đã kiểm chứng |
| `NFR-04` | Chống lạm dụng & Dò mật khẩu | Giới hạn tốc độ yêu cầu (Rate Limiting) cho đăng nhập, gửi OTP email và tạo hội thoại công khai; chống Open Redirect sau đăng nhập. | Đã kiểm chứng |
| `NFR-05` | Cô lập sở hữu dữ liệu | 100% endpoint tài nguyên riêng tư xác minh đồng thời mã quyền `PermissionCode` và quyền sở hữu bản ghi (`403 Forbidden` khi truy cập chéo). | Đã kiểm chứng |
| `NFR-06` | Bảo toàn quyền quản trị | Cưỡng chế `AccessRecoveryGuard` chặn tự khóa và chặn thu hồi quyền quản trị của tài khoản quản trị hoạt động cuối cùng. | Đã kiểm chứng |
| `NFR-07` | Hiệu năng phản hồi API | Độ trễ trung bình API nghiệp vụ cốt lõi ≤ 250 ms ở tải chuẩn (mốc thực đo Postman CLI `367` assertions đạt trung bình **11,9 ms** tại môi trường kiểm định). | Đã đo cục bộ/VPS |
| `NFR-08` | Hiệu năng truy vấn CSDL | Bổ sung chỉ mục truy vấn cho đơn hàng Sàn 3P (`V65`), tối ưu tránh lỗi N+1 bằng `@EntityGraph`/`@Query` trên các danh sách nhiệm vụ, đơn hàng và audit. | Đã kiểm chứng |
| `NFR-09` | Độ trễ cập nhật thời gian thực | Thông báo nổi 9 nhóm, trạng thái Chat (`Đã gửi`/`Đã nhận`/`Đã xem`) và Telemetry truyền qua WebSocket với độ trễ mục tiêu ≤ 1 giây trong điều kiện mạng ổn định. | Đã kiểm chứng local/VPS |
| `NFR-10` | Đồng thời & Tính nguyên tử | Thao tác giữ chỗ kho, chống trùng lịch UAV/phi công, xử lý IPN thanh toán và trừ số dư ví phải đảm bảo nguyên tử (ACID), không phát sinh số dư/tồn kho âm. | Đã kiểm chứng |
| `NFR-11` | Chống trùng lặp giao dịch | Webhook IPN thanh toán và thao tác bấm *Thử lại* Chat hỗ trợ phải đảm bảo tính lũy đẳng (Idempotency) theo mã tham chiếu duy nhất. | Đã kiểm chứng |
| `NFR-12` | Khả dụng & Sao lưu CSDL | Trước mọi đợt nâng cấp Flyway trên Production VPS (`uav.all1.vn`), bắt buộc sao lưu `pg_dump` và kiểm tra tính toàn vẹn `gzip -t`; dung lượng ổ đĩa duy trì `< 50%`. | Đã áp dụng quy trình |
| `NFR-13` | Bền vững sự kiện (Outbox) | Các tác vụ tài chính, Webhook và gửi thông báo quan trọng lưu qua hộp thư đi bền vững (Outbox) có cơ chế thử lại tự động khi lỗi tạm thời. | Đã kiểm chứng |
| `NFR-14` | Khả năng chịu lỗi thời tiết | Khi nguồn thời tiết thương mại (OWM) lỗi hoặc hết hạn mức, hệ thống dự phòng sang Open-Meteo; nếu cả hai lỗi phải trả `UNAVAILABLE`, không tự giả định `GO`. | Đã kiểm chứng (phủ 99,2% dòng) |
| `NFR-15` | An toàn lưu trữ phân tán | Cụm Google Drive Pool tự động phát hiện node `DOWN` hoặc `QUOTA_FULL` (≥ 95%) để chuyển luồng ghi sang node trống và giữ nguyên liên kết khi di chuyển tệp. | Đã kiểm chứng |
| `NFR-16` | Toàn vẹn tệp bàn giao | Mọi tệp Media bàn giao nhiệm vụ đều lưu mã băm `SHA-256`, kiểm tra MIME type và dung lượng tối đa trước khi xác nhận tải lên. | Đã kiểm chứng |
| `NFR-17` | Độ tin cậy Edge ngoại tuyến | Tác nhân biên `Edge Agent` duy trì bộ đệm cục bộ (`offline_spool`) khi UAV bay vào vùng mất sóng và đồng bộ bù đủ dữ liệu khi có mạng lại. | Đã kiểm chứng unit/resilience |
| `NFR-18` | Kiểm toán bất biến | Nhật ký kiểm toán (`audit_logs`) chỉ hỗ trợ ghi thêm (Append-Only), không có tính năng sửa/xóa bản ghi cho bất kỳ vai trò nào. | Đã kiểm chứng |
| `NFR-19` | Đa ngôn ngữ (i18n) | 100% 4 nền tảng hỗ trợ chuyển đổi 3 ngôn ngữ (`VI`, `EN`, `JA`) với cơ chế từ điển động `ui_translations` và dự phòng an toàn không lộ mã khóa. | Đã kiểm chứng |
| `NFR-20` | Chuẩn hóa giao diện & Responsive | Hỗ trợ hiển thị rõ ràng từ màn hình điện thoại (`375 px`) đến máy tính (`1440 px+`); không tràn ngang, bảng dữ liệu có cuộn ngang hợp lý. | Đã kiểm chứng |
| `NFR-21` | Khả năng bảo trì kiến trúc | Backend phân tầng rõ theo tính năng; Frontend cưỡng chế kiểm tra kiến trúc (`architecture:check`) cấm UI gọi trực tiếp API client; giới hạn kích thước tệp gọn sạch. | Đã kiểm chứng CI |
| `NFR-22` | Đồng bộ đa nền tảng Web–Mobile | Tệp hợp đồng dữ liệu và từ điển dùng chung giữa Web và Mobile được đồng bộ tự động qua script `sync:shared --check` nhằm triệt tiêu lệch kiểu dữ liệu. | Đã kiểm chứng CI |
| `NFR-23` | Khả năng kiểm thử tự động | Duy trì bộ kiểm thử tự động trên cả 5 mục tiêu (Backend, Customer, Operations, Admin, Mobile) kèm khóa ngưỡng độ phủ (`Vitest`/`JaCoCo`). | Đã kiểm chứng (`1.758+` tests) |
| `NFR-24` | Tuân thủ pháp lý hàng không | Lưu trữ đầy đủ 8 nhóm chứng từ KYC NCC, bản đồ vùng cấm bay và hồ sơ giấy phép bay để sẵn sàng đối chiếu cơ quan chức năng khi thanh tra. | Đã xây dựng quy trình |
| `NFR-25` | Bảo vệ dữ liệu cá nhân | Công khai Chính sách bảo mật & Điều khoản sử dụng; mã hóa trường PII nhạy cảm, không ghi mật khẩu/token/khóa bí mật vào tệp log ứng dụng. | Đã kiểm chứng |
| `NFR-26` | Khả năng mở rộng người dùng | Kiến trúc tách 3 cổng Web + Mobile + Backend không trạng thái (stateless JWT) cho phép mở rộng ngang (scale-out) từng cổng độc lập khi lưu lượng tăng. | Đã sẵn sàng kiến trúc |
| `NFR-27` | Chuẩn hóa thông báo lỗi | Mọi phản hồi lỗi đều có mã trạng thái HTTP chuẩn, thông điệp tiếng Việt/đa ngôn ngữ thân thiện với người dùng cuối và mã truy vết phục vụ chẩn đoán. | Đã kiểm chứng |
| `NFR-28` | Độ sẵn sàng sản xuất (Staging/Prod) | Vận hành qua HTTPS có chứng chỉ TLS hợp lệ (`https://uav.all1.vn`), tự động kiểm tra tình trạng sống (`/actuator/health`) và kế hoạch khôi phục thảm họa. | Đã triển khai VPS *(một số tích hợp ngoài mức đề xuất)* |

## 9.2 Hợp đồng tích hợp với 6 hệ thống và thiết bị ngoài

| STT | Hệ thống / Dịch vụ ngoài | Mục đích tích hợp | Dữ liệu trao đổi | Cơ chế bảo mật & Xử lý lỗi dự phòng |
|---:|---|---|---|---|
| 1 | **Open-Meteo / OpenWeatherMap & NOAA SWPC** | Dự báo thời tiết nhiều ngày & chỉ số bão từ Kp phục vụ đánh giá `GO`/`CAUTION`/`NO_GO` | Tọa độ, độ cao → Gió, gió giật, mưa, tầm nhìn, Kp index | Mã hóa khóa API bằng AES-256-GCM; lưu đệm `weather_observations_cache`; dự phòng Open-Meteo; trả `UNAVAILABLE` khi mất cả 2 nguồn. |
| 2 | **Cổng Thanh toán VietQR / Ngân hàng (IPN)** | Sinh mã QR thanh toán hóa đơn/đơn hàng 3P và nhận gạch nợ tự động | Mã tham chiếu hóa đơn, số tiền VND → Xác nhận giao dịch IPN | Xác thực chữ ký Webhook IPN; kiểm tra idempotency chống cộng đúp; cho phép đối soát thủ công có Audit Log khi lỗi IPN. |
| 3 | **Cụm Google Drive Storage Pool & Cloudflare R2 / MinIO** | Lưu trữ tệp ảnh/video khảo sát, hồ sơ KYC, tài liệu học viện dung lượng lớn | Dòng nhị phân tệp, mã băm SHA-256, dung lượng trống từng node | Kết nối OAuth2/Service Account; ẩn danh đường dẫn gốc qua `StorageGateway`; tự chuyển node khi `QUOTA_FULL`/`DOWN`. |
| 4 | **Thiết bị Biên UAV (`Edge Agent` — KV260 / MAVLink)** | Truyền Telemetry trực tuyến và kết quả nhận diện AI cứu hộ SAR (YOLOv8s) | Tọa độ GPS, pin, độ cao, ảnh cắt mục tiêu, độ tin cậy AI | Xác thực bằng `DeviceKey` phạm vi `TELEMETRY_WRITE` có ngày hết hạn; đệm ngoại tuyến `offline_spool` khi mất sóng. |
| 5 | **AI Router & Mô hình LLM / Thị giác máy tính** | Vận hành Trợ lý AI hội thoại đa vai trò và phân tích nhận diện SAR | Ngữ cảnh câu hỏi giới hạn theo quyền người dùng → Phản hồi có cấu trúc | Không rò rỉ dữ liệu chéo tài khoản; theo dõi độ trễ/token; tự động chuyển mô hình dự phòng khi quá tải. |
| 6 | **SMTP Mail, Push Notification (FCM/APNs/Web) & Đối tác Webhook** | Gửi mã OTP đặt lại mật khẩu, đẩy cảnh báo 9 nhóm tới thiết bị và bắn sự kiện đối tác | Sự kiện nhiệm vụ, bảo trì, thanh toán, cảnh báo khẩn `SAR`/`AIRSPACE` | Hàng đợi Outbox bền vững; ký chữ ký HMAC cho Webhook; thử lại exponential backoff và ghi nhật ký gửi. |

---

# CHƯƠNG 10. MA TRẬN TRUY VẾT YÊU CẦU (TRACEABILITY) VÀ KẾ HOẠCH NGHIỆM THU (UAT)

## 10.1 Ma trận truy vết tổng thể (`OBJ → Miền → FR → BR → UC → Kiểm thử`)

Bảng dưới đây bảo đảm **100% mục tiêu nghiệp vụ (`OBJ-01..OBJ-10`)** đều truy vết được hai chiều tới từng miền chức năng, yêu cầu chức năng (`FR`), quy tắc nghiệp vụ (`BR`), tình huống sử dụng (`UC`), bảng dữ liệu và hạng mục kiểm thử:

| Mục tiêu (`OBJ`) | Miền nghiệp vụ | Yêu cầu chức năng (`FR`) | Quy tắc nghiệp vụ (`BR`) | Use Case (`UC`) | Nhóm kiểm thử & Bằng chứng | Trạng thái hiện tại |
|---|---|---|---|---|---|---|
| `OBJ-01` | `M04`, `M15` | `FR-19..FR-25`, `FR-78..FR-79` | `BR-19..BR-26`, `BR-88..BR-89` | `UC-10..UC-13`, `UC-45` | Backend Mission Tests + Customer/Ops UI Tests + Postman | **Đã kiểm chứng (Local/VPS)** |
| `OBJ-02` | `M03`, `M04` | `FR-12..FR-18`, `FR-22` | `BR-13..BR-18`, `BR-20..BR-22` | `UC-07..UC-09`, `UC-11` | Inventory Concurrency & Dispatch Conflict Tests | **Đã kiểm chứng** |
| `OBJ-03` | `M07`, `M08` | `FR-36..FR-44` | `BR-38..BR-47` | `UC-20..UC-24` | Weather Suite (JaCoCo **99,2% dòng / 96,8% nhánh**) + Airspace Tests | **Đã kiểm chứng** |
| `OBJ-04` | `M11`, `M12` | `FR-54..FR-67` | `BR-58..BR-71` | `UC-30..UC-37` | Marketplace KYC, RFQ, Escrow, IPN & Payout Tests | **Đã kiểm chứng (Thanh toán thực tế mức staging)** |
| `OBJ-05` | `M13` | `FR-68..FR-71` | `BR-72..BR-77` | `UC-38..UC-40` | MinIO/R2 Signed URL + Drive Pool Routing & Ownership Tests | **Đã kiểm chứng** |
| `OBJ-06` | `M09` | `FR-45..FR-49` | `BR-48..BR-52` | `UC-25..UC-27` | Maintenance Lifecycle, Repair Material & UAV Lock Tests | **Đã kiểm chứng** |
| `OBJ-07` | `M05`, `M06` | `FR-26..FR-35` | `BR-27..BR-37` | `UC-14..UC-19` | 32/32 Simulation 3D Tests + Edge Resilience + SAR Tests | **Đã kiểm chứng (UAV vật lý ngoài phạm vi)** |
| `OBJ-08` | `M10` | `FR-50..FR-53` | `BR-53..BR-57` | `UC-28..UC-29` | Training Course CMS & Learner Progress Tests (Web/Mobile) | **Đã kiểm chứng** |
| `OBJ-09` | `M14`, `M15` | `FR-72..FR-77` | `BR-78..BR-87` | `UC-41..UC-44` | Notification 9-Group Policy + 5-State Chat WS & Retry Tests | **Đã kiểm chứng** |
| `OBJ-10` | `M01`, `M02`, `M16` | `FR-01..FR-11`, `FR-80..FR-84` | `BR-01..BR-12`, `BR-90..BR-96` | `UC-01..UC-06`, `UC-46..UC-48` | Auth/2FA, 58-Permission RBAC, AccessRecoveryGuard & Audit Tests | **Đã kiểm chứng** |

## 10.2 Tổng hợp kết quả kiểm chứng thực tế toàn hệ thống

Đối chiếu hồ sơ SQA và kết quả chạy kiểm thử tự động trên mã nguồn hiện hành:

| Tầng / Cổng kiểm thử | Quy mô thực đo | Kết quả | Người phụ trách xác minh |
|---|---|---|---|
| **Backend Spring Boot (`backend/`)** | **1.368+ unit & integration tests** *(gồm 32/32 test mô phỏng 3D, module Weather phủ 99,2% dòng & 96,8% nhánh)* | **100% Pass · 0 lỗi** | Nguyễn Xuân Phát (`23110209`) |
| **Cổng Khách hàng (`customer/`)** | **93 automated tests** + Typecheck + ESLint + `architecture:check` | **100% Pass · Sạch lỗi** | Đoàn Kinh Quốc (`23110215`) |
| **Cổng Vận hành (`operations/`)** | **70 automated tests** + Typecheck + ESLint + `architecture:check` | **100% Pass · Sạch lỗi** | Đoàn Kinh Quốc (`23110215`) |
| **Cổng Quản trị (`admin/`)** | **171 automated tests** *(khóa ngưỡng coverage hooks 97,2% & components 42,7%)* + Lint/Typecheck | **100% Pass · Sạch lỗi** | Đoàn Kinh Quốc (`23110215`) |
| **Ứng dụng Di động (`mobile/`)** | **56 automated tests** + `sync:shared --check` + khóa ngưỡng coverage | **100% Pass · Sạch lỗi** | Lương Gia Khánh (`23110180`) |
| **Kiểm định Postman API & CSDL** | **546 requests** (`367/367` assertions Pass, tốc độ `11,9 ms`) · **0 lỗi HTTP 500** trên `V1–V73` | **100% Pass** | Lương Gia Khánh (`23110180`) |
| **Kịch bản E2E & Nhật ký lỗi** | **565 Test Cases** ánh xạ 1-1 tới `150 PBIs` · **42 Bugs** ghi nhận và khắc phục | **565/565 Pass · 42/42 Đã đóng** | Nhóm 3 thành viên (SQA Hub) |

## 10.3 Kế hoạch kiểm thử nghiệm thu người dùng cuối (UAT) trên 4 nền tảng

Trước khi bàn giao khai thác chính thức cho khách hàng/doanh nghiệp thực địa, nhóm đề xuất **12 kịch bản UAT xuyên suốt (`UAT-01` đến `UAT-12`)**:

| Mã UAT | Kịch bản nghiệm thu trọng tâm | Nền tảng thực hiện | Điều kiện chấm Đạt (Pass Criteria) |
|---|---|---|---|
| `UAT-01` | Đăng ký, bật 2FA TOTP, đăng nhập lại và đặt lại mật khẩu | Customer Web + Mobile | Mã OTP hợp lệ cho vào đúng trang đích; phiên cũ bị hủy sau khi đổi mật khẩu. |
| `UAT-02` | Vòng đời đầy đủ Nhiệm vụ bay 1P (`DRAFT` → `COMPLETED`) | Customer + Operations | Không trùng lịch UAV/phi công; kho giữ chỗ và tự động hoàn trả; sinh Chứng nhận Nghiệm thu. |
| `UAT-03` | Chặn cất cánh an toàn khi chạm vùng `PROHIBITED` hoặc thời tiết `NO_GO` | Customer + Operations + Admin | Hệ thống khóa thao tác gửi duyệt/cất cánh, sinh `AdminAlert` và thông báo nhóm `AIRSPACE`. |
| `UAT-04` | Cô lập dữ liệu chéo tài khoản & Bảo vệ `AccessRecoveryGuard` | Customer + Admin | Khách B không xem/tải được nhiệm vụ và Media của Khách A (`403`); Admin cuối không thể tự khóa. |
| `UAT-05` | Thẩm định KYC Nhà cung cấp (8 giấy tờ) & Duyệt tin đăng 3P | Customer/Provider + Admin | NCC chưa duyệt bị chặn đăng tin; sau khi duyệt đủ 8 giấy tờ tự động mở `ProviderWallet` và tin `PUBLISHED`. |
| `UAT-06` | Phiên RFQ cạnh tranh, Đặt đơn 3P, Ký quỹ Escrow & Giải ngân Rút tiền | Customer + Provider + Admin | Chọn 1 báo giá tự từ chối các báo giá còn lại; tiền khóa `HELD` → `RELEASED` → `PAID` khớp 100% sổ cái. |
| `UAT-07` | Xử lý tranh chấp đơn 3P (`DISPUTED` → `REFUNDED`) | Customer + Provider + Admin | Tiền bị đóng băng khi khiếu nại; Admin xử hoàn tiền ghi nhận đủ bằng chứng và Audit Log. |
| `UAT-08` | Bảo trì định kỳ, Mở phiếu sửa chữa, Xuất vật tư kho & Đóng phiếu | Operations + Admin | Mở phiếu tự khóa UAV (`MAINTENANCE`); trừ kho vật tư đúng số lượng; đóng phiếu trả UAV về `AVAILABLE`. |
| `UAT-09` | Cứu hộ SAR AI, Mô phỏng 3D 3 khung thân & Phát lại Replay 3D | Operations + Edge | Cảnh báo `SAR` mức `CRITICAL` không thể tắt; Replay 3D dựng đúng quỹ đạo và độ cao địa hình. |
| `UAT-10` | Quản trị Cụm Google Drive Pool & Di chuyển tệp không gãy liên kết | Admin + Customer | Thêm node mới, di chuyển tệp từ kho cũ sang node mới; khách hàng vẫn xem/tải tệp bình thường qua đường dẫn cũ. |
| `UAT-11` | Trung tâm Thông báo 9 nhóm & Chat Hỗ trợ 5 trạng thái (mất mạng/thử lại) | Web + Mobile + Admin | Không tắt được `SAR`/`AIRSPACE`; tin nhắn chạy đủ 5 trạng thái (`Đang gửi → Đã gửi → Đã nhận → Đã xem`, mất mạng hiện `Thử lại` không gửi đúp). |
| `UAT-12` | Đa ngôn ngữ `VI/EN/JA`, Học viện E-Learning & Tra cứu Audit Log | 4 nền tảng | Đổi ngôn ngữ không lộ mã khóa; lưu tiến độ bài học đồng bộ Web–Mobile; Audit Log chỉ đọc 100%. |

---

# CHƯƠNG 11. RỦI RO, PHÂN TÍCH TỒN TẠI (GAP ANALYSIS), QUYẾT ĐỊNH MỞ VÀ LỘ TRÌNH MỞ RỘNG

## 11.1 Phân tích hiện trạng và các tồn tại cần khắc phục (Gap Analysis tại mốc `V73`)

Dựa trên rà soát toàn diện mã nguồn `commit 76a96828` và kinh nghiệm vận hành trên `https://uav.all1.vn`, nhóm xác định **7 nhóm tồn tại trung thực** cần xử lý khi chuyển từ môi trường đồ án/staging sang khai thác thương mại quy mô lớn:

| Mã Gap | Nhóm tồn tại | Mô tả hiện trạng thực tế | Mức độ ưu tiên | Hướng khắc phục đề xuất |
|---|---|---|---|---|
| `GAP-01` | Tích hợp cơ quan quản lý bay thực tế | Hệ thống mới dừng ở quản lý vùng cấm nội bộ và phê duyệt tệp giấy phép tải lên; chưa có cổng kết nối chính thức với cơ quan cấp phép bay quốc gia. | Cao | Xây dựng bộ chuyển đổi chuẩn hóa biểu mẫu xin phép bay điện tử xuất PDF/XML sẵn sàng kết nối khi có API chính thức. |
| `GAP-02` | Thanh toán thương mại thật & Hóa đơn điện tử | Luồng VietQR/IPN đã sẵn sàng ở mức cấu hình/staging; chưa ký hợp đồng chính thức cổng thanh toán doanh nghiệp và chưa kết nối nhà cung cấp hóa đơn điện tử thuế. | Cao | Tích hợp chính thức cổng thanh toán doanh nghiệp (SePay/VNPay Production) và API hóa đơn điện tử (MISA/VNPT). |
| `GAP-03` | Thử nghiệm bay UAV phần cứng thực địa | `Edge Agent` và mô phỏng 3D đã kiểm chứng tốt trên dữ liệu tổng hợp/MAVLink giả lập, chưa có bộ bằng chứng bay thực địa với UAV KV260 thật ngoài trời. | Cao | Tổ chức thử nghiệm thực địa có giám sát trên 1 bộ UAV thật để hiệu chuẩn độ trễ MAVLink, ngưỡng mất sóng và SOH pin thực tế. |
| `GAP-04` | Đăng nhập một lần (SSO) liên miền sản xuất | Ba cổng Web (`customer`, `operations`, `admin`) hoạt động ổn định trên cùng máy chủ/môi trường nhưng chưa triển khai máy chủ danh tính SSO liên miền (OIDC/SAML) độc lập. | Trung bình | Triển khai máy chủ định danh tập trung hoặc cơ chế token exchange chuẩn OIDC cho các tên miền phụ tách biệt. |
| `GAP-05` | Chống gian lận đa phiên & Cảnh báo bất thường tài chính | Chưa có mô-đun phát hiện tự động giao dịch rút tiền bất thường (velocity check) hoặc chia nhỏ đơn hàng trục lợi hoa hồng. | Trung bình | Bổ sung quy tắc giới hạn hạn mức rút tiền/ngày theo cấp độ uy tín NCC và xác thực 2FA bắt buộc trước mọi lệnh duyệt chi. |
| `GAP-06` | Chính sách lưu trữ dài hạn & Lưu trữ lạnh Media | Khi quy mô khách hàng tăng mạnh, dữ liệu video 4K/ảnh khảo sát tăng nhanh theo cấp số nhân dù đã có Drive Pool. | Trung bình | Thiết lập vòng đời lưu trữ theo gói cước (tự động chuyển sang kho lạnh sau 90/180 ngày và thông báo trước 14 ngày). |
| `GAP-07` | Kiểm thử tải (Load/Stress Test) quy mô lớn | Đã có nền tảng `load-baseline` và tối ưu chỉ mục `V65`, nhưng chưa chạy diễn tập chịu tải đồng thời 1.000+ kết nối WebSocket Telemetry/Chat trên cụm nhiều máy chủ. | Trung bình | Bổ sung kịch bản kiểm thử tải k6/Locust định kỳ và triển khai Redis Pub/Sub cho WebSocket khi mở rộng đa nút Backend. |

## 11.2 Danh mục rủi ro nghiệp vụ và biện pháp kiểm soát

| Mã rủi ro | Rủi ro tiềm ẩn | Tác động | Biện pháp kiểm soát đã có / đề xuất |
|---|---|---|---|
| `RSK-01` | Bay vào vùng cấm hoặc bay khi thời tiết nguy hiểm gây tai nạn | Rất cao | Đã cưỡng chế chặn vùng `PROHIBITED`, bắt buộc giấy phép `VERIFIED` ở `RESTRICTED`, chặn cất cánh khi `NO_GO` và khóa không cho tắt thông báo `AIRSPACE`. |
| `RSK-02` | Rò rỉ ảnh/video khảo sát riêng tư giữa các khách hàng | Rất cao | Đã áp dụng cô lập sở hữu dữ liệu, cổng `StorageGateway` kiểm tra quyền, liên kết tải ngắn hạn và mã băm SHA-256. |
| `RSK-03` | Xung đột trùng lịch UAV/phi công hoặc trừ âm kho thiết bị | Cao | Đã khóa giao dịch nguyên tử giữ chỗ kho và kiểm tra giao cắt khoảng thời gian phân công. |
| `RSK-04` | Gian lận thanh toán IPN giả mạo hoặc rút vượt số dư ví NCC | Rất cao | Đã xác thực chữ ký IPN, chống trùng giao dịch, tách `balance_available` vs `balance_pending_escrow` và ghi sổ cái bất biến. |
| `RSK-05` | Mất quyền truy cập quản trị hệ thống do thao tác nhầm | Cao | Đã triển khai `AccessRecoveryGuard` chặn tự khóa và chặn gỡ quyền quản trị viên hoạt động cuối cùng. |
| `RSK-06` | Gián đoạn lưu trữ khi một tài khoản Google Drive hết dung lượng/bị giới hạn | Trung bình | Đã triển khai đa node Drive Pool (`MOST_FREE_SPACE`), phát hiện `QUOTA_FULL`/`DOWN` và di chuyển tệp giữ nguyên link. |
| `RSK-07` | Mất dữ liệu nhiệm vụ cứu hộ SAR khi UAV bay vào vùng không có sóng 4G/5G | Cao | Đã triển khai `offline_spool` trên `Edge Agent` lưu tạm và đồng bộ bù khi có kết nối lại. |
| `RSK-08` | Chậm phản hồi hỗ trợ hoặc chậm thẩm định hồ sơ NCC làm giảm trải nghiệm | Trung bình | Đã xây dựng `SLA Intelligence`, câu trả lời nhanh CSKH và cảnh báo quá hạn tự động `AdminAlert`. |

## 11.3 Danh mục 14 quyết định nghiệp vụ còn mở (`Q-01` đến `Q-14`)

Các quyết định chính sách dưới đây cần Chủ đầu tư / Ban điều hành doanh nghiệp chốt chính thức trước khi thương mại hóa rộng rãi:

| Mã | Vấn đề nghiệp vụ cần ra quyết định | Phương án đề xuất của nhóm BA |
|---|---|---|
| `Q-01` | Mức tỷ lệ phí hoa hồng sàn 3P (`platform_fee`) theo từng loại hình (`FLIGHT_SERVICE`, `WET_LEASE`, `DRY_LEASE`) | Đề xuất 8% cho dịch vụ trọn gói, 6% cho thuê ướt và 5% cho thuê khô; lưu theo từng đơn tại thời điểm chốt. |
| `Q-02` | Thời hạn tự động giải ngân Escrow nếu khách hàng không bấm nghiệm thu và không khiếu nại | Đề xuất tự động giải ngân sau 72 giờ kể từ khi NCC nộp đầy đủ sản phẩm bàn giao hợp lệ. |
| `Q-03` | Chính sách phí phạt hủy nhiệm vụ sát giờ bay (dưới 24 giờ / dưới 6 giờ) | Đề xuất miễn phí hủy trước 24 giờ; giữ lại 20% phí chuẩn bị nếu hủy sát giờ không do thời tiết `NO_GO`. |
| `Q-04` | Có bắt buộc hoàn thành khóa Học viện An toàn bay trước khi NCC được xuất bản tin đầu tiên không | Đề xuất bắt buộc vượt qua bài kiểm tra an toàn cơ bản (≥ 80%) đối với Phi công NCC mới. |
| `Q-05` | Ngưỡng số dư tối thiểu và chu kỳ duyệt lệnh rút tiền NCC (`Payout`) | Đề xuất tối thiểu 500.000 VND/lệnh và cam kết SLA duyệt chi trong 24 giờ làm việc. |
| `Q-06` | Ngưỡng gió giật (m/s) và chỉ số Kp mặc định kích hoạt `NO_GO` theo từng khung thân (`RTK`, `SAR`, `VTOL`) | Đề xuất cho phép cấu hình ngưỡng riêng theo từng khung thân thay vì 1 ngưỡng chung toàn đội bay. |
| `Q-07` | Quy trình xử lý bồi thường khi nhiệm vụ chuyển `FAILED` do lỗi thiết bị vs lỗi thời tiết bất khả kháng | Lỗi thiết bị: hoàn 100% hoặc bay bù miễn phí; thời tiết bất khả kháng: dời lịch miễn phí sang khung giờ `GO`. |
| `Q-08` | Thời gian lưu trữ tối đa của tệp Media bàn giao theo từng gói cước khách hàng | Đề xuất 90 ngày (Gói Cơ bản), 365 ngày (Doanh nghiệp), không giới hạn cho gói lưu trữ riêng. |
| `Q-09` | Có bắt buộc bật 2FA cho 100% tài khoản Quản trị và Kế toán trên môi trường thương mại không | Khuyến nghị **Bắt buộc 100%** đối với mọi tài khoản nắm quyền `ADMIN`, `PAYOUT_MANAGE`, `USER_PERMISSION_MANAGE`. |
| `Q-10` | Công thức chuẩn tính tỷ lệ hoàn thành nhiệm vụ trong báo cáo KPI điều hành | Đề xuất `COMPLETED / (COMPLETED + FAILED)` tách riêng tỷ lệ hủy (`CANCELLED`) và từ chối (`REJECTED`). |
| `Q-11` | Chính sách lưu trữ dữ liệu bảo mật của nhiệm vụ Cứu hộ SAR phối hợp cơ quan chức năng | Đề xuất đánh dấu cờ bảo mật riêng, giới hạn quyền tải chỉ cho Chỉ huy SAR và xuất gói bàn giao mã hóa. |
| `Q-12` | Mức trần dung lượng tối đa mỗi tệp video 4K/Orthomosaic tải qua cổng Web vs Mobile | Đề xuất Web hỗ trợ tải phân mảnh (chunked upload) đến 5 GB/tệp; Mobile giới hạn 500 MB/tệp. |
| `Q-13` | Cơ chế xác thực định danh điện tử (eKYC) tự động cho 8 nhóm hồ sơ NCC ở giai đoạn mở rộng | Giai đoạn đầu duy trì thẩm định thủ công bởi con người; giai đoạn mở rộng tích hợp OCR/eKYC hỗ trợ tiền kiểm. |
| `Q-14` | Mô hình cấp phép đa đơn vị (Multi-Tenant Enterprise) cho doanh nghiệp lớn muốn dùng đội bay riêng | Mở rộng trường `organization_id` để các tập đoàn tự quản lý trạm, phi công và ngân sách nội bộ trên nền tảng. |

## 11.4 Lộ trình mở rộng kiến trúc và sản phẩm (Scaling Roadmap)

| Giai đoạn | Mốc thời gian dự kiến | Mục tiêu trọng tâm | Hạng mục triển khai chính |
|---|---|---|---|
| **Giai đoạn 1 — Chuẩn hóa Thương mại (v4.1)** | Quý I / 2027 | Sẵn sàng vận hành doanh thu thật | Ký cổng VietQR/IPN thương mại, tích hợp hóa đơn điện tử, bắt buộc 2FA Quản trị/Tài chính, diễn tập bay thực địa 1 UAV KV260 thật, hoàn tất 12 kịch bản UAT. |
| **Giai đoạn 2 — Mở rộng Quy mô Sàn 3P (v4.5)** | Quý II – III / 2027 | Phủ đa tỉnh thành & chịu tải lớn | Triển khai Redis Pub/Sub cho WebSocket đa nút, kiểm thử tải 1.000+ kết nối đồng thời, eKYC/OCR hỗ trợ duyệt hồ sơ NCC nhanh, nâng cấp định tuyến AI Router & chống gian lận rút tiền. |
| **Giai đoạn 3 — Hệ sinh thái Kinh tế Tầm thấp (v5.0)** | Quý IV / 2027+ | Enterprise Multi-Tenant & Kết nối UTM | Triển khai SSO OIDC liên miền, chế độ Multi-Tenant cho doanh nghiệp lớn, kết nối chuẩn quản lý giao thông không lưu tầm thấp (UTM) và kết nối cổng dịch vụ công cấp phép bay tự động. |

---

# TỔNG KẾT TÀI LIỆU

Tài liệu Phân tích Nghiệp vụ **UAV PAS Platform v4.0** đã tổng hợp và chuẩn hóa toàn bộ yêu cầu nghiệp vụ của hệ thống dựa trên kiểm kê thực tế mã nguồn (`commit 76a96828` · `61` nhóm API · `81` bảng Flyway `V1–V73` · `197` màn hình 4 nền tảng · `16` miền nghiệp vụ · `150` PBIs · `565` Test Cases) cùng cơ cấu phối hợp của nhóm 3 thành viên lớp **BCSE2023 — Trường Đại học Việt Nhật (Nguyễn Xuân Phát, Đoàn Kinh Quốc, Lương Gia Khánh)**. Đây là đường cơ sở thống nhất phục vụ hội đồng thẩm định, phát triển tiếp nối, kiểm thử hồi quy và chuyển giao vận hành thương mại.
