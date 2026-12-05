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

![H01. Sơ đồ Ngữ cảnh Hệ thống Nền tảng UAV PAS Platform](figures_v4/H01_context_system.png)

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

![H02. Bản đồ 16 Miền Nghiệp vụ & 4 Nền tảng Giao diện UAV PAS](figures_v4/H02_16_domains_map.png)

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

![H03. Tổ chức Nhóm 3 Thành viên, Phân công Vai trò & Kiến trúc 8 Nhánh](figures_v4/H03_team_branches_raci.png)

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

# CHƯƠNG 3. BẢN ĐỒ 4 NỀN TẢNG GIAO DIỆN VÀ 8 LUỒNG NGHIỆP VỤ END-TO-END

## 3.1 Tổng quan kiến trúc 4 nền tảng tách biệt

Để bảo đảm mỗi nhóm người dùng thao tác tập trung trên đúng không gian công việc, giảm nhiễu giao diện và cô lập ranh giới bảo mật, UAV PAS triển khai **4 nền tảng giao diện độc lập** dùng chung một lõi API nghiệp vụ:

| Nền tảng | Thư mục / Cổng mặc định | Đối tượng sử dụng chính | Số màn hình thực tế | Ngôn ngữ hỗ trợ |
|---|---|---|---:|---|
| **Website Công khai & Cổng Khách hàng** | `customer/` (`:3100`) | Khách vãng lai, Khách hàng 1P/3P, Nhà cung cấp 3P | **41** | Tiếng Việt, Anh, Nhật |
| **Cổng Vận hành & Điều phối** | `operations/` (`:3200`) | Điều phối viên, Phi công, Kỹ thuật viên bảo trì | **36** | Tiếng Việt, Anh, Nhật |
| **Cổng Quản trị Hệ thống** | `admin/` (`:3300`) | Quản trị hệ thống, Thẩm định đối tác, Kế toán, CSKH | **63** | Tiếng Việt, Anh, Nhật |
| **Ứng dụng Di động (iOS / Android)** | `mobile/` (`:8081` Expo) | Cả 3 vai trò: Khách hàng, Vận hành/Phi công, Quản trị | **57** | Tiếng Việt, Anh, Nhật |
| **Tổng cộng** | **4 nền tảng đồng bộ** | **Toàn bộ hệ sinh thái người dùng UAV PAS** | **197** | **Đồng bộ từ điển i18n** |

## 3.2 Danh mục đầy đủ 41 màn hình Website Công khai & Cổng Khách hàng (`customer/`)

| STT | Đường dẫn màn hình (Route) | Chức năng nghiệp vụ chính |
|---:|---|---|
| 1 | `/customer/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 2 | `/customer/register` | Đăng ký tài khoản mới |
| 3 | `/customer/billing` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 4 | `/customer/dashboard/analytics` | Phân tích số liệu hoạt động chi tiết |
| 5 | `/customer/dashboard` | Bảng tổng quan chỉ số điều hành theo vai trò |
| 6 | `/customer/missions/[id]/edit` | Chỉnh sửa thông tin nhiệm vụ đang ở trạng thái Nháp |
| 7 | `/customer/missions/[id]` | Chi tiết nhiệm vụ, timeline, bản đồ, thời tiết & tải Media |
| 8 | `/customer/missions/create` | Tạo mới yêu cầu nhiệm vụ bay (Bản nháp / Gửi duyệt) |
| 9 | `/customer/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 10 | `/customer/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 11 | `/customer/orders` | Quản lý đơn hàng dịch vụ, ký quỹ Escrow & nghiệm thu |
| 12 | `/customer/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 13 | `/customer/projects` | Quản lý dự án bay định kỳ / đa nhiệm vụ của khách hàng |
| 14 | `/customer/provider/fleet` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 15 | `/customer/provider/listings` | Đăng và quản lý tin dịch vụ bay / thuê UAV (3P) |
| 16 | `/customer/provider/onboarding` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 17 | `/customer/provider/orders` | Tiếp nhận, thực thi & bàn giao đơn hàng dịch vụ 3P |
| 18 | `/customer/provider/wallet` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 19 | `/customer/services/[slug]` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 20 | `/customer/services` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 21 | `/customer/training/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 22 | `/customer/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 23 | `/customer/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 24 | `/customer` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 25 | `/about` | Giới thiệu nền tảng UAV PAS |
| 26 | `/contact` | Liên hệ & gửi yêu cầu tư vấn công khai |
| 27 | `/credits` | Màn hình chức năng nghiệp vụ trong phân hệ credits |
| 28 | `/digital-twin` | Màn hình chức năng nghiệp vụ trong phân hệ digital-twin |
| 29 | `/faq` | Câu hỏi thường gặp về dịch vụ & an toàn bay |
| 30 | `/how-it-works` | Hướng dẫn quy trình đặt bay 4 bước |
| 31 | `/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 32 | `/` | Trang chủ / Màn hình khởi đầu của cổng |
| 33 | `/pricing` | Bảng giá dịch vụ & gói cước công khai |
| 34 | `/privacy` | Chính sách bảo mật dữ liệu cá nhân |
| 35 | `/providers/[slug]` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 36 | `/register` | Đăng ký tài khoản mới |
| 37 | `/services/[slug]` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 38 | `/services` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 39 | `/solutions/[slug]` | Giới thiệu giải pháp ứng dụng UAV theo ngành |
| 40 | `/solutions` | Giới thiệu giải pháp ứng dụng UAV theo ngành |
| 41 | `/terms` | Điều khoản sử dụng dịch vụ |

## 3.3 Danh mục đầy đủ 36 màn hình Cổng Vận hành & Điều phối (`operations/`)

| STT | Đường dẫn màn hình (Route) | Chức năng nghiệp vụ chính |
|---:|---|---|
| 1 | `/operations/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 2 | `/operations/assigned-missions` | Danh sách nhiệm vụ vận hành được phân công |
| 3 | `/operations/audit` | Tra cứu nhật ký kiểm toán bất biến (Audit Log) |
| 4 | `/operations/dispatch/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 5 | `/operations/dispatch` | Điều phối trạm, đội bay UAV, phi công & giữ chỗ thiết bị |
| 6 | `/operations/flight-ops` | Trung tâm điều hành bay trực tuyến, Telemetry & Replay 3D |
| 7 | `/operations/inventory` | Quản lý kho thiết bị (pin, camera, KV260), nhập/xuất/giữ chỗ |
| 8 | `/operations/maintenance` | Lập lịch bảo trì định kỳ, phiếu sửa chữa, vật tư & SOH |
| 9 | `/operations/media` | Quản lý tư liệu ảnh/video/PDF & bàn giao kết quả bay |
| 10 | `/operations/missions/[id]` | Chi tiết nhiệm vụ, timeline, bản đồ, thời tiết & tải Media |
| 11 | `/operations/missions/assigned` | Danh sách nhiệm vụ được giao cho phi công |
| 12 | `/operations/missions/dispatch` | Bảng điều phối & phân công tài nguyên cho nhiệm vụ |
| 13 | `/operations/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 14 | `/operations/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 15 | `/operations/orders` | Quản lý đơn hàng dịch vụ, ký quỹ Escrow & nghiệm thu |
| 16 | `/operations/overview` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 17 | `/operations/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 18 | `/operations/provider/fleet` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 19 | `/operations/provider/listings` | Đăng và quản lý tin dịch vụ bay / thuê UAV (3P) |
| 20 | `/operations/provider/onboarding` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 21 | `/operations/provider/orders/[missionId]/simulation` | Mô phỏng bay & tập dượt quỹ đạo 3D |
| 22 | `/operations/provider/orders` | Tiếp nhận, thực thi & bàn giao đơn hàng dịch vụ 3P |
| 23 | `/operations/provider/pilots` | Quản lý danh sách phi công của Nhà cung cấp 3P |
| 24 | `/operations/provider/wallet` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 25 | `/operations/sar-cockpit` | Điều phối & giám sát nhiệm vụ tìm kiếm cứu nạn (SAR AI) |
| 26 | `/operations/simulation` | Mô phỏng bay & tập dượt quỹ đạo 3D |
| 27 | `/operations/stations` | Quản lý trạm căn cứ UAV và sức chứa |
| 28 | `/operations/training/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 29 | `/operations/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 30 | `/operations/uavs` | Quản lý chi tiết đội bay UAV và lịch sử trạng thái |
| 31 | `/operations/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 32 | `/operations/admin/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 33 | `/operations/operations` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 34 | `/operations/operator/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 35 | `/operations` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 36 | `/page` | Màn hình chức năng nghiệp vụ trong phân hệ page |

## 3.4 Danh mục đầy đủ 63 màn hình Cổng Quản trị Hệ thống (`admin/`)

| STT | Đường dẫn màn hình (Route) | Chức năng nghiệp vụ chính |
|---:|---|---|
| 1 | `/admin/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 2 | `/admin/access-control` | Trung tâm kiểm soát truy cập & phân quyền hệ thống |
| 3 | `/admin/access-control/permissions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 4 | `/admin/access-control/role-matrix` | Ma trận phân quyền RBAC trực quan theo vai trò |
| 5 | `/admin/access-control/role-templates` | Quản lý mẫu vai trò hệ thống |
| 6 | `/admin/ai-router/conversations` | Quản trị định tuyến mô hình AI, nhật ký hội thoại & hạn mức |
| 7 | `/admin/ai-router` | Quản trị định tuyến mô hình AI, nhật ký hội thoại & hạn mức |
| 8 | `/admin/airspace` | Bản đồ vùng cấm bay, vùng hạn chế & quản lý giấy phép bay |
| 9 | `/admin/alerts` | Trung tâm cảnh báo hệ thống & an toàn bay |
| 10 | `/admin/audit-logs` | Tra cứu nhật ký kiểm toán bất biến (Audit Log) |
| 11 | `/admin/billing/invoices` | Quản lý hóa đơn thanh toán & xuất PDF |
| 12 | `/admin/billing/outbox` | Giám sát hàng đợi sự kiện tài chính & gửi lại giao dịch |
| 13 | `/admin/billing` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 14 | `/admin/billing/payouts` | Thẩm định và phê duyệt lệnh rút tiền Nhà cung cấp |
| 15 | `/admin/billing/plans` | Quản trị gói dịch vụ, bảng giá và hạn mức sử dụng |
| 16 | `/admin/billing/quotas` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 17 | `/admin/billing/transactions` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 18 | `/admin/dashboard` | Bảng tổng quan chỉ số điều hành theo vai trò |
| 19 | `/admin/device-keys` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 20 | `/admin/files` | Quản lý tệp tập trung & kiểm soát truy cập lưu trữ |
| 21 | `/admin/fleet-map` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 22 | `/admin/infrastructure/backups` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 23 | `/admin/infrastructure/database` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 24 | `/admin/infrastructure/deployment` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 25 | `/admin/infrastructure/email` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 26 | `/admin/infrastructure` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 27 | `/admin/infrastructure/storage` | Quản trị cụm Google Drive Storage Pool & di chuyển tệp |
| 28 | `/admin/marketplace/dispatch` | Điều phối trạm, đội bay UAV, phi công & giữ chỗ thiết bị |
| 29 | `/admin/marketplace/listings` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 30 | `/admin/marketplace/orders` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 31 | `/admin/marketplace` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 32 | `/admin/marketplace/payouts` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 33 | `/admin/marketplace/projects` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 34 | `/admin/marketplace/providers` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 35 | `/admin/marketplace/stats` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 36 | `/admin/notifications/modules` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 37 | `/admin/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 38 | `/admin/permissions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 39 | `/admin/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 40 | `/admin/reports` | Báo cáo tổng hợp hiệu suất, tài chính và vận hành |
| 41 | `/admin/role-matrix` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 42 | `/admin/role-templates` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 43 | `/admin/security` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 44 | `/admin/security/policy` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 45 | `/admin/security/secrets` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 46 | `/admin/security/sessions` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 47 | `/admin/services` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 48 | `/admin/settings` | Cấu hình tham số vận hành hệ thống & bảo mật |
| 49 | `/admin/support` | Chat hỗ trợ khách hàng 5 trạng thái & câu trả lời nhanh |
| 50 | `/admin/system-health` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 51 | `/admin/training/admin` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 52 | `/admin/training/customer` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 53 | `/admin/training/learn/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 54 | `/admin/training/operations` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 55 | `/admin/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 56 | `/admin/translations` | Giám sát SLA Intelligence & cảnh báo vi phạm cam kết |
| 57 | `/admin/uavs` | Quản lý chi tiết đội bay UAV và lịch sử trạng thái |
| 58 | `/admin/users/[id]` | Quản trị danh sách tài khoản, khóa/mở khóa & phân quyền |
| 59 | `/admin/users` | Quản trị danh sách tài khoản, khóa/mở khóa & phân quyền |
| 60 | `/admin/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 61 | `/admin/webhooks` | Quản trị đăng ký Webhook tích hợp ngoài & log gửi |
| 62 | `/admin` | Màn hình chức năng nghiệp vụ trong phân hệ admin |
| 63 | `/page` | Màn hình chức năng nghiệp vụ trong phân hệ page |

## 3.5 Danh mục đầy đủ 57 màn hình Ứng dụng Di động (`mobile/`)

| STT | Đường dẫn màn hình (Route) | Chức năng nghiệp vụ chính |
|---:|---|---|
| 1 | `/forgot-password` | Khôi phục / Đặt lại mật khẩu qua OTP |
| 2 | `/login` | Đăng nhập hệ thống (Email/OAuth/2FA) |
| 3 | `/register` | Đăng ký tài khoản mới |
| 4 | `/support` | Chat hỗ trợ khách hàng 5 trạng thái & câu trả lời nhanh |
| 5 | `/verify` | Xác thực tài khoản / OTP |
| 6 | `/+not-found` | Màn hình chức năng nghiệp vụ trong phân hệ +not-found |
| 7 | `/customer/account` | Thiết lập tài khoản, ngôn ngữ & tùy chọn cá nhân |
| 8 | `/customer/home` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 9 | `/customer/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 10 | `/customer/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 11 | `/customer/services` | Danh mục dịch vụ bay UAV thương mại & chi tiết gói |
| 12 | `/customer/account-more` | Thiết lập tài khoản, ngôn ngữ & tùy chọn cá nhân |
| 13 | `/customer/assistant` | Trợ lý AI hội thoại hỗ trợ nghiệp vụ bay & tra cứu |
| 14 | `/customer/billing` | Thanh toán VietQR, lịch sử giao dịch, hạn mức & hóa đơn |
| 15 | `/customer/invoices/[id]` | Tra cứu chi tiết hóa đơn & tải biên lai PDF |
| 16 | `/customer/marketplace/[slug]` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 17 | `/customer/marketplace/subscribe` | Sàn giao dịch dịch vụ bay 3P, duyệt đối tác & tin đăng |
| 18 | `/customer/mission/[id]/edit` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 19 | `/customer/mission/[id]` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 20 | `/customer/mission/create` | Màn hình chức năng nghiệp vụ trong phân hệ customer |
| 21 | `/customer/orders/[id]/tracking` | Quản lý đơn hàng dịch vụ, ký quỹ Escrow & nghiệm thu |
| 22 | `/customer/orders` | Quản lý đơn hàng dịch vụ, ký quỹ Escrow & nghiệm thu |
| 23 | `/customer/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 24 | `/customer/projects/[id]/edit` | Quản lý dự án bay định kỳ / đa nhiệm vụ của khách hàng |
| 25 | `/customer/projects/[id]` | Quản lý dự án bay định kỳ / đa nhiệm vụ của khách hàng |
| 26 | `/customer/projects/create` | Quản lý dự án bay định kỳ / đa nhiệm vụ của khách hàng |
| 27 | `/customer/provider/fleet` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 28 | `/customer/provider` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 29 | `/customer/provider/listings` | Đăng và quản lý tin dịch vụ bay / thuê UAV (3P) |
| 30 | `/customer/provider/onboarding` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 31 | `/customer/provider/orders` | Tiếp nhận, thực thi & bàn giao đơn hàng dịch vụ 3P |
| 32 | `/customer/provider/pilots` | Quản lý danh sách phi công của Nhà cung cấp 3P |
| 33 | `/customer/provider/wallet` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 34 | `/customer/providers/[slug]` | Cổng quản lý tổng hợp dành cho Nhà cung cấp dịch vụ 3P |
| 35 | `/customer/security` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 36 | `/customer/support` | Chat hỗ trợ khách hàng 5 trạng thái & câu trả lời nhanh |
| 37 | `/customer/training/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 38 | `/customer/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 39 | `/customer/training/lesson/[id]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 40 | `/customer/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 41 | `/` | Trang chủ / Màn hình khởi đầu của cổng |
| 42 | `/operations/account` | Thiết lập tài khoản, ngôn ngữ & tùy chọn cá nhân |
| 43 | `/operations/fleet` | Quản lý danh mục đội bay UAV, trạng thái & giờ bay |
| 44 | `/operations/missions` | Danh sách & bộ lọc quản lý nhiệm vụ bay |
| 45 | `/operations/sar` | Điều phối & giám sát nhiệm vụ tìm kiếm cứu nạn (SAR AI) |
| 46 | `/operations/weather` | Dự báo thời tiết, chỉ số bão từ NOAA Kp & gợi ý giờ bay đẹp |
| 47 | `/operations/admin-quick` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 48 | `/operations/assistant` | Trợ lý AI hội thoại hỗ trợ nghiệp vụ bay & tra cứu |
| 49 | `/operations/mission/[id]` | Màn hình chức năng nghiệp vụ trong phân hệ operations |
| 50 | `/operations/notifications` | Trung tâm thông báo 9 nhóm, chính sách khóa an toàn & tùy chọn |
| 51 | `/operations/profile` | Quản lý hồ sơ cá nhân, ảnh đại diện & bảo mật 2FA |
| 52 | `/operations/sar/[missionId]` | Điều phối & giám sát nhiệm vụ tìm kiếm cứu nạn (SAR AI) |
| 53 | `/operations/security` | Quản trị chính sách bảo mật, khóa thiết bị & OTP |
| 54 | `/operations/support` | Chat hỗ trợ khách hàng 5 trạng thái & câu trả lời nhanh |
| 55 | `/operations/training/[slug]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 56 | `/operations/training` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |
| 57 | `/operations/training/lesson/[id]` | Học viện đào tạo an toàn bay trực tuyến (khóa học, bài giảng, tiến độ) |

## 3.6 Đặc tả 8 luồng nghiệp vụ End-to-End cốt lõi

Toàn bộ hoạt động vận hành của nền tảng UAV PAS xoay quanh **8 chuỗi quy trình liên phòng ban (End-to-End)** sau đây, mỗi luồng đều có kiểm soát trạng thái, kiểm tra điều kiện an toàn và ghi nhận kiểm toán.

### 3.6.1 Luồng E2E-01 — Đặt lịch, Điều phối, Thực thi và Bàn giao Nhiệm vụ bay 1P

![H09. Luồng Nghiệp vụ End-to-End: Đặt lịch, Điều phối & Bàn giao Nhiệm vụ bay 1P](figures_v4/H09_flow_1p_mission.png)

- **Bước 1 — Khởi tạo bản nháp (`DRAFT`):** Khách hàng chọn loại dịch vụ bay (khảo sát, quay chụp, thu thập dữ liệu, thuê UAV), chọn dự án (nếu có), nhập vị trí tọa độ trên bản đồ, khung giờ dự kiến và mô tả yêu cầu. Hệ thống lưu bản nháp cho phép chỉnh sửa nhiều lần trước khi gửi.
- **Bước 2 — Gửi duyệt yêu cầu (`PENDING_CONFIRMATION`):** Khách hàng gửi duyệt. Hệ thống kiểm tra hợp lệ các trường bắt buộc, đối chiếu hạn mức gói dịch vụ (`UserQuota`) và đẩy thông báo nhóm `MISSION` tới bộ phận điều phối.
- **Bước 3 — Kiểm tra an toàn tiền phi & Xác nhận (`CONFIRMED`):** Điều phối viên rà soát phạm vi, kiểm tra vùng cấm bay/hạn chế (Airspace) và dự báo thời tiết/chỉ số Kp. Nếu không khả thi hoặc sai quy định, điều phối viên từ chối (`REJECTED`) kèm lý do bắt buộc; nếu đạt thì xác nhận (`CONFIRMED`).
- **Bước 4 — Phân công tài nguyên & Giữ chỗ kho (`RESOURCE_RESERVED` → `READY`):** Điều phối viên gán Trạm căn cứ, UAV (trạng thái `AVAILABLE`, không trùng ca bay), Phi công được chỉ định và giữ chỗ pin/camera/KV260 tại kho. Khi đủ 4 điều kiện (Trạm, UAV, Phi công, Giấy phép bay hợp lệ), nhiệm vụ chuyển `READY`.
- **Bước 5 — Thực thi bay & Ghi Telemetry (`IN_PROGRESS`):** Trước khi bấm Bắt đầu bay, hệ thống tái kiểm tra an toàn thời tiết; nếu `NO_GO` thì khóa cất cánh và tạo cảnh báo. Khi `GO`/`CAUTION`, phi công được phân công khởi động ca bay, hệ thống ghi chuỗi Telemetry thời gian thực.
- **Bước 6 — Nộp tư liệu Geotagged & Nghiệm thu (`COMPLETED`):** Phi công tải lên ảnh/video/báo cáo kết quả gắn tọa độ địa lý và mã băm toàn vẹn; đóng nhiệm vụ. Hệ thống tự động hoàn trả thiết bị giữ chỗ về kho, sinh Chứng nhận Nghiệm thu tự động, ghi Audit Log và cấp quyền tải có thời hạn cho đúng khách hàng sở hữu.

### 3.6.2 Luồng E2E-02 — Sàn Giao dịch 3P, Báo giá Cạnh tranh (RFQ) và Ví Ký quỹ (Escrow)

![H10. Luồng Nghiệp vụ Sàn Giao dịch Dịch vụ bay 3P, Báo giá RFQ & Ví Ký quỹ (Escrow)](figures_v4/H10_flow_3p_marketplace.png)

- **Bước 1 — Khám phá dịch vụ hoặc phát hành RFQ:** Khách hàng tìm kiếm tin đăng đã duyệt (`PUBLISHED`) theo loại hình (`FLIGHT_SERVICE`, `WET_LEASE`, `DRY_LEASE`) và mô hình giá (`PER_HOUR`, `PER_HECTARE`, `PER_DAY`, `PER_PACKAGE`), hoặc phát hành yêu cầu báo giá mở (`OPEN_RFQ`).
- **Bước 2 — Chào giá cạnh tranh (`MissionBid`):** Các Nhà cung cấp đã xác minh (`VERIFIED`) xem yêu cầu RFQ và nộp đề xuất giá, tiến độ và đội bay dự kiến (`PENDING`). NCC có thể rút báo giá (`WITHDRAWN`) trước khi khách chọn.
- **Bước 3 — Đặt đơn & Ký quỹ an toàn (`UNFUNDED` → `HELD`):** Khách hàng chọn tin đăng hoặc chấp nhận một báo giá (`ACCEPTED` — các báo giá còn lại tự động chuyển `REJECTED`), tạo đơn hàng 3P và quét mã VietQR thanh toán. Khi ngân hàng báo IPN thành công, tiền được khóa tại Ví Ký quỹ (`HELD`).
- **Bước 4 — Thực hiện dịch vụ & Bàn giao:** NCC xác nhận tiếp nhận đơn (`ACCEPTED`), phân công phi công và UAV thuộc đội bay riêng, thực hiện bay theo đúng quy định an toàn không phận và tải sản phẩm bàn giao lên hệ thống.
- **Bước 5 — Nghiệm thu, Giải ngân & Rút tiền (`RELEASED` → `PAID`):** Khách hàng xác nhận nghiệm thu đạt (hoặc hệ thống xử lý sau thời hạn đối soát không khiếu nại). Tiền ký quỹ được giải ngân (`RELEASED`) vào số dư khả dụng trên `ProviderWallet` sau khi khấu trừ phí nền tảng; NCC gửi lệnh rút tiền và Kế toán/Admin duyệt chi (`PAID`). Nếu có tranh chấp (`DISPUTED`), Admin phân xử hoàn tiền (`REFUNDED`) hoặc giải ngân một phần/toàn bộ.

### 3.6.3 Luồng E2E-03 — Kiểm tra An toàn Tiền phi (Không phận & Thời tiết NOAA Kp)

![H11. Quy trình Đánh giá An toàn Tiền phi: Kiểm tra Vùng cấm bay & Thời tiết (GO / CAUTION / NO_GO)](figures_v4/H11_flow_preflight_safety.png)

- **Bước 1 — Kiểm tra hình học Không phận:** Khi khách hàng, NCC hoặc điều phối viên chọn tọa độ và độ cao bay, hệ thống đối chiếu điểm/vùng bay với danh mục `airspace_zones` (`CIRCLE`/`POLYGON`). Vùng `PROHIBITED` chặn ngay lập tức; vùng `RESTRICTED` bắt buộc chuyển trạng thái phép bay sang `PENDING` và yêu cầu tải giấy phép được duyệt (`VERIFIED`).
- **Bước 2 — Thu thập dữ liệu Thời tiết & Địa từ:** Hệ thống truy vấn nhà cung cấp thời tiết cấu hình (Open-Meteo hoặc OpenWeatherMap có API key mã hóa AES-256-GCM) kết hợp chỉ số bão từ Kp từ NOAA và lưu đệm (`weather_observations_cache`) nhằm tối ưu hiệu năng.
- **Bước 3 — Chấm điểm An toàn & Phân loại 4 mức:** Đánh giá tổng hợp tốc độ gió, gió giật, lượng mưa, tầm nhìn và chỉ số Kp thành 4 mức: `GO` (an toàn bay), `CAUTION` (cảnh báo lưu ý), `NO_GO` (nguy hiểm — cấm bay) hoặc `UNAVAILABLE` (mất nguồn dữ liệu). Đồng thời đề xuất các khung giờ bay đẹp trong nhiều ngày tiếp theo.
- **Bước 4 — Cưỡng chế chặn cất cánh & Cảnh báo khẩn:** Khi kết quả là `NO_GO`, hệ thống tự động khóa nút bắt đầu bay, sinh `AdminAlert` và đẩy thông báo nhóm `AIRSPACE` (nhóm an toàn bị khóa không cho tắt nhầm) tới điều phối viên và quản trị viên.

### 3.6.4 Luồng E2E-04 — Đăng ký và Thẩm định Hồ sơ Pháp lý Nhà cung cấp (KYC 8 Giấy tờ)

![H12. Quy trình Đăng ký & Thẩm định Hồ sơ Pháp lý Nhà cung cấp (8 Loại Giấy tờ)](figures_v4/H12_flow_provider_kyc.png)

- **Bước 1 — Khởi tạo hồ sơ NCC (`DRAFT`):** Người dùng đăng ký trở thành Nhà cung cấp (loại hình Cá nhân `INDIVIDUAL` hoặc Doanh nghiệp `COMPANY`), khai báo mã số thuế, thông tin liên hệ và tài khoản ngân hàng nhận tiền.
- **Bước 2 — Nộp đủ 8 nhóm chứng từ pháp lý:** NCC tải lên bộ chứng từ gồm: `IDENTITY_CARD`, `BUSINESS_LICENSE` (với DN), `PILOT_CERTIFICATE`, `UAV_REGISTRATION`, `INSURANCE_POLICY`, `FLIGHT_OPERATION_PERMIT`, `PLATFORM_FEE_AGREEMENT` và `TAX_SETTLEMENT_DOSSIER`.
- **Bước 3 — Thẩm định từng chứng từ (`PENDING_REVIEW`):** Chuyên viên thẩm định có quyền `MARKETPLACE_MODERATE` xem trực tiếp tài liệu qua bộ xem an toàn, chấm `APPROVED` hoặc `REJECTED` kèm lý do rõ ràng cho từng loại giấy tờ.
- **Bước 4 — Kích hoạt quyền kinh doanh (`VERIFIED`):** Khi toàn bộ giấy tờ bắt buộc đạt `APPROVED`, hồ sơ NCC chuyển `VERIFIED`, hệ thống tự động khởi tạo `ProviderWallet`, mở quyền đăng tin dịch vụ, quản lý phi công/UAV riêng và ghi nhận Audit Log. Nếu bị từ chối hoặc vi phạm nghiêm trọng, Admin chuyển `REJECTED` hoặc đình chỉ `SUSPENDED`.

### 3.6.5 Luồng E2E-05 — Dự báo Sức khỏe Đội bay (SOH), Bảo trì Định kỳ và Sửa chữa

![H13. Quy trình Dự báo Sức khỏe Đội bay (SOH), Bảo trì Định kỳ & Sửa chữa Vật tư](figures_v4/H13_flow_maintenance_soh.png)

- **Bước 1 — Theo dõi giờ bay & Chỉ số SOH:** Sau mỗi nhiệm vụ hoàn thành hoặc phiên mô phỏng/Telemetry, hệ thống tích lũy giờ bay, số chu kỳ pin và các cảnh báo bất thường để ước tính sức khỏe thiết bị (SOH).
- **Bước 2 — Cảnh báo lịch bảo trì định kỳ (`UPCOMING` → `DUE` → `OVERDUE`):** Khi UAV chạm ngưỡng giờ bay hoặc chu kỳ lịch bảo dưỡng, hệ thống chuyển trạng thái đến hạn (`DUE`) hoặc quá hạn (`OVERDUE`), phát cảnh báo nhóm `MAINTENANCE`.
- **Bước 3 — Mở phiếu sửa chữa & Khóa điều phối UAV:** Kỹ thuật viên mở phiếu sửa chữa (`RepairStatus: OPEN`), hệ thống tự động chuyển UAV sang `MAINTENANCE` để chặn điều phối viên gán UAV vào nhiệm vụ mới.
- **Bước 4 — Xuất vật tư, Sửa chữa & Nghiệm thu (`IN_PROGRESS` → `COMPLETED`):** Kỹ thuật viên xuất linh kiện thay thế từ kho (`repair_materials`), cập nhật chi phí vật tư, thực hiện kiểm tra an toàn sau sửa và đóng phiếu (`COMPLETED`), đưa UAV trở lại trạng thái `AVAILABLE`.

### 3.6.6 Luồng E2E-06 — Điều phối Cứu hộ Tìm kiếm (SAR), Edge AI (KV260) và Replay 3D

![H14. Quy trình Cứu hộ Tìm kiếm (SAR), Xử lý AI Biên (KV260 Edge) & Giả lập Quỹ đạo 3D](figures_v4/H14_flow_sar_edge_3d.png)

- **Bước 1 — Khởi tạo nhiệm vụ SAR khẩn cấp:** Chỉ huy/điều phối tạo nhiệm vụ SAR mức ưu tiên `URGENT`, khoanh vùng tìm kiếm, đánh dấu vị trí nhìn thấy cuối cùng (`last_known_location`) và kích hoạt trạng thái `SEARCHING`.
- **Bước 2 — Tập dượt mô phỏng 3D đa khung thân:** Phi công có thể chạy giả lập bay 3D theo đúng khung thân (`QUADCOPTER_RTK`, `HEXACOPTER_SAR`, `VTOL_FIXED_WING`) và địa hình khu vực trước khi triển khai thực tế.
- **Bước 3 — Xử lý AI biên & Đệm ngoại tuyến (`KV260_EDGE` / `CLOUD_GPU`):** Tác nhân biên `Edge Agent` kết nối bộ điều khiển bay qua MAVLink, chạy mô hình `OBJECT_DETECTION_YOLOV8S` / `PERSON_SEARCH` / `THERMAL_ANOMALY`. Nếu khu vực cứu hộ mất sóng di động, dữ liệu được lưu tạm vào `offline_spool` và tự động đồng bộ bù ngay khi có mạng.
- **Bước 4 — Định vị mục tiêu, Báo động khẩn & Phát lại Replay 3D:** Khi AI phát hiện đối tượng khả nghi, hệ thống phát cảnh báo `CRITICAL` thuộc nhóm `SAR` (bắt buộc hiển thị, không cho tắt), chuyển trạng thái `TARGET_LOCATED` → `RESCUED`, lưu toàn bộ lịch sử để phát lại Replay 3D phục vụ rút kinh nghiệm.

### 3.6.7 Luồng E2E-07 — Thanh toán VietQR, Xác nhận IPN Tự động, Hạn mức và Hóa đơn PDF

![H15. Quy trình Thanh toán VietQR, Xác nhận IPN Tự động, Hạn mức & Hóa đơn PDF](figures_v4/H15_flow_payment_billing.png)

- **Bước 1 — Khởi tạo hóa đơn & Sinh mã VietQR động:** Khi khách hàng nâng cấp gói dịch vụ (`ServicePlan`) hoặc thanh toán đơn hàng, hệ thống tạo hóa đơn `PENDING` và sinh mã VietQR động gắn mã tham chiếu duy nhất.
- **Bước 2 — Tiếp nhận IPN & Chống gạch nợ trùng lặp:** Sau khi khách hàng chuyển khoản, cổng thanh toán gửi Webhook IPN về hệ thống. Lõi xử lý xác thực chữ ký, kiểm tra tính duy nhất của mã giao dịch (Idempotency) để bảo đảm không bao giờ cộng trùng hạn mức hay ghi có trùng ví.
- **Bước 3 — Kích hoạt quyền lợi & Xuất Hóa đơn PDF:** Hóa đơn chuyển `PAID`, hệ thống cập nhật `UserQuota` (hoặc khóa tiền vào Escrow nếu là đơn 3P), sinh tệp Hóa đơn PDF chuẩn để khách hàng tải về và gửi thông báo nhóm `BILLING`. Trường hợp khách chuyển khoản thủ công thiếu mã tham chiếu, quản trị viên tài chính thực hiện đối soát và xác nhận kèm nhật ký kiểm toán.

### 3.6.8 Luồng E2E-08 — Cụm Lưu trữ Google Drive Pool, Thông báo 9 Nhóm và Chat 5 Trạng thái

![H16. Luồng Lưu trữ Google Drive Pool, Trung tâm Thông báo 9 Nhóm & Chat Hỗ trợ 5 Trạng thái](figures_v4/H16_flow_storage_notif_chat.png)

- **Bước 1 — Lưu trữ phân tán & Xem tệp không gãy liên kết:** Quản trị viên kết nối nhiều tài khoản Google Drive vào cụm `StoragePool` (hỗ trợ OAuth2 hoặc Service Account), chọn chiến lược phân bổ (`MOST_FREE_SPACE`, `MODULE_PRIORITY`, `ROUND_ROBIN`). Khi di chuyển tệp từ kho cũ sang kho mới, `StorageGateway` giữ nguyên đường dẫn truy cập công khai/bảo vệ và hỗ trợ xem trực tiếp ảnh/video/PDF ngay trong trình duyệt và Mobile.
- **Bước 2 — Điều phối Thông báo 9 nhóm có khóa an toàn:** Mọi sự kiện hệ thống được phân loại về đúng 9 nhóm (`SAR`, `AIRSPACE`, `MISSION`, `MARKETPLACE`, `BILLING`, `SUPPORT`, `MAINTENANCE`, `STORAGE`, `SYSTEM`) theo 3 mức độ (`INFO`, `ACTION`, `CRITICAL`). Quản trị viên cấu hình khóa bảo vệ đối với `SAR` và `AIRSPACE` để người dùng không thể tắt nhầm; các nhóm khác cho phép cá nhân hóa theo từng tài khoản và đẩy đồng thời dạng nổi màn hình (toast kèm âm thanh) và Push Web/iOS/Android.
- **Bước 3 — Giao tiếp Chat Hỗ trợ & Trợ lý AI 5 trạng thái:** Tin nhắn khách hàng gửi hiển thị tức thì ở trạng thái `1. Đang gửi` giúp gõ liên tiếp mượt mà; khi mất kết nối tự chuyển `5. Không gửi được · Thử lại` ngay dưới bong bóng tin; khi máy chủ xác nhận chuyển `2. Đã gửi`, đối phương trực tuyến chuyển `3. Đã nhận` và khi mở đọc chuyển `4. Đã xem` kèm tên người đọc và thời điểm chính xác.

# CHƯƠNG 4. MÁY TRẠNG THÁI (STATE MACHINES) VÀ DANH MỤC QUY TẮC NGHIỆP VỤ (BR)

## 4.1 Đặc tả 5 máy trạng thái cốt lõi

Từ **68 tập giá trị Enum** được định nghĩa trong lõi nghiệp vụ (`commit 76a96828`), hệ thống cưỡng chế **5 máy trạng thái chuyển đổi nghiêm ngặt**. Mọi yêu cầu nhảy cóc trạng thái hoặc đảo ngược trạng thái kết thúc đều bị từ chối ở cấp nghiệp vụ (`409 Conflict` / `422 Unprocessable Entity`).

### 4.1.1 Máy trạng thái 1 — Vòng đời Nhiệm vụ bay (`MissionStatus`)

![H17. Sơ đồ Trạng thái Vòng đời Nhiệm vụ bay (MissionStatus)](figures_v4/H17_state_mission.png)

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

![H18. Sơ đồ Trạng thái Đơn hàng Sàn 3P & Ví Ký quỹ (EscrowStatus)](figures_v4/H18_state_order_escrow.png)

| Tập trạng thái | Chuỗi chuyển đổi hợp lệ | Ràng buộc khóa dòng tiền & Nghiệm thu |
|---|---|---|
| `ProviderOrderStatus` | `PENDING_DISPATCH / OPEN_RFQ` → `PENDING_PROVIDER` → `ACCEPTED` hoặc `DECLINED` | Nếu NCC từ chối (`DECLINED`) hoặc quá hạn phản hồi, hệ thống mở điều chuyển sang NCC khác hoặc hoàn ký quỹ cho khách hàng. |
| `EscrowStatus` | `UNFUNDED` → `HELD` → `RELEASED` (hoặc `HELD` → `DISPUTED` → `REFUNDED` / `RELEASED`) | Tuyệt đối không giải ngân khi chưa đạt `HELD` và chưa có xác nhận nghiệm thu/quyết định phân xử tranh chấp của Admin. |

### 4.1.3 Máy trạng thái 3 — Đội bay UAV, Phiếu Sửa chữa & Lịch Bảo trì

![H19. Sơ đồ Trạng thái Đội bay UAV, Phiếu Sửa chữa & Lịch Bảo trì](figures_v4/H19_state_uav_maintenance.png)

- **Đội bay (`UavStatus`):** `AVAILABLE` ↔ `IN_MISSION` (tự động đồng bộ theo nhiệm vụ); `AVAILABLE / IN_MISSION` → `MAINTENANCE` (khi mở phiếu sửa chữa hoặc quá hạn bảo trì nghiêm trọng); `MAINTENANCE` → `AVAILABLE` (chỉ khi đóng phiếu sửa `COMPLETED`); `MAINTENANCE / AVAILABLE` → `RETIRED` (ngưng khai thác vĩnh viễn).
- **Phiếu sửa chữa (`RepairStatus`):** `OPEN` → `IN_PROGRESS` → `COMPLETED` (hoặc `OPEN` → `CANCELLED`). Không cho đóng phiếu `COMPLETED` khi chưa ghi nhận kết luận kiểm thử an toàn.
- **Lịch bảo trì (`DueStatus`):** Hệ thống tự động cập nhật theo giờ bay/ngày đến hạn: `UPCOMING` → `DUE` → `OVERDUE` (hoặc tạm ngưng `PAUSED` có lý do).

### 4.1.4 Máy trạng thái 4 — Hóa đơn Thanh toán & Lệnh Rút tiền Nhà cung cấp

![H20. Sơ đồ Trạng thái Hóa đơn Thanh toán & Lệnh Rút tiền Nhà cung cấp](figures_v4/H20_state_invoice_payout.png)

- **Hóa đơn (`InvoiceStatus`):** `PENDING` → `PAID` (qua IPN hợp lệ hoặc đối soát chuyển khoản ngân hàng) | `FAILED` | `CANCELLED`. Hóa đơn đã `PAID` là bất biến, không được xóa hay sửa số tiền.
- **Lệnh rút tiền (`PayoutStatus`):** `PENDING` → `PAID` (Admin có quyền `PAYOUT_MANAGE` duyệt chi và gắn mã tham chiếu ngân hàng) hoặc `PENDING` → `REJECTED` (bắt buộc nêu lý do và tự động cộng trả lại số dư khả dụng trên `ProviderWallet` kèm bản ghi sổ cái `WalletTransaction`).

### 4.1.5 Máy trạng thái 5 — Chat Hỗ trợ 5 Trạng thái & Phê duyệt Giấy phép bay

![H21. Sơ đồ Trạng thái Chat Hỗ trợ 5 Trạng thái & Phê duyệt Giấy phép bay](figures_v4/H21_state_chat_permit.png)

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

# CHƯƠNG 5. ĐẶC TẢ YÊU CẦU CHỨC NĂNG (FR) VÀ TÌNH HUỐNG SỬ DỤNG (UC) CHO 16 MIỀN NGHIỆP VỤ

## 5.1 Tổng quan biểu đồ Use Case hệ thống

Chương này đặc tả chi tiết toàn bộ **84 Yêu cầu Chức năng (`FR-01` đến `FR-84`)** và **48 Tình huống Sử dụng cốt lõi (`UC-01` đến `UC-48`)** bao phủ đủ **16 miền nghiệp vụ** của nền tảng UAV PAS. Mọi mô tả Use Case đều được viết thuần theo góc nhìn nghiệp vụ và người dùng cuối, không pha trộn thuật ngữ triển khai mã nguồn, kèm đầy đủ **tiền điều kiện, luồng chính, luồng rẽ nhánh, luồng ngoại lệ — khôi phục** và liên kết tới mã quy tắc nghiệp vụ (`BR-*`).

![H04. Sơ đồ Use Case Tổng thể Toàn nền tảng UAV PAS](figures_v4/H04_usecase_overall.png)

![H05. Sơ đồ Use Case Cổng Khách hàng & Website Công khai](figures_v4/H05_usecase_customer.png)

![H07. Sơ đồ Use Case Cổng Vận hành, Điều phối, Phi công & Kỹ thuật](figures_v4/H07_usecase_operations.png)

---

## 5.2 Miền M01 — Danh tính, Hồ sơ và Bảo mật 2FA (`FR-01` – `FR-06` · `UC-01` – `UC-03`)

### Bảng yêu cầu chức năng Miền M01
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-01` | Đăng ký tài khoản mới | Cho phép người dùng tạo tài khoản bằng họ tên, email, mật khẩu và số điện thoại; tự động kiểm tra trùng email và kích hoạt vai trò Khách hàng mặc định. | Khách vãng lai | `BR-01` |
| `FR-02` | Đăng nhập đa phương thức & Điều hướng sau đăng nhập | Hỗ trợ đăng nhập bằng email/mật khẩu hoặc tài khoản Google/Apple; tự động đưa người dùng quay lại đúng trang nội bộ họ đã truy cập trước khi bị yêu cầu đăng nhập. | Mọi người dùng | `BR-02`, `BR-05` |
| `FR-03` | Xác thực hai lớp (TOTP 2FA) & Mã khôi phục | Cho phép bật/tắt 2FA bằng ứng dụng sinh mã OTP, cấp 10 mã khôi phục dùng một lần và yêu cầu xác minh mã ở mỗi phiên đăng nhập mới. | Mọi người dùng | `BR-03` |
| `FR-04` | Quên mật khẩu & Đổi mật khẩu an toàn | Gửi mã OTP/liên kết đặt lại mật khẩu có thời hạn qua email; thu hồi toàn bộ phiên đăng nhập cũ ngay khi đổi mật khẩu thành công. | Mọi người dùng | `BR-04` |
| `FR-05` | Quản lý hồ sơ cá nhân & Ảnh đại diện | Cho phép cập nhật họ tên, số điện thoại, ảnh đại diện và tùy chọn ngôn ngữ; cảnh báo xung đột khi mở sửa đồng thời trên hai tab trình duyệt. | Mọi người dùng | `BR-01`, `BR-88` |
| `FR-06` | Quản lý Khóa thiết bị Edge (`DeviceKey`) | Cho phép quản trị viên tạo, xem phạm vi (`TELEMETRY_WRITE`), thiết lập ngày hết hạn và thu hồi tức thì khóa định danh cho thiết bị gắn trên UAV. | Quản trị viên | `BR-06`, `BR-27` |

### Đặc tả Use Case cốt lõi Miền M01

#### `UC-01` — Đăng ký tài khoản và Đăng nhập bảo mật có xác thực 2FA
- **Tác nhân chính:** Khách vãng lai / Người dùng đã có tài khoản.
- **Tiền điều kiện:** Người dùng truy cập màn hình Đăng ký hoặc Đăng nhập trên Web hoặc ứng dụng Mobile; kết nối mạng ổn định.
- **Luồng sự kiện chính:**
  1. Người dùng nhập email và mật khẩu (hoặc chọn nút đăng nhập nhanh Google/Apple).
  2. Hệ thống kiểm tra định dạng dữ liệu, xác minh thông tin đăng nhập và trạng thái hoạt động của tài khoản.
  3. Nếu tài khoản có bật 2FA, hệ thống hiển thị bước nhập mã OTP 6 chữ số (hoặc lựa chọn dùng mã khôi phục).
  4. Người dùng nhập đúng mã OTP; hệ thống khởi tạo phiên làm việc hợp lệ, ghi nhận nhật ký đăng nhập và chuyển người dùng tới trang đích (hoặc trang tổng quan theo vai trò).
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Email đã tồn tại khi đăng ký:* Hệ thống giữ nguyên dữ liệu đã nhập, hiển thị thông báo rõ ràng và gợi ý chuyển sang Đăng nhập hoặc Quên mật khẩu.
  - *E2 — Tài khoản đang bị khóa (`locked`):* Hệ thống từ chối truy cập, thông báo lý do liên hệ quản trị viên và không cấp phiên.
  - *E3 — Sai mật khẩu hoặc sai mã 2FA nhiều lần:* Hệ thống tăng bộ đếm giới hạn tốc độ (rate-limit), cảnh báo còn bao nhiêu lần thử và tạm khóa đăng nhập ngắn hạn để chống dò mật khẩu.
- **Hậu điều kiện:** Phiên làm việc hợp lệ được thiết lập; nhật ký `LOGIN` được lưu vào hệ thống kiểm toán.

#### `UC-02` — Đặt lại mật khẩu qua Email OTP
- **Tác nhân chính:** Người dùng quên mật khẩu.
- **Tiền điều kiện:** Người dùng có quyền truy cập hộp thư email đã đăng ký.
- **Luồng sự kiện chính:**
  1. Người dùng chọn chức năng *Quên mật khẩu* và nhập địa chỉ email.
  2. Hệ thống gửi mã xác thực OTP có thời hạn hiệu lực qua email và hiển thị phản hồi chung an toàn (không tiết lộ tài khoản có tồn tại hay không).
  3. Người dùng nhập mã OTP cùng mật khẩu mới đáp ứng độ mạnh tối thiểu.
  4. Hệ thống cập nhật mật khẩu mới, vô hiệu hóa toàn bộ phiên cũ trên mọi thiết bị và yêu cầu đăng nhập lại.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Mã OTP hết hạn hoặc nhập sai:* Hệ thống báo lỗi cụ thể và cho phép yêu cầu gửi lại mã mới sau khoảng thời gian chờ chống spam.
- **Hậu điều kiện:** Mật khẩu mới có hiệu lực; mọi phiên đăng nhập cũ bị hủy bỏ.

#### `UC-03` — Cập nhật hồ sơ cá nhân với cơ chế chống ghi đè xung đột
- **Tác nhân chính:** Người dùng đã đăng nhập.
- **Tiền điều kiện:** Người dùng mở trang Hồ sơ cá nhân.
- **Luồng sự kiện chính:**
  1. Hệ thống tải thông tin hồ sơ hiện tại kèm dấu mốc phiên bản dữ liệu.
  2. Người dùng chỉnh sửa họ tên, số điện thoại, ngôn ngữ hoặc tải ảnh đại diện mới và bấm *Lưu thay đổi*.
  3. Hệ thống kiểm tra hợp lệ các trường, lưu thông tin cập nhật và hiển thị thông báo thành công.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Xung đột sửa song song trên hai tab:* Nếu hồ sơ đã bị sửa từ một tab/thiết bị khác trong lúc đang soạn, hệ thống cảnh báo dữ liệu cũ và cung cấp nút tải lại phiên bản mới nhất trước khi lưu.
  - *E2 — Mất mạng tạm thời:* Giao diện giữ nguyên nội dung đang sửa và hiển thị nút *Thử lại* ngay khi có kết nối.
- **Hậu điều kiện:** Hồ sơ người dùng được cập nhật nhất quán trên toàn hệ thống.

---

## 5.3 Miền M02 — Phân quyền RBAC và Mẫu vai trò (`FR-07` – `FR-11` · `UC-04` – `UC-06`)

### Bảng yêu cầu chức năng Miền M02
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-07` | Quản trị danh sách tài khoản người dùng | Tìm kiếm, lọc theo vai trò/trạng thái, tạo mới, cập nhật thông tin và khóa/mở khóa tài khoản người dùng. | Quản trị viên | `BR-02`, `BR-09`, `BR-12` |
| `FR-08` | Quản lý Mẫu vai trò (`RoleTemplate`) | Tạo mới, chỉnh sửa tên/mô tả và gán tập hợp mã quyền (trong 58 quyền chuẩn) cho từng mẫu vai trò vận hành. | Quản trị viên | `BR-07`, `BR-08` |
| `FR-09` | Cấp và thu hồi quyền chi tiết theo tài khoản | Ghi đè cấp thêm (`GRANT`) hoặc thu hồi (`REVOKE`) từng mã quyền cho một tài khoản cụ thể và xem danh sách quyền hiệu lực tổng hợp. | Quản trị viên | `BR-08`, `BR-09`, `BR-12` |
| `FR-10` | Ma trận phân quyền RBAC trực quan | Hiển thị ma trận chéo giữa vai trò/mẫu vai trò và 8 nhóm (58 mã quyền) để đối chiếu nhanh và phát hiện cấp quyền dư thừa. | Quản trị viên | `BR-07`, `BR-11` |
| `FR-11` | Bảo vệ phục hồi truy cập quản trị | Tự động ngăn chặn hành vi tự khóa tài khoản quản trị cuối cùng hoặc thu hồi quyền quản trị quyền hạn cuối cùng trong hệ thống. | Hệ thống / Quản trị viên | `BR-09` |

### Đặc tả Use Case cốt lõi Miền M02

#### `UC-04` — Khởi tạo Mẫu vai trò và Gán tập quyền vận hành
- **Tác nhân chính:** Quản trị viên có quyền quản lý phân quyền.
- **Tiền điều kiện:** Quản trị viên đã đăng nhập Cổng Quản trị.
- **Luồng sự kiện chính:**
  1. Quản trị viên mở mục *Mẫu vai trò* và chọn *Tạo mẫu mới* (ví dụ: *Chuyên viên Thẩm định Sàn 3P*).
  2. Nhập mã mẫu duy nhất, tên hiển thị, mô tả và đánh dấu các mã quyền cần thiết (`MARKETPLACE_MODERATE`, `MEDIA_VIEW`, `AUDIT_VIEW`...).
  3. Bấm *Lưu*; hệ thống kiểm tra tính duy nhất của mã mẫu, lưu liên kết quyền và ghi nhật ký kiểm toán.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Trùng mã mẫu hoặc bỏ trống danh sách quyền:* Hệ thống báo lỗi ngay tại trường tương ứng và không lưu bản ghi thiếu quyền.
- **Hậu điều kiện:** Mẫu vai trò sẵn sàng để áp dụng cho tài khoản nhân sự.

#### `UC-05` — Cấp / Thu hồi quyền ngoại lệ cho tài khoản và Kiểm tra bảo vệ quản trị
- **Tác nhân chính:** Quản trị viên.
- **Tiền điều kiện:** Tài khoản đích tồn tại trong hệ thống.
- **Luồng sự kiện chính:**
  1. Quản trị viên mở hồ sơ phân quyền của một người dùng.
  2. Hệ thống hiển thị rõ quyền kế thừa từ vai trò và danh sách ghi đè hiện có.
  3. Quản trị viên chọn cấp thêm (`GRANT`) hoặc thu hồi (`REVOKE`) một số mã quyền và xác nhận.
  4. Hệ thống chạy kiểm tra `AccessRecoveryGuard`, lưu thay đổi và ghi cặp giá trị cũ — mới vào `AuditLog`.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Gỡ quyền quản trị của tài khoản quản trị hoạt động cuối cùng:* Hệ thống chặn thao tác tức thì và thông báo lý do bảo vệ an toàn hệ thống.
- **Hậu điều kiện:** Quyền hiệu lực mới của người dùng có tác dụng ngay ở các yêu cầu kế tiếp.

#### `UC-06` — Khóa tài khoản vi phạm và Thu hồi phiên tức thì
- **Tác nhân chính:** Quản trị viên.
- **Tiền điều kiện:** Tài khoản cần khóa không phải chính tài khoản đang thao tác và không phải quản trị viên cuối cùng.
- **Luồng sự kiện chính:**
  1. Quản trị viên chọn tài khoản, bấm *Khóa tài khoản* và nhập lý do khóa.
  2. Hệ thống cập nhật trạng thái bị khóa, hủy toàn bộ phiên làm việc đang mở trên Web/Mobile và ghi nhật ký `LOCK`.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Quản trị viên cố tự khóa chính mình:* Hệ thống từ chối thao tác và giữ nguyên trạng thái hoạt động.
- **Hậu điều kiện:** Tài khoản bị vô hiệu hóa ngay lập tức cho đến khi được mở khóa có kiểm toán.

---

## 5.4 Miền M03 — Đội bay UAV, Trạm căn cứ và Kho thiết bị (`FR-12` – `FR-18` · `UC-07` – `UC-09`)

### Bảng yêu cầu chức năng Miền M03
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-12` | Quản lý Trạm căn cứ UAV | Thêm, sửa, tra cứu trạm căn cứ (tên, địa chỉ, tọa độ, sức chứa) và bật/tắt trạng thái hoạt động của trạm. | Điều phối / Admin | `BR-14` |
| `FR-13` | Quản lý danh mục Đội bay UAV | Đăng ký UAV mới (số sê-ri, mẫu máy, khung thân 3D `RTK`/`SAR`/`VTOL`, tải trọng, trạm trực thuộc), cập nhật thông số và xem lịch sử đổi trạng thái. | Điều phối / Admin | `BR-13`, `BR-21` |
| `FR-14` | Quản lý danh mục Thiết bị kho | Quản lý pin thông minh, camera, thiết bị biên KV260, cảm biến và phụ kiện theo từng trạm với mã SKU duy nhất và ngưỡng tồn tối thiểu. | Điều phối / Kỹ thuật | `BR-13`, `BR-17` |
| `FR-15` | Nhập kho và Xuất kho thiết bị | Ghi nhận phiếu nhập kho (`STOCK_IN`) và xuất kho (`STOCK_OUT`) kèm số lượng, lý do và mã tham chiếu nhiệm vụ/bảo trì. | Điều phối / Kỹ thuật | `BR-15`, `BR-16` |
| `FR-16` | Giữ chỗ và Hoàn trả thiết bị cho nhiệm vụ | Khóa tạm số lượng thiết bị cho một nhiệm vụ cụ thể (`RESERVE`) và hoàn trả lại tồn khả dụng (`RELEASE`) khi nhiệm vụ kết thúc hoặc bị hủy. | Điều phối / Hệ thống | `BR-16`, `BR-24` |
| `FR-17` | Luân chuyển thiết bị giữa hai trạm | Chuyển tồn kho thiết bị từ trạm nguồn sang trạm đích trong một giao dịch nguyên tử (`TRANSFER`) bảo toàn tổng tồn toàn hệ thống. | Điều phối / Admin | `BR-18` |
| `FR-18` | Quản lý Địa điểm bay đã lưu (`FlightSite`) | Cho phép khách hàng và phi công lưu trữ các tọa độ bãi bay thường xuyên sử dụng kèm ghi chú mặt bằng và chiều cao chướng ngại vật. | Khách hàng / Phi công | `BR-38` |

### Đặc tả Use Case cốt lõi Miền M03

#### `UC-07` — Đăng ký UAV mới và Gắn vào Trạm căn cứ
- **Tác nhân chính:** Điều phối viên / Quản trị viên.
- **Tiền điều kiện:** Trạm căn cứ đích đang ở trạng thái hoạt động (`ACTIVE`).
- **Luồng sự kiện chính:**
  1. Người dùng mở mục *Đội bay UAV* và chọn *Thêm UAV*.
  2. Nhập số sê-ri duy nhất, tên thiết bị, loại khung thân (`QUADCOPTER_RTK`, `HEXACOPTER_SAR`, `VTOL_FIXED_WING`), trạm quản lý và thông số kỹ thuật.
  3. Hệ thống kiểm tra trùng số sê-ri, lưu UAV với trạng thái khởi tạo `AVAILABLE` và ghi dòng lịch sử trạng thái đầu tiên.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Trùng số sê-ri:* Hệ thống từ chối lưu và hiển thị UAV hiện có đang mang số sê-ri đó.
- **Hậu điều kiện:** UAV sẵn sàng xuất hiện trong danh sách điều phối của trạm.

#### `UC-08` — Nhập kho, Giữ chỗ và Chống trừ âm thiết bị đồng thời
- **Tác nhân chính:** Điều phối viên.
- **Tiền điều kiện:** Thiết bị tồn tại ở trạng thái `ACTIVE` tại trạm được chọn.
- **Luồng sự kiện chính:**
  1. Điều phối viên chọn thiết bị (ví dụ: Pin thông minh TB65) và số lượng cần giữ chỗ cho nhiệm vụ.
  2. Hệ thống kiểm tra tồn khả dụng (`qty_total - qty_reserved >= số lượng yêu cầu`) trong giao dịch có khóa chống xung đột đồng thời.
  3. Hệ thống cộng `qty_reserved`, tạo bản ghi giữ chỗ gắn với nhiệm vụ và ghi lịch sử biến động `RESERVE`.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Hai điều phối viên cùng giữ chỗ chiếc pin cuối cùng:* Người thao tác thứ hai nhận thông báo *Không đủ tồn khả dụng* kèm số lượng còn lại thực tế; hệ thống không bao giờ để tồn khả dụng âm.
- **Hậu điều kiện:** Thiết bị được giữ chỗ an toàn cho đúng nhiệm vụ.

#### `UC-09` — Luân chuyển thiết bị kho giữa hai Trạm căn cứ
- **Tác nhân chính:** Điều phối viên trưởng / Quản trị viên.
- **Tiền điều kiện:** Trạm nguồn và trạm đích đều đang hoạt động; trạm nguồn đủ tồn khả dụng chưa bị giữ chỗ.
- **Luồng sự kiện chính:**
  1. Người dùng chọn chức năng *Chuyển kho*, chọn thiết bị, trạm nguồn, trạm đích, số lượng và lý do.
  2. Hệ thống xác minh tồn khả dụng tại trạm nguồn, trừ tồn trạm nguồn và cộng tồn trạm đích đồng thời.
  3. Hệ thống sinh bản ghi `TRANSFER` trong sổ lịch sử biến động kho.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Trạm nguồn trùng trạm đích hoặc số lượng vượt tồn khả dụng:* Hệ thống chặn thao tác và giữ nguyên số dư cả hai trạm.
- **Hậu điều kiện:** Tồn kho hai trạm được cập nhật chính xác và có thể truy vết.

---

## 5.5 Miền M04 — Đặt lịch và Điều phối Nhiệm vụ bay 1P (`FR-19` – `FR-25` · `UC-10` – `UC-13`)

### Bảng yêu cầu chức năng Miền M04
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-19` | Danh mục Dịch vụ bay & Quản lý Dự án | Cho phép khách hàng duyệt danh mục dịch vụ UAV 1P và gom nhiều nhiệm vụ bay liên quan vào một Dự án (`Project`) dài hạn. | Khách hàng | `BR-10` |
| `FR-20` | Tạo bản nháp, Chỉnh sửa và Gửi duyệt nhiệm vụ | Cho phép tạo nháp (`DRAFT`), sửa đổi nhiều lần, chọn vị trí trên bản đồ, khung giờ dự kiến và gửi duyệt (`PENDING_CONFIRMATION`). | Khách hàng | `BR-19`, `BR-38`, `BR-70` |
| `FR-21` | Xác nhận hoặc Từ chối yêu cầu nhiệm vụ | Điều phối viên xem chi tiết yêu cầu, kiểm tra khả năng đáp ứng để xác nhận (`CONFIRMED`) hoặc từ chối (`REJECTED`) kèm lý do bắt buộc. | Điều phối viên | `BR-25` |
| `FR-22` | Phân công Trạm, UAV, Phi công và Chuyển `READY` | Gán Trạm, UAV, Phi công, giữ chỗ thiết bị kho với kiểm tra chống trùng lịch tự động; cho phép thay thế UAV/phi công trước giờ bay và chuyển `READY`. | Điều phối viên | `BR-20`, `BR-21`, `BR-22` |
| `FR-23` | Thực thi ca bay, Nộp kết quả & Hoàn thành | Phi công được phân công bấm Bắt đầu (`IN_PROGRESS`), tải Media Geotagged và đóng nhiệm vụ (`COMPLETED`) hoặc báo sự cố (`FAILED`). | Phi công | `BR-23`, `BR-24`, `BR-44` |
| `FR-24` | Hủy nhiệm vụ trước khi cất cánh | Cho phép khách hàng hoặc điều phối viên hủy nhiệm vụ hợp lệ trước khi bắt đầu bay, tự động giải phóng tài nguyên đã giữ chỗ. | Khách hàng / Điều phối | `BR-24`, `BR-25` |
| `FR-25` | Dòng thời gian sự kiện & Chứng nhận Nghiệm thu | Hiển thị đầy đủ lịch sử 29 loại sự kiện nhiệm vụ và tự động tạo Chứng nhận Nghiệm thu điện tử đính kèm danh sách tệp bàn giao khi hoàn tất. | Khách hàng / Ops / Admin | `BR-25`, `BR-26` |

### Đặc tả Use Case cốt lõi Miền M04

#### `UC-10` — Khách hàng tạo yêu cầu Nhiệm vụ bay và Gửi duyệt
- **Tác nhân chính:** Khách hàng.
- **Tiền điều kiện:** Khách hàng đã đăng nhập và còn hạn mức dịch vụ hợp lệ.
- **Luồng sự kiện chính:**
  1. Khách hàng chọn *Tạo nhiệm vụ mới*, chọn dịch vụ bay, dự án (tùy chọn), nhập tiêu đề, mô tả và chọn tọa độ khu vực bay trên bản đồ.
  2. Hệ thống tự động chạy kiểm tra sơ bộ vùng cấm bay và gợi ý khung giờ thời tiết đẹp tại vị trí đã chọn.
  3. Khách hàng chọn thời gian bắt đầu/kết thúc, lưu nháp (`DRAFT`) hoặc bấm *Gửi duyệt*.
  4. Hệ thống xác thực dữ liệu, chuyển trạng thái `PENDING_CONFIRMATION`, ghi sự kiện timeline và gửi thông báo nhóm `MISSION` tới điều phối viên.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Tọa độ nằm trong vùng cấm bay tuyệt đối (`PROHIBITED`):* Hệ thống chặn gửi duyệt và hiển thị rõ vùng cấm trên bản đồ để khách hàng điều chỉnh vị trí.
  - *E2 — Hết hạn mức sử dụng gói (`UserQuota`):* Hệ thống thông báo hạn mức hiện tại và cung cấp nút chuyển tới trang nâng cấp gói dịch vụ.
- **Hậu điều kiện:** Nhiệm vụ xuất hiện trong hàng đợi chờ xác nhận của bộ phận điều phối.

#### `UC-11` — Điều phối viên xác nhận, Phân công tài nguyên và Chuyển sẵn sàng (`READY`)
- **Tác nhân chính:** Điều phối viên.
- **Tiền điều kiện:** Nhiệm vụ ở trạng thái `PENDING_CONFIRMATION`.
- **Luồng sự kiện chính:**
  1. Điều phối viên mở chi tiết nhiệm vụ, kiểm tra yêu cầu khách hàng, kết quả kiểm tra không phận và thời tiết dự báo.
  2. Bấm *Xác nhận* (`CONFIRMED`), sau đó lần lượt gán Trạm căn cứ, UAV (`AVAILABLE`), Phi công phụ trách và giữ chỗ thiết bị kho cần thiết (`RESOURCE_RESERVED`).
  3. Hệ thống tự động kiểm tra không trùng lịch UAV/Phi công trong cùng khung giờ và kiểm tra tình trạng giấy phép bay.
  4. Khi đủ điều kiện, điều phối viên bấm *Chuyển Sẵn sàng* (`READY`); hệ thống thông báo cho phi công và khách hàng.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Trùng lịch UAV hoặc Phi công:* Hệ thống báo rõ mã nhiệm vụ đang xung đột khung giờ và gợi ý chọn thiết bị/phi công khác.
  - *E2 — Chạm vùng hạn chế (`RESTRICTED`) nhưng chưa có giấy phép `VERIFIED`:* Hệ thống chặn nút *Chuyển Sẵn sàng* và nhắc hoàn tất duyệt giấy phép.
- **Hậu điều kiện:** Nhiệm vụ đạt trạng thái `READY`, tài nguyên đã được khóa an toàn.

#### `UC-12` — Phi công thực thi bay, Nộp tư liệu Geotagged và Hoàn thành nhiệm vụ
- **Tác nhân chính:** Phi công được phân công.
- **Tiền điều kiện:** Nhiệm vụ ở trạng thái `READY`; tài khoản đăng nhập là đúng phi công được gán (`operator_id`).
- **Luồng sự kiện chính:**
  1. Phi công mở danh sách *Nhiệm vụ được giao*, rà soát bảng kiểm tiền phi và bấm *Bắt đầu bay*.
  2. Hệ thống tái kiểm tra trạng thái thời tiết hiện thời; khi đạt `GO`/`CAUTION`, nhiệm vụ chuyển `IN_PROGRESS` và UAV chuyển `IN_MISSION`.
  3. Sau khi hoàn tất ca bay, phi công tải lên bộ ảnh/video/báo cáo kết quả có gắn tọa độ địa lý và bấm *Hoàn thành nhiệm vụ*.
  4. Hệ thống chuyển nhiệm vụ sang `COMPLETED`, tự động hoàn trả thiết bị kho giữ chỗ, đưa UAV về `AVAILABLE`, sinh Chứng nhận Nghiệm thu và thông báo khách hàng tải kết quả.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Thời tiết đột ngột chuyển `NO_GO`:* Hệ thống tự động chặn bắt đầu bay, sinh cảnh báo quản trị và đề xuất dời sang khung giờ `GO` gần nhất.
  - *E2 — Phi công khác không được giao cố bấm Bắt đầu/Hoàn thành:* Hệ thống từ chối (`403`) và ghi nhận nỗ lực truy cập trái thẩm quyền.
  - *E3 — Xảy ra sự cố kỹ thuật giữa chuyến bay:* Phi công chuyển nhiệm vụ sang `FAILED` kèm biên bản sự cố; hệ thống giải phóng kho và cho phép mở ngay phiếu sửa chữa UAV.
- **Hậu điều kiện:** Dữ liệu bàn giao sẵn sàng cho đúng chủ sở hữu; tài nguyên được hoàn trả sạch sẽ.

#### `UC-13` — Khách hàng theo dõi tiến độ và Tải kết quả bàn giao an toàn
- **Tác nhân chính:** Khách hàng sở hữu nhiệm vụ.
- **Tiền điều kiện:** Nhiệm vụ thuộc quyền sở hữu của khách hàng và đã có tệp kết quả tải lên.
- **Luồng sự kiện chính:**
  1. Khách hàng mở chi tiết nhiệm vụ, xem dòng thời gian sự kiện (`timeline`), Chứng nhận Nghiệm thu và danh sách tư liệu bàn giao.
  2. Khách hàng chọn xem trực tiếp ảnh/video/PDF hoặc bấm *Tải xuống*.
  3. Hệ thống xác minh quyền sở hữu, sinh liên kết tải có thời hạn ngắn và phục vụ tệp kèm kiểm tra toàn vẹn.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Liên kết tải hết hạn:* Giao diện tự động xin cấp lại liên kết mới nếu phiên đăng nhập vẫn hợp lệ.
  - *E2 — Tài khoản khác truy cập đường dẫn chi tiết/tải tệp:* Hệ thống chặn tuyệt đối và không trả về bất kỳ siêu dữ liệu nào.
- **Hậu điều kiện:** Khách hàng nhận đúng và đủ tư liệu khảo sát bảo mật.

---

## 5.6 Miền M05 — Telemetry Trực tuyến, Giả lập 3D và Edge Agent (`FR-26` – `FR-30` · `UC-14` – `UC-16`)

### Bảng yêu cầu chức năng Miền M05
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-26` | Tiếp nhận & Giám sát Telemetry thời gian thực | Hiển thị trực tuyến vị trí GPS, độ cao, vận tốc, hướng bay, % pin và chất lượng tín hiệu của UAV đang thực thi nhiệm vụ. | Điều phối / Phi công / Edge | `BR-27`, `BR-28` |
| `FR-27` | Cảnh báo tín hiệu cũ (`Telemetry Stale`) | Tự động gắn nhãn cảnh báo nổi bật khi không nhận được gói tin Telemetry mới vượt quá ngưỡng thời gian quy định. | Hệ thống / Ops | `BR-28` |
| `FR-28` | Lưu đệm ngoại tuyến trên thiết bị biên (`Offline Spool`) | Cho phép Edge Agent lưu tạm Telemetry và kết quả phát hiện AI khi UAV bay vào vùng mất sóng, sau đó tự động đồng bộ bù đúng thứ tự thời gian. | Edge Agent (KV260) | `BR-29` |
| `FR-29` | Giả lập bay 3D đa khung thân | Cho phép phi công tập dượt kế hoạch bay trên mô hình 3D với 3 loại khung thân (`QUADCOPTER_RTK`, `HEXACOPTER_SAR`, `VTOL_FIXED_WING`) và lưu nhật ký phiên giả lập. | Phi công / Điều phối | `BR-30` |
| `FR-30` | Phát lại quỹ đạo bay 3D (Flight Replay) & Địa hình | Cho phép tua xem lại toàn bộ quỹ đạo 3D, độ cao so với địa hình và các mốc sự kiện của chuyến bay đã thực hiện. | Điều phối / Phi công / Admin | `BR-31` |

### Đặc tả Use Case cốt lõi Miền M05

#### `UC-14` — Giám sát ca bay trực tuyến qua Trung tâm Điều hành bay
- **Tác nhân chính:** Điều phối viên / Phi công.
- **Tiền điều kiện:** Có ít nhất một nhiệm vụ ở trạng thái `IN_PROGRESS` đang gửi Telemetry.
- **Luồng sự kiện chính:**
  1. Người vận hành mở màn hình *Trung tâm điều hành bay (Flight Ops)*.
  2. Hệ thống thiết lập kênh cập nhật thời gian thực, vẽ vị trí và đường bay UAV trên bản đồ cùng đồng hồ % pin, độ cao và tốc độ.
  3. Hệ thống tự động đánh dấu các mốc cảnh báo (pin yếu, tiến sát ranh giới không phận) ngay trên giao diện.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Mất tín hiệu từ UAV quá ngưỡng:* Giao diện chuyển thẻ trạng thái sang *Tín hiệu cũ (Stale)* kèm thời điểm gói tin cuối cùng để đội bay chủ động xử lý an toàn.
- **Hậu điều kiện:** Toàn bộ chuỗi Telemetry được lưu trữ phục vụ phát lại và đánh giá SOH.

#### `UC-15` — Chạy phiên Giả lập bay 3D đa khung thân trước ca bay thực tế
- **Tác nhân chính:** Phi công / Điều phối viên.
- **Tiền điều kiện:** Người dùng có quyền truy cập Cổng Vận hành.
- **Luồng sự kiện chính:**
  1. Phi công chọn mục *Giả lập 3D*, chọn nhiệm vụ mẫu hoặc tạo tuyến bay mới, chọn loại khung thân (`RTK`, `SAR` hoặc `VTOL`) và thông số gió giả định.
  2. Bấm *Chạy mô phỏng*; hệ thống dựng không gian 3D hiển thị chuyển động UAV, mức tiêu hao pin ước tính và đường bay theo địa hình.
  3. Kết thúc phiên, hệ thống lưu bản ghi vào lịch sử giả lập (`simulation_run_logs`) tách biệt với giờ bay thương mại.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Tuyến giả lập chạm vùng cấm bay:* Hệ thống cảnh báo vi phạm ngay trong quá trình tập dượt để chỉnh sửa tuyến trước khi bay thật.
- **Hậu điều kiện:** Phi công xác nhận phương án bay khả thi trước khi triển khai thực địa.

#### `UC-16` — Phát lại Quỹ đạo 3D (Replay) sau khi hoàn thành nhiệm vụ
- **Tác nhân chính:** Điều phối viên / Quản trị viên / Phi công.
- **Tiền điều kiện:** Nhiệm vụ đã hoàn thành và có dữ liệu Telemetry hoặc nhật ký mô phỏng.
- **Luồng sự kiện chính:**
  1. Người dùng mở tab *Phát lại 3D* trong chi tiết nhiệm vụ.
  2. Hệ thống nạp chuỗi điểm tọa độ — độ cao theo thời gian, cho phép phát/tạm dừng, tua nhanh (`1x`, `2x`, `5x`) và xem thông số tại từng giây.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Nhiệm vụ không có dữ liệu GPS (bay thử trong nhà):* Hệ thống hiển thị thông báo rõ ràng thay vì màn hình trống hoặc lỗi bản đồ.
- **Hậu điều kiện:** Hỗ trợ nghiệm thu chất lượng đường bay và điều tra sự cố khi cần.

---

## 5.7 Miền M06 — Cứu hộ Tìm kiếm (SAR) và Trí tuệ Nhân tạo (AI) (`FR-31` – `FR-35` · `UC-17` – `UC-19`)

### Bảng yêu cầu chức năng Miền M06
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-31` | Khởi tạo & Điều phối Nhiệm vụ Cứu hộ SAR | Tạo nhiệm vụ SAR mức ưu tiên `URGENT`, khoanh vùng tìm kiếm, đánh dấu vị trí cuối cùng nhìn thấy nạn nhân và quản lý trạng thái (`SEARCHING` → `TARGET_LOCATED` → `RESCUED`). | Điều phối / Chỉ huy SAR | `BR-32`, `BR-34` |
| `FR-32` | Điều phối Tác vụ AI nhận diện (Edge / Cloud) | Kích hoạt và theo dõi tác vụ nhận diện người hoặc bất thường nhiệt (`OBJECT_DETECTION_YOLOV8S`, `PERSON_SEARCH`, `THERMAL_ANOMALY`) trên nút KV260 hoặc Cloud GPU. | Điều phối / Edge | `BR-33`, `BR-35` |
| `FR-33` | Xác nhận mục tiêu & Phát báo động khẩn SAR | Cho phép chỉ huy xem ảnh cắt đối tượng AI phát hiện kèm tọa độ GPS, xác nhận mục tiêu thật và phát cảnh báo khẩn cấp không thể tắt. | Chỉ huy / Điều phối | `BR-33`, `BR-34`, `BR-79` |
| `FR-34` | Trợ lý AI hội thoại đa vai trò | Cung cấp khung trò chuyện AI hỗ trợ tra cứu quy trình, hướng dẫn đặt bay, hỏi đáp an toàn không phận và lưu lịch sử hội thoại theo người dùng. | Mọi người dùng | `BR-36`, `BR-83` |
| `FR-35` | Quản trị Định tuyến AI (`AI Router`) | Cho phép quản trị viên cấu hình mô hình AI, theo dõi nhật ký hội thoại, độ trễ phản hồi, mức tiêu thụ token và cơ chế chuyển dự phòng khi lỗi. | Quản trị viên | `BR-37` |

### Đặc tả Use Case cốt lõi Miền M06

#### `UC-17` — Điều phối nhiệm vụ Cứu hộ SAR và Xác nhận phát hiện mục tiêu AI
- **Tác nhân chính:** Chỉ huy / Điều phối viên SAR.
- **Tiền điều kiện:** Người dùng có quyền điều phối trên Cổng Vận hành.
- **Luồng sự kiện chính:**
  1. Chỉ huy mở phân hệ *Cứu hộ SAR*, tạo nhiệm vụ ưu tiên `URGENT`, vẽ đa giác khu vực tìm kiếm và đánh dấu điểm cuối cùng nhìn thấy nạn nhân.
  2. Gán UAV khung thân SAR có cảm biến quang/nhiệt, chọn chế độ AI biên (`KV260_EDGE`) hoặc đám mây (`CLOUD_GPU`) và chuyển trạng thái `SEARCHING`.
  3. Khi tác vụ AI phát hiện đối tượng khả nghi, hệ thống hiển thị ảnh chụp, độ tin cậy và tọa độ GPS kèm cảnh báo khẩn `CRITICAL` (nhóm `SAR`).
  4. Chỉ huy kiểm tra hình ảnh, bấm *Xác nhận mục tiêu* (`TARGET_LOCATED`) để điều đội cứu hộ mặt đất tiếp cận, sau đó cập nhật `RESCUED` khi hoàn tất.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — AI báo nhầm (False Positive):* Chỉ huy đánh dấu *Loại bỏ cảnh báo giả* để UAV tiếp tục quét vùng tìm kiếm mà không làm gián đoạn nhiệm vụ.
  - *E2 — Thời tiết xấu tạm ngưng tìm kiếm:* Chỉ huy chuyển trạng thái `SUSPENDED` kèm ghi chú hiện trường và kích hoạt lại `SEARCHING` khi an toàn.
- **Hậu điều kiện:** Tọa độ cứu hộ và toàn bộ chuỗi bằng chứng hình ảnh được lưu trữ đầy đủ.

#### `UC-18` — Sử dụng Trợ lý AI hỗ trợ nghiệp vụ bay
- **Tác nhân chính:** Khách hàng / Nhà cung cấp / Điều phối viên.
- **Tiền điều kiện:** Người dùng đã đăng nhập trên Web hoặc Mobile.
- **Luồng sự kiện chính:**
  1. Người dùng mở khung *Trợ lý AI* và đặt câu hỏi bằng ngôn ngữ tự nhiên (ví dụ: *Thủ tục cần nộp khi bay gần khu vực hạn chế?* hoặc *Trạng thái nhiệm vụ gần nhất của tôi*).
  2. Tin nhắn hiển thị ngay trạng thái *Đang gửi* và đồng bộ 5 trạng thái; hệ thống chuyển yêu cầu qua `AI Router` trong đúng phạm vi dữ liệu được phép của người dùng.
  3. Trợ lý AI trả về câu trả lời có cấu trúc và lưu lại trong lịch sử hội thoại.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Nhà cung cấp AI chính quá tải:* `AI Router` tự động chuyển sang mô hình dự phòng hoặc trả về thông báo hướng dẫn chuyển sang nhân viên Chat hỗ trợ.
- **Hậu điều kiện:** Người dùng được giải đáp nhanh mà không lộ dữ liệu của tài khoản khác.

#### `UC-19` — Quản trị cấu hình và Giám sát định tuyến AI (`AI Router`)
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Quản trị viên đăng nhập Cổng Quản trị.
- **Luồng sự kiện chính:**
  1. Quản trị viên mở mục *AI Router*, xem thống kê số lượt gọi, độ trễ trung bình, tỷ lệ chuyển dự phòng và nhật ký hội thoại.
  2. Điều chỉnh ngưỡng giới hạn sử dụng hoặc thứ tự ưu tiên mô hình và lưu cấu hình.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Phát hiện độ trễ bất thường hoặc lỗi liên tiếp:* Hệ thống tự động ghi cảnh báo `AdminAlert` để quản trị viên chuyển nhánh dự phòng.
- **Hậu điều kiện:** Chất lượng và chi phí vận hành AI luôn nằm trong tầm kiểm soát.

---

## 5.8 Miền M07 — Không phận (Airspace) và Giấy phép bay (`FR-36` – `FR-39` · `UC-20` – `UC-21`)

### Bảng yêu cầu chức năng Miền M07
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-36` | Bản đồ Vùng cấm bay & Kiểm tra tọa độ | Hiển thị trực quan các vùng `PROHIBITED`, `RESTRICTED`, `WARNING` dạng đa giác/hình tròn và cho phép kiểm tra tức thì một tọa độ hoặc đường bay có giao cắt không. | Mọi vai trò bay | `BR-38`, `BR-39`, `BR-40` |
| `FR-37` | Quản trị Vùng Không phận (Vẽ & Cập nhật) | Cho phép quản trị viên vẽ mới, chỉnh sửa GeoJSON, trần độ cao tối đa và hiệu lực áp dụng của từng vùng không phận. | Quản trị viên | `BR-41` |
| `FR-38` | Nộp hồ sơ Giấy phép bay cho nhiệm vụ | Khi nhiệm vụ rơi vào vùng hạn chế (`RESTRICTED`), cho phép khách hàng/NCC tải lên tài liệu giấy phép bay (`PENDING` → `SUBMITTED`). | Khách hàng / NCC | `BR-39` |
| `FR-39` | Thẩm định & Phê duyệt Giấy phép bay | Quản trị viên kiểm tra chứng từ giấy phép bay đã nộp để xác minh (`VERIFIED`) hoặc từ chối (`REJECTED`) kèm lý do cụ thể. | Quản trị viên | `BR-39`, `BR-42` |

### Đặc tả Use Case cốt lõi Miền M07

#### `UC-20` — Kiểm tra tọa độ không phận và Nộp giấy phép bay cho vùng hạn chế
- **Tác nhân chính:** Khách hàng / Nhà cung cấp 3P.
- **Tiền điều kiện:** Đã có bản đồ vùng không phận hiệu lực trong hệ thống.
- **Luồng sự kiện chính:**
  1. Người dùng chấm tọa độ hoặc vẽ khu vực bay dự kiến và nhập độ cao hoạt động.
  2. Hệ thống tính toán giao cắt hình học và trả về kết quả phân loại (`Ngoài vùng hạn chế`, `WARNING`, `RESTRICTED` hoặc `PROHIBITED`).
  3. Nếu rơi vào vùng `RESTRICTED`, hệ thống đánh dấu yêu cầu nộp giấy phép bay (`PENDING`); người dùng tải lên tệp PDF/ảnh giấy phép bay và bấm *Gửi xác minh* (`SUBMITTED`).
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Giao cắt vùng `PROHIBITED`:* Hệ thống chặn tiếp tục đặt bay và nêu rõ tên vùng cấm.
  - *E2 — Giấy phép bị từ chối (`REJECTED`):* Người dùng xem lý do từ chối và tải lại bản bổ sung hợp lệ.
- **Hậu điều kiện:** Hồ sơ giấy phép bay được đưa vào hàng đợi thẩm định của quản trị viên.

#### `UC-21` — Quản trị viên vẽ Vùng cấm bay và Phê duyệt Giấy phép bay
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Quản trị viên đăng nhập Cổng Quản trị mục *Không phận*.
- **Luồng sự kiện chính:**
  1. Quản trị viên chọn *Tạo vùng không phận*, vẽ đa giác hoặc nhập tâm + bán kính, chọn loại vùng (`PROHIBITED`/`RESTRICTED`/`WARNING`), đặt trần độ cao và lưu.
  2. Với các giấy phép bay đang ở trạng thái `SUBMITTED`, quản trị viên mở xem tài liệu đính kèm và bấm *Xác minh* (`VERIFIED`) hoặc *Từ chối* (`REJECTED` + lý do).
  3. Hệ thống gửi thông báo nhóm `AIRSPACE` và ghi nhận nhật ký kiểm toán.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Đa giác GeoJSON không khép kín hoặc tự cắt:* Hệ thống báo lỗi hình học và ngăn lưu vùng không hợp lệ.
- **Hậu điều kiện:** Bản đồ không phận mới có hiệu lực kiểm tra ngay lập tức cho mọi yêu cầu bay kế tiếp.

---

## 5.9 Miền M08 — Thời tiết và An toàn Tiền phi (`FR-40` – `FR-44` · `UC-22` – `UC-24`)

### Bảng yêu cầu chức năng Miền M08
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-40` | Dự báo thời tiết nhiều ngày & Chỉ số bão từ Kp | Hiển thị chi tiết tốc độ gió, gió giật, mưa, tầm nhìn, nhiệt độ và chỉ số bão từ NOAA Kp tại tọa độ dự kiến bay. | Khách hàng / NCC / Ops | `BR-43` |
| `FR-41` | Đánh giá an toàn tiền phi (`GO`/`CAUTION`/`NO_GO`) | Tự động chấm điểm an toàn và kết luận 4 mức (`GO`, `CAUTION`, `NO_GO`, `UNAVAILABLE`) cho từng nhiệm vụ bay. | Điều phối / Phi công | `BR-43`, `BR-44`, `BR-45` |
| `FR-42` | Gợi ý khung giờ cất cánh đẹp | Tự động lọc và đề xuất các khung giờ đạt mức `GO` tốt nhất trong chuỗi dự báo nhiều ngày để người dùng chọn lịch bay tối ưu. | Khách hàng / NCC | `BR-47` |
| `FR-43` | Tự động chặn cất cánh khi `NO_GO` & Tạo cảnh báo | Cưỡng chế khóa thao tác bắt đầu bay khi thời tiết `NO_GO` và đồng thời sinh cảnh báo `AdminAlert` cho quản trị viên. | Hệ thống / Ops / Admin | `BR-44` |
| `FR-44` | Quản trị nhà cung cấp thời tiết & Mã hóa khóa API | Cho phép quản trị viên chuyển đổi nguồn dữ liệu (Open-Meteo / OpenWeatherMap), nhập khóa API mã hóa AES-256-GCM và tùy chỉnh ngưỡng gió/Kp. | Quản trị viên | `BR-45`, `BR-46` |

### Đặc tả Use Case cốt lõi Miền M08

#### `UC-22` — Xem dự báo thời tiết nhiều ngày và Chọn khung giờ bay đẹp
- **Tác nhân chính:** Khách hàng / Nhà cung cấp / Điều phối viên.
- **Tiền điều kiện:** Người dùng đã chọn tọa độ khu vực bay.
- **Luồng sự kiện chính:**
  1. Người dùng mở bảng *Thời tiết an toàn bay* (trên trang đặt bay hoặc màn hình Thời tiết riêng).
  2. Hệ thống lấy dự báo nhiều ngày từ nhà cung cấp cấu hình kèm chỉ số bão từ NOAA Kp, tính điểm an toàn cho từng khung giờ.
  3. Giao diện làm nổi bật danh sách *Khung giờ bay đẹp (`GO`)* để người dùng chọn áp dụng thẳng vào lịch bay.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Mất kết nối dịch vụ thời tiết ngoài:* Hệ thống hiển thị trạng thái `UNAVAILABLE` và khuyến nghị kiểm tra lại trước khi cất cánh, không tự hiển thị `GO`.
- **Hậu điều kiện:** Lịch bay được chọn dựa trên căn cứ khí tượng định lượng rõ ràng.

#### `UC-23` — Cưỡng chế chặn cất cánh khi thời tiết chuyển `NO_GO`
- **Tác nhân chính:** Phi công / Hệ thống đánh giá an toàn.
- **Tiền điều kiện:** Nhiệm vụ ở trạng thái `READY` chuẩn bị cất cánh; thông số gió/mưa hoặc chỉ số Kp vượt ngưỡng nguy hiểm.
- **Luồng sự kiện chính:**
  1. Phi công bấm kiểm tra tiền phi / *Bắt đầu bay*.
  2. Hệ thống đánh giá điều kiện hiện tại ra kết luận `NO_GO` kèm lý do chi tiết (ví dụ: *Gió giật vượt ngưỡng an toàn*, *Bão từ Kp ≥ 5*).
  3. Hệ thống khóa thao tác cất cánh, tạo `AdminAlert` và đẩy thông báo nhóm `AIRSPACE` tới điều phối viên và quản trị viên.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Thời tiết cải thiện đạt `GO`/`CAUTION`:* Phi công chạy lại đánh giá mới; khi kết quả hợp lệ, nút bắt đầu bay tự động mở khóa.
- **Hậu điều kiện:** Rủi ro tai nạn bay do thời tiết xấu được ngăn chặn ở mức quy trình.

#### `UC-24` — Quản trị viên cấu hình nguồn dữ liệu thời tiết và ngưỡng an toàn
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Quản trị viên đăng nhập Cổng Quản trị.
- **Luồng sự kiện chính:**
  1. Quản trị viên mở mục *Cấu hình Thời tiết*, chọn nhà cung cấp chính (Open-Meteo hoặc OpenWeatherMap), nhập khóa API (nếu dùng OWM) và cập nhật ngưỡng tốc độ gió/mưa/Kp.
  2. Hệ thống mã hóa khóa API bằng AES-256-GCM trước khi lưu, kiểm tra kết nối thử và ghi lịch sử thay đổi cấu hình.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Khóa API không hợp lệ:* Hệ thống báo lỗi kết nối kiểm thử và giữ nguyên nhà cung cấp đang hoạt động ổn định.
- **Hậu điều kiện:** Toàn nền tảng áp dụng nguồn thời tiết và ngưỡng an toàn mới mà không làm lộ khóa bí mật.

## 5.10 Biểu đồ Use Case phân hệ Nhà cung cấp 3P và Quản trị Hệ thống

![H06. Sơ đồ Use Case Phân hệ Nhà cung cấp Dịch vụ bay (3P)](figures_v4/H06_usecase_provider.png)

![H08. Sơ đồ Use Case Cổng Quản trị Hệ thống (Admin Portal)](figures_v4/H08_usecase_admin.png)

---

## 5.11 Miền M09 — Bảo trì Định kỳ, Sửa chữa và Sức khỏe Đội bay (`FR-45` – `FR-49` · `UC-25` – `UC-27`)

### Bảng yêu cầu chức năng Miền M09
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-45` | Theo dõi sức khỏe đội bay (SOH) | Tổng hợp giờ bay tích lũy, số lần bay, chu kỳ pin và cảnh báo kỹ thuật của từng UAV để hiển thị mức sức khỏe đội bay. | Điều phối / Kỹ thuật / Admin | `BR-51` |
| `FR-46` | Quản lý lịch bảo trì định kỳ | Thiết lập chu kỳ bảo dưỡng theo ngày hoặc theo giờ bay; tự động chuyển trạng thái `UPCOMING` → `DUE` → `OVERDUE` và phát cảnh báo. | Điều phối / Kỹ thuật | `BR-51` |
| `FR-47` | Tạo và xử lý Phiếu sửa chữa (`RepairOrder`) | Mở phiếu sửa chữa khi phát sinh hỏng hóc hoặc đến hạn bảo trì (`OPEN` → `IN_PROGRESS` → `COMPLETED`/`CANCELLED`), tự động đưa UAV vào `MAINTENANCE`. | Kỹ thuật viên / Điều phối | `BR-48`, `BR-49` |
| `FR-48` | Ghi nhận vật tư sửa chữa & Xuất kho liên kết | Gắn danh sách linh kiện/vật tư sử dụng vào phiếu sửa chữa, tự động trừ kho trạm (`STOCK_OUT`) và tổng hợp chi phí sửa chữa. | Kỹ thuật viên | `BR-49`, `BR-50` |
| `FR-49` | Thống kê chi phí bảo trì & Lịch sử dừng máy | Báo cáo chi phí bảo dưỡng theo từng UAV, từng trạm và theo kỳ để tối ưu chi phí vận hành đội bay. | Quản trị viên / Điều phối | `BR-52` |

### Đặc tả Use Case cốt lõi Miền M09

#### `UC-25` — Thiết lập lịch bảo trì định kỳ và Cảnh báo quá hạn
- **Tác nhân chính:** Điều phối viên / Kỹ thuật viên bảo trì.
- **Tiền điều kiện:** UAV đã được đăng ký trong hệ thống.
- **Luồng sự kiện chính:**
  1. Người dùng chọn UAV, tạo lịch bảo trì định kỳ (hạng mục kiểm tra động cơ, cánh quạt, hiệu chuẩn la bàn/IMU, chu kỳ giờ bay hoặc ngày).
  2. Hệ thống tự động theo dõi mốc đến hạn; khi gần đến lịch chuyển `DUE` và quá hạn chuyển `OVERDUE`, đẩy thông báo nhóm `MAINTENANCE`.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — UAV tạm ngưng khai thác theo mùa:* Người dùng chuyển lịch sang `PAUSED` kèm lý do để tránh cảnh báo giả.
- **Hậu điều kiện:** Đội kỹ thuật luôn chủ động nắm lịch bảo dưỡng cho toàn bộ đội bay.

#### `UC-26` — Mở phiếu sửa chữa, Xuất vật tư kho và Đóng phiếu đưa UAV trở lại khai thác
- **Tác nhân chính:** Kỹ thuật viên bảo trì.
- **Tiền điều kiện:** UAV cần sửa chữa không đang trong ca bay `IN_PROGRESS`.
- **Luồng sự kiện chính:**
  1. Kỹ thuật viên tạo phiếu sửa chữa (`OPEN`), mô tả lỗi và gán nhân sự phụ trách; hệ thống tự động khóa UAV sang trạng thái `MAINTENANCE`.
  2. Chuyển phiếu sang `IN_PROGRESS`, thêm các linh kiện thay thế từ kho trạm (`repair_materials`); hệ thống tự động trừ tồn kho và tính tổng chi phí.
  3. Sau khi kiểm thử an toàn đạt, kỹ thuật viên nhập biên bản kết luận và đóng phiếu (`COMPLETED`); hệ thống mở lại UAV về trạng thái `AVAILABLE`.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Vật tư thay thế hết tồn tại trạm:* Hệ thống cảnh báo thiếu hàng và gợi ý luân chuyển từ trạm khác trước khi xuất vật tư.
  - *E2 — Cố đóng phiếu khi thiếu kết luận kỹ thuật:* Hệ thống chặn đóng phiếu và yêu cầu điền đủ thông tin nghiệm thu kỹ thuật.
- **Hậu điều kiện:** Chi phí vật tư, tồn kho và trạng thái khả dụng của UAV đồng bộ hoàn toàn.

#### `UC-27` — Tra cứu báo cáo chi phí bảo trì và sức khỏe SOH đội bay
- **Tác nhân chính:** Quản trị viên / Điều phối trưởng.
- **Tiền điều kiện:** Có dữ liệu lịch sử bảo trì và giờ bay trong hệ thống.
- **Luồng sự kiện chính:**
  1. Người dùng mở bảng *Sức khỏe đội bay & Chi phí bảo trì*, lọc theo trạm hoặc khoảng thời gian.
  2. Hệ thống tổng hợp số phiếu sửa, tổng chi phí vật tư, số giờ dừng máy và danh sách UAV có chỉ số SOH thấp cần ưu tiên kiểm tra.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Kỳ lọc chưa phát sinh phiếu sửa:* Hiển thị trạng thái trống rõ ràng cùng số giờ bay tích lũy.
- **Hậu điều kiện:** Ban điều hành có dữ liệu định lượng để lập kế hoạch thay thế thiết bị.

---

## 5.12 Miền M10 — Học viện Đào tạo An toàn bay (`FR-50` – `FR-53` · `UC-28` – `UC-29`)

### Bảng yêu cầu chức năng Miền M10
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-50` | Duyệt danh mục khóa học & Bài giảng an toàn | Hiển thị danh sách khóa học đã xuất bản gồm cấu trúc chương, bài học, slide trình bày và tài liệu đính kèm trên Web và Mobile. | Khách hàng / NCC / Ops | `BR-53`, `BR-55` |
| `FR-51` | Học trực tuyến & Lưu tiến độ tự động | Cho phép người dùng đọc bài giảng, xem slide/tài nguyên, đánh dấu hoàn thành từng bài và tự động cập nhật phần trăm tiến độ khóa học. | Khách hàng / NCC / Ops | `BR-54`, `BR-57` |
| `FR-52` | Quản trị nội dung Học viện (CMS) | Cho phép quản trị viên tạo/sửa khóa học, thêm bài giảng, tải lên tài nguyên slide/PDF, sắp xếp thứ tự và bật/tắt trạng thái xuất bản. | Quản trị viên | `BR-53`, `BR-56` |
| `FR-53` | Theo dõi tình trạng hoàn thành đào tạo | Hiển thị tỷ lệ hoàn thành khóa học an toàn bay trên hồ sơ người học và bảng theo dõi quản trị. | Quản trị viên / Người học | `BR-54`, `BR-57` |

### Đặc tả Use Case cốt lõi Miền M10

#### `UC-28` — Người học tham gia khóa Đào tạo An toàn bay và Lưu tiến độ
- **Tác nhân chính:** Khách hàng / Nhà cung cấp / Phi công.
- **Tiền điều kiện:** Khóa học đang ở trạng thái đã xuất bản (`published = true`).
- **Luồng sự kiện chính:**
  1. Người dùng mở *Học viện An toàn bay* trên Web hoặc Mobile, chọn khóa học quan tâm.
  2. Mở từng bài giảng, xem nội dung, slide và tài liệu hướng dẫn quy trình an toàn bay.
  3. Bấm *Đánh dấu hoàn thành*; hệ thống lưu tiến độ theo tài khoản và cập nhật thanh tiến độ khóa học.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Mất kết nối khi đang học:* Ứng dụng hiển thị thông báo ngoại tuyến và cho phép nhấn lưu lại tiến độ khi có mạng.
- **Hậu điều kiện:** Tiến độ học tập được đồng bộ nhất quán giữa Web và ứng dụng di động.

#### `UC-29` — Quản trị viên tạo khóa học, Sắp xếp bài giảng và Xuất bản
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Quản trị viên đăng nhập Cổng Quản trị mục *Đào tạo*.
- **Luồng sự kiện chính:**
  1. Quản trị viên tạo khóa học mới, nhập mô tả mục tiêu, tải ảnh bìa và tạo danh sách bài giảng kèm slide/tài liệu PDF.
  2. Sắp xếp thứ tự học phù hợp và bật trạng thái *Xuất bản*.
  3. Khóa học hiển thị ngay trên Học viện cho toàn bộ người dùng.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Chỉnh sửa khóa học đã có người học:* Hệ thống bảo toàn tiến độ các bài đã hoàn thành của người học cũ.
- **Hậu điều kiện:** Nội dung đào tạo an toàn bay được cập nhật kịp thời theo quy định mới.

---

## 5.13 Miền M11 — Sàn Giao dịch 3P, KYC Nhà cung cấp và Báo giá RFQ (`FR-54` – `FR-61` · `UC-30` – `UC-34`)

### Bảng yêu cầu chức năng Miền M11
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-54` | Đăng ký hồ sơ NCC & Nộp 8 nhóm chứng từ KYC | Cho phép cá nhân hoặc doanh nghiệp tạo hồ sơ NCC và tải lên đủ 8 loại giấy tờ pháp lý bắt buộc để gửi thẩm định. | Nhà cung cấp 3P | `BR-58` |
| `FR-55` | Thẩm định hồ sơ NCC & Đình chỉ đối tác | Quản trị viên rà soát từng chứng từ (`APPROVED`/`REJECTED`), phê duyệt hồ sơ (`VERIFIED`) hoặc đình chỉ (`SUSPENDED`) khi vi phạm. | Quản trị viên | `BR-58`, `BR-60` |
| `FR-56` | Quản lý đội bay UAV & Phi công riêng của NCC | NCC đã xác minh quản lý danh sách UAV và phi công trực thuộc đơn vị mình cùng trạng thái sẵn sàng (`AVAILABLE`, `IN_FLIGHT`, `MAINTENANCE`, `OFF_DUTY`). | Nhà cung cấp 3P | `BR-13`, `BR-58` |
| `FR-57` | Đăng tin dịch vụ 3P & Kiểm duyệt tin đăng | NCC tạo tin đăng (`FLIGHT_SERVICE`, `WET_LEASE`, `DRY_LEASE`) với 4 mô hình giá (`PER_HOUR`, `PER_HECTARE`, `PER_DAY`, `PER_PACKAGE`); Admin kiểm duyệt trước khi `PUBLISHED`. | NCC / Admin | `BR-59`, `BR-60` |
| `FR-58` | Khám phá Sàn 3P & Phát hành yêu cầu báo giá (RFQ) | Khách hàng lọc/tìm tin đăng theo khu vực, dịch vụ, mức giá hoặc đăng yêu cầu báo giá dự án (`OPEN_RFQ`) gửi tới các NCC phù hợp. | Khách hàng | `BR-61` |
| `FR-59` | Gửi báo giá cạnh tranh & Chốt đơn hàng 3P | NCC gửi báo giá (`MissionBid`), khách hàng so sánh các đề xuất và chọn 1 báo giá (`ACCEPTED`) để sinh Đơn hàng 3P. | NCC / Khách hàng | `BR-61`, `BR-62` |
| `FR-60` | Tiếp nhận, Thực thi và Bàn giao đơn hàng 3P | NCC xác nhận đơn đã ký quỹ (`ACCEPTED`), thực hiện bay bằng đội bay riêng và nộp sản phẩm bàn giao cho khách hàng nghiệm thu. | Nhà cung cấp 3P | `BR-62` |
| `FR-61` | Đánh giá chất lượng & Xử lý tranh chấp đơn 3P | Khách hàng đánh giá sau khi hoàn thành hoặc mở khiếu nại (`DISPUTED`) để Admin thẩm định bằng chứng và phân xử hoàn tiền/giải ngân. | Khách hàng / Admin | `BR-63`, `BR-64` |

### Đặc tả Use Case cốt lõi Miền M11

#### `UC-30` — Nhà cung cấp nộp 8 loại hồ sơ pháp lý và Quản trị viên thẩm định KYC
- **Tác nhân chính:** Nhà cung cấp 3P, Quản trị viên thẩm định (`MARKETPLACE_MODERATE`).
- **Tiền điều kiện:** Tài khoản người dùng đã đăng nhập và đăng ký mở cổng Nhà cung cấp.
- **Luồng sự kiện chính:**
  1. NCC khai báo loại hình (`INDIVIDUAL`/`COMPANY`), mã số thuế, thông tin ngân hàng và tải lên đủ 8 loại giấy tờ pháp lý (CCCD/ĐKKD, chứng chỉ phi công, đăng ký UAV, bảo hiểm, giấy phép khai thác bay, thỏa thuận phí sàn, hồ sơ thuế).
  2. Bấm *Gửi thẩm định* (`PENDING_REVIEW`); hệ thống gửi thông báo nhóm `MARKETPLACE` tới quản trị viên.
  3. Quản trị viên mở xem trực tiếp từng chứng từ, chấm `APPROVED` từng mục và bấm *Phê duyệt NCC* (`VERIFIED`).
  4. Hệ thống tự động khởi tạo `ProviderWallet`, mở quyền đăng tin/chào giá và ghi nhật ký kiểm toán.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Một hoặc nhiều chứng từ mờ/hết hạn:* Quản trị viên đánh dấu `REJECTED` tại đúng chứng từ lỗi kèm ghi chú cụ thể để NCC tải bổ sung mà không phải nộp lại các giấy tờ đã đạt.
- **Hậu điều kiện:** NCC chính thức được phép cung ứng dịch vụ trên Sàn 3P.

#### `UC-31` — Nhà cung cấp đăng tin dịch vụ và Quản trị viên kiểm duyệt
- **Tác nhân chính:** Nhà cung cấp (`VERIFIED`), Quản trị viên.
- **Tiền điều kiện:** Hồ sơ NCC đang ở trạng thái `VERIFIED`.
- **Luồng sự kiện chính:**
  1. NCC chọn *Tạo tin đăng*, chọn loại dịch vụ (`FLIGHT_SERVICE`/`WET_LEASE`/`DRY_LEASE`), mô hình giá, khu vực phục vụ, ảnh minh họa và gửi duyệt (`PENDING_REVIEW`).
  2. Quản trị viên kiểm tra nội dung tuân thủ pháp lý, bấm *Duyệt xuất bản* (`PUBLISHED`).
  3. Tin đăng hiển thị công khai trên Sàn 3P để khách hàng tìm kiếm và đặt dịch vụ.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Hồ sơ NCC bị đình chỉ (`SUSPENDED`) sau đó:* Toàn bộ tin đăng `PUBLISHED` của NCC tự động tạm ẩn (`PAUSED`).
- **Hậu điều kiện:** Dịch vụ 3P hợp lệ sẵn sàng tiếp nhận đơn đặt hàng.

#### `UC-32` — Khách hàng phát hành RFQ, Nhà cung cấp chào giá và Chốt đơn
- **Tác nhân chính:** Khách hàng, nhiều Nhà cung cấp (`VERIFIED`).
- **Tiền điều kiện:** Khách hàng mô tả rõ yêu cầu khu vực, thời gian và ngân sách dự kiến.
- **Luồng sự kiện chính:**
  1. Khách hàng tạo yêu cầu báo giá (`OPEN_RFQ`).
  2. Các NCC đủ điều kiện xem yêu cầu và gửi đề xuất giá, tiến độ và phương án UAV (`MissionBid: PENDING`).
  3. Khách hàng so sánh bảng báo giá, điểm uy tín của các NCC và bấm *Chấp nhận* 1 đề xuất.
  4. Hệ thống chuyển báo giá được chọn sang `ACCEPTED`, tự động chuyển các báo giá còn lại sang `REJECTED`, tạo Đơn hàng 3P ở trạng thái chờ thanh toán ký quỹ (`UNFUNDED`).
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — NCC rút báo giá (`WITHDRAWN`) trước khi khách chốt:* Đề xuất bị ẩn khỏi danh sách chọn để tránh chốt nhầm.
- **Hậu điều kiện:** Đơn hàng 3P được xác lập với mức giá và tiến độ đã cam kết.

#### `UC-33` — Thực hiện đơn hàng 3P, Bàn giao và Nghiệm thu giải ngân
- **Tác nhân chính:** Nhà cung cấp 3P, Khách hàng.
- **Tiền điều kiện:** Đơn hàng 3P đã được khách thanh toán và tiền đang giữ ở Ví Ký quỹ (`EscrowStatus = HELD`).
- **Luồng sự kiện chính:**
  1. NCC nhận thông báo đơn mới, bấm *Xác nhận thực hiện* (`ACCEPTED`), gán phi công và UAV thuộc đội bay riêng.
  2. NCC hoàn tất ca bay, tải sản phẩm bàn giao lên đơn hàng và chuyển trạng thái chờ nghiệm thu.
  3. Khách hàng kiểm tra kết quả và bấm *Xác nhận nghiệm thu*.
  4. Hệ thống chuyển `EscrowStatus` từ `HELD` → `RELEASED`, khấu trừ phí nền tảng và ghi có phần còn lại vào `balance_available` của `ProviderWallet`.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — NCC từ chối đơn (`DECLINED`):* Hệ thống tự động hoàn tiền hoặc hỗ trợ khách hàng chuyển sang NCC thay thế.
- **Hậu điều kiện:** Khách hàng nhận kết quả; NCC nhận tiền minh bạch có sổ cái đối soát.

#### `UC-34` — Xử lý khiếu nại và Tranh chấp đơn hàng 3P (`DISPUTED`)
- **Tác nhân chính:** Khách hàng, Nhà cung cấp, Quản trị viên.
- **Tiền điều kiện:** Đơn hàng đang có tiền ký quỹ `HELD`.
- **Luồng sự kiện chính:**
  1. Khách hàng mở khiếu nại kèm lý do và bằng chứng (thiếu vùng chụp, sai tiến độ, ảnh lỗi); hệ thống đóng băng dòng tiền (`DISPUTED`).
  2. NCC gửi phản hồi và bằng chứng đối chứng trong khung thời gian quy định.
  3. Quản trị viên rà soát đầy đủ hồ sơ hai bên và ra phán quyết: hoàn tiền khách hàng (`REFUNDED`) hoặc giải ngân NCC (`RELEASED`), kèm bút toán sổ cái và Audit Log.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Một bên không phản hồi quá hạn SLA tranh chấp:* Hệ thống cảnh báo Quản trị viên để xử lý theo bằng chứng hiện có.
- **Hậu điều kiện:** Tranh chấp được khép lại minh bạch, không thất thoát dòng tiền ký quỹ.

---

## 5.14 Miền M12 — Thanh toán VietQR, Ví Ký quỹ và Hóa đơn (`FR-62` – `FR-67` · `UC-35` – `UC-37`)

### Bảng yêu cầu chức năng Miền M12
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-62` | Quản trị Gói cước (`ServicePlan`) & Hạn mức (`UserQuota`) | Cấu hình các gói dịch vụ, mức giá, giới hạn số nhiệm vụ/dung lượng; tự động trừ và cảnh báo hạn mức theo tài khoản. | Quản trị viên / Khách hàng | `BR-70` |
| `FR-63` | Thanh toán mã VietQR động & Xác nhận IPN | Sinh mã VietQR gắn mã tham chiếu duy nhất cho từng hóa đơn/đơn hàng; tự động gạch nợ khi nhận Webhook IPN hợp lệ. | Khách hàng / Ngân hàng | `BR-65` |
| `FR-64` | Đối soát chuyển khoản thủ công & Quản trị Hóa đơn | Cho phép kế toán/Admin đối soát chuyển khoản ngân hàng bị thiếu mã tham chiếu, xác nhận thanh toán và quản lý danh sách hóa đơn toàn sàn. | Quản trị viên | `BR-65`, `BR-71` |
| `FR-65` | Xuất biên lai & Hóa đơn PDF | Cho phép khách hàng và quản trị viên tải hóa đơn định dạng PDF chuẩn cho mọi hóa đơn đã thanh toán (`PAID`). | Khách hàng / Admin | `BR-71` |
| `FR-66` | Quản lý Ví NCC & Sổ cái Giao dịch | Hiển thị số dư khả dụng, số dư đang ký quỹ và sao kê từng bút toán (`WalletTransaction`) của Nhà cung cấp. | Nhà cung cấp 3P | `BR-66`, `BR-67` |
| `FR-67` | Yêu cầu Rút tiền & Phê duyệt chi trả (`Payout`) | NCC tạo lệnh rút tiền từ số dư khả dụng; Admin có quyền `PAYOUT_MANAGE` duyệt chi (`PAID`) hoặc từ chối hoàn ví (`REJECTED`). | NCC / Admin | `BR-68`, `BR-69` |

### Đặc tả Use Case cốt lõi Miền M12

#### `UC-35` — Thanh toán hóa đơn bằng mã VietQR và Gạch nợ tự động qua IPN
- **Tác nhân chính:** Khách hàng, Hệ thống thanh toán IPN.
- **Tiền điều kiện:** Có hóa đơn ở trạng thái `PENDING`.
- **Luồng sự kiện chính:**
  1. Khách hàng chọn thanh toán hóa đơn bằng VietQR; hệ thống hiển thị mã QR kèm số tiền chính xác và nội dung chuyển khoản duy nhất.
  2. Khách hàng quét QR thanh toán trên ứng dụng ngân hàng.
  3. Hệ thống tiếp nhận Webhook IPN, xác thực chữ ký, kiểm tra chống trùng lặp giao dịch và cập nhật hóa đơn sang `PAID`.
  4. Quyền lợi tương ứng (cộng `UserQuota` hoặc chuyển Escrow sang `HELD`) được kích hoạt tức thì và giao diện tự động cập nhật kèm nút tải Hóa đơn PDF.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Cổng ngân hàng gửi trùng gói tin IPN nhiều lần:* Hệ thống phát hiện mã giao dịch đã xử lý, trả phản hồi thành công nhưng không cộng đúp số dư/hạn mức.
  - *E2 — Khách chuyển sai nội dung tham chiếu:* Hóa đơn giữ `PENDING`; khách gửi chứng từ qua mục hỗ trợ để Admin đối soát thủ công có ghi Audit Log.
- **Hậu điều kiện:** Hóa đơn được chốt `PAID`, số liệu tài chính khớp 100%.

#### `UC-36` — Nhà cung cấp tạo lệnh Rút tiền và Quản trị viên phê duyệt chi trả
- **Tác nhân chính:** Nhà cung cấp 3P, Quản trị viên tài chính (`PAYOUT_MANAGE`).
- **Tiền điều kiện:** `balance_available` của NCC lớn hơn hoặc bằng số tiền muốn rút; thông tin tài khoản ngân hàng đã xác minh.
- **Luồng sự kiện chính:**
  1. NCC mở mục *Ví & Rút tiền*, nhập số tiền cần rút và xác nhận tạo lệnh (`PENDING`).
  2. Hệ thống tạm trừ số tiền đó khỏi `balance_available` để tránh tạo nhiều lệnh rút trùng số dư.
  3. Quản trị viên kiểm tra đối soát, thực hiện chuyển khoản ngân hàng và bấm *Xác nhận đã chi* (`PAID`) kèm mã ủy nhiệm chi.
  4. Hệ thống ghi bút toán sổ cái `PAYOUT` và thông báo nhóm `BILLING` cho NCC.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Tài khoản ngân hàng nhận sai thông tin:* Quản trị viên bấm *Từ chối* (`REJECTED`) kèm lý do; hệ thống tự động cộng trả lại toàn bộ số tiền vào `balance_available`.
- **Hậu điều kiện:** Dòng tiền chi trả được hạch toán rõ ràng, không lệch sổ cái.

#### `UC-37` — Quản trị viên thiết lập Gói cước và Theo dõi hộp thư sự kiện tài chính (`Outbox`)
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Quản trị viên đăng nhập Cổng Quản trị mục *Tài chính / Gói cước*.
- **Luồng sự kiện chính:**
  1. Quản trị viên tạo hoặc điều chỉnh gói cước (giá, số nhiệm vụ/tháng, dung lượng lưu trữ) áp dụng cho các đăng ký mới.
  2. Tại màn hình *Billing Outbox*, quản trị viên theo dõi các sự kiện tài chính đang chờ gửi/lỗi và kích hoạt chạy lại khi dịch vụ ngoài khôi phục.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Sửa giá gói đang có người sử dụng:* Không hồi tố làm sai lệch hóa đơn đã thanh toán của chu kỳ cũ.
- **Hậu điều kiện:** Gói cước và sự kiện tài chính vận hành ổn định, bền vững.

---

## 5.15 Miền M13 — Lưu trữ Media, R2/MinIO và Google Drive Storage Pool (`FR-68` – `FR-71` · `UC-38` – `UC-40`)

### Bảng yêu cầu chức năng Miền M13
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-68` | Tải lên có xác nhận & Xem trực tiếp Media | Tải lên ảnh/video/PDF kèm kiểm tra định dạng, mã băm SHA-256 và mở xem trực tiếp trong ứng dụng Web/Mobile. | Mọi vai trò hợp lệ | `BR-72`, `BR-73`, `BR-76` |
| `FR-69` | Quản trị Cụm Google Drive Storage Pool | Kết nối nhiều tài khoản Google Drive (OAuth2 / Service Account), theo dõi sức khỏe (`UP`/`DOWN`/`QUOTA_FULL`), dung lượng trống và chiến lược phân bổ. | Quản trị viên | `BR-74` |
| `FR-70` | Di chuyển tệp giữa các kho không gãy liên kết | Cho phép quản trị viên chuyển tệp từ R2/MinIO hoặc Drive cũ sang node Drive mới mà vẫn giữ nguyên đường dẫn truy cập của người dùng. | Quản trị viên | `BR-75` |
| `FR-71` | Dọn dẹp tệp mồ côi & Kiểm soát dung lượng | Tự động rà soát và thu hồi tệp nháp không gắn bản ghi quá thời hạn cấu hình nhằm giữ dung lượng kho luôn thông thoáng. | Hệ thống / Admin | `BR-77` |

### Đặc tả Use Case cốt lõi Miền M13

#### `UC-38` — Quản trị viên kết nối tài khoản Google Drive vào cụm Storage Pool
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Có tài khoản Google Drive hợp lệ (OAuth2 hoặc Service Account).
- **Luồng sự kiện chính:**
  1. Quản trị viên mở mục *Quản trị Kho lưu trữ (Drive Pool)*, bấm *Thêm Node Drive* và hoàn tất kết nối xác thực.
  2. Chọn chiến lược định tuyến (`MOST_FREE_SPACE`, `MODULE_PRIORITY` hoặc `ROUND_ROBIN`) và kiểm tra kết nối.
  3. Hệ thống đọc tổng dung lượng và dung lượng trống, đánh dấu node `UP` và tự động đưa vào cụm phân bổ tệp.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Một node đầy dung lượng (≥ 95%) hoặc hết hạn token:* Hệ thống tự động đánh dấu `QUOTA_FULL`/`DOWN`, phát cảnh báo nhóm `STORAGE` và chuyển luồng ghi sang các node `UP` còn lại.
- **Hậu điều kiện:** Dung lượng lưu trữ nền tảng được mở rộng linh hoạt không gián đoạn dịch vụ.

#### `UC-39` — Di chuyển tệp giữa các kho lưu trữ không làm hỏng liên kết người dùng
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Tồn tại tệp đang lưu trên kho nguồn và có node đích đạt trạng thái `UP` đủ dung lượng.
- **Luồng sự kiện chính:**
  1. Quản trị viên chọn danh sách tệp hoặc nhóm tệp cần di chuyển và chỉ định node đích.
  2. Hệ thống sao chép tệp sang node đích, đối chiếu mã băm SHA-256 khớp 100%, cập nhật ánh xạ định tuyến nội bộ trong `storage_drive_objects` rồi mới giải phóng bản cũ.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Lỗi mạng khi đang sao chép:* Hệ thống hủy bản sao dở dang tại đích và giữ nguyên bản gốc trên kho nguồn; người dùng vẫn xem/tải tệp bình thường.
- **Hậu điều kiện:** Tệp được di chuyển an toàn, 100% đường dẫn cũ của khách hàng vẫn hoạt động.

#### `UC-40` — Mở xem trực tiếp ảnh, video và tài liệu PDF qua cổng lưu trữ an toàn
- **Tác nhân chính:** Khách hàng / NCC / Điều phối / Quản trị viên.
- **Tiền điều kiện:** Người dùng có quyền truy cập đối với bản ghi chứa tệp.
- **Luồng sự kiện chính:**
  1. Người dùng bấm vào tệp ảnh, video bay hoặc hồ sơ PDF trên Web hoặc ứng dụng Mobile.
  2. `StorageGateway` kiểm tra phiên và quyền sở hữu, truyền dòng dữ liệu trực tiếp vào trình xem tích hợp trong ứng dụng.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Người dùng không có quyền sở hữu tệp:* Cổng lưu trữ từ chối truy cập ngay lập tức mà không chuyển tiếp tới kho gốc.
- **Hậu điều kiện:** Trải nghiệm xem tệp liền mạch và an toàn tuyệt đối.

---

## 5.16 Miền M14 — Trung tâm Thông báo 9 Nhóm và Push (`FR-72` – `FR-75` · `UC-41` – `UC-42`)

### Bảng yêu cầu chức năng Miền M14
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-72` | Quản trị Chính sách 9 nhóm Thông báo | Cấu hình bật/tắt kênh phân phối cho 9 nhóm (`SAR`, `AIRSPACE`, `MISSION`, `MARKETPLACE`, `BILLING`, `SUPPORT`, `MAINTENANCE`, `STORAGE`, `SYSTEM`) và khóa bảo vệ 2 nhóm an toàn (`SAR`, `AIRSPACE`). | Quản trị viên | `BR-78`, `BR-79` |
| `FR-73` | Thông báo nổi thời gian thực & Đẩy thiết bị Push | Đẩy thông báo tức thì qua WebSocket hiển thị nổi góc màn hình kèm âm thanh nhẹ và đẩy tới khay thông báo trình duyệt/iOS/Android. | Hệ thống / Mọi vai trò | `BR-81`, `BR-82` |
| `FR-74` | Tùy chọn nhận thông báo cá nhân | Cho phép từng người dùng bật/tắt 7 nhóm thông báo không khóa theo nhu cầu cá nhân trên từng kênh nhận. | Mọi người dùng | `BR-79`, `BR-80` |
| `FR-75` | Quản lý hộp thư thông báo & Đồng bộ đã đọc | Lọc thông báo theo 9 nhóm, theo mức độ (`INFO`/`ACTION`/`CRITICAL`), đánh dấu đã đọc từng tin hoặc tất cả, đồng bộ Web và Mobile. | Mọi người dùng | `BR-78`, `BR-81` |

### Đặc tả Use Case cốt lõi Miền M14

#### `UC-41` — Quản trị viên cấu hình chính sách 9 nhóm thông báo và Khóa an toàn
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Quản trị viên đăng nhập Cổng Quản trị mục *Thông báo*.
- **Luồng sự kiện chính:**
  1. Quản trị viên xem bảng cấu hình 9 nhóm thông báo.
  2. Thiết lập cờ khóa bảo vệ (`locked_enabled`) cho hai nhóm an toàn `SAR` và `AIRSPACE`, điều chỉnh âm báo/kênh đẩy mặc định cho 7 nhóm còn lại và lưu chính sách.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Người dùng cuối cố gửi yêu cầu tắt nhóm `SAR` hoặc `AIRSPACE`:* Giao diện hiển thị biểu tượng ổ khóa giải thích lý do an toàn bay và hệ thống từ chối tắt.
- **Hậu điều kiện:** Cảnh báo an toàn hàng không luôn được bảo đảm tiếp cận đúng người phụ trách.

#### `UC-42` — Người dùng nhận thông báo nổi, Chuyển nhanh tới sự kiện và Tùy chỉnh nhóm nhận
- **Tác nhân chính:** Mọi người dùng đã đăng nhập (Web / Mobile).
- **Tiền điều kiện:** Người dùng có phiên làm việc hoặc đã đăng ký nhận thông báo đẩy trên thiết bị.
- **Luồng sự kiện chính:**
  1. Khi phát sinh sự kiện (đơn mới, duyệt phép, thanh toán xong, cảnh báo bảo trì), thông báo nổi hiện ở góc màn hình kèm âm thanh nhẹ và hiện trong khay thông báo thiết bị.
  2. Người dùng bấm vào thông báo để đi thẳng tới màn hình chi tiết tương ứng; trạng thái tự động đánh dấu đã đọc đồng bộ trên cả Web và Mobile.
  3. Tại trang *Tùy chọn thông báo*, người dùng tắt/bật 7 nhóm thông báo tùy chọn theo nhu cầu.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Người dùng đăng xuất khỏi thiết bị Mobile dùng chung:* Hệ thống tự động hủy đăng ký token đẩy của thiết bị đó.
- **Hậu điều kiện:** Người dùng không bị bỏ lỡ sự kiện quan trọng và không bị làm phiền bởi thông báo thừa.

---

## 5.17 Miền M15 — Chat Hỗ trợ 5 Trạng thái và Đa ngôn ngữ (`FR-76` – `FR-79` · `UC-43` – `UC-45`)

### Bảng yêu cầu chức năng Miền M15
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-76` | Nhắn tin Hỗ trợ trực tuyến 5 trạng thái | Hiển thị mượt mà 5 trạng thái (`Đang gửi`, `Đã gửi`, `Đã nhận`, `Đã xem` kèm tên + giờ, `Không gửi được · Thử lại`) và hỗ trợ dán/tải ảnh ≤ 6 MB. | Khách hàng / NCC / CSKH | `BR-83`, `BR-84`, `BR-85`, `BR-86` |
| `FR-77` | Trung tâm Xử lý CSKH & Câu trả lời nhanh | Cho phép nhân viên hỗ trợ/Admin lọc hội thoại theo trạng thái, phân công người xử lý, dùng câu trả lời mẫu (`Quick Reply`) và theo dõi SLA phản hồi. | Quản trị / CSKH | `BR-87`, `BR-91` |
| `FR-78` | Chuyển đổi Đa ngôn ngữ (`VI / EN / JA`) | Cho phép mọi người dùng chuyển tức thì ngôn ngữ giao diện giữa Tiếng Việt, Tiếng Anh và Tiếng Nhật trên cả 3 cổng Web và Mobile. | Mọi người dùng | `BR-88`, `BR-89` |
| `FR-79` | Quản trị Từ điển dịch động & Thông tin Web công khai | Cho phép quản trị viên cập nhật bản dịch giao diện (`ui_translations`) và nội dung giới thiệu công khai mà không cần phát hành lại mã nguồn. | Quản trị viên | `BR-88`, `BR-89` |

### Đặc tả Use Case cốt lõi Miền M15

#### `UC-43` — Khách hàng nhắn tin hỗ trợ với 5 trạng thái và Phục hồi khi mất mạng
- **Tác nhân chính:** Khách hàng / Nhà cung cấp 3P.
- **Tiền điều kiện:** Người dùng mở khung Chat hỗ trợ trên Web hoặc Mobile.
- **Luồng sự kiện chính:**
  1. Người dùng nhập câu hỏi (hoặc dán ảnh chụp lỗi ≤ 6 MB) và nhấn Gửi.
  2. Bong bóng tin nhắn xuất hiện ngay lập tức với nhãn `Đang gửi`, cho phép gõ liên tiếp câu tiếp theo không phải chờ.
  3. Khi máy chủ lưu xong nhãn đổi sang `Đã gửi`; khi nhân viên CSKH đang trực tuyến đổi sang `Đã nhận`; khi nhân viên mở hội thoại đọc đổi sang `Đã xem · <Tên nhân viên> · HH:mm`.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Thiết bị mất kết nối mạng:* Tin nhắn đổi sang trạng thái `Không gửi được · Thử lại`; khi có mạng lại người dùng bấm *Thử lại* để gửi đúng tin đó mà không bị nhân đôi.
- **Hậu điều kiện:** Giao tiếp hỗ trợ minh bạch, liền mạch trên cả máy tính và điện thoại.

#### `UC-44` — Nhân viên CSKH tiếp nhận hội thoại và Sử dụng Câu trả lời nhanh
- **Tác nhân chính:** Nhân viên CSKH / Quản trị viên (`SUPPORT_MANAGE`).
- **Tiền điều kiện:** Có hội thoại khách hàng gửi đến trong Trung tâm Hỗ trợ.
- **Luồng sự kiện chính:**
  1. Nhân viên chọn hội thoại cần xử lý, xem ngữ cảnh tài khoản/đơn hàng của khách.
  2. Chọn một mẫu câu trả lời nhanh (`Quick Reply`) hoặc soạn phản hồi trực tiếp kèm hình ảnh hướng dẫn và gửi.
  3. Sau khi giải quyết xong vấn đề, đánh dấu đóng hội thoại.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Hội thoại vượt ngưỡng SLA chưa có người nhận:* Hệ thống làm nổi bật cảnh báo quá hạn và gửi nhắc việc tới quản trị viên.
- **Hậu điều kiện:** Thời gian phản hồi khách hàng được đo lường chính xác theo SLA.

#### `UC-45` — Quản trị viên cập nhật từ điển đa ngôn ngữ `VI / EN / JA`
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Quản trị viên đăng nhập Cổng Quản trị mục *Đa ngôn ngữ (i18n)*.
- **Luồng sự kiện chính:**
  1. Quản trị viên tìm kiếm khóa nhãn cần sửa theo phân hệ, cập nhật đồng thời bản dịch Tiếng Việt, Tiếng Anh và Tiếng Nhật.
  2. Lưu thay đổi; bản dịch mới có hiệu lực ngay trên các cổng giao diện.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Để trống một ngôn ngữ phụ (ví dụ Tiếng Nhật):* Hệ thống tự động dùng bản dự phòng mặc định, tuyệt đối không hiển thị mã khóa kỹ thuật.
- **Hậu điều kiện:** Nền tảng duy trì chất lượng bản địa hóa chuẩn xác trên 3 ngôn ngữ.

---

## 5.18 Miền M16 — SLA Intelligence, Cảnh báo, Webhook, Báo cáo và Audit (`FR-80` – `FR-84` · `UC-46` – `UC-48`)

### Bảng yêu cầu chức năng Miền M16
| Mã FR | Tên chức năng | Mô tả yêu cầu nghiệp vụ | Tác nhân | Quy tắc liên quan |
|---|---|---|---|---|
| `FR-80` | Dashboard Điều hành & SLA Intelligence | Tổng hợp chỉ số vận hành theo thời gian thực (người dùng, đội bay, nhiệm vụ, doanh thu 1P/3P) và theo dõi tỷ lệ đạt cam kết SLA. | Quản trị viên / Điều phối | `BR-91`, `BR-95` |
| `FR-81` | Trung tâm Cảnh báo Hệ thống (`AdminAlert`) | Gom tập trung cảnh báo từ 7 nguồn (`FLEET`, `MAINTENANCE`, `WEBHOOK`, `FINANCE`, `BILLING`, `SYSTEM`, `SECURITY`) theo 3 mức độ để xác nhận và xử lý. | Quản trị viên | `BR-44`, `BR-91` |
| `FR-82` | Quản trị Webhook tích hợp ngoài | Đăng ký địa chỉ nhận sự kiện, mã hóa khóa ký xác thực, tự động thử lại khi lỗi và tra cứu nhật ký gửi (`webhook_delivery_logs`). | Quản trị viên | `BR-93`, `BR-94` |
| `FR-83` | Quản trị Cấu hình hệ thống & Lịch sử thay đổi | Điều chỉnh các tham số vận hành hệ thống và lưu đầy đủ lịch sử giá trị cũ — mới theo người sửa. | Quản trị viên | `BR-92` |
| `FR-84` | Tra cứu Nhật ký Kiểm toán (`AuditLog`) & Xuất Báo cáo | Tìm kiếm, lọc nhật ký kiểm toán bất biến theo tác nhân, hành động (16 loại), thực thể, khoảng thời gian và xuất báo cáo tổng hợp chuẩn UTF-8. | Quản trị viên / Kiểm toán | `BR-90`, `BR-95` |

### Đặc tả Use Case cốt lõi Miền M16

#### `UC-46` — Giám sát SLA Intelligence và Xử lý Cảnh báo Quản trị
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Quản trị viên đăng nhập Cổng Quản trị.
- **Luồng sự kiện chính:**
  1. Quản trị viên mở bảng *SLA Intelligence* và *Trung tâm Cảnh báo*, lọc các cảnh báo mức `CRITICAL` và `WARNING` chưa xử lý.
  2. Xem nguồn gốc cảnh báo (thời tiết `NO_GO`, bảo trì quá hạn, lỗi Webhook, chậm duyệt KYC), thực hiện biện pháp khắc phục và bấm *Xác nhận đã xử lý* kèm ghi chú.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Cảnh báo an toàn lặp lại nhiều lần từ cùng một nguồn:* Hệ thống gom nhóm tần suất giúp nhận diện nhanh điểm nghẽn gốc.
- **Hậu điều kiện:** Mọi sự cố vận hành đều có người chịu trách nhiệm xử lý và dấu vết đóng cảnh báo.

#### `UC-47` — Cấu hình Webhook tích hợp ngoài và Theo dõi nhật ký gửi
- **Tác nhân chính:** Quản trị viên Hệ thống.
- **Tiền điều kiện:** Hệ thống đối tác cung cấp địa chỉ HTTPS nhận Webhook hợp lệ.
- **Luồng sự kiện chính:**
  1. Quản trị viên tạo đăng ký Webhook mới, nhập địa chỉ đích, chọn danh sách sự kiện đăng ký và tạo khóa bí mật ký xác thực.
  2. Chạy gửi thử (`Test Delivery`) và kiểm tra mã phản hồi cùng nội dung nhật ký gửi.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Máy chủ đối tác tạm ngưng hoạt động (HTTP 5xx/timeout):* Hệ thống tự động đưa vào lịch gửi lại theo cơ chế lùi thời gian và phát `AdminAlert` nguồn `WEBHOOK` nếu vượt số lần thử tối đa.
- **Hậu điều kiện:** Dữ liệu sự kiện UAV PAS đồng bộ tin cậy với hệ thống đối tác.

#### `UC-48` — Tra cứu Nhật ký Kiểm toán bất biến và Xuất báo cáo tổng hợp
- **Tác nhân chính:** Quản trị viên (`AUDIT_VIEW`).
- **Tiền điều kiện:** Hệ thống đã ghi nhận các thao tác nghiệp vụ nhạy cảm.
- **Luồng sự kiện chính:**
  1. Quản trị viên mở *Nhật ký Kiểm toán (Audit Logs)*, lọc theo người thực hiện, loại hành động (trong 16 loại chuẩn), mã đối tượng và khung ngày giờ.
  2. Xem chi tiết so sánh giá trị cũ — mới để phục vụ giải trình sự cố hoặc kiểm tra tuân thủ.
  3. Tại mục *Báo cáo hệ thống*, chọn mẫu báo cáo vận hành/tài chính và xuất tệp dữ liệu chuẩn UTF-8.
- **Luồng rẽ nhánh / Ngoại lệ & Khôi phục:**
  - *E1 — Người dùng không có quyền `AUDIT_VIEW`:* Bị chặn truy cập hoàn toàn; không có chức năng xóa hoặc sửa bản ghi kiểm toán cho bất kỳ vai trò nào.
- **Hậu điều kiện:** Hệ thống đáp ứng trọn vẹn yêu cầu truy vết và minh bạch kiểm toán.

# CHƯƠNG 6. ĐẶC TẢ GIAO DIỆN VÀ TRẢI NGHIỆM NGƯỜI DÙNG TRÊN 4 NỀN TẢNG (24 MÀN HÌNH XƯƠNG SỐNG)

## 6.1 Nguyên tắc thiết kế giao diện và chuẩn tương tác chung

Toàn bộ `197` màn hình trải trên 3 cổng Web (`customer`, `operations`, `admin`) và ứng dụng Di động (`mobile`) tuân thủ 6 chuẩn trải nghiệm thống nhất:

1. **Tách biệt không gian theo vai trò:** Mỗi cổng có thanh điều hướng, bảng tổng quan và ngôn ngữ nghiệp vụ riêng, giúp giảm tối đa thao tác nhầm lẫn giữa khách hàng, điều phối viên và quản trị viên.
2. **Thiết kế ưu tiên bảng dữ liệu & thao tác nhanh (Table-First Operations):** Mọi danh sách tài nguyên, nhiệm vụ, đơn hàng, hóa đơn và nhật ký đều hỗ trợ tìm kiếm tức thì, lọc đa điều kiện, phân trang và giữ nguyên trạng thái bộ lọc khi điều hướng quay lại.
3. **Đầy đủ 4 trạng thái giao diện chuẩn:** Mọi màn hình đều xử lý rõ ràng 4 trạng thái: *(i) Đang tải dữ liệu (Loading Skeleton)*, *(ii) Danh sách trống có gợi ý hành động (Empty State)*, *(iii) Thông báo lỗi tiếng Việt dễ hiểu kèm nút Thử lại (Error Recovery)* và *(iv) Phản hồi tức thì khi bấm thao tác (Optimistic / Pending state)*.
4. **An toàn thao tác nhạy cảm:** Các thao tác khóa tài khoản, hủy nhiệm vụ, từ chối hồ sơ, từ chối rút tiền và xóa dữ liệu đều yêu cầu hộp thoại xác nhận kèm lý do bắt buộc.
5. **Đa ngôn ngữ liền mạch (`VI / EN / JA`):** Toàn bộ nhãn, nút bấm, thông báo kiểm tra hợp lệ và trạng thái nghiệp vụ hỗ trợ chuyển đổi tức thì giữa Tiếng Việt, Tiếng Anh và Tiếng Nhật.
6. **Đồng bộ Web — Mobile:** Ứng dụng di động dùng chung hợp đồng dữ liệu và bộ từ điển với bản Web, tối ưu thao tác một tay cho phi công hiện trường và khách hàng đặt bay.

---

## 6.2 Nhóm 1 — Website Công khai và Cổng Khách hàng (`UI01` – `UI07`)

### 6.2.1 `UI01` — Trang Bảng giá và Gói dịch vụ Công khai (`/pricing`)
![UI01. Màn hình Bảng giá & Gói dịch vụ Công khai trên Cổng Khách hàng](ui_v4/UI01_public_pricing.png)
- **Mục tiêu:** Trình bày minh bạch các gói dịch vụ bay 1P, hạn mức sử dụng và dẫn hướng khách truy cập chuyển sang đăng ký/đặt bay.
- **Thành phần & Hành động chính:** Thẻ so sánh gói dịch vụ, bảng quyền lợi theo hạn mức nhiệm vụ/lưu trữ, nút kêu gọi hành động (CTA) *Bắt đầu sử dụng* / *Liên hệ tư vấn*, thanh chuyển đổi ngôn ngữ `VI/EN/JA`.
- **Trạng thái & Ràng buộc:** Hiển thị giá bằng VND rõ ràng; khách chưa đăng nhập bấm chọn gói được điều hướng sang Đăng nhập và quay lại đúng bước thanh toán sau khi xác thực (`BR-05`).

### 6.2.2 `UI02` — Trang Chi tiết Dịch vụ Khảo sát trên không (`/services/aerial-inspection`)
![UI02. Màn hình Chi tiết Dịch vụ Khảo sát trên không](ui_v4/UI02_public_service_detail.png)
- **Mục tiêu:** Giới thiệu quy trình khảo sát hạ tầng/địa hình bằng UAV, sản phẩm bàn giao Geotagged và chuyển thẳng sang biểu mẫu tạo nhiệm vụ với dịch vụ được chọn sẵn.
- **Thành phần & Hành động chính:** Mô tả phạm vi kỹ thuật, quy trình 4 bước, danh mục đầu ra tiêu chuẩn, nút *Đặt dịch vụ này ngay*.
- **Trạng thái & Ràng buộc:** Nội dung tải tĩnh kết hợp danh mục dịch vụ hoạt động từ máy chủ; tự động ẩn các gói đã ngừng cung cấp.

### 6.2.3 `UI03` — Màn hình Đăng nhập và Xác thực Tài khoản (`/login`)
![UI03. Màn hình Đăng nhập & Xác thực Tài khoản](ui_v4/UI03_auth_login.png)
- **Mục tiêu:** Cung cấp cửa ngõ xác thực an toàn bằng email/mật khẩu, OAuth (Google/Apple) và bước xác minh 2FA TOTP khi tài khoản có bật bảo mật hai lớp.
- **Thành phần & Hành động chính:** Ô nhập email, ô mật khẩu có nút ẩn/hiện, liên kết *Quên mật khẩu*, nút đăng nhập nhanh, hộp nhập mã OTP 6 chữ số (khi cần).
- **Trạng thái & Ràng buộc:** Kiểm tra định dạng email ngay trên trình duyệt; vô hiệu hóa nút bấm trong lúc đang gửi yêu cầu; hiển thị lỗi rõ ràng khi sai thông tin hoặc tài khoản bị khóa (`BR-02`, `BR-03`).

### 6.2.4 `UI04` — Dashboard Tổng quan Khách hàng (`/customer/dashboard`)
![UI04. Màn hình Dashboard Tổng quan Cổng Khách hàng](ui_v4/UI04_customer_dashboard.png)
- **Mục tiêu:** Cho khách hàng cái nhìn toàn cảnh về số nhiệm vụ đang chờ duyệt, đang bay, đã hoàn thành, hạn mức gói còn lại và lối tắt tạo yêu cầu mới.
- **Thành phần & Hành động chính:** Các thẻ KPI cá nhân, bảng nhiệm vụ gần nhất, lối tắt *Tạo nhiệm vụ*, *Sàn 3P*, *Học viện*, biểu tượng chuông thông báo 9 nhóm và nút mở Chat hỗ trợ.
- **Trạng thái & Ràng buộc:** Chỉ hiển thị dữ liệu thuộc sở hữu của khách hàng đang đăng nhập (`BR-10`); khách hàng mới chưa có nhiệm vụ thấy màn hình Empty State kèm hướng dẫn đặt bay đầu tiên.

### 6.2.5 `UI05` — Biểu mẫu Tạo yêu cầu Nhiệm vụ bay (`/customer/missions/create`)
![UI05. Màn hình Tạo mới Yêu cầu Nhiệm vụ bay (Bản nháp / Gửi duyệt)](ui_v4/UI05_customer_mission_create.png)
- **Mục tiêu:** Thu thập đầy đủ thông tin nhiệm vụ bay 1P (dịch vụ, dự án, vị trí tọa độ, khung giờ, yêu cầu đặc thù) và tích hợp kiểm tra sơ bộ không phận — thời tiết.
- **Thành phần & Hành động chính:** Chọn loại dịch vụ, chọn tọa độ/địa điểm bay đã lưu, bộ chọn thời gian bắt đầu — kết thúc, hộp cảnh báo vùng cấm bay/thời tiết, hai nút tách biệt *Lưu nháp* và *Gửi duyệt*.
- **Trạng thái & Ràng buộc:** Kiểm tra `scheduled_end > scheduled_start`, chặn gửi duyệt khi tọa độ cắt vùng `PROHIBITED` (`BR-38`) hoặc hết hạn mức gói (`BR-70`).

### 6.2.6 `UI06` — Danh sách Nhiệm vụ và Theo dõi Bàn giao (`/customer/missions`)
![UI06. Màn hình Quản lý Danh sách Nhiệm vụ & Theo dõi Tiến độ Khách hàng](ui_v4/UI06_customer_missions_list.png)
- **Mục tiêu:** Cho phép khách hàng lọc, tìm kiếm, sửa bản nháp, hủy yêu cầu trước khi bay và mở chi tiết để tải tư liệu Geotagged + Chứng nhận Nghiệm thu.
- **Thành phần & Hành động chính:** Thanh tìm kiếm theo mã/tiêu đề, bộ lọc 10 trạng thái, bảng danh sách có huy hiệu trạng thái rõ ràng, hành động nhanh *Xem chi tiết*, *Sửa nháp*, *Hủy*, *Tải bàn giao*.
- **Trạng thái & Ràng buộc:** Nút *Sửa* chỉ hiển thị khi `DRAFT`; nút *Hủy* tự động ẩn khi nhiệm vụ đã bước sang `IN_PROGRESS` hoặc trạng thái kết thúc (`BR-19`, `BR-24`).

### 6.2.7 `UI07` — Thanh toán VietQR, Hạn mức và Hóa đơn (`/customer/billing`)
![UI07. Màn hình Thanh toán VietQR, Hạn mức Gói cước & Hóa đơn Khách hàng](ui_v4/UI07_customer_billing.png)
- **Mục tiêu:** Theo dõi hạn mức sử dụng gói dịch vụ, thực hiện thanh toán hóa đơn bằng mã VietQR động và tải biên lai PDF.
- **Thành phần & Hành động chính:** Thanh tiến độ hạn mức (`UserQuota`), bảng lịch sử hóa đơn (`PENDING`/`PAID`/`FAILED`), hộp hiển thị mã VietQR kèm nội dung chuyển khoản sao chép một chạm, nút *Tải PDF*.
- **Trạng thái & Ràng buộc:** Tự động cập nhật trạng thái từ `PENDING` sang `PAID` ngay khi nhận tín hiệu IPN hợp lệ; hiển thị cảnh báo khi mức tiêu thụ đạt 80% và 100% (`BR-65`, `BR-70`).

---

## 6.3 Nhóm 2 — Cổng Vận hành, Điều phối và Phi công (`UI08` – `UI13`)

### 6.3.1 `UI08` — Tổng quan Vận hành & Trạm Mặt đất (`/operations`)
![UI08. Màn hình Tổng quan Cổng Vận hành & Điều phối](ui_v4/UI08_operations_overview.png)
- **Mục tiêu:** Cung cấp trung tâm chỉ huy nhanh về số nhiệm vụ chờ xác nhận, ca bay đang thực thi, tỷ lệ UAV sẵn sàng, cảnh báo bảo trì quá hạn và nhiệm vụ SAR khẩn cấp.
- **Thành phần & Hành động chính:** Thẻ tổng hợp đội bay/trạm/kho, danh sách nhiệm vụ ưu tiên cao, lối tắt vào *Điều phối*, *Trung tâm bay 3D*, *Cứu hộ SAR* và *Bảo trì*.
- **Trạng thái & Ràng buộc:** Nhiệm vụ SAR mức `URGENT` và cảnh báo thời tiết `NO_GO` luôn được ghim nổi bật ở đầu trang (`BR-32`, `BR-44`).

### 6.3.2 `UI09` — Bảng Điều phối và Phân công Nhiệm vụ (`/operations/dispatch/missions`)
![UI09. Màn hình Điều phối & Phân công Trạm, UAV, Phi công và Thiết bị](ui_v4/UI09_operations_dispatch.png)
- **Mục tiêu:** Cho điều phối viên duyệt/từ chối yêu cầu, gán Trạm, UAV, Phi công, giữ chỗ thiết bị kho và chuyển trạng thái `READY`.
- **Thành phần & Hành động chính:** Bộ lọc theo trạng thái/trạm/ưu tiên, bảng phân công trực quan, hộp chọn UAV/Phi công chỉ hiển thị nguồn lực không trùng lịch, hộp xác nhận từ chối bắt buộc nhập lý do.
- **Trạng thái & Ràng buộc:** Chặn chuyển `READY` khi thiếu tài nguyên hoặc thiếu giấy phép vùng hạn chế; tự động cảnh báo xung đột ca bay (`BR-20`, `BR-22`).

### 6.3.3 `UI10` — Danh sách Nhiệm vụ được giao cho Phi công (`/operations/assigned-missions`)
![UI10. Màn hình Nhiệm vụ được phân công cho Phi công / Nhân sự Vận hành](ui_v4/UI10_operations_assigned.png)
- **Mục tiêu:** Hiển thị danh sách ca bay riêng của phi công đăng nhập để thực hiện kiểm tra tiền phi, bấm Bắt đầu bay, theo dõi Telemetry và nộp kết quả.
- **Thành phần & Hành động chính:** Danh sách nhiệm vụ gắn `operator_id` của phi công, nút *Kiểm tra thời tiết*, *Bắt đầu bay*, *Tải lên Media bàn giao*, *Hoàn thành* hoặc *Báo sự cố*.
- **Trạng thái & Ràng buộc:** Khóa nút *Bắt đầu bay* khi thời tiết `NO_GO`; chỉ đúng phi công được giao mới có quyền thực thi (`BR-23`, `BR-44`).

### 6.3.4 `UI11` — Quản lý Kho Thiết bị và Giữ chỗ Phụ kiện (`/operations/inventory`)
![UI11. Màn hình Quản lý Kho Thiết bị, Tồn khả dụng & Giữ chỗ](ui_v4/UI11_operations_inventory.png)
- **Mục tiêu:** Kiểm soát chính xác tổng tồn, số lượng đang giữ chỗ và tồn khả dụng của pin, camera, thiết bị biên KV260 và cảm biến theo từng trạm.
- **Thành phần & Hành động chính:** Bảng tồn kho lọc theo trạm/loại thiết bị, các thao tác *Nhập kho*, *Xuất kho*, *Luân chuyển trạm*, *Xem lịch sử biến động*.
- **Trạng thái & Ràng buộc:** Ngăn nhập số lượng âm hoặc xuất vượt tồn khả dụng; cảnh báo tô đậm các mặt hàng xuống dưới ngưỡng tồn tối thiểu (`BR-15`, `BR-16`).

### 6.3.5 `UI12` — Quản lý Bảo trì Định kỳ và Phiếu Sửa chữa (`/operations/maintenance`)
![UI12. Màn hình Lập lịch Bảo trì Định kỳ, Phiếu Sửa chữa & SOH](ui_v4/UI12_operations_maintenance.png)
- **Mục tiêu:** Theo dõi lịch bảo trì (`UPCOMING`/`DUE`/`OVERDUE`), mở và xử lý phiếu sửa chữa, xuất vật tư linh kiện và kiểm soát sức khỏe đội bay (SOH).
- **Thành phần & Hành động chính:** Danh sách lịch định kỳ, bảng phiếu sửa chữa, nút *Mở phiếu sửa*, *Thêm vật tư kho*, *Đóng phiếu nghiệm thu*, biểu đồ tóm tắt trạng thái đội bay.
- **Trạng thái & Ràng buộc:** Tự động chuyển UAV sang `MAINTENANCE` khi mở phiếu; bắt buộc nhập biên bản kết luận trước khi đóng `COMPLETED` (`BR-48`, `BR-49`).

### 6.3.6 `UI13` — Quản lý Kho Media và Bàn giao Dữ liệu bay (`/operations/media`)
![UI13. Màn hình Kho Tư liệu Media & Bàn giao Kết quả bay](ui_v4/UI13_operations_media.png)
- **Mục tiêu:** Cho phép phi công và điều phối viên tải lên, phân loại (`INPUT`, `FLIGHT_DATA`, `OUTPUT`, `DOCUMENT`), kiểm tra mã băm và xem trực tiếp ảnh/video/PDF kết quả bay.
- **Thành phần & Hành động chính:** Vùng kéo thả tải tệp kèm thanh tiến trình, bộ lọc theo nhiệm vụ/loại tệp, trình xem trực tiếp trong ứng dụng, thông tin dung lượng và quyền truy cập.
- **Trạng thái & Ràng buộc:** Kiểm tra MIME type và dung lượng tối đa trước khi tải; hiển thị trạng thái xác nhận lưu trữ thành công trên R2/Drive Pool (`BR-72`, `BR-73`).

---

## 6.4 Nhóm 3 — Cổng Quản trị Hệ thống (`UI14` – `UI20`)

### 6.4.1 `UI14` — Dashboard Quản trị Hệ thống (`/admin`)
![UI14. Màn hình Dashboard Tổng quan Cổng Quản trị Hệ thống](ui_v4/UI14_admin_dashboard.png)
- **Mục tiêu:** Tổng hợp chỉ số toàn nền tảng (người dùng, đội bay, nhiệm vụ 1P/3P, doanh thu, cảnh báo SLA, dung lượng Storage Pool) phục vụ ra quyết định điều hành.
- **Thành phần & Hành động chính:** Các thẻ chỉ số tổng hợp, biểu đồ xu hướng nhiệm vụ/doanh thu, danh sách cảnh báo `AdminAlert` mới nhất, thanh điều hướng nhanh tới 16 phân hệ quản trị.
- **Trạng thái & Ràng buộc:** Số liệu tổng hợp trực tiếp từ cơ sở dữ liệu thật (không dùng số liệu giả); tự động ẩn các phân khu không thuộc quyền của tài khoản quản trị đang đăng nhập (`BR-95`).

### 6.4.2 `UI15` — Quản trị Tài khoản Người dùng (`/admin/users`)
![UI15. Màn hình Quản trị Danh sách & Chi tiết Tài khoản Người dùng](ui_v4/UI15_admin_users.png)
- **Mục tiêu:** Quản lý vòng đời toàn bộ tài khoản người dùng (Khách hàng, NCC, Điều phối, Phi công, Quản trị), khóa/mở khóa và xem quyền hiệu lực.
- **Thành phần & Hành động chính:** Tìm kiếm theo email/tên, lọc theo vai trò/trạng thái khóa, nút *Tạo tài khoản*, *Khóa/Mở khóa*, *Quản lý quyền chi tiết*.
- **Trạng thái & Ràng buộc:** Ẩn/chặn nút tự khóa chính tài khoản đang đăng nhập và kích hoạt bảo vệ `AccessRecoveryGuard` với quản trị viên cuối cùng (`BR-09`).

### 6.4.3 `UI16` — Trung tâm Kiểm soát Truy cập & Ma trận Quyền (`/admin/access-control`)
![UI16. Màn hình Kiểm soát Truy cập & Cấu hình 58 Quyền RBAC](ui_v4/UI16_admin_access_control.png)
- **Mục tiêu:** Cung cấp bảng quản trị trực quan cho 8 nhóm (58 mã quyền `PermissionCode`), hỗ trợ gán/thu hồi ngoại lệ theo từng tài khoản và đối chiếu ma trận vai trò.
- **Thành phần & Hành động chính:** Bảng nhóm quyền theo 8 miền, công tắc bật/tắt ghi đè (`GRANT`/`REVOKE`), thanh tìm kiếm mã quyền, tóm tắt thay đổi trước khi bấm *Lưu*.
- **Trạng thái & Ràng buộc:** Mọi thay đổi đều ghi nhận chi tiết cũ — mới vào `AuditLog` (`BR-08`, `BR-12`).

### 6.4.4 `UI17` — Quản lý Mẫu Vai trò (`RoleTemplate`) (`/admin/access-control/role-templates`)
![UI17. Màn hình Quản lý Mẫu Vai trò Hệ thống (Role Templates)](ui_v4/UI17_admin_role_templates.png)
- **Mục tiêu:** Định nghĩa và duy trì các bộ quyền mẫu chuẩn hóa cho từng chức danh vận hành, giảm thiểu sai sót cấp quyền thủ công.
- **Thành phần & Hành động chính:** Danh sách mẫu vai trò kèm số lượng mã quyền, biểu mẫu tạo/sửa mẫu, nút áp dụng nhanh cho tài khoản nhân sự.
- **Trạng thái & Ràng buộc:** Không cho phép xóa mẫu vai trò hệ thống cốt lõi đang có tài khoản sử dụng.

### 6.4.5 `UI18` — Quản trị Tài chính, Hóa đơn và Đối soát (`/admin/billing`)
![UI18. Màn hình Quản trị Tài chính, Hóa đơn & Duyệt Rút tiền](ui_v4/UI18_admin_billing.png)
- **Mục tiêu:** Theo dõi toàn bộ hóa đơn VietQR, đối soát chuyển khoản thủ công, phê duyệt lệnh rút tiền NCC (`Payout`) và giám sát `Billing Outbox`.
- **Thành phần & Hành động chính:** Các tab *Hóa đơn*, *Gói cước*, *Lệnh rút tiền NCC*, *Outbox*; nút *Xác nhận thanh toán*, *Duyệt chi* / *Từ chối hoàn ví* kèm nhập mã tham chiếu ngân hàng.
- **Trạng thái & Ràng buộc:** Yêu cầu quyền `PAYOUT_MANAGE` cho thao tác duyệt rút tiền; ghi bút toán sổ cái bất biến (`BR-67`, `BR-69`).

### 6.4.6 `UI19` — Báo cáo Thống kê và Hiệu suất Hệ thống (`/admin/reports`)
![UI19. Màn hình Báo cáo Thống kê Tổng hợp & Hiệu suất Vận hành](ui_v4/UI19_admin_reports.png)
- **Mục tiêu:** Cung cấp số liệu tổng hợp theo kỳ (tỷ lệ hoàn thành nhiệm vụ, doanh thu 1P/3P, chi phí bảo trì, tỷ lệ đạt SLA) và hỗ trợ xuất tệp báo cáo.
- **Thành phần & Hành động chính:** Bộ lọc khoảng ngày/trạm/nhóm dịch vụ, bảng thống kê và nút xuất tệp chuẩn UTF-8.
- **Trạng thái & Ràng buộc:** Đảm bảo công thức tính tỷ lệ hoàn thành tách bạch nhiệm vụ nháp và nhiệm vụ bị hủy (`BR-95`).

### 6.4.7 `UI20` — Tra cứu Nhật ký Kiểm toán Bất biến (`/admin/audit-logs`)
![UI20. Màn hình Tra cứu Nhật ký Kiểm toán Hệ thống (Audit Logs)](ui_v4/UI20_admin_audit_logs.png)
- **Mục tiêu:** Cho phép quản trị viên và kiểm toán viên truy vết mọi thao tác trọng yếu (đăng nhập, phân quyền, khóa tài khoản, duyệt KYC, duyệt chi, sửa cấu hình).
- **Thành phần & Hành động chính:** Bộ lọc theo tác nhân, 16 loại hành động, đối tượng và khung thời gian; hộp xem chi tiết so sánh giá trị trước — sau.
- **Trạng thái & Ràng buộc:** Chế độ **chỉ đọc tuyệt đối** (không có nút sửa hoặc xóa bản ghi) (`BR-90`).

---

## 6.5 Nhóm 4 — Ứng dụng Di động Đa vai trò (`UI21` – `UI24`)

*(Mỗi hình dưới đây ghép 3 màn hình di động chuẩn hóa thể hiện hành trình liền mạch trên iOS & Android cho đủ 3 vai trò)*

### 6.5.1 `UI21` — Mobile Khách hàng: Đăng nhập · Tổng quan · Danh sách Nhiệm vụ
![UI21. Ứng dụng Di động — Hành trình Khách hàng (Đăng nhập · Tổng quan · Nhiệm vụ)](ui_v4/UI21_mobile_customer_core.png)
- **Mục tiêu:** Đảm bảo khách hàng đăng nhập nhanh, theo dõi trạng thái nhiệm vụ và điều hướng qua thanh tab dưới gọn gàng.
- **Ràng buộc:** Tự động đồng bộ hợp đồng dữ liệu và ngôn ngữ `VI/EN/JA` với bản Web; hỗ trợ điều hướng sâu (deep link) khi bấm từ thông báo đẩy.

### 6.5.2 `UI22` — Mobile Khách hàng: Tạo yêu cầu · Bàn giao kết quả · Thanh toán
![UI22. Ứng dụng Di động — Đặt bay, Nhận bàn giao & Thanh toán Khách hàng](ui_v4/UI22_mobile_customer_flow.png)
- **Mục tiêu:** Cho phép tạo yêu cầu bay ngay tại hiện trường khảo sát, xem trực tiếp ảnh bàn giao và mở mã VietQR thanh toán thuận tiện trên điện thoại.
- **Ràng buộc:** Giữ nguyên dữ liệu đang nhập khi mất sóng ngắn hạn; hiển thị rõ thông báo kiểm tra đầu vào theo từng trường.

### 6.5.3 `UI23` — Mobile Vận hành & Phi công: Điều phối · Nhiệm vụ được giao · Bảo trì
![UI23. Ứng dụng Di động — Điều phối viên, Phi công & Kỹ thuật Bảo trì](ui_v4/UI23_mobile_operations.png)
- **Mục tiêu:** Hỗ trợ phi công và kỹ thuật viên ngoài hiện trường nhận lệnh bay, kiểm tra thời tiết `GO/NO_GO`, báo hoàn thành và cập nhật phiếu bảo trì mọi lúc mọi nơi.
- **Ràng buộc:** Chỉ hiển thị tác vụ đúng thẩm quyền; cảnh báo thời tiết `NO_GO` và `SAR` hiện nổi toàn chiều ngang màn hình.

### 6.5.4 `UI24` — Mobile Quản trị & Trung tâm Thông báo: Dashboard · Phân quyền · Thông báo
![UI24. Ứng dụng Di động — Quản trị nhanh, Kiểm soát truy cập & Trung tâm Thông báo 9 nhóm](ui_v4/UI24_mobile_admin_notifications.png)
- **Mục tiêu:** Giúp quản trị viên xử lý nhanh cảnh báo khẩn, theo dõi chỉ số hệ thống, nhận thông báo 9 nhóm và trả lời Chat hỗ trợ 5 trạng thái ngay trên điện thoại.
- **Ràng buộc:** Thu hồi tự động `PushDeviceToken` ngay khi đăng xuất (`BR-82`); đồng bộ trạng thái *Đã đọc* tức thì với bản Web.

# CHƯƠNG 7. DANH MỤC 150 PRODUCT BACKLOG ITEMS (118 USER STORIES) VÀ TIÊU CHÍ CHẤP NHẬN

## 7.1 Tổng quan cơ cấu Product Backlog

Toàn bộ yêu cầu nghiệp vụ của dự án được chuẩn hóa theo nguyên tắc **thuần ngôn ngữ người dùng cuối** (*"Là <vai trò>, tôi muốn <nhu cầu>, để <lợi ích nghiệp vụ>."*), tách biệt hoàn toàn khỏi thuật ngữ mã nguồn. Dữ liệu dưới đây được đồng bộ 100% từ sổ gốc `Product Backlog - UAV PAS (Sprint 1-4).xlsx` (bao phủ thực tế cả 5 Sprint với **150 PBIs · 467 Story Points · 565 Test Cases**):

| Phân loại PBI | Số lượng | Tỷ trọng | Phạm vi sử dụng trong quy trình Scrum |
|---|---:|---:|---|
| **Tính năng (User Story thuần người dùng)** | **118** | 78,7% | Đặc tả trực tiếp giá trị mang lại cho Khách hàng, NCC, Điều phối, Phi công và Admin |
| **Tìm hiểu kiến thức (Spike / Research)** | **10** | 6,7% | Làm rõ quy định pháp lý không phận, tiêu chuẩn thời tiết NOAA Kp, mô hình Escrow, kiến trúc Drive Pool |
| **Việc kỹ thuật (Technical Enabler)** | **22** | 14,6% | Chuẩn hóa cổng kiểm định chất lượng, bảo mật mã hóa AES-256-GCM, đồng bộ Mobile shared, sao lưu CSDL |
| **Tổng cộng** | **150** | **100%** | **100% hoàn thành & ánh xạ 1-1 tới 565 Test Cases (`AC01..AC04`)** |

## 7.2 Danh mục Product Backlog — Sprint 1 (45 PBIs)

| Mã PBI | Loại | User Story / Nội dung nghiệp vụ | Tiêu chí chấp nhận (Acceptance Criteria) | SP | Phụ trách chính |
|---|---|---|---|---:|---|
| `PB-01` | Tính năng | Là khách hàng mới, tôi muốn đăng ký tài khoản bằng thông tin cá nhân hợp lệ, để có tài khoản đặt dịch vụ và theo dõi chuyến bay. | AC01: Cho email chưa sử dụng và đủ thông tin bắt buộc, khi gửi đăng ký sẽ tạo đúng một tài khoản và thông báo kết quả. AC02: Khi email đã tồn tại hoặc thiếu trường bắt buộc, không tạo tài khoản và chỉ rõ ô dữ liệu bị lỗi. AC03: Người đăng ký không thể tự chọn vai trò quản trị hay tự cấp quyền nội bộ. AC04: Sau khi kích hoạt tài khoản qua email xác thực, khách hàng đăng nhập và sử dụng được hệ thống. | 3 | Nguyễn Xuân Phát |
| `PB-01.2b` | Tính năng | Là người dùng, tôi muốn sau khi đăng nhập được tự động đưa về đúng trang công việc tôi vừa bấm trước đó, để không phải tìm mở lại từ đầu. | AC01: Khi bấm vào một liên kết nội bộ lúc chưa đăng nhập, đăng nhập xong hệ thống tự chuyển tới đúng trang đó. AC02: Nếu liên kết chuyển hướng trỏ ra trang web lạ bên ngoài, hệ thống bỏ qua và đưa về trang chủ an toàn. AC03: Nếu không có trang trước đó, tự động vào màn hình tổng quan theo vai trò. AC04: Khi không có trang gốc trước đó, hệ thống mặc định đưa người dùng về màn hình tổng quan theo đúng vai trò. | 2 | Đoàn Kinh Quốc |
| `PB-01.3` | Tính năng | Là người dùng quên mật khẩu, tôi muốn yêu cầu gửi liên kết đặt lại mật khẩu về email đã đăng ký, để tự lấy lại quyền truy cập mà không cần nhờ quản trị viên. | AC01: Nhập địa chỉ email hợp lệ sẽ gửi hướng dẫn đặt lại mật khẩu và hiển thị thông báo đã tiếp nhận yêu cầu. AC02: Liên kết đặt lại mật khẩu chỉ có hiệu lực trong khoảng thời gian giới hạn và tự hết hạn sau khi dùng xong. AC03: Đặt mật khẩu mới không đạt yêu cầu tối thiểu sẽ báo lỗi ngay tại ô nhập liệu. AC04: Sau khi đổi mật khẩu thành công, người dùng đăng nhập được ngay bằng mật khẩu mới. | 2 | Nguyễn Xuân Phát |
| `PB-02.1` | Tính năng | Là người dùng đã có tài khoản, tôi muốn đăng nhập bằng email và mật khẩu hợp lệ, để truy cập đúng các chức năng được phép. | AC01: Tài khoản đang hoạt động nhập đúng thông tin thì đăng nhập thành công và chuyển vào đúng cổng của mình. AC02: Nhập sai email hoặc mật khẩu sẽ bị từ chối và không làm lộ thông tin mật khẩu. AC03: Tài khoản đang bị khóa hoặc chưa kích hoạt không thể đăng nhập vào hệ thống. AC04: Khi đang mở nhiều tab cùng lúc, phiên làm việc được duy trì ổn định không bị thoát đột ngột. | 3 | Nguyễn Xuân Phát |
| `PB-02.2` | Tính năng | Là người dùng đã đăng nhập, tôi muốn đăng xuất an toàn khỏi hệ thống, để bảo vệ tài khoản khi dùng máy tính hoặc thiết bị chung. | AC01: Bấm đăng xuất thì kết thúc phiên làm việc hiện tại và đưa người dùng về màn hình đăng nhập. AC02: Sau khi đăng xuất, mọi tab khác của cùng trình duyệt cũng tự cập nhật trạng thái đã thoát. AC03: Sau khi đăng xuất, người khác không thể bấm quay lại để thao tác trên dữ liệu cá nhân. | 2 | Nguyễn Xuân Phát |
| `PB-02.3` | Tính năng | Là người dùng, tôi muốn đăng nhập nhanh bằng tài khoản Google hoặc Apple sẵn có, để không phải nhớ thêm mật khẩu mới. | AC01: Chọn đăng nhập Google hoặc Apple hợp lệ sẽ tự động tạo hoặc liên kết đúng tài khoản cá nhân. AC02: Nếu người dùng hủy ngang quá trình xác nhận, hệ thống quay lại màn hình đăng nhập bình thường không báo lỗi hỏng. AC03: Tài khoản đã bị quản trị viên khóa vẫn bị chặn ngay cả khi đăng nhập bằng Google hoặc Apple. AC04: Khi đăng nhập nhanh lần đầu, hồ sơ người dùng tự lấy sẵn họ tên và ảnh đại diện từ tài khoản liên kết. | 3 | Nguyễn Xuân Phát |
| `PB-02.4` | Tính năng | Là người dùng, tôi muốn đổi mật khẩu và bật xác thực hai lớp bằng mã 6 số, để tăng cường an toàn cho tài khoản của mình. | AC01: Đổi mật khẩu yêu cầu nhập đúng mật khẩu hiện tại và đặt mật khẩu mới đủ độ mạnh. AC02: Bật xác thực hai lớp yêu cầu quét mã và nhập đúng mã 6 số xác nhận trước khi có hiệu lực. AC03: Khi đã bật xác thực hai lớp, các lần đăng nhập tiếp theo phải qua bước nhập mã 6 số. AC04: Sau khi đổi mật khẩu thành công, các phiên đăng nhập cũ trên thiết bị khác được yêu cầu xác thực lại. | 3 | Nguyễn Xuân Phát |
| `PB-03.1` | Tính năng | Là người dùng, tôi muốn xem và cập nhật thông tin cá nhân cùng ảnh đại diện của mình, để giữ thông tin liên hệ luôn chính xác. | AC01: Chỉ xem và sửa được hồ sơ của chính tài khoản đang đăng nhập. AC02: Các thay đổi về họ tên, số điện thoại, ảnh đại diện được lưu và hiển thị đúng sau khi tải lại trang. AC03: Số điện thoại sai định dạng hoặc trùng với tài khoản khác sẽ báo lỗi rõ ràng. AC04: Người dùng không thể tự thay đổi vai trò, trạng thái tài khoản hay quyền hạn của mình. | 3 | Nguyễn Xuân Phát |
| `PB-03.2` | Tính năng | Là khách hàng doanh nghiệp, tôi muốn lưu sẵn thông tin đơn vị và mã số thuế xuất hóa đơn, để không phải nhập lại mỗi lần thanh toán. | AC01: Khách hàng nhập và cập nhật được tên tổ chức, địa chỉ và thông tin xuất hóa đơn. AC02: Thông tin đã lưu tự động hiển thị sẵn trên các phiếu yêu cầu và hóa đơn mới. AC03: Nếu thiếu thông tin bắt buộc khi xuất hóa đơn, hệ thống nhắc bổ sung cụ thể. AC04: Thông tin đơn vị và mã số thuế hiển thị rõ ràng trên tệp biên lai hóa đơn xuất ra cho khách hàng. | 2 | Nguyễn Xuân Phát |
| `PB-03.3` | Tính năng | Là người dùng, tôi muốn gửi yêu cầu xóa tài khoản của mình khi không còn nhu cầu sử dụng, để chủ động kiểm soát dữ liệu cá nhân. | AC01: Màn hình hiển thị rõ các điều kiện và lưu ý trước khi xóa tài khoản theo quy định hiện hành. AC02: Nếu tài khoản vẫn còn đơn hàng hoặc giao dịch tiền đang xử lý, hệ thống từ chối xóa và nêu rõ lý do. AC03: Khi đáp ứng đủ điều kiện và xác nhận, tài khoản bị đóng và tự động đăng xuất ngay. AC04: Người dùng có thể hủy bỏ ý định ở bước hộp thoại xác nhận cuối cùng mà tài khoản không bị ảnh hưởng. | 2 | Nguyễn Xuân Phát |
| `PB-03.4` | Tính năng | Là nhân viên vận hành và quản trị viên, tôi muốn xem lịch sử các lần thay đổi thông tin hồ sơ của tài khoản, để đối chiếu khi có yêu cầu hỗ trợ. | AC01: Tên các trường thông tin đã thay đổi hiển thị rõ ràng bằng tiếng Việt dễ hiểu. AC02: Giữ nguyên đầy đủ ghi chú do nhân sự nhập vào, không tự ý viết lại hay cắt xén. AC03: Danh sách lịch sử sắp xếp theo thời gian từ mới nhất đến cũ nhất. AC04: Danh sách lịch sử thay đổi sắp xếp mới nhất lên đầu và hỗ trợ lọc theo khoảng thời gian. | 2 | Nguyễn Xuân Phát |
| `PB-04.1` | Tính năng | Là quản trị viên, tôi muốn tìm kiếm, lọc và xem chi tiết danh sách tài khoản người dùng, để nắm rõ tình hình thành viên trên hệ thống. | AC01: Có thể tìm người dùng theo tên, email, số điện thoại và lọc theo vai trò hoặc trạng thái. AC02: Danh sách dài được chia trang rõ ràng và giữ nguyên bộ lọc khi chuyển trang. AC03: Bấm vào một tài khoản xem được đầy đủ hồ sơ, thông tin xuất hóa đơn và quyền hiện tại. AC04: Khi không có tài khoản nào khớp từ khóa tìm kiếm, hiển thị trạng thái trống rõ ràng cùng nút xóa nhanh bộ lọc. | 3 | Nguyễn Xuân Phát |
| `PB-04.2` | Tính năng | Là quản trị viên, tôi muốn phê duyệt, khóa hoặc mở khóa tài khoản vi phạm, để đảm bảo an toàn vận hành hệ thống. | AC01: Khóa tài khoản sẽ chặn ngay khả năng đăng nhập và ngừng gửi thông báo quản trị tới tài khoản đó. AC02: Mở khóa giúp tài khoản hoạt động trở lại bình thường. AC03: Không cho phép tự khóa tài khoản quản trị cuối cùng đang nắm quyền khôi phục hệ thống. AC04: Mọi thao tác khóa hoặc mở khóa tài khoản đều ghi lại thời gian và tên quản trị viên thực hiện. | 3 | Nguyễn Xuân Phát |
| `PB-05.1` | Tính năng | Là quản trị viên, tôi muốn xem danh mục các quyền được nhóm rõ theo từng chức năng, để dễ dàng cấu hình quyền cho từng nhân sự. | AC01: Mỗi quyền đều có tên dễ hiểu, mô tả rõ ràng và được phân theo từng nhóm nghiệp vụ. AC02: Xem được rõ quyền nào đang gán trực tiếp và quyền nào được kế thừa từ mẫu vai trò. AC03: Người không có quyền quản trị phân quyền không thể xem hay mở trang cấu hình này. AC04: Cho phép gõ từ khóa tìm kiếm nhanh đúng tên nhóm hoặc tên quyền cần tra cứu. | 3 | Nguyễn Xuân Phát |
| `PB-05.2` | Tính năng | Là quản trị viên, tôi muốn tạo mẫu vai trò và cấp hoặc thu hồi từng quyền cụ thể cho tài khoản, để phân công công việc linh hoạt đúng trách nhiệm. | AC01: Chọn tài khoản và bật/tắt từng quyền rồi lưu thì hệ thống áp dụng ngay quyền mới. AC02: Có thể đặt quyền về chế độ kế thừa theo mẫu vai trò để dễ quản lý đồng loạt. AC03: Tài khoản không có quyền tương ứng sẽ bị từ chối khi cố thực hiện thao tác vượt quyền. AC04: Hệ thống bảo vệ không cho thu hồi quyền quản trị cốt lõi của tài khoản quản trị duy nhất còn hoạt động. | 5 | Nguyễn Xuân Phát |
| `PB-05.3` | Tính năng | Là quản trị viên, tôi muốn xem danh sách phiên đang đăng nhập và thu hồi phiên bất thường từ xa, để kịp thời xử lý khi nghi ngờ lộ tài khoản. | AC01: Hiển thị danh sách phiên đang hoạt động kèm thời điểm đăng nhập gần nhất. AC02: Bấm thu hồi phiên sẽ yêu cầu xác nhận trước khi thực hiện và ngắt ngay phiên đó. AC03: Mọi hành động thu hồi phiên đều được lưu vào nhật ký hệ thống. AC04: Mỗi phiên đăng nhập hiển thị rõ loại thiết bị, thời gian truy cập gần nhất và trạng thái đang hoạt động. | 3 | Nguyễn Xuân Phát |
| `PB-05.4` | Tính năng | Là quản trị viên, tôi muốn tra cứu nhật ký hoạt động của toàn hệ thống theo thời gian và đối tượng, để kiểm tra và đối soát khi cần. | AC01: Ghi nhận tự động các thao tác quan trọng (tạo, sửa, duyệt, khóa, xóa, bàn giao). AC02: Cho phép lọc nhật ký theo người thực hiện, loại hành động và đối tượng liên quan. AC03: Nhật ký chỉ được phép xem, không ai có thể tự ý sửa hay xóa lịch sử đã ghi. AC04: Nhật ký hoạt động chỉ cho phép tra cứu, không cho phép bất kỳ ai chỉnh sửa hoặc xóa lịch sử đã ghi. | 3 | Nguyễn Xuân Phát |
| `PB-05.5` | Tính năng | Là quản trị viên bảo mật, tôi muốn cấu hình quy tắc độ dài phiên làm việc và chính sách bảo mật chung trên giao diện, để điều chỉnh mức an toàn theo yêu cầu từng giai đoạn. | AC01: Xem và cập nhật được các thông số chính sách bảo mật khi có đủ quyền quản trị. AC02: Các giá trị nhập sai phạm vi cho phép sẽ bị từ chối kèm thông báo giải thích rõ. AC03: Mọi thay đổi chính sách đều lưu lại người sửa và thời điểm sửa. AC04: Thay đổi chính sách bảo mật có hiệu lực ngay với các phiên đăng nhập phát sinh sau thời điểm lưu. | 2 | Đoàn Kinh Quốc |
| `PB-06.1` | Tính năng | Là nhân viên điều hành, tôi muốn thêm mới và cập nhật hồ sơ từng thiết bị bay UAV, để quản lý tập trung toàn bộ đội tàu bay. | AC01: Nhập mã định danh duy nhất, dòng máy, tải trọng và thông số cơ bản thì lưu được hồ sơ UAV mới. AC02: Mã thiết bị trùng lặp hoặc thiếu thông tin bắt buộc sẽ bị từ chối và báo rõ lỗi. AC03: Chỉnh sửa thông số được lưu lại cùng lịch sử thay đổi. AC04: Không cho phép nhập trùng mã hiệu thiết bị bay đã tồn tại trong danh sách đội bay. | 3 | Nguyễn Xuân Phát |
| `PB-06.2` | Tính năng | Là nhân viên điều hành, tôi muốn lọc danh sách UAV theo trạng thái sẵn sàng, đang bay hay đang bảo trì, để nhanh chóng chọn máy cho nhiệm vụ. | AC01: Trạng thái từng UAV hiển thị rõ ràng: Sẵn sàng, Đang thực hiện nhiệm vụ, Đang bảo trì, Ngừng khai thác. AC02: Bấm vào một UAV xem được lịch sử các chuyến bay và các lần bảo dưỡng trước đó. AC03: Chỉ người có quyền quản lý đội bay mới được thay đổi trạng thái thiết bị. AC04: Số lượng thiết bị theo từng trạng thái cập nhật ngay khi có chuyến bay bắt đầu hoặc bảo trì hoàn tất. | 3 | Nguyễn Xuân Phát |
| `PB-06.3` | Tính năng | Là nhân viên điều hành, tôi muốn theo dõi vị trí, mức pin và tình trạng tín hiệu của các UAV trên bản đồ, để giám sát an toàn chuyến bay. | AC01: Bản đồ hiển thị đúng vị trí và mức pin thực tế mà thiết bị gửi về. AC02: Nếu thiết bị mất tín hiệu lâu hơn ngưỡng cho phép, giao diện hiển thị cảnh báo mất kết nối rõ ràng. AC03: Không hiển thị thông số giả lập khi thiết bị chưa gửi dữ liệu thật. AC04: Khi một thiết bị bay sắp cạn pin hoặc yếu tín hiệu, biểu tượng trên bản đồ đổi màu cảnh báo nổi bật. | 3 | Đoàn Kinh Quốc |
| `PB-06.4` | Tính năng | Là nhân viên điều hành, tôi muốn xem bảng tổng quan hoạt động bay hằng ngày gồm số UAV sẵn sàng, chuyến bay đang chạy và công việc cần xử lý ngay, để điều phối kịp thời. | AC01: Hiển thị chính xác tỷ lệ UAV sẵn sàng trên tổng số đội bay đang quản lý. AC02: Bấm vào từng chỉ số sẽ chuyển ngay sang danh sách chi tiết tương ứng. AC03: Danh sách chuyến bay đang hoạt động luôn được ưu tiên hiển thị ở vị trí dễ quan sát. AC04: Các số liệu tổng quan tự động làm mới mà không cần người dùng tải lại toàn bộ trang web. | 2 | Nguyễn Xuân Phát |
| `PB-07.1` | Tính năng | Là nhân viên điều hành, tôi muốn quản lý các trạm căn cứ và điều chuyển UAV giữa các trạm, để phân bổ đội bay hợp lý theo khu vực. | AC01: Tạo, sửa thông tin trạm căn cứ kèm địa chỉ, tọa độ và danh sách UAV đang đóng tại trạm. AC02: Có thể điều chuyển UAV đang rảnh sang trạm khác kèm ghi chú lý do. AC03: Không cho phép điều chuyển UAV đang bận thực hiện một nhiệm vụ bay. AC04: Không cho phép xóa trạm căn cứ đang có thiết bị bay đóng quân hoặc nhiệm vụ sắp cất cánh. | 3 | Nguyễn Xuân Phát |
| `PB-07.2` | Tính năng | Là nhân viên điều hành, tôi muốn quản lý số lượng pin, cảm biến và phụ kiện trong kho, để biết thiết bị nào còn đủ để cấp cho chuyến bay. | AC01: Hiển thị rõ số lượng tồn kho, số lượng đang giữ cho nhiệm vụ và số lượng còn trống. AC02: Khi cấp phát hoặc đặt giữ vượt quá số lượng đang có, hệ thống từ chối và báo rõ số lượng khả dụng. AC03: Lưu lịch sử xuất, nhập và hoàn trả thiết bị cho từng nhiệm vụ. AC04: Cảnh báo rõ các loại pin hoặc phụ kiện sắp chạm mức tồn kho tối thiểu để kịp thời bổ sung. | 3 | Nguyễn Xuân Phát |
| `PB-07.3` | Tính năng | Là nhân viên điều hành, tôi muốn quản lý danh sách các bãi cất hạ cánh chuẩn đã khảo sát sẵn, để khách hàng và điều phối viên chọn nhanh khi lập lịch bay. | AC01: Lưu được tên bãi bay, tọa độ và ghi chú điều kiện địa hình của từng bãi cất hạ cánh. AC02: Cho phép tìm kiếm và chọn lại bãi bay quen thuộc khi tạo nhiệm vụ mới. AC03: Ngăn xóa bãi bay đang gắn với nhiệm vụ sắp thực hiện. AC04: Hiển thị trực quan vị trí bãi cất hạ cánh chuẩn trên bản đồ để dễ đối chiếu địa hình thực tế. | 2 | Nguyễn Xuân Phát |
| `PB-08.1` | Tính năng | Là khách hàng, tôi muốn xem danh mục các gói dịch vụ bay khảo sát, để biết thời lượng, loại cảm biến và phạm vi hỗ trợ trước khi đặt. | AC01: Danh mục hiển thị tên dịch vụ, mô tả công việc, loại cảm biến, diện tích tối đa và thời lượng dự kiến. AC02: Dịch vụ đang tạm ngưng không hiển thị cho khách hàng đặt mới. AC03: Quản trị viên có thể thêm, sửa hoặc tạm ẩn dịch vụ mà không làm mất lịch sử đơn cũ. AC04: Khi một gói dịch vụ tạm ngưng cung cấp, gói đó không còn xuất hiện trong danh sách chọn đặt mới. | 3 | Nguyễn Xuân Phát |
| `PB-08.2` | Tính năng | Là khách hàng, tôi muốn tạo yêu cầu đặt nhiệm vụ bay kèm vị trí, độ cao và khung giờ mong muốn, để đội vận hành tiếp nhận triển khai. | AC01: Điền đủ thông tin bắt buộc và chọn khu vực bay thì tạo được yêu cầu nhiệm vụ mới ở trạng thái chờ xử lý. AC02: Có thể lưu nháp và quay lại chỉnh sửa thông tin trước khi nhiệm vụ được duyệt bay. AC03: Nếu có người khác vừa cập nhật cùng nhiệm vụ, hệ thống nhắc tải lại để tránh ghi đè mất thông tin. AC04: Trước khi gửi yêu cầu đặt bay, khách hàng xem được tóm tắt chi tiết vị trí, thời gian và chi phí dự kiến. | 5 | Nguyễn Xuân Phát |
| `PB-08.3` | Tính năng | Là khách hàng, tôi muốn theo dõi danh sách, lọc trạng thái và hủy yêu cầu nhiệm vụ khi thay đổi kế hoạch, để chủ động quản lý lịch bay của mình. | AC01: Xem được toàn bộ danh sách nhiệm vụ đã đặt, lọc theo trạng thái và chuyển trang mượt khi có nhiều đơn. AC02: Chỉ cho phép hủy nhiệm vụ khi chưa bước vào giai đoạn đang bay hoặc đã hoàn thành. AC03: Khi hủy nhiệm vụ, toàn bộ UAV và pin đã giữ chỗ trước đó được trả về trạng thái rảnh. AC04: Khi hủy yêu cầu hợp lệ, toàn bộ thiết bị đã giữ chỗ cho nhiệm vụ được tự động giải phóng ngay. | 3 | Nguyễn Xuân Phát |
| `PB-08.4` | Tính năng | Là điều phối viên, tôi muốn gán UAV, phi công và pin cho từng nhiệm vụ và đổi thiết bị dự phòng nếu phát sinh sự cố trước giờ bay, để đảm bảo đúng tiến độ. | AC01: Chỉ chọn được UAV đang sẵn sàng và phi công phù hợp để gán vào nhiệm vụ. AC02: Khi cần thay đổi UAV hoặc thiết bị trước lúc cất cánh, bắt buộc nhập lý do điều phối lại. AC03: Mọi lần gán và thay đổi thiết bị đều được ghi vào dòng thời gian của nhiệm vụ. AC04: Ngăn gán cùng một UAV hoặc cùng một phi công vào hai nhiệm vụ có khung giờ bay trùng nhau. | 5 | Nguyễn Xuân Phát |
| `PB-08.5` | Tính năng | Là phi công, tôi muốn xác nhận nhận ca, kiểm tra đủ 4 mục an toàn tiền phi, cập nhật lúc cất cánh và báo cáo hoàn tất hoặc sự cố, để quy trình bay minh bạch và an toàn. | AC01: Phi công phải xác nhận nhận nhiệm vụ và đánh dấu đủ 4 hạng mục an toàn trước khi bấm bắt đầu bay. AC02: Trong quá trình bay có thể ghi thêm ghi chú mốc thời gian ngắn gọn (tối đa 500 ký tự). AC03: Khi kết thúc phải ghi rõ tình trạng thiết bị lúc bàn giao về hoặc lý do nếu chuyến bay thất bại. AC04: Nhiệm vụ đã đóng hoàn toàn sẽ khóa mọi thao tác chỉnh sửa để bảo toàn hồ sơ. | 5 | Nguyễn Xuân Phát |
| `PB-08.6` | Tính năng | Là phi công và khách hàng, tôi muốn tải lên hình ảnh, video kết quả sau chuyến bay và tải về xem trực tiếp, để bàn giao sản phẩm khảo sát thuận tiện. | AC01: Phi công tải được tệp kết quả đúng định dạng và dung lượng cho phép vào đúng nhiệm vụ được giao. AC02: Khách hàng chỉ xem và tải được tệp kết quả thuộc chính nhiệm vụ của mình, không xem được dữ liệu khách khác. AC03: Các tệp tải lên hiển thị rõ dung lượng và thời điểm bàn giao. AC04: Tệp kết quả bay quá dung lượng hoặc sai định dạng cho phép sẽ báo lỗi thân thiện trước khi tải lên. | 3 | Nguyễn Xuân Phát |
| `PB-08.7` | Tính năng | Là khách hàng, tôi muốn xem lại toàn bộ nhật ký tiến độ từng bước của nhiệm vụ bay (từ lúc tạo, duyệt, gán máy tới khi hoàn thành), để yên tâm theo dõi tiến độ công việc. | AC01: Mỗi bước chuyển trạng thái đều ghi rõ thời gian, người thực hiện và ghi chú đi kèm. AC02: Các mốc hệ thống tự sinh hiển thị bằng tiếng Việt tự nhiên, dễ hiểu với khách hàng. AC03: Khách hàng dễ dàng mở xem trực tiếp trang chi tiết nhiệm vụ bằng đường dẫn dễ nhớ. AC04: Các mốc tiến độ mới cập nhật xuất hiện ngay trên dòng thời gian mà không cần tải lại trang. | 2 | Nguyễn Xuân Phát |
| `PB-08.8` | Tính năng | Là khách hàng sau khi nhận kết quả chuyến bay, tôi muốn gửi đánh giá sao và nhận xét chất lượng dịch vụ, để ghi nhận hiệu quả làm việc của đội bay. | AC01: Chỉ những nhiệm vụ đã hoàn thành mới hiển thị mục gửi đánh giá dịch vụ. AC02: Khách hàng chọn số sao từ 1 đến 5 và có thể viết thêm nhận xét ngắn gọn. AC03: Mỗi nhiệm vụ chỉ được gửi đánh giá một lần và hiển thị lại điểm đã chấm trên trang chi tiết. AC04: Điểm đánh giá được tổng hợp vào báo cáo chất lượng dịch vụ của đơn vị vận hành. | 2 | Nguyễn Xuân Phát |
| `PB-09.1` | Tính năng | Là kỹ thuật viên bảo trì, tôi muốn lập lịch bảo dưỡng định kỳ cho từng UAV theo số ngày hoặc số giờ bay, để không bỏ sót kỳ kiểm tra an toàn. | AC01: Tạo, sửa và tạm dừng lịch bảo dưỡng theo chu kỳ ngày tính đúng theo ngày giờ Việt Nam. AC02: Hiển thị rõ các UAV sắp đến hạn hoặc đã quá hạn bảo dưỡng. AC03: Chỉ nhân sự có quyền bảo trì mới được tạo hoặc điều chỉnh lịch bảo dưỡng. AC04: Gửi nhắc lịch tự động trước hạn bảo dưỡng để kỹ thuật viên chủ động bố trí thời gian kiểm tra. | 3 | Nguyễn Xuân Phát |
| `PB-09.2` | Tính năng | Là kỹ thuật viên bảo trì, tôi muốn mở phiếu sửa chữa, ghi nhận vật tư thay thế kèm chi phí và đóng phiếu khi hoàn tất, để theo dõi lịch sử sửa chữa và chi phí chính xác. | AC01: Ghi nhận đúng số lượng, đơn giá vật tư thay thế và hiển thị chi phí VND chính xác không sai lệch số lẻ. AC02: Khi phiếu bảo trì đã đóng hoặc hủy, không ai được sửa thêm vật tư hay thay đổi kết quả. AC03: Lịch sử kiểm tra thể hiện rõ ai đã thực hiện và ghi chú của kỹ thuật viên. AC04: Khi UAV đang mở phiếu sửa chữa, hệ thống khóa không cho điều phối viên gán UAV đó vào chuyến bay mới. | 3 | Nguyễn Xuân Phát |
| `PB-09.3` | Tính năng | Là kỹ thuật viên bảo trì, tôi muốn lọc và xem lại lịch sử sửa chữa của từng chiếc UAV, để đánh giá độ bền thiết bị trước khi cho nhận nhiệm vụ dài ngày. | AC01: Lọc nhanh lịch sử bảo trì theo từng UAV, trạng thái lệnh và khoảng thời gian. AC02: Khi xóa hoặc đóng dòng cuối cùng của một trang, hệ thống tự chuyển về trang hợp lệ không để trang trắng. AC03: Hiển thị rõ tổng chi phí vật tư và tình trạng thiết bị sau sửa chữa. AC04: Cho phép xem chi tiết từng vật tư đã thay thế trong mỗi lần bảo trì trước đây của thiết bị. | 2 | Nguyễn Xuân Phát |
| `PB-10.1` | Tính năng | Là quản trị viên và điều hành viên, tôi muốn xem bảng tổng quan số liệu đội bay, nhiệm vụ và cảnh báo trễ hạn kèm xuất file báo cáo, để nắm bắt tình hình vận hành mỗi ngày. | AC01: Bảng tổng quan hiển thị đúng số liệu thực tế của đội bay và nhiệm vụ, không tự chèn số liệu mẫu. AC02: Cho phép xuất danh sách báo cáo ra tệp bảng tính CSV để phục vụ họp giao ban. AC03: Cảnh báo rõ các nhiệm vụ hoặc yêu cầu sắp chạm hạn cam kết phục vụ. AC04: Tệp báo cáo xuất ra giữ đúng tiếng Việt có dấu và khớp số liệu hiển thị trên bảng tổng quan. | 3 | Nguyễn Xuân Phát |
| `PB-10.2` | Tính năng | Là quản trị viên, tôi muốn cấu hình thông tin liên hệ chung của hệ thống và quản lý các địa chỉ nhận thông báo tự động sang hệ thống đối tác, để vận hành linh hoạt mà không cần sửa mã nguồn. | AC01: Cập nhật số Hotline, Zalo, email và địa chỉ liên hệ sẽ tự động đổi trên toàn website. AC02: Thêm, sửa, gửi thử và xem lịch sử gửi tin sang hệ thống đối tác; hiển thị rõ nếu địa chỉ nhận đã bị gỡ. AC03: Kiểm tra sức khỏe dịch vụ, cơ sở dữ liệu và gửi email tập trung ngay trên cổng quản trị. AC04: Cho phép bật hoặc tắt tạm thời từng địa chỉ nhận thông báo đối tác mà không cần xóa cấu hình. | 3 | Nguyễn Xuân Phát |
| `PB-11.1` | Tìm hiểu kiến thức | Làm rõ quy tắc chuyển trạng thái giữa Trạm căn cứ, Bảo trì và Điều phối nhiệm vụ để tránh xung đột khi một UAV vừa gán trạm vừa nhận lệnh bay. | AC01: Chốt bảng chuyển trạng thái hợp lệ cho UAV giữa Sẵn sàng, Đang bay và Đang bảo trì. AC02: Thống nhất quy tắc giải phóng UAV và vật tư khi nhiệm vụ bị hủy hoặc từ chối. AC03: Tài liệu hóa quyết định để làm căn cứ kiểm thử cho toàn bộ phân hệ Nhiệm vụ. | 2 | Nguyễn Xuân Phát |
| `PB-11.2` | Tìm hiểu kiến thức | Làm rõ mô hình phân quyền chi tiết theo từng thao tác nghiệp vụ và nguyên tắc bảo vệ chống mất quyền quản trị hệ thống. | AC01: Chốt đầy đủ danh sách quyền cho Khách hàng, Phi công, Điều phối viên và Quản trị viên. AC02: Xác định rõ nguyên tắc kế thừa từ mẫu vai trò và ghi đè theo từng tài khoản. AC03: Chốt cơ chế bảo vệ không cho tự khóa tài khoản quản trị cuối cùng. | 2 | Nguyễn Xuân Phát |
| `PB-12.1` | Việc kỹ thuật | Chuẩn hóa cấu trúc thư mục Backend theo từng phân hệ nghiệp vụ, tách bạch ranh giới Entity/DTO và khóa tự động bằng bộ kiểm thử kiến trúc. | AC01: Mọi tệp nguồn Java đặt đúng thư mục phân hệ và định dạng chuẩn thống nhất. AC02: Tách rời hoàn toàn lớp lưu trữ dữ liệu với đối tượng giao tiếp đầu ra của API. AC03: Bộ kiểm thử kiến trúc chạy xanh tự động trước mọi lần ghép mã. | 3 | Lương Gia Khánh |
| `PB-12.2` | Việc kỹ thuật | Thiết lập chuỗi nâng cấp cơ sở dữ liệu tuần tự (V1–V25) kèm bộ dữ liệu kiểm thử ổn định cho các luồng Tài khoản, Đội bay, Nhiệm vụ và Bảo trì. | AC01: Toàn bộ bảng và chỉ mục chính được khởi tạo tự động bằng kịch bản nâng cấp có đánh số. AC02: Chạy thử nâng cấp sạch trên cơ sở dữ liệu trống lẫn cơ sở dữ liệu đã có dữ liệu. AC03: Hoàn thiện bộ kiểm thử tự động nền tảng đạt 100% pass. | 3 | Lương Gia Khánh |
| `PB-12.3` | Việc kỹ thuật | Thiết lập quản lý khóa thiết bị biên, bảo vệ đường dẫn chuyển hướng sau đăng nhập và kiểm soát bảo mật khi tải tệp lên kho lưu trữ. | AC01: Cấp và thu hồi khóa xác thực cho từng thiết bị biên UAV an toàn. AC02: Chặn các đường dẫn chuyển hướng ra trang web lạ sau khi đăng nhập. AC03: Đảm bảo luồng tải tệp trực tiếp không đính kèm thông tin phiên nhạy cảm. | 2 | Nguyễn Xuân Phát |
| `PB-12.4` | Việc kỹ thuật | Xây dựng trung tâm cảnh báo quản trị và bảng giám sát tình trạng hoạt động của cơ sở dữ liệu, sao lưu và chứng chỉ bảo mật. | AC01: Cung cấp màn hình tập trung liệt kê các cảnh báo vận hành cần xử lý. AC02: Theo dõi trạng thái kết nối cơ sở dữ liệu, danh sách bản sao lưu và hạn chứng chỉ trang web. AC03: Che giấu tuyệt đối chuỗi bí mật và mật khẩu trong mọi màn hình giám sát. | 2 | Nguyễn Xuân Phát |
| `PB-12.5` | Việc kỹ thuật | Thiết lập quy chuẩn định dạng mã nguồn Java tự động (Spotless) và kịch bản kiểm tra chất lượng đầu vào cho Backend. | AC01: Lệnh kiểm tra định dạng mã nguồn phát hiện ngay tệp chưa chuẩn trước khi hợp nhất. AC02: Định dạng thống nhất trên 100% tệp Java trong thư mục backend/src. AC03: Tài liệu hướng dẫn lệnh chạy kiểm tra được cập nhật cho toàn bộ đội phát triển. | 2 | Nguyễn Xuân Phát |

## 7.3 Danh mục Product Backlog — Sprint 2 (32 PBIs)

| Mã PBI | Loại | User Story / Nội dung nghiệp vụ | Tiêu chí chấp nhận (Acceptance Criteria) | SP | Phụ trách chính |
|---|---|---|---|---:|---|
| `PB-13.1` | Tính năng | Là khách truy cập, tôi muốn xem trang chủ, giới thiệu dịch vụ, giải pháp theo ngành và bảng giá công khai, để hiểu rõ năng lực hệ thống trước khi đăng ký. | AC01: Trang chủ, trang Dịch vụ, Giải pháp và Bảng giá tải nhanh và hiển thị thông tin đồng bộ từ hệ thống. AC02: Khách chưa đăng nhập vẫn xem đầy đủ các trang giới thiệu mà không bị yêu cầu đăng nhập. AC03: Hiển thị rõ ràng các gói cước cùng hạn mức giờ bay và quyền sử dụng tính năng. AC04: Các trang giới thiệu và bảng giá hiển thị đẹp, dễ đọc trên cả màn hình máy tính lẫn điện thoại. | 3 | Đoàn Kinh Quốc |
| `PB-13.2` | Tính năng | Là khách truy cập, tôi muốn xem trang quy trình làm việc, mô hình bản sao số, câu hỏi thường gặp, điều khoản và chính sách bảo mật, để yên tâm khi sử dụng dịch vụ. | AC01: Tất cả trang thông tin và pháp lý đều truy cập dễ dàng từ thanh điều hướng và chân trang. AC02: Nội dung điều khoản và quyền riêng tư trình bày rõ ràng, dễ đọc trên cả máy tính và điện thoại. AC03: Các tiêu đề tiếng Việt ngắt dòng tự nhiên, không bị tách đôi cụm từ ghép. AC04: Mục câu hỏi thường gặp cho phép mở rộng hoặc thu gọn từng câu trả lời mượt mà. | 2 | Đoàn Kinh Quốc |
| `PB-13.3` | Tính năng | Là khách truy cập, tôi muốn gửi biểu mẫu liên hệ tư vấn trên website, để nhận được phản hồi từ đội ngũ hỗ trợ mà chưa cần tạo tài khoản. | AC01: Nhập họ tên, thông tin liên hệ, chủ đề và nội dung rồi gửi thì tạo ngay phiếu hỗ trợ cho quản trị viên. AC02: Trường bắt buộc có dấu sao đỏ rõ ràng; trường không bắt buộc ghi chú Tuỳ chọn. AC03: Báo lỗi cụ thể nếu bỏ trống thông tin bắt buộc. AC04: Biểu mẫu liên hệ kiểm tra hợp lệ email và số điện thoại trước khi gửi, kèm xác nhận đã tiếp nhận. | 2 | Nguyễn Xuân Phát |
| `PB-13.4` | Tính năng | Là khách hàng đã đăng nhập, tôi muốn có màn hình tổng quan cá nhân tổng hợp nhiệm vụ đang chạy, thời tiết khu vực bay và lối tắt sang sàn dịch vụ, để bắt đầu công việc nhanh chóng. | AC01: Hiển thị các nhiệm vụ gần đây nhất và trạng thái hiện tại ngay khi vào cổng khách hàng. AC02: Có lối tắt một chạm để tạo nhiệm vụ mới hoặc tìm nhà cung cấp trên sàn giao dịch. AC03: Chỉ hiển thị các chức năng thuộc quyền của khách hàng. AC04: Hiển thị lời chào kèm tên tài khoản và phím tắt mở nhanh danh sách nhiệm vụ gần nhất. | 2 | Nguyễn Xuân Phát |
| `PB-14.1` | Tính năng | Là người dùng trên cổng Khách hàng, Điều hành và Quản trị, tôi muốn mỗi cổng chỉ hiển thị đúng các menu thuộc công việc của mình và có thanh tab làm việc nhanh, để thao tác gọn gàng không bị rối. | AC01: Menu bên trái của từng cổng tách biệt rõ ràng, không lẫn trang quản trị vào cổng khách hàng. AC02: Khi thu gọn menu bên trái, rê chuột vào biểu tượng nhóm sẽ hiện danh sách trang con nổi ngay bên cạnh. AC03: Thanh tab phía trên giữ cố định Trang chủ ở đầu và cho phép mở, đóng hoặc đóng nhanh nhiều tab cùng lúc. AC04: Khi người dùng bấm truy cập nhầm trang không thuộc quyền cổng hiện tại, hiển thị thông báo điều hướng về đúng cổng. | 3 | Đoàn Kinh Quốc |
| `PB-14.2` | Tính năng | Là người dùng Việt Nam, quốc tế hoặc đối tác Nhật Bản, tôi muốn chuyển đổi ngôn ngữ giao diện giữa Tiếng Việt, Tiếng Anh và Tiếng Nhật, để làm việc thuận tiện bằng ngôn ngữ quen thuộc. | AC01: Chuyển ngôn ngữ ở thanh công cụ cập nhật ngay nhãn menu, biểu mẫu và thông báo trên toàn giao diện. AC02: Mọi mục chức năng chính đều có đủ bản dịch ở cả ba ngôn ngữ, không để trống hay hiện mã lỗi thô. AC03: Lựa chọn ngôn ngữ được ghi nhớ cho những lần mở trang tiếp theo. AC04: Lựa chọn ngôn ngữ của người dùng được ghi nhớ cho những lần truy cập tiếp theo. | 3 | Đoàn Kinh Quốc |
| `PB-14.3` | Tính năng | Là người dùng, tôi muốn thấy thông báo hướng dẫn rõ ràng khi bị mất mạng, hết phiên đăng nhập hoặc hệ thống vừa nâng cấp, để dễ dàng khắc phục mà không bị trắng trang. | AC01: Khi thiết bị mất kết nối mạng, hiển thị ngay màn hình báo mất mạng và tự phục hồi khi có mạng lại. AC02: Khi không đủ quyền truy cập một trang, hiển thị thông báo rõ ràng kèm nút quay về trang chính. AC03: Mọi thao tác xác nhận xóa hoặc hành động quan trọng đều dùng hộp thoại đẹp của hệ thống, không dùng cửa sổ mặc định của trình duyệt. AC04: Các nút thao tác xác nhận xóa trên toàn bộ 3 cổng đều dùng hộp thoại đồng bộ của hệ thống. | 3 | Đoàn Kinh Quốc |
| `PB-14.4` | Tính năng | Là người dùng đã đăng nhập, tôi muốn xem hộp thư thông báo, lọc nhanh các tin chưa đọc và bấm đánh dấu đã đọc tất cả, để không bị tồn đọng thông báo cũ. | AC01: Biểu tượng chuông hiển thị đúng số lượng thông báo chưa đọc hiện tại. AC02: Có thể chuyển nhanh giữa chế độ xem Tất cả và chỉ xem Chưa đọc. AC03: Bấm Đánh dấu đã đọc tất cả sẽ đưa số đếm chưa đọc về 0 và cập nhật đồng bộ trên các màn hình. AC04: Bấm vào từng dòng thông báo sẽ đánh dấu đã đọc và mở đúng trang nội dung liên quan. | 2 | Nguyễn Xuân Phát |
| `PB-15.1` | Tính năng | Là quản trị viên không phận, tôi muốn vẽ và quản lý các vùng cấm bay, vùng hạn chế và hành lang bay trên bản đồ, để kiểm soát an toàn không phận hoạt động. | AC01: Cho phép tạo vùng hình tròn (tâm và bán kính) hoặc vẽ vùng đa giác tùy hình dạng trực tiếp trên bản đồ. AC02: Phân loại rõ mức độ: Cấm bay, Hạn chế bay, Cảnh báo và Hành lang bay với màu sắc phân biệt trực quan. AC03: Có thể bật, tắt hiệu lực từng vùng kèm thời gian áp dụng theo thông báo hàng không. AC04: Hỗ trợ bật tắt trạng thái hiệu lực của từng vùng cấm bay mà không làm mất dữ liệu ranh giới đã vẽ. | 5 | Đoàn Kinh Quốc |
| `PB-15.2` | Tính năng | Là khách hàng và điều hành viên, tôi muốn kiểm tra trước xem tọa độ dự kiến bay có nằm trong vùng cấm hay vùng hạn chế không, để chủ động điều chỉnh kế hoạch hoặc xin phép sớm. | AC01: Nhập tọa độ hoặc chọn khu vực bay rồi bấm kiểm tra sẽ trả về ngay danh sách vùng bị chồng lấn nếu có. AC02: Nếu khu vực thông thoáng, thông báo rõ đủ điều kiện về không phận. AC03: Nếu dữ liệu bản đồ có điểm tọa độ bị thiếu, bản đồ vẫn hiển thị ổn định các vùng hợp lệ khác. AC04: Nếu điểm dự kiến bay chạm vùng cấm, hệ thống cảnh báo nổi bật và nêu rõ tên vùng đang bị giao cắt. | 3 | Nguyễn Xuân Phát |
| `PB-15.3` | Tính năng | Là điều hành viên và quản trị viên, tôi muốn tạo, theo dõi tiến độ và xác minh giấy phép bay cho từng nhiệm vụ, để đảm bảo mọi chuyến bay đều hợp pháp. | AC01: Gắn giấy phép bay kèm số hiệu, cơ quan cấp và khoảng thời gian hiệu lực vào nhiệm vụ. AC02: Lịch sử thay đổi trạng thái giấy phép hiển thị theo dòng thời gian dễ tra cứu. AC03: Phi công nhìn thấy ngay tình trạng giấy phép đã được xác minh hay chưa tại bước kiểm tra tiền phi. AC04: Lưu trữ kèm tệp giấy phép bay đã cấp để thuận tiện tra cứu khi cơ quan chức năng kiểm tra. | 3 | Nguyễn Xuân Phát |
| `PB-15.4` | Tính năng | Là phi công ngoài hiện trường, tôi muốn xem trực tiếp các vùng cấm bay và hành lang bay ngay trên bản đồ điện thoại, để tránh bay nhầm vào khu vực cấm. | AC01: Bản đồ điện thoại vẽ rõ các vùng cấm, vùng hạn chế và hành lang bay đồng nhất màu sắc với bản web. AC02: Hiển thị thông tin tóm tắt và thời gian hiệu lực khi chạm vào từng vùng. AC03: Hoạt động mượt và không bị sập khi gặp vùng có dữ liệu tọa độ thiếu. AC04: Hiển thị rõ chú giải màu sắc giữa vùng cấm bay tuyệt đối, vùng hạn chế và hành lang được phép bay. | 3 | Đoàn Kinh Quốc |
| `PB-16.1` | Tính năng | Là phi công và khách hàng, tôi muốn xem dự báo thời tiết theo từng giờ trong nhiều ngày tại khu vực bay, để nắm rõ tốc độ gió, lượng mưa và tầm nhìn. | AC01: Hiển thị rõ tốc độ gió, lượng mưa, tầm nhìn và trạng thái bầu trời theo từng khung giờ. AC02: Tự động phân mức an toàn thời tiết để người không chuyên cũng dễ đọc hiểu. AC03: Giao diện thẻ thời tiết tự thích ứng sáng vào ban ngày và tối vào ban đêm hoặc khi có giông bão. AC04: Cập nhật dữ liệu dự báo thời tiết theo đúng vị trí tọa độ bãi bay khách hàng đã chọn. | 3 | Nguyễn Xuân Phát |
| `PB-16.2` | Tính năng | Là phi công và khách hàng, tôi muốn hệ thống đánh giá mức độ an toàn cất cánh (Đủ điều kiện / Thận trọng / Không bay) và gợi ý khung giờ bay đẹp nhất, để chọn lịch bay an toàn chỉ với một chạm. | AC01: Hiển thị đánh giá tiền phi thống nhất trên cả ba cổng web và điện thoại. AC02: Khi bấm áp dụng khung giờ được gợi ý, hệ thống cập nhật giờ bắt đầu mới và giữ nguyên thời lượng bay đã chọn. AC03: Khách hàng dễ dàng chuyển qua lại giữa các ngày để chọn thời điểm thuận lợi nhất. AC04: Giải thích rõ lý do nếu khung giờ bị đánh giá Không nên bay (như gió vượt ngưỡng hoặc mưa lớn). | 3 | Nguyễn Xuân Phát |
| `PB-16.3` | Tính năng | Là quản trị viên, tôi muốn quản lý nguồn cung cấp dữ liệu thời tiết và xem danh sách trạm quan trắc, để đảm bảo thông tin khí tượng luôn tin cậy. | AC01: Xem được danh sách trạm quan trắc và nguồn dữ liệu thời tiết đang kích hoạt. AC02: Chỉ quản trị viên có quyền mới được đổi cấu hình nguồn dữ liệu thời tiết. AC03: Lưu thay đổi thành công sẽ có thông báo xác nhận rõ ràng. AC04: Khi một nguồn dữ liệu thời tiết gặp sự cố tạm thời, hệ thống hiển thị rõ tình trạng để quản trị viên biết. | 2 | Nguyễn Xuân Phát |
| `PB-16.4` | Tính năng | Là khách hàng đặt lịch bay trước nhiều ngày, tôi muốn bấm chuyển nhanh giữa hôm nay, ngày mai và các ngày tới trên thanh thời tiết, để chọn ngày trời đẹp nhất. | AC01: Mặc định gợi ý khung giờ sáng ngày mai phù hợp với thời lượng gói dịch vụ đã chọn. AC02: Khi đổi ngày hoặc đổi giờ bắt đầu, thời lượng dự kiến của chuyến bay được giữ nguyên. AC03: Hiển thị trực quan biểu đồ gió và mưa cho từng khung giờ trong ngày. AC04: Chuyển đổi ngày trên thanh thời tiết cập nhật đồng bộ cả biểu đồ gió, mưa và khuyến nghị cất cánh. | 2 | Nguyễn Xuân Phát |
| `PB-17.1` | Tính năng | Là đội trưởng cứu hộ, tôi muốn khởi tạo khu vực tìm kiếm từ điểm nhìn thấy cuối cùng và theo dõi vị trí UAV trên bản đồ chiến thuật, để điều phối tìm kiếm nạn nhân nhanh chóng. | AC01: Bản đồ chiến thuật hiển thị rõ điểm nhìn thấy cuối cùng, vòng trôi dạt, khu vực tìm kiếm và vị trí UAV đang bay. AC02: Tự động tính toán khoảng cách và gợi ý đường bay tìm kiếm hình xoắn ốc mở rộng bao phủ khu vực. AC03: Tự động phát cảnh báo khẩn khi pin UAV sắp chạm ngưỡng cần quay về điểm cất cánh. AC04: Tự động lưu lại toàn bộ đường bay và khu vực đã tìm kiếm phục vụ tổng kết công tác cứu hộ. | 5 | Đoàn Kinh Quốc |
| `PB-17.2` | Tính năng | Là nhân viên trực cứu hộ, tôi muốn xem các điểm nghi vấn do trí tuệ nhân tạo phát hiện từ camera UAV và bấm xác minh tọa độ nạn nhân, để kịp thời điều lực lượng tiếp cận. | AC01: Khung quan sát hiển thị trực tiếp các vị trí phát hiện kèm độ tin cậy do thiết bị gửi về. AC02: Nhân viên trực có thể bấm xác nhận đúng mục tiêu hoặc loại bỏ báo động giả ngay trên màn hình. AC03: Các điểm đã xác minh nổi bật rõ trên bản đồ để đội hiện trường dùng điện thoại di chuyển tới. AC04: Mỗi điểm phát hiện nghi vấn hiển thị ảnh chụp rõ nét kèm độ tin cậy và tọa độ chính xác. | 5 | Nguyễn Xuân Phát |
| `PB-17.3` | Tính năng | Là điều hành viên và phi công, tôi muốn diễn tập trước chuyến bay trong môi trường giả lập 3D có sức gió, vùng cấm bay và tình huống sự cố, để tập dượt an toàn trước khi bay thật. | AC01: Cho phép tùy chỉnh hướng/tốc độ gió, tua nhanh tốc độ mô phỏng và bật lớp hiển thị vùng cấm bay. AC02: Có thể chủ động tạo tình huống sự cố (tụt pin, mất tín hiệu) để luyện tập xử lý khẩn cấp. AC03: Lưu lại lịch sử các phiên diễn tập; chỉ người có quyền điều khiển đội bay mới được chạy mô phỏng. AC04: Cho phép dừng, phát lại hoặc thay đổi điều kiện gió trong lúc diễn tập giả lập 3D để rút kinh nghiệm. | 5 | Đoàn Kinh Quốc |
| `PB-17.4` | Tính năng | Là thành viên đội cứu hộ ngoài hiện trường, tôi muốn gửi báo cáo tình hình hiện trường kèm vị trí ngay trên điện thoại, để trung tâm điều hành cập nhật phương án ứng cứu. | AC01: Biểu mẫu báo cáo hiện trường gọn gàng, chỉ rõ mục bắt buộc và kiểm tra thông tin hợp lệ. AC02: Báo cáo gửi lên hiển thị ngay tại trung tâm điều hành cứu hộ. AC03: Hỗ trợ xem lại các điểm phát hiện đã được xác minh trên bản đồ hiện trường. AC04: Cho phép đính kèm ảnh chụp thực tế ngoài hiện trường vào báo cáo cứu hộ gửi về trung tâm. | 3 | Nguyễn Xuân Phát |
| `PB-18.1` | Tính năng | Là học viên (khách hàng hoặc phi công), tôi muốn tìm kiếm khóa học quy trình bay an toàn, xem video bài giảng, đọc tài liệu PDF và lưu tiến độ học tập, để hoàn thành đào tạo trực tuyến dễ dàng. | AC01: Tìm kiếm khóa học bằng tiếng Việt có dấu hoặc không dấu đều trả về đúng kết quả. AC02: Xem video đạt từ 90% thời lượng trở lên sẽ tự động đánh dấu hoàn thành bài và nhớ đúng đoạn đang xem dở. AC03: Trình đọc tài liệu PDF cho phép phóng to/thu nhỏ mượt và trình xem slide chặn gọn ở trang đầu/cuối. AC04: Vòng tròn tiến độ hiển thị chính xác phần trăm bài học đã hoàn tất của khóa học. | 3 | Đoàn Kinh Quốc |
| `PB-18.2` | Tính năng | Là quản trị đào tạo, tôi muốn tạo và biên tập khóa học theo từng nhóm đối tượng, kéo thả nhiều tệp để sinh bài học nhanh và sắp xếp lại thứ tự bài giảng, để xây dựng giáo trình nhanh chóng. | AC01: Kéo thả tệp video, PDF hoặc nhiều hình ảnh vào trình biên tập sẽ tự tạo bài học tương ứng (ảnh gom thành bộ slide). AC02: Kiểm tra dung lượng và định dạng hợp lệ trước khi tải lên; liên kết ngoài chỉ nhận nguồn video/tài liệu tin cậy. AC03: Sắp xếp lại vị trí bài học cập nhật đúng thứ tự hiển thị cho học viên. AC04: Phân tách rõ giáo trình dành cho Khách hàng, Điều hành viên và Quản trị viên. | 5 | Đoàn Kinh Quốc |
| `PB-18.3` | Tính năng | Là học viên, tôi muốn khi mở lại một khóa học đang học dở thì hệ thống tự đưa tôi tới đúng bài chưa hoàn thành đầu tiên, để tiếp tục học ngay không mất công tìm lại. | AC01: Nếu mở trực tiếp đường dẫn của một bài học hợp lệ thuộc khóa học, hiển thị đúng bài đó. AC02: Nếu không chỉ định bài cụ thể, tự động mở bài chưa học xong đầu tiên. AC03: Tên bài học tạo từ tệp tải lên hiển thị gọn gàng không kèm phần đuôi tệp. AC04: Thanh tiến độ phần trăm hoàn thành khóa học tự động cập nhật ngay khi học viên học xong một bài. | 2 | Đoàn Kinh Quốc |
| `PB-19.1` | Tính năng | Là người dùng đã đăng nhập, tôi muốn hỏi đáp với Trợ lý AI kèm câu hỏi gợi ý sẵn và gửi ảnh đính kèm, để được giải đáp nhanh cách dùng hệ thống mọi lúc. | AC01: Mỗi cổng hiển thị bộ câu hỏi gợi ý sát với công việc của vai trò đó (đặt bay, tiền phi, quản trị). AC02: Cho phép đính kèm hình ảnh hoặc trích khung hình từ video và bấm xem phóng to ảnh trong cuộc trò chuyện. AC03: Có thể mở rộng khung chat, kéo sang góc màn hình ưa thích hoặc xóa tạo cuộc trò chuyện mới. AC04: Hiển thị rõ trạng thái Trợ lý AI đang suy nghĩ trả lời và hỗ trợ định dạng danh sách dễ đọc. | 3 | Nguyễn Xuân Phát |
| `PB-19.2` | Tính năng | Là quản trị viên, tôi muốn bật/tắt Trợ lý AI, cấu hình chế độ trả lời và xem lại các cuộc hội thoại, để kiểm soát chất lượng tư vấn và chi phí vận hành. | AC01: Cho phép bật hoặc tắt Trợ lý AI toàn hệ thống và thiết lập hai chế độ trả lời nhanh/chuyên sâu. AC02: Khóa kết nối dịch vụ AI được che kín sau khi lưu, chỉ hiện 4 ký tự cuối để nhận diện. AC03: Trang lịch sử hội thoại cho phép quản trị viên tra cứu nội dung trao đổi và thời gian phản hồi. AC04: Quản trị viên xem được thống kê số lượt hỏi đáp để kiểm soát tần suất sử dụng trợ lý. | 3 | Nguyễn Xuân Phát |
| `PB-19.3` | Tính năng | Là người dùng, tôi muốn mở hoặc thu gọn nhanh khung Trợ lý AI ở góc màn hình và tạo cuộc trò chuyện mới theo từng chủ đề, để tiện tra cứu mà không che mất màn hình làm việc. | AC01: Nút mở Trợ lý AI luôn gọn gàng ở góc màn hình và không che khuất nút thao tác chính. AC02: Bấm tạo cuộc trò chuyện mới sẽ làm sạch khung hỏi đáp hiện tại và giữ lại lịch sử cuộc trò chuyện cũ. AC03: Có thể chọn xem lại hoặc xóa các cuộc trò chuyện cũ không còn cần thiết. AC04: Khung Trợ lý hoạt động trơn tru trên cả màn hình máy tính và điện thoại. | 2 | Nguyễn Xuân Phát |
| `PB-20.1` | Tìm hiểu kiến thức | Làm rõ ngưỡng đánh giá an toàn khí tượng (gió, mưa, tầm nhìn) và tiêu chuẩn phân mức vùng cấm bay áp dụng cho quy trình kiểm tra tiền phi. | AC01: Chốt bảng ngưỡng phân loại Đủ điều kiện / Thận trọng / Không bay theo từng tham số khí tượng. AC02: Thống nhất 4 loại vùng không phận và quy tắc cảnh báo khi lộ trình bay cắt qua vùng. AC03: Áp dụng đồng nhất bảng đánh giá này trên cả 3 cổng web và điện thoại. | 2 | Nguyễn Xuân Phát |
| `PB-20.2` | Tìm hiểu kiến thức | Làm rõ quy trình cứu hộ tìm kiếm SAR và các quy tắc hoàn thành khóa học đào tạo quy trình an toàn bay (SOP). | AC01: Chốt quy trình xác minh mục tiêu AI từ lúc thiết bị phát hiện tới khi đội hiện trường xác nhận. AC02: Chốt ngưỡng hoàn thành bài học video (90%) và định dạng học liệu được phép tải lên. AC03: Thống nhất quyền truy cập giáo trình theo từng vai trò. | 2 | Nguyễn Xuân Phát |
| `PB-21.1` | Việc kỹ thuật | Tách ứng dụng Web đơn khối thành 3 cổng độc lập (customer, operations, admin) chạy dưới cùng một tên miền và thiết lập cổng kiểm tra kiến trúc tự động. | AC01: Mỗi cổng Web sở hữu mã nguồn, cấu hình dựng và tuyến đường riêng biệt không trùng lặp. AC02: Cấu hình máy chủ định tuyến chính xác /, /operations và /admin về đúng từng ứng dụng. AC03: Kịch bản kiểm tra kiến trúc chạy tự động đạt 100% trên cả 3 cổng. | 5 | Đoàn Kinh Quốc |
| `PB-21.2` | Việc kỹ thuật | Tách toàn bộ quy tắc kiểm tra và chuẩn hóa dữ liệu biểu mẫu thành lớp dùng chung độc lập để tái sử dụng cho cả Web và Mobile. | AC01: Các hàm chuẩn hóa dữ liệu biểu mẫu không phụ thuộc trình duyệt để dùng chung nhiều nền tảng. AC02: Loại bỏ kiểm tra trùng lặp cứng nhắc ở giao diện và hiển thị thống nhất lỗi chi tiết từ máy chủ. AC03: Khóa bằng bộ kiểm thử tự động kiểm tra hợp đồng toàn bộ biểu mẫu. | 3 | Lương Gia Khánh |
| `PB-21.3` | Việc kỹ thuật | Triển khai chuỗi nâng cấp cơ sở dữ liệu (V26–V52) cho Không phận, Giấy phép bay, Khí tượng, SAR AI, Giả lập 3D, Học viện SOP và Trợ lý AI. | AC01: Toàn bộ bảng và ràng buộc dữ liệu của Sprint 2 được quản lý tuần tự bằng kịch bản nâng cấp. AC02: Kiểm chứng chạy mượt trên cả môi trường kiểm thử và máy chủ thực tế. AC03: Đầy đủ bộ kiểm thử thuật toán địa lý, thời tiết, giả lập và khóa học đạt 100% pass. | 3 | Đoàn Kinh Quốc |
| `PB-21.4` | Việc kỹ thuật | Cấu hình máy chủ định tuyến ngược Nginx hợp nhất 3 cổng Web (customer, operations, admin) và cổng API dưới chung một tên miền có chứng chỉ bảo mật HTTPS. | AC01: Mọi yêu cầu khách hàng, điều hành, quản trị và API đi qua cùng tên miền uav.all1.vn có HTTPS hợp lệ. AC02: Kết nối thời gian thực (WebSocket) được chuyển tiếp ổn định không bị ngắt sớm. AC03: Chính sách bảo mật tiêu đề phản hồi được bật đầy đủ cho môi trường vận hành. | 3 | Đoàn Kinh Quốc |

## 7.4 Danh mục Product Backlog — Sprint 3 (24 PBIs)

| Mã PBI | Loại | User Story / Nội dung nghiệp vụ | Tiêu chí chấp nhận (Acceptance Criteria) | SP | Phụ trách chính |
|---|---|---|---|---:|---|
| `PB-22.1` | Tính năng | Là khách hàng, tôi muốn tìm kiếm và lọc các dịch vụ bay UAV theo tỉnh thành, loại nhiệm vụ và cách tính giá, để dễ dàng tìm đúng nhà cung cấp gần khu vực dự án. | AC01: Danh sách dịch vụ công khai hỗ trợ tìm kiếm theo từ khóa, lọc tỉnh thành, loại nhiệm vụ và mô hình giá. AC02: Bấm vào một dịch vụ xem được trang chi tiết kèm thông số thiết bị, phạm vi phục vụ và đơn giá rõ ràng. AC03: Có thể xem hồ sơ công khai của nhà cung cấp cùng tất cả các dịch vụ họ đang cung cấp. AC04: Kết quả tìm kiếm hiển thị rõ mức giá tham khảo, tỉnh thành và điểm đánh giá của nhà cung cấp. | 5 | Nguyễn Xuân Phát |
| `PB-22.2` | Tính năng | Là đơn vị cung cấp dịch vụ UAV, tôi muốn đăng ký trở thành đối tác, đăng tin dịch vụ và quản lý đội UAV riêng của mình, để tiếp cận khách hàng trên sàn giao dịch. | AC01: Gửi hồ sơ đăng ký đối tác kèm thông tin năng lực để quản trị viên thẩm định. AC02: Sau khi được duyệt, đối tác tạo, sửa và bật/tắt các gói dịch vụ cùng danh sách UAV của riêng mình. AC03: Mỗi đối tác chỉ xem và quản lý được tin đăng và thiết bị thuộc đơn vị của mình. AC04: Nhà cung cấp có thể tạm ẩn hoặc bật lại tin đăng dịch vụ khi đội bay đang kín lịch. | 5 | Nguyễn Xuân Phát |
| `PB-22.3` | Tính năng | Là đơn vị cung cấp dịch vụ UAV, tôi muốn tiếp nhận đơn đặt hàng từ khách, cập nhật tiến độ thực hiện và bàn giao kết quả, để hoàn tất hợp đồng dịch vụ. | AC01: Xem được danh sách đơn khách đặt kèm yêu cầu chi tiết và trạng thái thanh toán. AC02: Cập nhật trạng thái thực hiện và bàn giao sản phẩm để khách hàng nghiệm thu. AC03: Không thể thao tác trên đơn hàng của nhà cung cấp khác. AC04: Khách hàng nhận thông báo tự động mỗi khi nhà cung cấp xác nhận đơn hoặc bàn giao kết quả. | 3 | Nguyễn Xuân Phát |
| `PB-22.4` | Tính năng | Là khách hàng có dự án đặc thù, tôi muốn gửi yêu cầu báo giá theo dự án để nhận và so sánh nhiều đề xuất từ các nhà cung cấp, để chọn phương án tối ưu nhất. | AC01: Khách hàng tạo yêu cầu báo giá mô tả diện tích, địa điểm, loại thiết bị cần dùng và thời hạn mong muốn. AC02: Các nhà cung cấp phù hợp gửi báo giá kèm thời gian triển khai dự kiến. AC03: Khách hàng so sánh các báo giá nhận được và chọn một phương án ưng ý để chuyển trực tiếp thành đơn đặt dịch vụ. AC04: Khi yêu cầu báo giá hết hạn hoặc đã chọn nhà cung cấp, các đơn vị khác không thể gửi thêm đề xuất. | 3 | Nguyễn Xuân Phát |
| `PB-22.5` | Tính năng | Là quản trị viên sàn giao dịch, tôi muốn duyệt hồ sơ nhà cung cấp và kiểm duyệt tin đăng dịch vụ trước khi công khai, để đảm bảo chất lượng dịch vụ cho khách hàng. | AC01: Xem danh sách hồ sơ đối tác và tin đăng chờ duyệt tại trang quản trị sàn. AC02: Có thể phê duyệt, từ chối kèm lý do rõ ràng hoặc tạm ẩn tin đăng vi phạm. AC03: Nhà cung cấp nhận ngay thông báo kết quả kiểm duyệt. AC04: Tin đăng chưa được duyệt sẽ chưa hiển thị công khai với khách hàng tìm kiếm trên sàn. | 3 | Nguyễn Xuân Phát |
| `PB-22.6` | Tính năng | Là quản trị viên sàn giao dịch, tôi muốn điều chỉnh bán kính phục vụ mặc định trong phần cài đặt chung, để phù hợp với quy mô hoạt động từng khu vực mà không phải sửa từng tin đăng. | AC01: Khi đổi bán kính mặc định trong phần cài đặt, các biểu mẫu tạo tin đăng mới tự động lấy giá trị mới. AC02: Các tin đăng đã tạo trước đó vẫn giữ nguyên phạm vi phục vụ mà nhà cung cấp đã chọn. AC03: Hiển thị rõ đơn vị kilômét cho người dùng dễ hiểu. AC04: Không cho phép nhập bán kính phục vụ nhỏ hơn hoặc bằng 0 hoặc vượt quá giới hạn hợp lý. | 2 | Nguyễn Xuân Phát |
| `PB-22.7` | Tính năng | Là khách hàng tìm thuê dịch vụ bay, tôi muốn xem hồ sơ chi tiết, khu vực phục vụ và các gói dịch vụ của từng nhà cung cấp, để yên tâm chọn đối tác uy tín. | AC01: Hiển thị rõ tên đơn vị, khu vực hoạt động, bán kính phục vụ và trạng thái đã được xác minh. AC02: Liệt kê đầy đủ các tin đăng dịch vụ đang mở của nhà cung cấp kèm mức giá tham khảo. AC03: Hiển thị số lượng đơn hàng đã hoàn thành và điểm đánh giá trung bình từ khách hàng trước. AC04: Cho phép bấm đặt dịch vụ hoặc gửi yêu cầu báo giá trực tiếp từ trang hồ sơ đối tác. | 2 | Nguyễn Xuân Phát |
| `PB-23.1` | Tính năng | Là khách hàng, tôi muốn thanh toán hóa đơn dịch vụ bằng cách quét mã QR chuyển khoản ngân hàng và thấy xác nhận thanh toán tự động, để không phải gửi ảnh chụp màn hình thủ công. | AC01: Hệ thống tự động tạo mã QR chuyển khoản kèm đúng số tiền và nội dung đối soát của từng hóa đơn. AC02: Ngay khi ngân hàng báo nhận tiền thành công, hóa đơn tự động đổi sang Đã thanh toán ngay trên màn hình. AC03: Giao dịch trùng lặp từ ngân hàng không bị cộng tiền hai lần. AC04: Mã QR chuyển khoản điền sẵn đúng số tiền và nội dung thanh toán để khách hàng tránh gõ nhầm. | 5 | Nguyễn Xuân Phát |
| `PB-23.2` | Tính năng | Là khách hàng, tôi muốn xem lịch sử hóa đơn, tải biên lai PDF và theo dõi hạn mức giờ bay còn lại theo gói cước, để quản lý chi phí và chứng từ kế toán. | AC01: Tải được biên lai hóa đơn định dạng PDF trên máy tính và chia sẻ trực tiếp trên điện thoại. AC02: Xem rõ gói cước đang dùng, số giờ bay đã dùng và hạn mức còn lại trong tháng. AC03: Chỉ xem và tải được hóa đơn thuộc đúng tài khoản của mình. AC04: Biên lai PDF tải về hiển thị đầy đủ mã hóa đơn, thông tin đơn vị, chi tiết dịch vụ và trạng thái đã thanh toán. | 3 | Nguyễn Xuân Phát |
| `PB-23.3` | Tính năng | Là khách hàng và nhà cung cấp, tôi muốn tiền thanh toán được giữ an toàn ở trung gian ký quỹ và chỉ giải ngân khi công việc hoàn thành nghiệm thu, để bảo vệ quyền lợi hai bên. | AC01: Hiển thị rõ từng giai đoạn của khoản tiền ký quỹ: Chờ thanh toán, Đang giữ an toàn, Đã giải ngân, Đã hoàn tiền hoặc Tranh chấp. AC02: Khi khách hàng nghiệm thu hoàn thành, tiền được chuyển vào số dư khả dụng trong ví nhà cung cấp. AC03: Nếu hai thiết bị cùng bấm thao tác một lúc, hệ thống tự đồng bộ trạng thái mới nhất để tránh giải ngân trùng. AC04: Nếu phát sinh khiếu nại trước khi nghiệm thu, tiền ký quỹ được tạm giữ an toàn chờ quản trị viên xử lý. | 5 | Nguyễn Xuân Phát |
| `PB-23.4` | Tính năng | Là nhà cung cấp dịch vụ, tôi muốn xem số dư ví khả dụng, số tiền đang giữ ký quỹ và gửi yêu cầu rút tiền về tài khoản ngân hàng, để nhận doanh thu minh bạch. | AC01: Hiển thị rõ số dư khả dụng, số tiền chờ nghiệm thu và lịch sử biến động ví. AC02: Hệ thống chặn tự động nếu số tiền yêu cầu rút vượt quá số dư khả dụng hiện tại. AC03: Cập nhật trạng thái yêu cầu rút tiền ngay khi quản trị viên duyệt chi trả. AC04: Không cho phép gửi lệnh rút tiền vượt quá số dư khả dụng hiện có trong ví của nhà cung cấp. | 3 | Nguyễn Xuân Phát |
| `PB-23.5` | Tính năng | Là quản trị viên tài chính, tôi muốn quản lý toàn bộ hóa đơn, giao dịch ngân hàng, gói cước, hạn mức khách hàng và duyệt lệnh rút tiền đối tác, để kiểm soát dòng tiền chặt chẽ. | AC01: Tra cứu và đối soát tập trung hóa đơn, giao dịch thu tiền và hàng đợi bút toán tài chính. AC02: Xét duyệt và ghi nhận mã chứng từ chuyển khoản cho các yêu cầu rút tiền của nhà cung cấp. AC03: Chỉnh sửa giá và hạn mức các gói cước mới mà không làm sai lệch các hóa đơn đã xuất trước đó. AC04: Mọi quyết định duyệt hoặc từ chối lệnh rút tiền đều bắt buộc ghi lý do và thông báo ngay tới đối tác. | 3 | Nguyễn Xuân Phát |
| `PB-23.6` | Tính năng | Là quản trị viên, tôi muốn tạo và cập nhật các gói dịch vụ định kỳ (Cơ bản, Chuyên nghiệp, Doanh nghiệp) cùng hạn mức giờ bay, để linh hoạt triển khai chính sách kinh doanh. | AC01: Chỉnh sửa tên gói, mức phí, số giờ bay mỗi tháng, số UAV tối đa và quyền dùng tính năng cứu hộ AI. AC02: Thay đổi hiển thị đồng bộ trên bảng giá công khai và trang chọn gói của khách hàng. AC03: Gói đang có khách sử dụng vẫn bảo toàn lịch sử hóa đơn cũ. AC04: Không cho phép đặt giá gói dịch vụ hoặc hạn mức giờ bay là số âm. | 3 | Nguyễn Xuân Phát |
| `PB-23.7` | Tính năng | Là nhà cung cấp dịch vụ, tôi muốn xem lịch sử chi tiết từng khoản tiền vào, tiền ký quỹ, tiền giải ngân và tiền rút trong ví, để dễ dàng đối chiếu doanh thu cuối tháng. | AC01: Hiển thị rõ ngày giờ, loại giao dịch, số tiền cộng/trừ và số dư sau mỗi biến động. AC02: Cho phép lọc sổ sao kê theo loại giao dịch và theo khoảng thời gian cần kiểm tra. AC03: Mỗi dòng giao dịch liên kết trực tiếp tới mã đơn hàng hoặc lệnh rút tiền tương ứng. AC04: Số liệu tổng hợp khớp tuyệt đối với số dư khả dụng và số tiền đang giữ ký quỹ trên ví. | 2 | Nguyễn Xuân Phát |
| `PB-24.1` | Tính năng | Là khách hàng dùng điện thoại iOS/Android, tôi muốn tra cứu sàn dịch vụ, xem thời tiết, đặt và theo dõi nhiệm vụ bay ngay trên ứng dụng di động, để làm việc tiện lợi mọi nơi. | AC01: Đăng nhập một lần tự động mở đúng không gian làm việc theo vai trò người dùng. AC02: Giao diện tối ưu cho màn hình cảm ứng điện thoại, thao tác chọn danh mục mượt và hiển thị đầy đủ dấu tiếng Việt. AC03: Dữ liệu phiên làm việc được lưu tách biệt theo từng tài khoản và tự xóa sạch khi đăng xuất. AC04: Giao diện điện thoại tối ưu thao tác một tay với thanh điều hướng đáy rõ ràng. | 5 | Lương Gia Khánh |
| `PB-24.2` | Tính năng | Là phi công và kỹ thuật viên hiện trường, tôi muốn nhận nhiệm vụ, hoàn thành danh sách kiểm tra tiền phi, báo cáo cứu hộ SAR và hoàn tất bảo trì ngay trên điện thoại, để cập nhật tức thời tại bãi bay. | AC01: Kiểm tra đủ 4 bước an toàn tiền phi và tình trạng giấy phép ngay trên điện thoại trước khi cất cánh. AC02: Gửi báo cáo hiện trường cứu hộ SAR và báo cáo hoàn tất bảo trì có kiểm tra dữ liệu hợp lệ. AC03: Khi đang mất sóng ở bãi bay, màn hình hiển thị cảnh báo mất mạng rõ ràng và cho phép thử lại ngay khi có sóng. AC04: Các biểu mẫu ngoài hiện trường tự động kiểm tra đủ thông tin bắt buộc trước khi gửi. | 5 | Lương Gia Khánh |
| `PB-24.3` | Tính năng | Là người dùng điện thoại, tôi muốn nhận thông báo đẩy từ hệ thống và bấm vào thông báo là mở thẳng đúng màn hình hóa đơn, nhiệm vụ hay cảnh báo SAR liên quan, để không phải tìm kiếm thủ công. | AC01: Tự động đăng ký thiết bị nhận thông báo khi đăng nhập và hủy đăng ký khi đăng xuất. AC02: Bấm vào thông báo hóa đơn, nhiệm vụ, giấy phép bay hay cứu hộ SAR sẽ điều hướng thẳng tới đúng màn hình chi tiết. AC03: Thông báo vẫn hiển thị nổi phía trên ngay cả khi người dùng đang mở ứng dụng. AC04: Khi ứng dụng đang mở, thông báo mới hiển thị dạng biểu ngữ gọn gàng phía trên màn hình không làm gián đoạn thao tác. | 3 | Lương Gia Khánh |
| `PB-24.4` | Tính năng | Là quản trị viên đang di chuyển, tôi muốn đọc tin nhắn hỗ trợ của khách hàng, cập nhật trạng thái xử lý và gửi trả lời nhanh ngay trên điện thoại, để không bỏ lỡ khách hàng cần gấp. | AC01: Xem được danh sách hội thoại hỗ trợ ưu tiên tin chưa đọc, lọc theo trạng thái xử lý. AC02: Bấm gọi điện hoặc gửi email trực tiếp cho khách hàng ngay từ thẻ thông tin hội thoại. AC03: Dùng mẫu trả lời nhanh tự điền tên khách và gửi đi ngay trên điện thoại. AC04: Hỗ trợ kéo xuống làm mới danh sách hội thoại và hiển thị số tin chưa đọc rõ ràng trên thẻ. | 3 | Lương Gia Khánh |
| `PB-25.1` | Tìm hiểu kiến thức | Làm rõ quy trình giữ tiền ký quỹ, xử lý tranh chấp, hoàn tiền và điều kiện giải ngân ví giữa Khách hàng, Nhà cung cấp và Quản trị viên. | AC01: Chốt sơ đồ trạng thái tiền ký quỹ và quy tắc chống rút vượt số dư khả dụng. AC02: Xác định cơ chế xử lý khi hai thiết bị bấm duyệt cùng thời điểm. AC03: Thống nhất định dạng biên lai hóa đơn PDF và thông tin đối soát chuyển khoản ngân hàng. | 2 | Nguyễn Xuân Phát |
| `PB-25.2` | Tìm hiểu kiến thức | Làm rõ luồng đồng bộ dữ liệu và quy tắc phân tách quyền sở hữu dữ liệu giữa nhiều Nhà cung cấp trên Sàn giao dịch. | AC01: Chốt nguyên tắc cô lập dữ liệu: Nhà cung cấp A tuyệt đối không xem hay sửa được đội bay, đơn hàng, ví của Nhà cung cấp B. AC02: Thống nhất danh sách màn hình ưu tiên cần có trên ứng dụng di động cho cả 3 vai trò. AC03: Chốt cơ chế đồng bộ trực tiếp khi trạng thái đơn hàng hoặc thanh toán thay đổi. | 2 | Nguyễn Xuân Phát |
| `PB-26.1` | Việc kỹ thuật | Xây dựng công cụ tự động đồng bộ các tệp kiểu dữ liệu, đường dẫn, biểu mẫu và từ điển 3 ngôn ngữ từ Web sang ứng dụng Mobile kèm cổng kiểm tra lệch tự động. | AC01: Một lệnh duy nhất đồng bộ đồng loạt 72 tệp dùng chung từ Web sang Mobile không cần chép tay. AC02: Bộ kiểm thử tự động báo lỗi ngay nếu phát hiện mã nguồn dùng chung bị lệch phiên bản. AC03: Khóa giới hạn kích thước tệp nguồn Mobile (15–360 dòng) và dùng bảng màu tập trung. | 5 | Lương Gia Khánh |
| `PB-26.2` | Việc kỹ thuật | Hoàn thiện kênh kết nối thời gian thực hai chiều có kiểm tra nhịp sống và tự động kết nối lại cho cả 3 cổng Web và ứng dụng Mobile. | AC01: Tự động nối lại ổn định khi thiết bị chuyển mạng hoặc người dùng đổi tài khoản đăng nhập. AC02: Đẩy tức thì các sự kiện cập nhật thanh toán, hỗ trợ trực tuyến và thông báo mà không cần tải lại trang. AC03: Đạt 100% các bài kiểm thử kết nối thời gian thực trên Backend, Web và Mobile. | 3 | Lương Gia Khánh |
| `PB-26.3` | Việc kỹ thuật | Triển khai nâng cấp cơ sở dữ liệu (V53–V55) cho Sàn giao dịch, Ví ký quỹ, Yêu cầu báo giá RFQ và cấu hình động Sàn giao dịch kèm bộ kiểm thử chéo Web–Mobile. | AC01: Hoàn tất kịch bản nâng cấp V53, V54, V55 có chỉ mục tối ưu truy vấn tìm kiếm. AC02: Kiểm chứng toàn bộ luồng giữ tiền, giải ngân, báo lỗi vượt số dư và tự phục hồi xung đột giữa Web và iOS. AC03: Đạt 100% bài test Sàn giao dịch và Tài chính. | 3 | Lương Gia Khánh |
| `PB-26.4` | Việc kỹ thuật | Xây dựng bộ kiểm thử hợp đồng dữ liệu và đồng bộ giao dịch chéo giữa Web và Mobile cho các luồng Sàn giao dịch và Thanh toán ký quỹ. | AC01: Bao phủ kiểm thử xung đột thao tác đồng thời giữa Web và Mobile (tự đồng bộ sau mã 409). AC02: Kiểm thử tự động hợp đồng biểu mẫu, tính phí ký quỹ và đường dẫn tải hóa đơn PDF. AC03: Chạy tự động nhanh trong quy trình kiểm thử hồi quy của cả Web và Mobile. | 3 | Lương Gia Khánh |

## 7.5 Danh mục Product Backlog — Sprint 4 (25 PBIs)

| Mã PBI | Loại | User Story / Nội dung nghiệp vụ | Tiêu chí chấp nhận (Acceptance Criteria) | SP | Phụ trách chính |
|---|---|---|---|---:|---|
| `PB-27.1` | Tính năng | Là quản trị viên hạ tầng, tôi muốn kết nối nhiều tài khoản Google Drive vào kho lưu trữ chung của hệ thống, để có không gian lưu trữ rộng rãi và tự động phân bổ tệp hợp lý. | AC01: Cho phép liên kết thêm tài khoản Google Drive mới, xem dung lượng tổng, đã dùng và còn trống của từng tài khoản. AC02: Khi người dùng tải tệp mới lên, hệ thống tự động chọn tài khoản Drive đang còn nhiều dung lượng trống phù hợp. AC03: Có thể bấm đồng bộ lại dung lượng thực tế hoặc tạm ngừng nhận tệp mới trên một tài khoản Drive đã gần đầy. AC04: Hiển thị dung lượng đã dùng và dung lượng còn trống của từng tài khoản Google Drive đã kết nối. | 5 | Nguyễn Xuân Phát |
| `PB-27.2` | Tính năng | Là quản trị viên hạ tầng, tôi muốn chuyển từng tệp hoặc hàng loạt tệp đang lưu ở kho lưu trữ cũ sang Google Drive, để gom gọn dữ liệu mà không làm hỏng liên kết xem tệp của người dùng. | AC01: Hỗ trợ bấm chuyển từng tệp lẻ hoặc chạy chuyển hàng loạt tệp từ kho lưu trữ cũ sang cụm Google Drive. AC02: Sau khi chuyển xong, người dùng vẫn mở và tải lại tệp bình thường bằng đúng đường dẫn cũ. AC03: Báo cáo rõ số tệp chuyển thành công và cảnh báo nếu có tệp lỗi. AC04: Hỗ trợ theo dõi tiến độ chuyển tệp và ghi rõ số tệp thành công hoặc cần thử lại. | 5 | Nguyễn Xuân Phát |
| `PB-27.3` | Tính năng | Là quản trị viên, tôi muốn thống kê toàn bộ tệp theo từng phân hệ và dọn dẹp các tệp rác chưa sử dụng, để tiết kiệm dung lượng lưu trữ hệ thống. | AC01: Lọc danh sách tệp theo phân hệ, định dạng và trạng thái kèm sắp xếp theo dung lượng. AC02: Chỉ cho phép xóa tệp chưa gắn với nhiệm vụ nào; công cụ dọn dẹp ưu tiên chọn tệp lớn nhất trước và tính tổng dung lượng thu hồi. AC03: Mỗi tệp có liên kết mở thẳng trang nghiệp vụ đang dùng tệp đó. AC04: Yêu cầu hộp thoại xác nhận rõ ràng trước khi dọn xóa vĩnh viễn các tệp rác không còn sử dụng. | 3 | Nguyễn Xuân Phát |
| `PB-27.4` | Tính năng | Là quản trị viên, tôi muốn quản lý tập trung toàn bộ cài đặt nền tảng và hồ sơ cá nhân tại cổng Quản trị, để dễ dàng điều chỉnh thông tin vận hành của hệ thống. | AC01: Cập nhật nhanh thông tin đơn vị vận hành, số đường dây nóng và tài khoản Zalo chính thức. AC02: Mọi ô nhập liệu hiển thị rõ trường bắt buộc (* đỏ) và trường tuỳ chọn. AC03: Lưu thành công có thông báo phản hồi ngay trên màn hình. AC04: Thay đổi số đường dây nóng hoặc tài khoản Zalo cập nhật ngay trên khung hỗ trợ của khách hàng. | 2 | Đoàn Kinh Quốc |
| `PB-27.5` | Tính năng | Là người dùng xem tài liệu khóa học hoặc ảnh khảo sát chuyến bay, tôi muốn mở xem trực tiếp tệp ngay trong ứng dụng mà không cần đăng nhập Google Drive cá nhân, để truy cập nhanh và bảo mật. | AC01: Ảnh, video và tài liệu PDF lưu trên kho Google Drive hệ thống mở xem trực tiếp mượt mà trong ứng dụng. AC02: Người không có quyền truy cập nhiệm vụ hoặc khóa học sẽ không thể mở xem đường dẫn tệp của người khác. AC03: Khi tệp đang được chuyển từ kho cũ sang Google Drive, người dùng vẫn mở xem bình thường không bị gián đoạn. AC04: Hỗ trợ tải tệp về thiết bị với đúng tên tệp gốc ban đầu. | 3 | Nguyễn Xuân Phát |
| `PB-28.1` | Tính năng | Là người dùng nhập liệu trên cả máy tính và điện thoại, tôi muốn nhìn là biết ngay ô nào bắt buộc (có dấu * đỏ) và ô nào không bắt buộc (ghi rõ Tuỳ chọn), để điền biểu mẫu nhanh và không bị báo lỗi sót trường. | AC01: Mọi trường thông tin bắt buộc đều gắn dấu * màu đỏ thống nhất ngay bên cạnh tên trường. AC02: Mọi trường không bắt buộc đều ghi nhãn (Tuỳ chọn) rõ ràng theo đúng ngôn ngữ đang dùng (VI/EN/JA). AC03: Không bị lặp chữ bắt buộc/tuỳ chọn và không gắn dấu thừa lên các ô tìm kiếm lọc danh sách. AC04: Các nhãn bắt buộc và tuỳ chọn tự động chuyển đổi đúng theo 3 ngôn ngữ Tiếng Việt, Tiếng Anh và Tiếng Nhật. | 3 | Nguyễn Xuân Phát |
| `PB-28.2` | Tính năng | Là người dùng, tôi muốn toàn bộ giao diện các cổng web có màu sắc đồng nhất, chữ dễ đọc, tương phản rõ ràng và hiệu ứng chuyển động mượt mà, để cảm thấy chuyên nghiệp và dễ tập trung. | AC01: Thống nhất toàn hệ thống theo bộ màu Xám Slate tinh gọn kết hợp Đỏ thương hiệu UAV PAS, không pha màu lạc tông. AC02: Hiệu ứng nút bấm, thẻ và hộp thoại mượt mà, không gây giật lag. AC03: Khi mở hộp thoại nổi, bàn phím di chuyển gọn bên trong hộp thoại và nhấn phím Esc để đóng thuận tiện. AC04: Các trạng thái cảnh báo, thành công và chờ xử lý đều dùng màu sắc dễ phân biệt ngay cả với người đọc lướt. | 5 | Đoàn Kinh Quốc |
| `PB-29.1` | Tính năng | Là quản trị viên, tôi muốn quản lý tập trung danh sách 9 nhóm thông báo của hệ thống (bật/tắt, chọn mức ưu tiên, chọn kênh phát và giãn cách chống làm phiền), để kiểm soát toàn bộ luồng cảnh báo. | AC01: Hiển thị đầy đủ 9 nhóm thông báo: Cứu hộ SAR, Không phận, Nhiệm vụ, Sàn giao dịch, Thanh toán, Hỗ trợ, Bảo trì, Kho lưu trữ và Hệ thống. AC02: Cho phép bật/tắt độc lập 5 kênh: Chuông nội bộ, Popup góc màn hình, Thông báo máy tính, Thông báo điện thoại và Email. AC03: Cho phép đặt thời gian giãn cách chống gửi lặp liên tục và có nút 'Bắn thử ra màn hình' để kiểm tra ngay. AC04: Khóa bảo vệ bắt buộc cho 2 nhóm an toàn bay (SAR và Không phận) để tránh bị tắt nhầm. | 5 | Nguyễn Xuân Phát |
| `PB-29.2` | Tính năng | Là người dùng trên máy tính và điện thoại, tôi muốn thông báo quan trọng tự bật nổi ra góc màn hình và khay thông báo của thiết bị kèm âm thanh/rung nhẹ, để không bỏ lỡ cảnh báo khẩn dù đang làm việc ở trang khác. | AC01: Trên máy tính: thẻ thông báo trượt mượt ở góc phải trên, tạm dừng đếm ngược khi rê chuột vào đọc và có nút 'Xem ngay' dẫn tới đúng trang. AC02: Thông báo khẩn mức CRITICAL giữ cố định với viền đỏ nổi bật cho tới khi người dùng xử lý. AC03: Khi thu nhỏ hoặc chuyển sang tab trình duyệt khác, thông báo đẩy ra khay thông báo của máy tính (macOS/Windows) và bấm vào tự mở lại đúng trang. AC04: Trên điện thoại: thanh thông báo trượt dưới đỉnh màn hình kèm phản hồi rung nhẹ và vẫn hiện ngay khi đang mở ứng dụng. | 5 | Đoàn Kinh Quốc |
| `PB-29.3` | Tính năng | Là người dùng cuối, tôi muốn tự chọn bật hoặc tắt các kênh nhận thông báo cho từng nhóm tin mà tôi quan tâm, để chỉ nhận đúng những thông báo cần thiết. | AC01: Tại trang Thông báo của cả 3 cổng Web và Mobile đều có bảng tuỳ chỉnh bật/tắt theo từng nhóm tin. AC02: Các nhóm đã bị quản trị viên khóa an toàn bay hiển thị trạng thái bắt buộc và không thể tự tắt. AC03: Lựa chọn của người dùng được lưu lại và áp dụng ngay cho các thông báo tiếp theo. AC04: Tùy chọn nhận thông báo của người dùng được lưu đồng bộ giữa phiên đăng nhập trên máy tính và điện thoại. | 3 | Nguyễn Xuân Phát |
| `PB-29.4` | Tính năng | Là người vận hành hệ thống, tôi muốn mọi biến cố quan trọng ở Không phận, Bảo trì, Kho lưu trữ cũng như SAR, Nhiệm vụ, Sàn, Thanh toán và Hỗ trợ đều tự động phát thông báo tới đúng người phụ trách, để xử lý sự cố kịp thời. | AC01: Khi có thay đổi vùng cấm bay hoặc giấy phép bay, hệ thống tự động phát cảnh báo thuộc nhóm Không phận. AC02: Khi có lệnh bảo trì mới hoặc cảnh báo kho Google Drive gần đầy, quản trị viên nhận được thông báo tương ứng. AC03: Toàn bộ 9/9 nhóm thông báo đều kết nối với dữ liệu vận hành thật. AC04: Không phát thông báo lặp dồn dập khi cùng một sự kiện phát sinh liên tiếp trong thời gian ngắn. | 3 | Nguyễn Xuân Phát |
| `PB-29.5` | Tính năng | Là người dùng nhạy cảm với âm thanh hoặc hiệu ứng chuyển động mạnh, tôi muốn hệ thống tự động tắt bớt chuyển động và âm báo khi thiết bị bật chế độ giảm chuyển động, để sử dụng dễ chịu hơn. | AC01: Tự động tôn trọng thiết lập giảm chuyển động của hệ điều hành trên máy tính. AC02: Rê chuột vào thẻ thông báo nổi sẽ tạm dừng tự đóng để người dùng đọc hết nội dung. AC03: Có thể bấm đóng nhanh từng thẻ thông báo bất cứ lúc nào. AC04: Các thẻ thông báo nổi xếp gọn theo thứ tự thời gian, tối đa 4 thẻ cùng lúc để không che màn hình. | 2 | Đoàn Kinh Quốc |
| `PB-30.1` | Tính năng | Là khách truy cập hoặc khách hàng, tôi muốn mở khung chat trực tuyến để trao đổi trực tiếp với quản trị viên (hoặc bấm chuyển nhanh sang Zalo/Hotline), để được tư vấn ngay lập tức. | AC01: Nếu đã đăng nhập, khung bắt đầu chat tự động điền sẵn họ tên, liên hệ và tên đơn vị giúp tiết kiệm thời gian. AC02: Khi có tin nhắn mới từ quản trị viên mà khung chat đang đóng, nút nổi hiện rõ số tin chưa đọc. AC03: Nút chat Hỗ trợ và nút Trợ lý AI bố trí gọn gàng, không che khuất hay chồng lấn nhau. AC04: Khách truy cập chưa đăng nhập vẫn có thể nhắn tin tư vấn ngay sau khi để lại tên và thông tin liên hệ. | 3 | Đoàn Kinh Quốc |
| `PB-30.2` | Tính năng | Là nhân viên trực hỗ trợ trên cổng Quản trị, Điều hành hoặc điện thoại, tôi muốn quản lý hộp thư khách hàng, thấy chỉ báo khách đang gõ tin và dùng mẫu câu trả lời nhanh 1 chạm, để phản hồi khách nhanh và chuyên nghiệp. | AC01: Hộp thư ưu tiên đưa các hội thoại có tin nhắn mới chưa đọc lên đầu danh sách. AC02: Bấm chọn mẫu câu trả lời nhanh tự động chèn đúng tên khách hàng và cho phép gửi ngay 1 chạm. AC03: Hiển thị trực tiếp trạng thái 'đang nhập tin nhắn...' khi khách hoặc nhân viên đang gõ. AC04: Quản trị viên dễ dàng phân loại trạng thái hội thoại (Đang mở, Chờ khách, Đã xử lý) để không sót khách. | 3 | Đoàn Kinh Quốc |
| `PB-30.3` | Tính năng | Là người gửi tin nhắn hỗ trợ (khách hàng hoặc nhân viên trực), tôi muốn bấm gửi là thấy tin hiện ngay ở trạng thái 'Đang gửi' để gõ tiếp nhiều câu liên tục, và bấm 'Thử lại' ngay tại tin nhắn nếu bị rớt mạng. | AC01: Ngay khi bấm Gửi, tin nhắn xuất hiện tức thì trong cuộc trò chuyện ở trạng thái 'Đang gửi' (làm mờ nhẹ) và xóa trống ô nhập để gõ tiếp ngay. AC02: Nhiều tin nhắn gõ liên tiếp được gửi đi đúng theo thứ tự người dùng đã gõ. AC03: Nếu bị mất mạng hoặc lỗi gửi, tin nhắn giữ nguyên tại chỗ kèm nút 'Không gửi được · Thử lại' để gửi lại chỉ với 1 lần chạm mà không cần gõ lại. AC04: Khi bấm gửi nhiều câu liên tiếp, thứ tự tin nhắn được giữ nguyên đúng trình tự người dùng đã gõ. | 5 | Đoàn Kinh Quốc |
| `PB-30.4` | Tính năng | Là người gửi tin nhắn hỗ trợ (trên cả Web và Mobile), tôi muốn thấy rõ tin nhắn của mình chuyển qua từng bước 'Đã gửi' -> 'Đã nhận' -> 'Đã xem' kèm tên người đọc và thời gian, để biết chắc đối phương đã nhận và đọc tin. | AC01: Tin đã lưu thành công hiện nhãn 'Đã gửi' dưới tin nhắn đi mới nhất để giữ khung chat gọn gàng. AC02: Khi đối phương đang trực tuyến hoặc thiết bị đã nhận tin, trạng thái tự động chuyển sang 'Đã nhận' (hai dấu tích). AC03: Ngay khi đối phương mở cuộc trò chuyện xem tin, trạng thái tự động cập nhật sang 'Đã xem' kèm huy hiệu chữ viết tắt tên người đọc. AC04: Bấm hoặc rê chuột vào nhãn 'Đã xem' hiện rõ chi tiết 'Đã xem bởi <Tên người đọc> · <Giờ đọc>'. | 5 | Lương Gia Khánh |
| `PB-30.5` | Tính năng | Là người dùng trò chuyện với Trợ lý AI (Web và Mobile), tôi muốn tin nhắn gửi cho AI cũng hiển thị 'Đang gửi', 'AI · Đã xem' khi nhận câu trả lời và nút 'Không gửi được · Thử lại' nếu bị lỗi kết nối, để trải nghiệm nhắn tin đồng nhất toàn hệ thống. | AC01: Tin nhắn người dùng gửi đi hiện 'Đang gửi' trong lúc chờ Trợ lý AI xử lý. AC02: Khi Trợ lý AI trả lời thành công, tin nhắn đi gần nhất hiển thị huy hiệu 'AI · Đã xem'. AC03: Nếu kết nối tới AI bị gián đoạn, tin nhắn giữ nguyên tại chỗ với nút 'Không gửi được · Thử lại' 1 chạm. AC04: Nhấn nút Thử lại trên câu hỏi gửi lỗi sẽ gửi lại đúng nội dung đó mà không cần người dùng gõ lại. | 3 | Lương Gia Khánh |
| `PB-30.6` | Tính năng | Là nhân viên điều hành và quản trị viên đang làm việc ở bất kỳ trang nào, tôi muốn mở khung trả lời nhanh ở góc màn hình và vẫn thấy đủ trạng thái Đang gửi, Thử lại, Đã gửi, Đã nhận, Đã xem, để hỗ trợ khách mà không cần rời trang đang làm. | AC01: Khung hỗ trợ nhanh ở cả cổng Quản trị và cổng Điều hành đều cho phép gõ liên tiếp nhiều tin không bị khóa ô nhập. AC02: Trạng thái Đã nhận và Đã xem cập nhật trực tiếp ngay khi khách hàng mở xem tin nhắn. AC03: Tin gửi lỗi hiển thị nút Thử lại ngay dưới bong bóng tin nhắn đó. AC04: Đóng khung trả lời nhanh không làm mất nội dung đang soạn dở khi mở lại trong cùng phiên làm việc. | 2 | Đoàn Kinh Quốc |
| `PB-31.1` | Tìm hiểu kiến thức | Làm rõ phân loại 9 nhóm thông báo của toàn hệ thống, cơ chế khóa an toàn bay không cho tắt nhầm và quy tắc hiển thị thông báo nổi tránh làm phiền người dùng. | AC01: Chốt danh sách 9 nhóm thông báo bao phủ toàn bộ phân hệ đang hoạt động. AC02: Xác định 2 nhóm bắt buộc (SAR, Không phận) và ngưỡng giãn cách lặp mặc định cho từng nhóm. AC03: Thống nhất 3 lớp hiển thị (trong trang, khay hệ điều hành máy tính và banner điện thoại). | 2 | Đoàn Kinh Quốc |
| `PB-31.2` | Tìm hiểu kiến thức | Làm rõ quy tắc hiển thị 5 trạng thái tin nhắn theo phong cách Chat-TTA/Zalo và thời điểm chuyển từ Đã gửi sang Đã nhận và Đã xem giữa hai phía. | AC01: Chốt quy tắc hiển thị gọn: tin đang gửi/lỗi luôn hiện nhãn, còn Đã gửi/Đã nhận/Đã xem chỉ hiện dưới tin đi mới nhất. AC02: Xác định rõ sự khác biệt giữa Đã nhận (thiết bị đối phương đang mở kết nối) và Đã xem (đối phương đã mở khung hội thoại đọc). AC03: Thống nhất cách hiển thị tên người đọc và giờ đọc trên cả Web và Mobile. | 2 | Đoàn Kinh Quốc |
| `PB-32.1` | Việc kỹ thuật | Sắp xếp lại vị trí các phân hệ Storage Pool, Training, Notification Policy, Marketplace và Auth đúng sơ đồ kiến trúc trên cả Backend, 3 cổng Web và Mobile. | AC01: Tách sạch cấu trúc thư mục theo đúng phân hệ trên toàn bộ 5 ứng dụng trong kho mã nguồn. AC02: Cập nhật tài liệu kiến trúc và khóa chặt quy tắc kiểm tra thư mục trong bộ kiểm thử tự động. AC03: Đảm bảo 100% bài kiểm thử kiến trúc, kiểu dữ liệu và lint trên cả 5 mục tiêu đều xanh. | 3 | Lương Gia Khánh |
| `PB-32.2` | Việc kỹ thuật | Kiểm toán, thu hồi 23 GB dung lượng rác trên máy chủ VPS Production, thiết lập sao lưu tự động trước mỗi lần nâng cấp V56–V58 và giới hạn bộ nhớ đệm build. | AC01: Giải phóng an toàn 23 GB rác giúp dung lượng ổ đĩa VPS giảm từ 85% xuống 37–42% (trống 28–30 GB) không gián đoạn dịch vụ. AC02: Tự động sao lưu kiểm tra toàn vẹn cơ sở dữ liệu trước khi chạy nâng cấp V56, V57 và V58. AC03: Bổ sung bước tự động dọn bộ nhớ đệm vào kịch bản triển khai để tránh đầy ổ đĩa tái diễn. | 3 | Nguyễn Xuân Phát |
| `PB-32.3` | Việc kỹ thuật | Đồng bộ mã nguồn trên 9 nhánh GitHub (main + 8 nhánh chuyên biệt) và tổ chức lại toàn bộ Google Drive uav_platform_pass theo chuẩn khoa học Đảm bảo chất lượng phần mềm. | AC01: Đồng bộ chính xác mã nguồn mới nhất tới toàn bộ 8 nhánh chuyên biệt trên GitHub. AC02: Thiết lập Master Menu, Product Backlog 5-Sheet chuẩn User Story người dùng, Nhật ký Trở ngại/Deploy VPS, Unified Log 4 cột và bộ biên bản M01–M04. AC03: Lưu trữ an toàn 100% hồ sơ lịch sử trong thư mục Archive và kết nối đồng bộ bằng Shortcut. | 3 | Nguyễn Xuân Phát |
| `PB-32.4` | Việc kỹ thuật | Bổ sung bộ kiểm thử tự động toàn diện cho Quản trị 9 nhóm thông báo (V57) và Trạng thái 5 bước tin nhắn Chat-TTA (V58) trên Backend, 3 cổng Web và Mobile. | AC01: Backend kiểm thử đầy đủ chính sách 9 nhóm thông báo, chống trùng lặp và đóng dấu Đã nhận/Đã xem. AC02: 3 cổng Web kiểm thử hàng đợi gửi tin liên tiếp, khử trùng lặp bong bóng và khóa ranh giới cổng. AC03: Mobile đạt 100% bài kiểm thử trạng thái tin nhắn và cảnh báo trực tiếp. | 3 | Lương Gia Khánh |
| `PB-32.5` | Việc kỹ thuật | Rà soát độ gọn tệp giao diện dưới ngưỡng 300 dòng (Web) / 360 dòng (Mobile) và xử lý triệt để toàn bộ cảnh báo ESLint/TypeScript trước khi phát hành chính thức. | AC01: Tách nhỏ các thành phần chat và hỗ trợ vượt quá 300 dòng xuống ngưỡng chuẩn. AC02: Đạt 0 lỗi kiểm tra cú pháp và kiểu dữ liệu trên cả 3 cổng Web và 233 tệp Mobile. AC03: Xác nhận bộ kiểm tra kiến trúc tổng thể chạy xanh 100% trước khi đẩy lên máy chủ. | 2 | Lương Gia Khánh |

## 7.6 Danh mục Product Backlog — Sprint 5 (24 PBIs)

| Mã PBI | Loại | User Story / Nội dung nghiệp vụ | Tiêu chí chấp nhận (Acceptance Criteria) | SP | Phụ trách chính |
|---|---|---|---|---:|---|
| `PB-33.1` | Tính năng | Là khách hàng có khu đất hoặc công trình cần theo dõi dài hạn, tôi muốn tạo và quản lý danh sách dự án kèm khu vực trên bản đồ, để gom toàn bộ lịch bay và đơn hàng vào từng dự án rõ ràng. | AC01: Khách hàng tạo mới, chỉnh sửa tên, tỉnh thành và vẽ vùng khu đất trên bản đồ cho từng dự án. AC02: Trang danh sách dự án hiển thị ngay số lượng gói định kỳ và số đơn hàng đang gắn với từng dự án. AC03: Mở chi tiết dự án xem đầy đủ các gói đã đăng ký và lịch sử các chuyến bay liên quan. AC04: Dữ liệu dự án đồng bộ tức thì giữa website khách hàng và ứng dụng di động. | 5 | Đoàn Kinh Quốc |
| `PB-33.2` | Tính năng | Là khách hàng, tôi muốn đăng ký gói dịch vụ bay một lần hoặc định kỳ cho dự án theo hướng dẫn 3 bước ngắn gọn, để hệ thống tự sinh đơn bay đúng lịch mà không phải đặt lại nhiều lần. | AC01: Chọn dịch vụ, khoanh vùng bay trên bản đồ và chọn tần suất bay (một lần, hằng tuần, hằng tháng) trong 3 bước rõ ràng. AC02: Hiển thị rõ mức giá ước tính và tổng tiền tham khảo trước khi bấm xác nhận đăng ký. AC03: Khách hàng có thể tạm dừng, dời lịch hoặc hủy gói định kỳ đang chạy một cách chủ động. AC04: Ngay khi đăng ký thành công, đơn hàng đầu tiên tự động xuất hiện trong danh sách đơn của khách và hàng đợi điều phối. | 5 | Nguyễn Xuân Phát |
| `PB-33.3` | Tính năng | Là khách truy cập và khách hàng, tôi muốn trang chủ và sàn dịch vụ hiển thị gọn gàng theo 6 khối trực quan (tìm kiếm, 6 danh mục, dịch vụ nổi bật, quy trình 4 bước, mô phỏng bay), để tìm đúng dịch vụ bay chỉ trong vài giây. | AC01: Trang chủ gọn gàng, dễ quét nhanh trên cả màn hình máy tính lẫn điện thoại mà không bị tràn ngang. AC02: 6 nhóm danh mục dịch vụ (Khảo sát, Dữ liệu, Quay chụp, Thuê UAV, Thuê kèm bay, Thuê thiết bị) đồng nhất giữa website và điện thoại. AC03: Mỗi thẻ dịch vụ hiển thị ảnh bìa sạch, tỉnh thành, thời gian bàn giao, mức giá tham khảo và đánh giá rõ ràng. AC04: Không hiển thị tên nội bộ của đội bay đối tác ở phía khách hàng để giữ trải nghiệm điều phối thống nhất qua nền tảng. | 5 | Đoàn Kinh Quốc |
| `PB-33.4` | Tính năng | Là khách hàng, tôi muốn xem thanh 5 trạng thái đơn hàng (Chờ xác nhận, Chờ bay, Đang bay, Bàn giao, Đánh giá) kèm số đếm trực tiếp và hủy đơn trước giờ bay nếu đổi kế hoạch, để nắm rõ tiến độ mọi đơn dịch vụ. | AC01: Thanh 5 trạng thái hiển thị đồng nhất trên màn hình tổng quan web và màn hình chính điện thoại. AC02: Khi đơn đổi trạng thái, số đếm trên từng mục và thông báo trực tiếp cập nhật tức thì không cần tải lại. AC03: Cho phép khách hàng mở xem bản đồ hành trình bay mô phỏng trực tiếp khi đơn đang thực hiện. AC04: Cho phép khách hàng hủy đơn hợp lệ trước thời điểm bay và nhận xác nhận trạng thái ngay. | 3 | Đoàn Kinh Quốc |
| `PB-34.1` | Tính năng | Là quản trị viên điều phối, tôi muốn xem hàng đợi các đơn mới kèm danh sách đội bay phù hợp đã chấm điểm xếp hạng và bấm giao đơn thủ công hoặc tự động, để phân bổ công việc công bằng và nhanh nhất. | AC01: Mỗi đơn chờ điều phối hiển thị danh sách đội bay ứng viên xếp hạng theo khoảng cách, số UAV rảnh và điểm uy tín. AC02: Quản trị viên chọn giao tay cho một đội bay cụ thể hoặc bấm tự động chọn đội bay phù hợp nhất. AC03: Ngay sau khi giao đơn, đơn biến mất khỏi hàng đợi chờ và xuất hiện ngay tại màn hình của đội bay được giao. AC04: Mọi lượt điều phối đều lưu lịch sử thời gian và ghi chú rõ ràng. | 5 | Nguyễn Xuân Phát |
| `PB-34.2` | Tính năng | Là quản trị viên nền tảng, tôi muốn theo dõi toàn bộ bảng thống kê doanh thu minh hoạ, đơn hàng 2 phía, duyệt hồ sơ đối tác, duyệt tin dịch vụ và duyệt giải ngân trên các trang chuyên biệt, để giám sát sức khỏe toàn sàn. | AC01: Trang thống kê hiển thị rõ tổng số đơn, phân bổ theo trạng thái, số đội bay hoạt động và số dịch vụ đang mở bán. AC02: Các màn duyệt đối tác và duyệt dịch vụ có khung xem chi tiết hồ sơ và giấy tờ trực tiếp ngay bên cạnh danh sách. AC03: Trang giám sát đơn 2 phía cho phép lọc theo đối tác, trạng thái và hỗ trợ hủy đơn trước giờ bay khi cần. AC04: Nhãn minh hoạ chỉ hiển thị gọn 1 lần cạnh số tiền và 1 dòng chú thích cuối trang, không gắn lặp vào tên người dùng hay dịch vụ. | 3 | Đoàn Kinh Quốc |
| `PB-34.3` | Tính năng | Là quản trị viên mở nhiều màn hình làm việc cùng lúc, tôi muốn thanh tab chỉ hiển thị gọn tối đa 6 trang đang mở (các trang dư gom vào menu phụ) và trang mở ra ngay không bị chặn chờ lâu, để thao tác mượt mà hơn. | AC01: Thanh tab hiển thị tối đa 6 trang với nhãn ngắn dễ đọc, không bị cắt chữ cụt lủn; các tab dư gom vào nút mở rộng. AC02: Khi mở trực tiếp các trang quản trị, khung trang hiện ra ngay thay vì màn hình chờ chặn toàn trang. AC03: Nút Trợ lý AI và Hỗ trợ trực tuyến gộp thành một nút nổi gọn gàng và chừa khoảng trống không che số liệu doanh thu. AC04: Không hiển thị các cụm từ viết tắt kỹ thuật khó hiểu hay chữ nước ngoài trang trí ngoài ngôn ngữ đang chọn. | 3 | Đoàn Kinh Quốc |
| `PB-35.1` | Tính năng | Là chủ đội bay đối tác, tôi muốn hoàn tất đăng ký đối tác theo 3 bước, quản lý đội UAV cùng danh sách kỹ sư điều khiển và đăng tin dịch vụ theo mẫu sẵn, để nhanh chóng đủ điều kiện nhận đơn trên sàn. | AC01: Biểu mẫu đăng ký đối tác chia 3 bước rõ ràng, kiểm tra đủ giấy tờ cần thiết trước khi gửi duyệt. AC02: Quản lý được trạng thái từng UAV (Sẵn sàng, Đang bay, Bảo trì) và từng kỹ sư điều khiển của đội mình. AC03: Đăng tin dịch vụ nhanh từ mẫu chuẩn với ảnh bìa sạch và đơn vị giá rõ ràng. AC04: Xem được tổng quan doanh thu minh hoạ và thông tin tài khoản nhận thanh toán trên ví đối tác. | 5 | Đoàn Kinh Quốc |
| `PB-35.2` | Tính năng | Là chủ đội bay hoặc kỹ sư điều hành, tôi muốn nhận đơn được giao, chọn UAV và kỹ sư phụ trách không bị trùng lịch, chạy chuyến bay mô phỏng gắn đơn và tải tệp kết quả bàn giao ngay trên trang đơn hàng, để hoàn tất đơn nhanh gọn. | AC01: Màn hình đơn được giao chia 4 nhóm rõ ràng (Chờ nhận, Chờ bay, Đang bay, Đã bàn giao) kèm số đếm chính xác. AC02: Nếu chọn UAV hoặc kỹ sư đang bận ở khung giờ trùng, hệ thống tự chặn và thông báo lý do rõ ràng bằng ngôn ngữ đang dùng. AC03: Ô chọn UAV hiển thị gọn mã thiết bị trên 1 dòng và tên dòng máy ở dòng dưới dễ phân biệt. AC04: Cho phép mở bay mô phỏng gắn trực tiếp với đơn hàng và tải tệp kết quả bàn giao ngay trên thẻ đơn. | 5 | Đoàn Kinh Quốc |
| `PB-36.1` | Tính năng | Là khách truy cập mở ứng dụng điện thoại lần đầu, tôi muốn xem trước sàn dịch vụ, giá tham khảo và tìm kiếm dịch vụ ngay mà chưa cần đăng nhập, để trải nghiệm nhanh trước khi tạo tài khoản. | AC01: Mở ứng dụng lần đầu vào thẳng màn hình trang chủ có tìm kiếm, 6 danh mục và lưới dịch vụ 2 cột từ dữ liệu thật. AC02: Bấm vào bất kỳ gói dịch vụ nào xem được chi tiết đầy đủ trước khi chọn đăng nhập để đặt. AC03: Khi đang ở chế độ ngoại tuyến, ứng dụng hiển thị dữ liệu đã lưu gần nhất kèm thông báo trạng thái kết nối rõ ràng. AC04: Hỗ trợ đầy đủ nhãn đọc màn hình cho người dùng dùng tính năng trợ năng trên điện thoại. | 3 | Lương Gia Khánh |
| `PB-36.2` | Tính năng | Là khách hàng dùng ứng dụng điện thoại, tôi muốn quản lý dự án, đăng ký gói định kỳ và theo dõi thanh 5 trạng thái đơn hàng cập nhật trực tiếp ngay khi đội bay xác nhận, để chủ động mọi nơi. | AC01: Tab Dự án hiển thị chính xác số gói định kỳ và số đơn hàng khớp hoàn toàn với website. AC02: Ngay khi đội bay nhận đơn, biểu ngữ thông báo trượt xuống ở đầu màn hình và số đếm 'Chờ bay' tăng tức thì. AC03: Khách hàng có thể tạo dự án mới, chỉnh sửa dự án và mở theo dõi đơn hàng mượt mà trên màn hình nhỏ. AC04: Chuyển đổi ngôn ngữ Tiếng Việt, Tiếng Anh, Tiếng Nhật hoạt động đồng đều trên mọi màn hình. | 3 | Lương Gia Khánh |
| `PB-37.1` | Tính năng | Là khách hàng và quản trị viên, tôi muốn hệ thống gửi mã xác thực và biên lai hóa đơn tự động qua email ổn định, đồng thời cho quản trị viên theo dõi cấu hình gửi thư ngay trên giao diện, để không bị gián đoạn xác thực. | AC01: Khi hóa đơn được thanh toán hoặc yêu cầu mã xác thực, hệ thống xếp hàng gửi email nền không làm chậm thao tác người dùng. AC02: Quản trị viên xem và chỉnh sửa cấu hình máy chủ gửi thư cùng trạng thái mã xác thực ngay trên cổng quản trị. AC03: Nếu máy chủ thư tạm thời gặp sự cố, luồng nghiệp vụ chính vẫn hoàn tất an toàn và ghi nhận trạng thái để gửi lại. AC04: Không bao giờ hiển thị mật khẩu máy chủ thư ra giao diện quản trị. | 3 | Đoàn Kinh Quốc |
| `PB-37.2` | Tính năng | Là quản trị viên và người dùng 3 ngôn ngữ (Việt, Anh, Nhật), tôi muốn mọi trang giới thiệu công khai, câu hỏi thường gặp, nhật ký hoạt động và nhãn thông báo đều hiển thị trọn vẹn đúng ngôn ngữ đã chọn, để không bị lẫn ngôn ngữ. | AC01: 4 trang công khai (Giới thiệu, Câu hỏi thường gặp, Quy trình làm việc, Mô phỏng bay) chuyển đổi đầy đủ cả 3 ngôn ngữ Việt, Anh, Nhật. AC02: Quản trị viên có màn hình quản lý bản dịch theo từng nhóm nội dung ngay trên cổng quản trị. AC03: Nhật ký hoạt động sàn và danh mục dịch vụ không còn sót từ tiếng Việt khi chuyển sang tiếng Anh hoặc tiếng Nhật. AC04: Không còn ký tự ngoại ngữ trang trí lẫn vào bản tiếng Việt hoặc tiếng Anh. | 3 | Đoàn Kinh Quốc |
| `PB-37.3` | Tính năng | Là khách hàng đặt dịch vụ và đội bay thực thi, tôi muốn hệ thống bảo vệ nghiêm ngặt dữ liệu đơn hàng của từng bên và ẩn thông tin nội bộ đối tác trên biên bản phía khách hàng, để đảm bảo bảo mật kinh doanh. | AC01: Người dùng không thể xem hoặc thao tác trên đơn hàng, dự án hay biên bản thuộc tài khoản khác. AC02: Phi công chỉ thấy và thao tác đúng các đơn hàng được phân công cho mình. AC03: Trang chi tiết đơn hàng, dòng thời gian và biên bản nghiệm thu phía khách hàng chỉ hiển thị danh hiệu đối tác đã xác minh, không lộ tên nội bộ đội bay. AC04: Chứng thực quyền sở hữu đơn hàng được kiểm tra trước khi xử lý bất kỳ dữ liệu gửi lên nào. | 2 | Nguyễn Xuân Phát |
| `PB-37.4` | Tính năng | Là người xem demo hoặc khách hàng trải nghiệm hệ thống, tôi muốn tên dịch vụ, tên thiết bị, tên kỹ sư và hình ảnh minh họa trên sàn đều sạch sẽ, tự nhiên và không lẫn từ kỹ thuật hay logo lạ, để giao diện chuyên nghiệp. | AC01: Tên dịch vụ, tên UAV, tên kỹ sư và tên dự án hiển thị tự nhiên, không bị dính đuôi '(minh hoạ)' ngay trong tên. AC02: Toàn bộ ảnh bìa dịch vụ dùng ảnh sạch không có logo đơn vị bên thứ ba. AC03: Tắt mặc định mục đấu thầu/báo giá phức tạp ngoài phạm vi đồ án để menu gọn gàng, dễ dùng. AC04: Các khoản tiền demo hiển thị rõ 1 nhãn nhỏ 'minh hoạ' ngay cạnh giá trị tiền. | 2 | Đoàn Kinh Quốc |
| `PB-37.5` | Tính năng | Là người dùng mở website trên màn hình điện thoại nhỏ (390px), tôi muốn thông báo nổi, bảng biểu, thẻ số liệu và nút nổi hiển thị trọn vẹn trong màn hình không bị tràn mép hay cắt mất chữ, để thao tác thoải mái. | AC01: Thông báo nổi và popup căn gọn trong chiều rộng màn hình 390px, không gây thanh cuộn ngang. AC02: Nhãn của các thẻ số liệu, tab điều hướng và thanh thời tiết tự xuống dòng gọn gàng thay vì bị cắt cụt. AC03: Biểu tượng số đếm trên chuông thông báo và thanh đơn hàng hiển thị cân đối không bị tràn khung. AC04: Hộp thoại xác nhận luôn nổi trên lớp trên cùng, không bị thanh điều hướng che khuất. | 2 | Đoàn Kinh Quốc |
| `PB-37.6` | Tính năng | Là người dùng trên cả 3 cổng website (Khách hàng, Điều hành, Quản trị), tôi muốn nút Trợ lý AI và Hỗ trợ trực tuyến gộp thành một nút nổi duy nhất ở góc màn hình, để giao diện thoáng và không bị che nút thao tác. | AC01: Cả 3 cổng website chỉ hiển thị một nút nổi hợp nhất mở nhanh Trợ lý AI hoặc Hỗ trợ trực tuyến. AC02: Bố cục trang có khoảng đệm an toàn ở cạnh phải và đáy trang để nút nổi không đè lên bảng số liệu. AC03: Có thể đóng mở mượt mà khung trợ lý hoặc hỗ trợ ngay tại trang đang xem. | 2 | Đoàn Kinh Quốc |
| `PB-37.7` | Tính năng | Là khách hàng nhận kết quả chuyến bay, tôi muốn xem chứng nhận nghiệm thu và tải tệp bàn giao trực tiếp trên trang chi tiết đơn hàng với thông tin gọn gàng, ẩn danh nội bộ đối tác, để lưu hồ sơ dự án. | AC01: Trang chi tiết đơn hàng hiển thị rõ biên bản nghiệm thu và danh sách tệp bàn giao khi đội bay hoàn tất. AC02: Thông tin đội bay trên biên bản phía khách hàng được chuẩn hóa theo thương hiệu điều phối UAV PAS. AC03: Khách hàng tải trực tiếp tệp bàn giao về máy mà không gặp lỗi quyền truy cập. | 2 | Đoàn Kinh Quốc |
| `PB-38.1` | Tìm hiểu kiến thức | Làm rõ mô hình sàn trung gian ẩn danh đội bay phía khách hàng, quy tắc chấm điểm xếp hạng ứng viên điều phối và ranh giới hiển thị giá minh hoạ trên đồ án. | AC01: Thống nhất 100% quy tắc ẩn tên đội bay nội bộ trên mọi API công khai và trang khách hàng. AC02: Chốt công thức chấm điểm xếp hạng đội bay theo khoảng cách, UAV sẵn sàng và đánh giá. AC03: Thống nhất chuẩn hiển thị nhãn minh hoạ: không gắn vào tên thực thể, chỉ đặt cạnh số tiền và cuối trang. | 2 | Nguyễn Xuân Phát |
| `PB-38.2` | Tìm hiểu kiến thức | Đánh giá toàn diện bộ sưu tập Postman kiểm thử API (bao gồm bản vá từ thành viên nhóm) và xây dựng khung tiêu chí chấm điểm định lượng cho từng phân hệ và luồng thao tác. | AC01: Đối chiếu bản vá postman.json trên nhánh database (346 request) với bộ chuẩn trên main (196 request). AC02: Xây dựng bộ tiêu chí chấm điểm thang 100 cho 9 phân hệ và 5 luồng thao tác liên nền tảng Web–Mobile. AC03: Tổng hợp danh sách cải tiến ưu tiên có bằng chứng thực đo để làm cơ sở nâng cấp tiếp theo. | 2 | Lương Gia Khánh |
| `PB-39.1` | Việc kỹ thuật | Triển khai chuỗi 9 phiên bản nâng cấp cơ sở dữ liệu Flyway (V59 → V67) cho Dự án, Gói định kỳ, Điều phối, Mail OTP, Chỉ mục đơn hàng và làm sạch dữ liệu demo kèm kiểm thử PostgreSQL thật. | AC01: Toàn bộ chuỗi V1 → V67 chạy thành công idempotent trên cả DB trắng và nâng cấp từ DB đang chạy Production. AC02: 1.368 bài kiểm thử Backend + 14/14 kiểm thử nâng cấp PostgreSQL thật đều đạt xanh 100%. AC03: Cập nhật đồng bộ đặc tả OpenAPI và bộ Postman Collection kèm luồng E2E đặt hàng. | 5 | Lương Gia Khánh |
| `PB-39.2` | Việc kỹ thuật | Xóa 19 tệp giao diện chết (~5.000 dòng), 19 ảnh nhị phân mồ côi (~5 MB), đồng bộ 80 tệp dùng chung sang Mobile (sync:shared) và chạy xanh 390/390 bài kiểm thử trên 4 ứng dụng client. | AC01: Xóa sạch 19 tệp mã chết và 19 tệp ảnh không còn tham chiếu giúp nhẹ repo và Docker image. AC02: Đồng bộ 80/80 tệp dùng chung từ Web sang Mobile đạt 0 sai lệch. AC03: Chạy xanh toàn bộ cổng kiểm thử tự động: Customer 93, Operations 70, Admin 171, Mobile 56 (tổng 390/390 Pass). | 3 | Lương Gia Khánh |
| `PB-39.3` | Việc kỹ thuật | Chạy kiểm định tự động 546 request Postman (348 bản vá nhánh database + 198 bản chuẩn main) và vận hành kiểm chứng 0-mock đồng thời trên 3 cổng Web + iPhone 17 Pro Simulator. | AC01: Xác nhận 0 lỗi HTTP 500 trên toàn bộ 546 request API (độ trễ trung bình 11,9–21,2 ms); bản main đạt 367/367 assertions Pass. AC02: Chạy thật vòng đời đơn MSN-2026-000001 và xác nhận đồng bộ 100% số liệu trên PostgreSQL, Admin, Operations, Customer Web và iOS Simulator. AC03: Lưu trọn bộ ảnh chụp bằng chứng thật trên Web và iPhone 17 Pro Simulator. | 3 | Lương Gia Khánh |
| `PB-39.4` | Việc kỹ thuật | Sao lưu CSDL Production VPS, thu hồi bộ nhớ đệm Docker, triển khai nâng cấp V59–V67 lên https://uav.all1.vn, gắn tag v0.7.0 và cập nhật bộ tài liệu SQA Google Drive chuẩn nền trắng Times New Roman. | AC01: Sao lưu PostgreSQL kiểm tra giải nén gzip -t hợp lệ trước khi chạy migration V59–V67 trên Production. AC02: Triển khai thành công Flyway V67, kiểm chứng 5/5 container hoạt động, ổ đĩa thông thoáng < 50% và HTTPS 200. AC03: Gắn tag v0.7.0, đồng bộ các nhánh GitHub và cập nhật toàn bộ hồ sơ SQA Sprint 1–5 trên Google Drive. | 3 | Nguyễn Xuân Phát |

# CHƯƠNG 8. MÔ HÌNH DỮ LIỆU NGHIỆP VỤ (81 BẢNG FLYWAY V1–V73) VÀ TỪ ĐIỂN TRƯỜNG

## 8.1 Tổng quan kiến trúc dữ liệu nghiệp vụ

Cơ sở dữ liệu quan hệ PostgreSQL 16 của UAV PAS Platform được quản lý chặt chẽ qua **73 kịch bản nâng cấp tuần tự (`V1` đến `V73`)**, hình thành **81 bảng dữ liệu duy nhất** không dư thừa. Để bảo đảm trực quan và dễ tra cứu trong tài liệu BA, toàn bộ 81 bảng được phân tách thành **4 cụm thực thể nghiệp vụ (Business ERD)** tương ứng với 4 sơ đồ chuẩn `H22` đến `H25`.

### 8.1.1 Cụm 1 — Danh tính, Phân quyền RBAC, Bảo mật 2FA và Kiểm toán

![H22. Business ERD Cụm 1 — Danh tính, Phân quyền RBAC, Bảo mật 2FA & Kiểm toán](figures_v4/H22_erd_identity_rbac.png)

### 8.1.2 Cụm 2 — Đội bay UAV, Trạm căn cứ, Kho thiết bị, Bảo trì và Nhiệm vụ 1P

![H23. Business ERD Cụm 2 — Đội bay UAV, Trạm, Kho thiết bị, Bảo trì & Nhiệm vụ 1P](figures_v4/H23_erd_fleet_missions.png)

### 8.1.3 Cụm 3 — Sàn Giao dịch 3P, Báo giá RFQ, Ví Ký quỹ, Thanh toán và Hóa đơn

![H24. Business ERD Cụm 3 — Sàn Giao dịch 3P, Báo giá RFQ, Ví Ký quỹ, Thanh toán & Hóa đơn](figures_v4/H24_erd_marketplace_billing.png)

### 8.1.4 Cụm 4 — Không phận, Thời tiết, Cứu hộ SAR, Học viện, Drive Pool, Thông báo và Chat/AI

![H25. Business ERD Cụm 4 — Không phận, Thời tiết, SAR, Học viện, Drive Pool, Thông báo & Chat/AI](figures_v4/H25_erd_airspace_ops_support.png)

## 8.2 Danh mục đầy đủ 81 bảng cơ sở dữ liệu (Flyway `V1–V73`)

| STT | Tên bảng (Table) | Mốc Flyway | Cụm dữ liệu | Khóa ngoại liên kết (FK) | Vai trò nghiệp vụ |
|---:|---|---|---|---|---|
| 1 | `ai_detections` | `V4` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `ai_tasks`, `missions` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 2 | `ai_router_settings` | `V20` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 3 | `ai_tasks` | `V4` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `media_assets`, `missions` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 4 | `airspace_zones` | `V42` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 5 | `assistant_attachments` | `V23` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `assistant_messages` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 6 | `assistant_conversations` | `V22` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `users` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 7 | `assistant_messages` | `V22` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `assistant_conversations` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 8 | `audit_logs` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 9 | `auth_otp_tokens` | `V21` | Cụm 1 (Danh tính & Quản trị) | `users` | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 10 | `auth_session_revocations` | `V28` | Cụm 1 (Danh tính & Quản trị) | `users` | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 11 | `billing_payment_guard` | `V12` | Cụm 3 (Sàn 3P & Tài chính) | — | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 12 | `customer_billing_profiles` | `V17` | Cụm 3 (Sàn 3P & Tài chính) | `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 13 | `device_api_keys` | `V26` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `uavs` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 14 | `equipment` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 15 | `financial_outbox_events` | `V15` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `invoices`, `users` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 16 | `invalidated_tokens` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 17 | `inventory_movements` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 18 | `inventory_request_guard` | `V12` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 19 | `invoices` | `V6` | Cụm 3 (Sàn 3P & Tài chính) | `missions`, `service_plans`, `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 20 | `mail_otp_settings` | `V60` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 21 | `maintenance_schedules` | `V9` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `uavs` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 22 | `marketplace_listings` | `V52` | Cụm 3 (Sàn 3P & Tài chính) | `provider_profiles`, `uav_services` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 23 | `media_assets` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 24 | `mission_bids` | `V54` | Cụm 3 (Sàn 3P & Dự án) | `missions`, `provider_profiles` | Lưu báo giá RFQ cạnh tranh hoặc đăng ký gói dự án định kỳ |
| 25 | `mission_billing_jobs` | `V12` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `invoices`, `missions` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 26 | `mission_equipment_reservations` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 27 | `mission_events` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 28 | `mission_media` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 29 | `mission_preflight_logs` | `V43` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `missions`, `users` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 30 | `mission_reviews` | `V43` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `missions`, `users` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 31 | `missions` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 32 | `notification_module_policies` | `V57` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 33 | `notifications` | `V5` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `users` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 34 | `payment_transactions` | `V8` | Cụm 3 (Sàn 3P & Tài chính) | `invoices`, `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 35 | `permissions` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 36 | `project_subscriptions` | `V62` | Cụm 3 (Sàn 3P & Dự án) | `marketplace_listings`, `projects`, `users` | Lưu báo giá RFQ cạnh tranh hoặc đăng ký gói dự án định kỳ |
| 37 | `projects` | `V62` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `users` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 38 | `provider_documents` | `V52` | Cụm 3 (Sàn 3P & Tài chính) | `media_assets`, `provider_profiles` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 39 | `provider_payouts` | `V54` | Cụm 3 (Sàn 3P & Tài chính) | `provider_profiles` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 40 | `provider_pilots` | `V62` | Cụm 3 (Sàn 3P & Tài chính) | `provider_profiles`, `uavs`, `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 41 | `provider_profiles` | `V52` | Cụm 3 (Sàn 3P & Tài chính) | `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 42 | `provider_wallets` | `V54` | Cụm 3 (Sàn 3P & Tài chính) | `provider_profiles` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 43 | `push_device_tokens` | `V42` | Cụm 1 (Danh tính & Quản trị) | `users` | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 44 | `refresh_tokens` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 45 | `repair_materials` | `V9` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `repair_orders` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 46 | `repair_orders` | `V9` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `uavs` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 47 | `role_template_permissions` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 48 | `role_templates` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 49 | `sar_missions` | `V4` | Cụm 4 (SAR & AI) | `missions` | Lưu thông tin nhiệm vụ cứu hộ tìm kiếm khẩn cấp SAR |
| 50 | `saved_flight_sites` | `V43` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `users` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 51 | `service_plans` | `V6` | Cụm 3 (Sàn 3P & Tài chính) | — | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 52 | `simulation_run_logs` | `V44` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `missions`, `uavs` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 53 | `storage_drive_nodes` | `V56` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 54 | `storage_drive_objects` | `V56` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `storage_drive_nodes` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 55 | `support_messages` | `V46` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `support_threads` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 56 | `support_quick_replies` | `V46` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 57 | `support_threads` | `V46` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 58 | `system_configuration_history` | `V27` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 59 | `system_configurations` | `V7` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 60 | `training_assets` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 61 | `training_documents` | `V24` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 62 | `training_lesson_progress` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `training_lessons`, `users` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 63 | `training_lesson_resources` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `training_assets`, `training_lessons` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 64 | `training_lesson_slides` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `training_assets`, `training_lessons` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 65 | `training_lessons` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `training_assets`, `training_documents` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 66 | `uav_services` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 67 | `uav_stations` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 68 | `uav_status_history` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 69 | `uav_telemetry` | `V18` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `missions`, `uavs` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 70 | `uavs` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 71 | `ui_translations` | `V59` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 72 | `user_notification_preferences` | `V57` | Cụm 4 (Thông báo) | `users` | Lưu tùy chọn bật/tắt 9 nhóm thông báo theo tài khoản |
| 73 | `user_permissions` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 74 | `user_quotas` | `V6` | Cụm 3 (Tài chính) | `service_plans`, `users` | Quản lý hạn mức / thông tin thanh toán của người dùng |
| 75 | `user_training_progress` | `V24` | Cụm 4 (Học viện) | `training_documents`, `users` | Theo dõi tiến độ học tập an toàn bay của người dùng |
| 76 | `users` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 77 | `wallet_transactions` | `V54` | Cụm 3 (Sàn 3P & Tài chính) | `invoices`, `provider_payouts`, `provider_wallets` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 78 | `weather_observations_cache` | `V36` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 79 | `weather_provider_settings` | `V36` | Cụm 3 (Sàn 3P & Tài chính) | — | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 80 | `webhook_delivery_logs` | `V8` | Cụm 1 (Danh tính & Quản trị) | `webhook_subscriptions` | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 81 | `webhook_subscriptions` | `V8` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |

## 8.3 Từ điển trường dữ liệu và quy tắc kiểm tra hợp lệ (Validation Rules)

Để thống nhất quy tắc kiểm tra dữ liệu đầu vào đồng bộ giữa 4 giao diện (Web/Mobile) và lõi xử lý, bảng dưới đây chuẩn hóa các trường dữ liệu trọng yếu của 10 thực thể cốt lõi:

| Thực thể | Trường dữ liệu | Kiểu & Định dạng | Bắt buộc | Quy tắc kiểm tra hợp lệ (Validation & Business Constraint) |
|---|---|---|:---:|---|
| **Tài khoản (`users`)** | `email` | Chuỗi email (≤ 255 ký tự) | Có | Đúng chuẩn RFC 5322, chuẩn hóa chữ thường, duy nhất toàn hệ thống (không phân biệt hoa/thường). |
| **Tài khoản (`users`)** | `phone` | Chuỗi số ĐT (10–15 ký tự) | Tùy chọn | Đúng định dạng số điện thoại VN/quốc tế; lưu mã hóa AES-256-GCM tại tầng bảo mật PII (`V68`). |
| **Tài khoản (`users`)** | `password` | Chuỗi ≥ 8 ký tự | Có | Tối thiểu 8 ký tự gồm chữ hoa, chữ thường và chữ số; băm một chiều trước khi lưu, không ghi vào log. |
| **Đội bay (`uavs`)** | `serial_number` | Chuỗi mã định danh (≤ 64) | Có | Duy nhất toàn hệ thống; chỉ gồm chữ, số, dấu gạch ngang (`-`); không được sửa khi đã gắn nhiệm vụ. |
| **Đội bay (`uavs`)** | `airframe_type` | Enum 3 giá trị | Có | Chỉ nhận `QUADCOPTER_RTK`, `HEXACOPTER_SAR`, `VTOL_FIXED_WING`; quyết định mô hình giả lập 3D & sức nâng. |
| **Kho (`equipments`)** | `qty_reserved` / `qty_total` | Số nguyên ≥ 0 | Có | Luôn thỏa `0 ≤ qty_reserved ≤ qty_total`; mọi thao tác giữ chỗ phải thực thi nguyên tử chống race condition. |
| **Nhiệm vụ (`missions`)** | `scheduled_start` / `end` | Timestamp (ISO-8601 UTC) | Có | `scheduled_end > scheduled_start`; thời lượng tối thiểu 15 phút; không cho đặt lùi về quá khứ khi gửi duyệt. |
| **Nhiệm vụ (`missions`)** | `latitude` / `longitude` | Số thực thập phân | Có | `latitude ∈ [-90, 90]`, `longitude ∈ [-180, 180]`; bắt buộc kiểm tra giao cắt với `airspace_zones`. |
| **Nhiệm vụ (`missions`)** | `flight_altitude_m` | Số thực > 0 | Có | Không vượt trần độ cao tối đa của vùng không phận tương ứng nếu chưa có `FLIGHT_PERMIT: VERIFIED`. |
| **Hồ sơ NCC (`provider_profiles`)** | `tax_code` | Chuỗi 10–14 ký tự | Có (DN) | Bắt buộc với `COMPANY`; đúng chuẩn mã số thuế doanh nghiệp/cá nhân; không trùng hồ sơ đang `VERIFIED`. |
| **Chứng từ NCC (`provider_documents`)** | `doc_type` & `media_asset_id` | Enum 8 loại + Tệp PDF/Ảnh | Có | Dung lượng tệp ≤ 20 MB; chỉ chấp nhận PDF, JPG, PNG; khi `REJECTED` bắt buộc có `review_note` ≥ 10 ký tự. |
| **Tin đăng 3P (`marketplace_listings`)** | `base_price` & `pricing_model` | Số tiền VND > 0 + Enum | Có | `base_price ≥ 100.000 VND`; chỉ hiển thị công khai khi NCC `VERIFIED` và tin đạt `PUBLISHED`. |
| **Báo giá (`mission_bids`)** | `bid_amount` & `eta_days` | Số tiền VND > 0, Số nguyên > 0 | Có | Mỗi NCC chỉ có tối đa 1 báo giá `PENDING` cho cùng một yêu cầu RFQ; không sửa giá sau khi đã `ACCEPTED`. |
| **Hóa đơn (`invoices`)** | `payment_reference` | Chuỗi duy nhất (≤ 64) | Có | Sinh tự động làm khóa chống trùng IPN (Idempotency Key); số tiền chuyển khoản phải khớp 100% `total_amount`. |
| **Rút tiền (`provider_payouts`)** | `amount` | Số tiền VND > 0 | Có | `amount ≥ ngưỡng tối thiểu` và `amount ≤ provider_wallets.balance_available`; trừ tạm giữ ngay khi tạo lệnh `PENDING`. |
| **Không phận (`airspace_zones`)** | `geojson` & `zone_type` | GeoJSON hợp lệ + Enum 3 loại | Có | Đa giác khép kín hợp lệ (`POLYGON`) hoặc tâm + bán kính > 0 (`CIRCLE`); không cho phép tự cắt cạnh. |
| **Thời tiết (`weather_provider_settings`)** | `api_key_encrypted` | Chuỗi mã hóa AES-256-GCM | Có (OWM) | Mã hóa tại máy chủ trước khi ghi DB; giao diện quản trị chỉ hiển thị 4 ký tự cuối dạng che giấu (`****XXXX`). |
| **Drive Pool (`storage_drive_nodes`)** | `quota_used` / `quota_total` | Số nguyên (Bytes) ≥ 0 | Có | Tự động đánh dấu `QUOTA_FULL` khi tỷ lệ sử dụng ≥ 95% để `StorageGateway` chuyển luồng ghi sang node trống. |
| **Thông báo (`notification_policies`)** | `locked_enabled` | Boolean | Có | Bắt buộc `true` đối với hai nhóm an toàn `SAR` và `AIRSPACE`; chặn API người dùng tắt hai nhóm này. |
| **Chat (`support_messages`)** | `content` / `attachment` | Chuỗi ≤ 4.000 ký tự / Ảnh ≤ 6 MB | Có (≥1) | Mỗi tin nhắn phải có nội dung văn bản không rỗng hoặc tệp đính kèm hợp lệ; gán `client_msg_id` chống gửi đúp khi bấm Thử lại. |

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
