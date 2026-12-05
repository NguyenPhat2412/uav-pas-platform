# KIỂM SOÁT TÀI LIỆU VÀ PHIÊN BẢN

## Thông tin chung của tài liệu

| Thuộc tính | Giá trị |
|---|---|
| **Mã tài liệu** | `UAVPAS-BA-4.0` |
| **Tên tài liệu** | Tài liệu Phân tích Nghiệp vụ Toàn diện (Business Analysis Specification v4.0) |
| **Tên dự án** | Nền tảng Điều phối Dịch vụ bay & Sàn Giao dịch UAV Dân sự (Low-Altitude Economy UAV Platform-as-a-Service — **UAV PAS Platform**) |
| **Đơn vị thực hiện** | Nhóm Sinh viên Khóa BCSE2023 — Khoa Công nghệ và Kỹ thuật Tiên tiến, Trường Đại học Việt Nhật (VJU — ĐHQGHN) |
| **Nhóm tác giả** | Nguyễn Xuân Phát (`23110209`) · Đoàn Kinh Quốc (`23110215`) · Lương Gia Khánh (`23110180`) |
| **Ngày phát hành** | Tháng 12 năm 2026 |
| **Mốc đồng bộ mã nguồn** | Nhánh chuẩn `main` · Commit `76a96828` · Flyway `V1–V73` (`81` bảng CSDL) · `61` Controllers (`~462` API) · `197` màn hình trên 4 nền tảng + Edge Agent |
| **Môi trường vận hành** | Production VPS `https://uav.all1.vn` · Local Stack (`:8080`, `:3100`, `:3200`, `:3300`, `:8081`) |
| **Chuẩn định dạng** | Khổ A4, lề 3/2/2/2 cm, 100% phông *Times New Roman*, nền trắng chữ đen theo quy chuẩn báo cáo VJU |

## Lịch sử sửa đổi phiên bản

| Phiên bản | Ngày cập nhật | Người thực hiện | Tóm tắt nội dung thay đổi |
|---|---|---|---|
| `v1.0` | 11/07/2026 | Nguyễn Xuân Phát | Xây dựng khung BA nền tảng ban đầu (tầm nhìn, phạm vi MVP, khung nghiệm thu). |
| `v2.0` | 07/10/2026 | Nguyễn Xuân Phát | Hoàn thiện BA Phase 1 (Danh tính, RBAC, Trạm, Đội UAV, Kho, Media, Audit) và thiết kế Phase 2 (Đặt nhiệm vụ bay). |
| `v3.0` | 17/10/2026 | Nguyễn Xuân Phát · Đoàn Kinh Quốc | Hợp nhất 6 mốc M1–M6, bổ sung bảo trì, hạn mức, hóa đơn, luồng ngoại lệ, từ điển dữ liệu và ma trận truy vết. |
| `v3.1` | 08/11/2026 | Nguyễn Xuân Phát · Lương Gia Khánh | Bổ sung mô hình 3D đa khung thân (`RTK/SAR/VTOL`), Replay quỹ đạo 3D, phân tích SOH và chứng nhận nghiệm thu tự động. |
| **`v4.0`** | **05/12/2026** | **Nguyễn Xuân Phát · Đoàn Kinh Quốc · Lương Gia Khánh** | **Hợp nhất toàn diện 100% mã nguồn đến `V73` (`16` miền nghiệp vụ, `197` màn hình, `81` bảng, `150` PBIs / `118` User Stories), bổ sung Sàn 3P Marketplace, Báo giá RFQ, Ví Ký quỹ Escrow, Thời tiết & Không phận, Cứu hộ SAR AI, Học viện E-Learning, Cụm Google Drive Storage Pool, Thông báo 9 nhóm, Chat 5 trạng thái, RACI nhóm 3 thành viên, 25 sơ đồ phân tích và 24 ảnh giao diện thực tế.** |

## Đối tượng sử dụng tài liệu

| Đối tượng | Mục đích sử dụng chính |
|---|---|
| **Chủ dự án / Hội đồng đánh giá** | Thẩm định phạm vi nghiệp vụ, mô hình kinh doanh 1P+3P, cơ cấu phân vai nhóm 3 thành viên, mức độ hoàn thiện và bằng chứng kiểm chứng. |
| **Người phân tích nghiệp vụ (BA)** | Quản lý đường cơ sở yêu cầu (`OBJ`, `FR`, `BR`, `UC`, `NFR`), kiểm soát thay đổi và truy vết chéo toàn dự án. |
| **Nhóm phát triển (Web / Mobile / Backend / Edge)** | Nắm rõ quy tắc nghiệp vụ, máy trạng thái, cô lập dữ liệu, validation trường và luồng ngoại lệ để triển khai đồng bộ không lệch hợp đồng. |
| **Đội ngũ Đảm bảo chất lượng (SQA / QA)** | Xây dựng, duy trì và đối chiếu `565` kịch bản kiểm thử (`AC01..AC04`), kiểm thử hồi quy và tổ chức nghiệm thu UAT 4 nền tảng. |
| **Nhân sự vận hành & Điều phối bay** | Chuẩn hóa quy trình tiếp nhận yêu cầu, đánh giá an toàn tiền phi, điều phối thiết bị, bảo trì định kỳ và xử lý cứu hộ SAR. |

---

# LỜI NÓI ĐẦU

Kinh tế tầm thấp (Low-Altitude Economy) với trọng tâm là các dịch vụ sử dụng máy bay không người lái (UAV) đang phát triển nhanh chóng trong các lĩnh vực khảo sát địa hình, giám sát hạ tầng, quay chụp trên không, thu thập dữ liệu nông nghiệp và tìm kiếm cứu nạn (SAR). Tuy nhiên, hoạt động cung ứng dịch vụ UAV thực tế thường bị phân mảnh giữa nhiều công cụ rời rạc: tiếp nhận đơn hàng qua điện thoại, quản lý đội bay và pin bằng bảng tính, kiểm tra thời tiết và vùng cấm bay thủ công, bàn giao tệp ảnh/video qua liên kết thiếu kiểm soát và đối soát thanh toán rời rạc.

**UAV PAS Platform** được nhóm sinh viên lớp **BCSE2023 — Trường Đại học Việt Nhật (ĐHQGHN)** gồm **Nguyễn Xuân Phát (`23110209`)**, **Đoàn Kinh Quốc (`23110215`)** và **Lương Gia Khánh (`23110180`)** thiết kế và phát triển nhằm giải quyết bài toán trên thông qua một nền tảng thống nhất kết hợp hai mô hình: **Điều phối dịch vụ bay nội bộ (1P Managed Operations)** và **Sàn giao dịch dịch vụ UAV trung gian (3P Aerial Marketplace)**, đồng bộ trên **3 cổng Web độc lập** (`Customer`, `Operations`, `Admin`), **ứng dụng di động đa nền tảng** (`Mobile`) và **tác nhân biên gắn UAV** (`Edge Agent`).

Tài liệu Phân tích Nghiệp vụ phiên bản **v4.0** này được biên soạn theo nguyên tắc **Nguồn sự thật duy nhất (Single Source of Truth)**, quét đối chiếu toàn bộ mã nguồn thực tế tại mốc `commit 76a96828` (`73` kịch bản nâng cấp cơ sở dữ liệu `V1–V73`, `81` bảng dữ liệu, `61` nhóm chức năng API, `197` màn hình giao diện) kết hợp cùng hồ sơ Product Backlog `150` hạng mục và `565` kịch bản kiểm thử. Tài liệu phân tách rạch ròi giữa ba trạng thái: **Đã kiểm chứng thực tế**, **Hoàn thiện một phần (môi trường cục bộ/staging)** và **Đề xuất mở rộng**, bảo đảm tính trung thực khoa học và giá trị ứng dụng cao trong vận hành thực tế.

---

# DANH MỤC THUẬT NGỮ VÀ CHỮ VIẾT TẮT

| Ký hiệu / Thuật ngữ | Nghĩa đầy đủ | Giải thích trong phạm vi dự án UAV PAS |
|---|---|---|
| **1P (First-Party)** | Managed Operations | Mô hình nền tảng trực tiếp tiếp nhận yêu cầu, điều phối đội UAV, trạm và phi công nội bộ để thực hiện nhiệm vụ. |
| **3P (Third-Party)** | Aerial Marketplace | Mô hình sàn trung gian cho phép các Nhà cung cấp dịch vụ bay độc lập đăng tin, báo giá RFQ, thực hiện bay và nhận thanh toán qua ví ký quỹ. |
| **2FA / TOTP** | Two-Factor Authentication | Xác thực hai lớp sử dụng mã OTP theo thời gian (kèm mã khôi phục) để bảo vệ tài khoản nhạy cảm. |
| **AC** | Acceptance Criteria | Tiêu chí chấp nhận gắn với từng User Story (`AC01..AC04`), là căn cứ chấm đạt/không đạt khi kiểm thử. |
| **Airspace / NFZ** | No-Fly Zone | Vùng cấm bay (`PROHIBITED`), vùng hạn chế (`RESTRICTED`) hoặc vùng cảnh báo (`WARNING`) biểu diễn bằng đa giác/hình tròn địa lý. |
| **Audit Log** | Nhật ký kiểm toán | Bản ghi bất biến lưu người thực hiện, thời điểm, hành động, dữ liệu trước/sau và địa chỉ truy cập phục vụ tra soát. |
| **BA** | Business Analysis | Phân tích nghiệp vụ — xác định nhu cầu, quy trình, quy tắc, yêu cầu chức năng/phi chức năng và tiêu chí nghiệm thu. |
| **BR** | Business Rule | Quy tắc nghiệp vụ bắt buộc hệ thống phải cưỡng chế thực thi (ký hiệu `BR-01..BR-96`). |
| **Dry Lease / Wet Lease** | Thuê khô / Thuê ướt | Thuê khô: chỉ thuê thiết bị UAV; Thuê ướt: thuê trọn gói UAV kèm phi công vận hành và bảo hiểm. |
| **Edge Agent (KV260)** | Tác nhân xử lý biên | Phần mềm chạy trên phần cứng biên gắn UAV (Kria KV260), kết nối MAVLink, suy luận AI và đệm ngoại tuyến (`Offline Spool`). |
| **ERD** | Entity Relationship Diagram | Sơ đồ thực thể — quan hệ mô tả cấu trúc dữ liệu nghiệp vụ và liên kết giữa các bảng. |
| **Escrow** | Ví ký quỹ trung gian | Cơ chế nền tảng tạm giữ tiền thanh toán của khách hàng (`HELD`) và chỉ giải ngân (`RELEASED`) cho Nhà cung cấp khi nghiệm thu đạt. |
| **FR** | Functional Requirement | Yêu cầu chức năng cụ thể của hệ thống (ký hiệu `FR-01..FR-84`). |
| **Geotagged Media** | Tư liệu gắn tọa độ địa lý | Ảnh, video khảo sát hoặc bản đồ gắn siêu dữ liệu kinh độ, vĩ độ, độ cao và mã băm toàn vẹn SHA-256. |
| **GO / CAUTION / NO_GO** | Mức an toàn cất cánh | Kết luận đánh giá tiền phi từ thời tiết và chỉ số bão từ Kp; trạng thái `NO_GO` tự động chặn lệnh cất cánh. |
| **IPN** | Instant Payment Notification | Thông báo giao dịch thanh toán tức thì từ cổng ngân hàng/trung gian thanh toán gửi về hệ thống để gạch nợ tự động. |
| **Kp Index** | Chỉ số địa từ NOAA | Chỉ số đánh giá mức độ bão từ (0–9) ảnh hưởng trực tiếp tới độ ổn định tín hiệu vệ tinh GPS/RTK của UAV. |
| **KYC** | Know Your Customer / Provider | Quy trình thẩm định pháp lý Nhà cung cấp gồm 8 loại hồ sơ bắt buộc trước khi được phép cung ứng dịch vụ trên sàn 3P. |
| **MAVLink** | Micro Air Vehicle Link | Giao thức truyền thông tiêu chuẩn giữa bộ điều khiển bay UAV và trạm mặt đất/tác nhân biên. |
| **NFR** | Non-Functional Requirement | Yêu cầu phi chức năng về bảo mật, hiệu năng, khả dụng, mở rộng, pháp lý và đa ngôn ngữ (`NFR-01..NFR-28`). |
| **OBJ** | Business Objective | Mục tiêu nghiệp vụ cốt lõi của dự án (`OBJ-01..OBJ-10`). |
| **PBI** | Product Backlog Item | Hạng mục công việc trong Product Backlog (gồm 118 Tính năng, 10 Tìm hiểu kiến thức, 22 Việc kỹ thuật). |
| **RACI** | Responsible, Accountable, Consulted, Informed | Ma trận phân công trách nhiệm giữa các thành viên nhóm dự án. |
| **RBAC** | Role-Based Access Control | Cơ chế kiểm soát truy cập theo vai trò kết hợp mẫu vai trò và 58 mã quyền chi tiết (`PermissionCode`). |
| **RFQ** | Request for Quotation | Yêu cầu báo giá dự án bay cho phép nhiều Nhà cung cấp gửi đề xuất cạnh tranh (`MissionBid`). |
| **RTK / SAR / VTOL** | 3 loại khung thân UAV | `QUADCOPTER_RTK` (khảo sát chính xác cao), `HEXACOPTER_SAR` (cứu hộ 6 cánh), `VTOL_FIXED_WING` (cánh bằng cất hạ cánh thẳng đứng). |
| **SAR** | Search and Rescue | Nhiệm vụ tìm kiếm cứu nạn ưu tiên khẩn cấp có hỗ trợ AI nhận diện người/bất thường nhiệt (`YOLOv8s`). |
| **SLA** | Service Level Agreement | Cam kết mức chất lượng dịch vụ về thời gian phản hồi, xử lý sự cố và thời gian sẵn sàng hệ thống. |
| **SOH** | State of Health | Chỉ số dự báo sức khỏe đội bay và pin dựa trên giờ bay tích lũy, chu kỳ sạc và cảnh báo kỹ thuật. |
| **Storage Pool** | Cụm lưu trữ hợp nhất | Cơ chế gộp nhiều tài khoản Google Drive kết hợp Cloudflare R2/MinIO để lưu trữ tệp lớn tự động cân bằng dung lượng. |
| **Telemetry** | Dữ liệu đo xa thời gian thực | Chuỗi thông số bay (tọa độ, độ cao, vận tốc, hướng bay, % pin, trạng thái GPS) truyền liên tục về trung tâm điều hành. |
| **UAT** | User Acceptance Testing | Kiểm thử nghiệm thu người dùng cuối trước khi bàn giao vận hành chính thức. |
| **UC** | Use Case | Tình huống sử dụng mô tả tương tác giữa tác nhân và hệ thống để đạt một mục tiêu nghiệp vụ (`UC-01..UC-48`). |
| **VietQR** | Chuẩn mã QR chuyển khoản | Mã QR thanh toán ngân hàng động sinh theo từng hóa đơn/đơn hàng kèm mã tham chiếu đối soát tự động. |
