# CHƯƠNG 1. TỔNG QUAN DỰ ÁN, MỤC TIÊU NGHIỆP VỤ VÀ TỔ CHỨC NHÓM

## 1.1 Bối cảnh và bài toán nghiệp vụ cần giải quyết

Hoạt động cung ứng dịch vụ máy bay không người lái (UAV) dân sự đòi hỏi sự phối hợp chặt chẽ giữa nhiều chủ thể và nguồn lực có tính ràng buộc cao về an toàn hàng không: khách hàng đặt dịch vụ, nhà cung cấp đội bay, bộ phận điều phối trạm mặt đất, phi công điều khiển, kỹ thuật viên bảo trì, hệ thống giám sát thời tiết — không phận và bộ phận kế toán — quản trị.

Trong mô hình vận hành thủ công hiện nay, chuỗi quy trình này bộc lộ sáu điểm nghẽn nghiêm trọng:

1. **Phân mảnh thông tin yêu cầu và điều phối:** Yêu cầu đặt bay, lịch sử thay đổi, trạng thái thiết bị và tệp bàn giao nằm rời rạc trên nhiều kênh, khiến khách hàng không nắm được tiến độ còn điều phối viên dễ phân công trùng lịch UAV, phi công hoặc thiếu pin/cảm biến tại trạm.
2. **Thiếu kiểm soát an toàn tiền phi có hệ thống:** Việc tra cứu vùng cấm bay (No-Fly Zone), xác minh giấy phép bay và đánh giá gió, mưa, tầm nhìn, bão từ (chỉ số Kp) phụ thuộc vào thao tác thủ công của từng phi công, tiềm ẩn rủi ro mất an toàn bay và vi phạm quy định pháp lý không phận.
3. **Khó mở rộng năng lực cung ứng khi vượt quá đội bay nội bộ:** Nếu chỉ dựa vào đội bay tự sở hữu (1P), đơn vị vận hành không thể đáp ứng nhu cầu tăng đột biến theo mùa vụ hoặc trải rộng nhiều địa phương, trong khi việc hợp tác với nhà cung cấp bên ngoài (3P) lại thiếu cơ chế thẩm định pháp lý (KYC), chào giá minh bạch (RFQ) và bảo vệ dòng tiền (ví ký quỹ Escrow).
4. **Rủi ro thất thoát tư liệu và hạn chế hạ tầng lưu trữ:** Dữ liệu khảo sát UAV (ảnh độ phân giải cao, video 4K, dữ liệu nhiệt, bản đồ) có dung lượng lớn, dễ vượt hạn mức lưu trữ đơn lẻ và tiềm ẩn nguy cơ truy cập trái phép giữa các khách hàng khác nhau.
5. **Chậm trễ bảo trì và thiếu dự báo sức khỏe thiết bị:** Không theo dõi tập trung giờ bay tích lũy, chu kỳ pin và lịch bảo trì định kỳ khiến UAV dễ phát sinh sự cố giữa nhiệm vụ hoặc bị điều phối khi đang quá hạn bảo dưỡng.
6. **Thiếu kênh cảnh báo khẩn cấp và kiểm toán truy vết:** Trong các nhiệm vụ cứu hộ tìm kiếm (SAR) hoặc cảnh báo vi phạm không phận, thông báo dễ bị trôi hoặc bị người dùng tắt nhầm; đồng thời thiếu nhật ký kiểm toán bất biến để đối soát trách nhiệm khi xảy ra sự cố hay tranh chấp thanh toán.

**UAV PAS Platform** giải quyết triệt để sáu bài toán trên bằng cách hợp nhất toàn bộ vòng đời nghiệp vụ vào một nền tảng duy nhất với 16 miền chức năng liên thông, phục vụ trên 4 nền tảng giao diện tách biệt theo vai trò và đồng bộ trực tiếp với thiết bị biên trên UAV.

![H01. Sơ đồ Ngữ cảnh Hệ thống Nền tảng UAV PAS Platform](../figures_v4/H01_context_system.png)

## 1.2 Mô hình kinh doanh hợp nhất (1P + 3P + Edge)

Nền tảng UAV PAS vận hành đồng thời hai mô hình kinh doanh bổ trợ lẫn nhau trên cùng một lõi dữ liệu, phân quyền và thanh toán:

| Trụ cột mô hình | Tên gọi | Cơ chế vận hành nghiệp vụ | Dòng giá trị & Doanh thu |
|---|---|---|---|
| **Trụ cột 1 (1P)** | **Điều phối Nội bộ & Doanh nghiệp (Managed Operations)** | Khách hàng tạo yêu cầu nhiệm vụ bay (hoặc dự án dài hạn); bộ phận điều phối nội bộ thẩm định an toàn, gán Trạm căn cứ, UAV, Phi công và giữ chỗ thiết bị kho; phi công bay thực tế, nộp Media Geotagged và hệ thống cấp chứng nhận nghiệm thu. | Phí dịch vụ theo gói cước, hạn mức sử dụng (`UserQuota`), hợp đồng dự án và dịch vụ bay trực tiếp. |
| **Trụ cột 2 (3P)** | **Sàn Giao dịch Dịch vụ UAV Trung gian (Aerial Marketplace)** | Các Nhà cung cấp cá nhân hoặc doanh nghiệp sau khi qua thẩm định pháp lý 8 loại giấy tờ (`VERIFIED`) được đăng tin cung cấp dịch vụ bay (`FLIGHT_SERVICE`), thuê ướt (`WET_LEASE`), thuê khô (`DRY_LEASE`) hoặc tham gia chào giá RFQ (`MissionBid`). Tiền khách hàng được giữ tại Ví ký quỹ (`Escrow`) và chỉ giải ngân vào Ví NCC khi nghiệm thu đạt. | Phí hoa hồng nền tảng (`platform_fee`), phí xác minh/duyệt tin nổi bật và đối soát thanh toán tự động qua VietQR. |
| **Trụ cột 3 (Edge & AI)** | **Tác nhân Biên, Cứu hộ SAR & Đào tạo An toàn** | Kết nối trực tiếp thiết bị biên KV260 qua giao thức MAVLink để truyền Telemetry thời gian thực, chạy nhận diện AI (YOLOv8s/nhiệt) kể cả khi mất mạng (`Offline Spool`), mô phỏng/phát lại quỹ đạo 3D và đào tạo chứng nhận quy trình an toàn bay qua Học viện E-Learning. | Gia tăng biên lợi nhuận công nghệ, đảm bảo tiêu chuẩn an toàn hàng không và khóa chặt hệ sinh thái người dùng. |

## 1.3 Mục tiêu nghiệp vụ (`OBJ-01` đến `OBJ-10`)

| Mã | Mục tiêu nghiệp vụ | Giá trị cốt lõi mang lại | Tiêu chí đo lường nghiệm thu |
|---|---|---|---|
| `OBJ-01` | Chuẩn hóa tiếp nhận & theo dõi yêu cầu bay 1P | Khách hàng theo dõi xuyên suốt từ tạo nháp đến tải kết quả bàn giao | 100% nhiệm vụ đi qua đúng chuỗi 10 trạng thái và ghi nhận timeline đầy đủ |
| `OBJ-02` | Điều phối tài nguyên không xung đột | Loại bỏ trùng lịch UAV/phi công và thiếu hụt phụ kiện kho | Chặn 100% ca phân công trùng khung giờ hoặc thiết bị đang bảo trì/hết tồn |
| `OBJ-03` | Cưỡng chế an toàn tiền phi (Không phận & Thời tiết) | Giảm thiểu rủi ro bay vào vùng cấm hoặc bay trong thời tiết nguy hiểm | Tự động yêu cầu giấy phép khi chạm vùng hạn chế và khóa cất cánh khi `NO_GO` |
| `OBJ-04` | Vận hành Sàn 3P minh bạch & an toàn dòng tiền | Kết nối cung — cầu đa nhà cung cấp mà không lo gian lận thanh toán | 100% NCC phải duyệt đủ 8 nhóm hồ sơ; 100% đơn 3P đi qua Ví Ký quỹ Escrow |
| `OBJ-05` | Bàn giao tư liệu đúng chủ sở hữu & không gián đoạn lưu trữ | Bảo mật ảnh/video khảo sát riêng tư, mở rộng dung lượng linh hoạt | Chặn 100% truy cập chéo tài khoản; hỗ trợ Google Drive Pool không gãy link |
| `OBJ-06` | Chủ động bảo trì & dự báo sức khỏe đội bay (SOH) | Ngăn chặn sự cố kỹ thuật giữa ca bay, kiểm soát chi phí vật tư | Tự động cảnh báo lịch `DUE/OVERDUE` và khóa điều phối UAV đang `MAINTENANCE` |
| `OBJ-07` | Hỗ trợ cứu hộ khẩn cấp SAR & tập dượt bay 3D | Tăng tốc độ định vị mục tiêu và giảm rủi ro cho phi công mới | Cảnh báo SAR mức `CRITICAL` không thể bị tắt nhầm; phát lại quỹ đạo 3D mượt |
| `OBJ-08` | Chuẩn hóa năng lực an toàn qua Học viện E-Learning | Đảm bảo khách hàng, NCC và phi công nắm vững quy trình pháp lý — an toàn | Theo dõi tiến độ từng bài học, slide và tài nguyên đính kèm theo tài khoản |
| `OBJ-09` | Giao tiếp thời gian thực & cảnh báo đa kênh minh bạch | Giảm độ trễ xử lý hỗ trợ và đảm bảo người dùng nhận đủ thông tin quan trọng | Chat 5 trạng thái đồng bộ Web/Mobile; quản trị tập trung 9 nhóm thông báo |
| `OBJ-10` | Kiểm soát phân quyền chặt chẽ & truy vết kiểm toán 100% | Đáp ứng yêu cầu quản trị nội bộ, giải trình sự cố và mở rộng đa ngôn ngữ | Áp dụng 58 mã quyền RBAC, bảo vệ chống khóa nhầm quản trị cuối cùng, Audit 100% thao tác nhạy cảm |

## 1.4 Phạm vi sản phẩm (In-Scope & Out-of-Scope)

### 1.4.1 Phạm vi nằm trong hệ thống (In-Scope)

Hệ thống bao phủ trọn vẹn **16 miền nghiệp vụ** triển khai đồng bộ trên **4 nền tảng giao diện** (`197` màn hình thực tế), **1 lõi nghiệp vụ tập trung** (`61` nhóm API · `~462` endpoints · `81` bảng dữ liệu `V1–V73`) và **1 tác nhân biên (`Edge Agent`)**:

![H02. Bản đồ 16 Miền Nghiệp vụ & 4 Nền tảng Giao diện UAV PAS](../figures_v4/H02_16_domains_map.png)

| Nhóm phạm vi | Chi tiết phạm vi đã xây dựng |
|---|---|
| **Website Công khai & Cổng Khách hàng (`customer/` — 41 màn hình)** | Trang chủ, dịch vụ, bảng giá, FAQ, đa ngôn ngữ `VI/EN/JA`; đăng ký/đăng nhập/2FA; đặt bay 1P, quản lý dự án; Sàn 3P, tìm dịch vụ, gửi RFQ; bản đồ thời tiết & điểm bay đã lưu; thanh toán VietQR, ví & hóa đơn; Học viện; hồ sơ & quản lý đội bay cho Nhà cung cấp 3P; Chat hỗ trợ 5 trạng thái & Trợ lý AI. |
| **Cổng Vận hành & Điều phối (`operations/` — 36 màn hình)** | Tổng quan vận hành; tiếp nhận & phân công nhiệm vụ; quản lý trạm, đội bay UAV, kho thiết bị; trung tâm bay trực tuyến, Telemetry, giả lập & Replay 3D; cứu hộ SAR AI; bảo trì định kỳ, phiếu sửa chữa & SOH; kho Media bàn giao; thông báo & nhật ký vận hành. |
| **Cổng Quản trị Hệ thống (`admin/` — 63 màn hình)** | Dashboard tổng quan & SLA Intelligence; quản lý tài khoản, 58 quyền RBAC & mẫu vai trò; thẩm định hồ sơ NCC (8 giấy tờ), duyệt tin đăng 3P & giấy phép bay; vẽ vùng cấm bay & cấu hình nguồn thời tiết; quản lý gói cước, đối soát hóa đơn, duyệt rút tiền NCC; quản trị cụm Google Drive Pool; quản trị 9 nhóm thông báo; trung tâm Chat hỗ trợ & AI Router; quản trị Học viện, i18n, Webhook, cấu hình hệ thống, cảnh báo & Audit Log. |
| **Ứng dụng Di động (`mobile/` — 57 màn hình)** | Ứng dụng React Native (Expo) hỗ trợ đủ 3 nhóm vai trò (Khách hàng, Vận hành/Phi công, Quản trị), đồng bộ tự động hợp đồng dữ liệu và từ điển với bản Web, nhận thông báo đẩy iOS/Android và Chat hỗ trợ 5 trạng thái. |
| **Tác nhân Biên (`edge/`)** | Cầu nối MAVLink, mô-đun nhận diện AI biên (`dpu_detector`), hàng đợi lưu đệm ngoại tuyến (`offline_spool`) và đồng bộ đám mây (`cloud_client`). |

### 1.4.2 Phạm vi loại trừ khỏi đường cơ sở hiện tại (Out-of-Scope)

Để đảm bảo tính trung thực trong nghiệm thu, các hạng mục sau **chưa thuộc phạm vi xác nhận sản xuất chính thức** ở phiên bản v4.0 (được ghi nhận rõ trong Chương 11 để làm lộ trình mở rộng):

1. Kết nối trực tiếp cổng dịch vụ công của Cục Tác chiến / Bộ Quốc phòng để cấp phép bay tự động theo thời gian thực (hiện hệ thống quản lý quy trình nộp hồ sơ, đối chiếu vùng không phận và phê duyệt nội bộ).
2. Chứng nhận kiểm thử bay thực địa với đội UAV phần cứng thương mại ngoài trời (hiện đã kiểm chứng trên bộ giả lập bay 3D, Telemetry tổng hợp và kiểm thử mô-đun Edge Agent).
3. Đăng nhập một lần (SSO) liên miền hoàn chỉnh giữa nhiều tên miền sản xuất khác nhau qua hệ thống Identity Provider doanh nghiệp ngoài (hiện hỗ trợ đăng nhập độc lập an toàn từng cổng + OAuth Google/Apple + 2FA).
4. Thanh toán thẻ tín dụng quốc tế (Visa/Mastercard) và xuất hóa đơn điện tử kết nối trực tiếp Tổng cục Thuế (hiện hỗ trợ VietQR, chuyển khoản ngân hàng, Webhook IPN và xuất hóa đơn PDF chuẩn nền tảng).

## 1.5 Cơ cấu tổ chức nhóm, phân vai và ma trận RACI

Dự án được thực hiện bởi **nhóm 3 thành viên lớp BCSE2023 — Trường Đại học Việt Nhật (VJU)**, vận hành theo quy trình Scrum qua 5 Sprint (`01/10/2026 – 05/12/2026`) trên kho mã nguồn Monorepo tách cô lập thành **8 nhánh chuyên biệt** đồng bộ một chiều từ nhánh chuẩn `main`.

![H03. Tổ chức Nhóm 3 Thành viên, Phân công Vai trò & Kiến trúc 8 Nhánh](../figures_v4/H03_team_branches_raci.png)

### 1.5.1 Hồ sơ thành viên và phân công trách nhiệm

| STT | Họ và tên | MSSV | Lớp | Vai trò chính | Nhánh phụ trách | Phạm vi trách nhiệm cốt lõi |
|---:|---|---|---|---|---|---|
| 1 | **Nguyễn Xuân Phát** | `23110209` | BCSE2023 | Nhóm trưởng · Product Owner · Lead BA · Kiến trúc sư hệ thống & Backend/DB Lead | `main`, `backend`, `database`, `ba` | Chủ trì định hình yêu cầu nghiệp vụ, thiết kế kiến trúc tổng thể và CSDL (`V1–V73`, `81` bảng), xây dựng lõi Backend (`61` Controllers, `102` Services), tích hợp Weather/Airspace/Escrow/Drive Pool/Notification/Chat, quản trị hạ tầng VPS (`uav.all1.vn`) và phê duyệt tài liệu BA chuẩn. |
| 2 | **Đoàn Kinh Quốc** | `23110215` | BCSE2023 | BA phối hợp · Frontend Web Lead (3 cổng Web độc lập) | `customer`, `operations`, `admin` | Phối hợp đặc tả hành trình người dùng, thiết kế cấu trúc màn hình và kiểm tra luồng tương tác trên `140` trang Web (`41` Customer, `36` Operations, `63` Admin); đảm bảo chuẩn kiến trúc tầng dữ liệu frontend, đa ngôn ngữ `VI/EN/JA`, trải nghiệm bản đồ/3D và quy tắc thiết kế giao diện. |
| 3 | **Lương Gia Khánh** | `23110180` | BCSE2023 | BA phối hợp · Mobile App & SQA / QA Lead | `mobile`, `testcase` | Phối hợp xây dựng User Stories, Tiêu chí chấp nhận (`AC01..AC04`), đặc tả luồng di động (`57` màn hình Expo đồng bộ hợp đồng với Web), quản lý Product Backlog (`150` PBIs), bộ `565` Test Cases E2E, bộ kiểm thử tự động (`1.758+` tests), kiểm định Postman API (`0` lỗi 500) và quản lý Nhật ký lỗi (`42` Bugs). |

### 1.5.2 Ma trận phân công trách nhiệm RACI theo 16 miền nghiệp vụ

*(Quy ước: **R** = Responsible — Trực tiếp thực hiện; **A** = Accountable — Chịu trách nhiệm phê duyệt cuối; **C** = Consulted — Tham vấn chuyên môn; **I** = Informed — Được cập nhật thông tin)*

| Mã | Miền nghiệp vụ | Nguyễn Xuân Phát (`23110209`) | Đoàn Kinh Quốc (`23110215`) | Lương Gia Khánh (`23110180`) |
|---|---|---|---|---|
| `M01` | Danh tính, Xác thực 2FA & Bảo mật | **A / R** (Backend/DB/Security) | **R** (Web Auth Flows) | **R / C** (Mobile Auth & QA) |
| `M02` | Phân quyền RBAC & Mẫu vai trò | **A / R** (58 mã quyền, Guard) | **R** (Admin RBAC Matrix UI) | **C / R** (Test ma trận quyền) |
| `M03` | Đội bay UAV, Trạm căn cứ & Kho thiết bị | **A / R** (Logic kho & chống trùng) | **R** (Operations Fleet/Inv UI) | **R** (Mobile Ops & E2E Tests) |
| `M04` | Đặt lịch & Điều phối Nhiệm vụ bay 1P | **A / R** (Workflow 10 trạng thái) | **R** (Customer + Ops Mission UI) | **R** (Mobile Mission & UAT) |
| `M05` | Telemetry trực tuyến, Giả lập 3D & Edge | **A / R** (Telemetry, Edge, 3D API) | **R** (3D Replay & Flight Ops UI) | **C / R** (Kiểm thử mô phỏng) |
| `M06` | Cứu hộ Tìm kiếm (SAR) & AI | **A / R** (SAR Engine, AI Router) | **R** (SAR Console & AI Chat UI) | **R** (Mobile Alert & SAR QA) |
| `M07` | Không phận (Airspace) & Giấy phép bay | **A / R** (GeoJSON, Permit Logic) | **R** (Vẽ vùng cấm & Map UI) | **C / R** (Test kiểm tra tọa độ) |
| `M08` | Thời tiết & An toàn tiền phi (NOAA Kp) | **A / R** (Open-Meteo/OWM/AES) | **R** (Hiển thị dự báo & GO/NO_GO) | **R** (Test độ phủ 99% & UI) |
| `M09` | Bảo trì định kỳ, Sửa chữa & SOH | **A / R** (SOH, Repair, Material) | **R** (Maintenance & Cost UI) | **C / R** (Test khóa UAV bảo trì) |
| `M10` | Học viện Đào tạo An toàn (E-Learning) | **A / R** (Course/Lesson/Progress) | **R** (Academy Web & Admin CMS) | **R** (Mobile Learning & QA) |
| `M11` | Sàn Giao dịch 3P, KYC NCC & Báo giá RFQ | **A / R** (KYC 8 giấy tờ, RFQ/Order) | **R** (Marketplace & Provider UI) | **R** (Mobile Marketplace & E2E) |
| `M12` | Thanh toán VietQR, Ví Ký quỹ & Hóa đơn | **A / R** (VietQR, IPN, Escrow, Ledger) | **R** (Billing, Payout, PDF UI) | **R** (Test đối soát & chống trùng) |
| `M13` | Lưu trữ Media, R2/MinIO & Drive Pool | **A / R** (StorageGateway, Drive Pool) | **R** (Admin Drive Pool & Viewer) | **C / R** (Test tải/xem an toàn) |
| `M14` | Trung tâm Thông báo 9 nhóm & Push | **A / R** (Policy khóa an toàn, WS) | **R** (Toast nổi & Preference UI) | **R** (iOS/Android Push & QA) |
| `M15` | Chat Hỗ trợ 5 trạng thái & Đa ngôn ngữ | **A / R** (WS 5 trạng thái, i18n API) | **R** (Chat UI & Web VI/EN/JA) | **R** (Mobile Chat offline/retry) |
| `M16` | SLA Intelligence, Cảnh báo, Báo cáo & Audit | **A / R** (Audit, SLA, Webhook) | **R** (Admin Dashboard & Reports) | **A / R** (SQA Metrics & Báo cáo) |

### 1.5.3 Phân bổ lộ trình 5 Sprint và cổng kiểm định chất lượng

| Sprint | Thời gian | Mốc CSDL (Flyway) | Trọng tâm bàn giao nghiệp vụ | PBI | Story Points | Test Cases |
|---|---|---|---|---:|---:|---:|
| **Sprint 1** | 01/10 – 17/10/2026 | `V1 – V25` | Nền tảng Danh tính, RBAC, Trạm, UAV, Kho, Đặt bay 1P, Media, Bảo trì, Hóa đơn, Học viện bản đầu | 45 | 126 | 172 |
| **Sprint 2** | 18/10 – 05/11/2026 | `V26 – V52` | Thời tiết & NOAA Kp, Không phận, Giả lập 3D & Replay, Cứu hộ SAR AI, Chat hỗ trợ, KYC Nhà cung cấp (8 giấy tờ) | 32 | 98 | 122 |
| **Sprint 3** | 06/11 – 15/11/2026 | `V53 – V55` | Sàn Giao dịch 3P, Báo giá RFQ, Ví Ký quỹ Escrow, Thanh toán VietQR/IPN, Rút tiền NCC, Ứng dụng Mobile 3 vai trò | 24 | 81 | 90 |
| **Sprint 4** | 15/11 – 19/11/2026 | `V56 – V58` | Cụm Google Drive Storage Pool, Trung tâm Thông báo 9 nhóm khóa an toàn, Chat hỗ trợ & AI 5 trạng thái | 25 | 83 | 93 |
| **Sprint 5 & Ổn định** | 18/11 – 05/12/2026 | `V59 – V73` | Đa ngôn ngữ `VI/EN/JA`, Phi công NCC, Tối ưu chỉ mục truy vấn, Mã hóa PII AES-256-GCM, Khóa ngưỡng coverage kiểm thử (`1.758+` tests) | 24 | 79 | 88 |
| **Tổng** | **01/10 – 05/12/2026** | **`V1 – V73` (81 bảng)** | **Hoàn thiện đồng bộ toàn bộ 16 miền trên 4 nền tảng** | **150** | **467** | **565** |
