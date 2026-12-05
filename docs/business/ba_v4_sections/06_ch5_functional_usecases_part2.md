## 5.10 Biểu đồ Use Case phân hệ Nhà cung cấp 3P và Quản trị Hệ thống

![H06. Sơ đồ Use Case Phân hệ Nhà cung cấp Dịch vụ bay (3P)](../figures_v4/H06_usecase_provider.png)

![H08. Sơ đồ Use Case Cổng Quản trị Hệ thống (Admin Portal)](../figures_v4/H08_usecase_admin.png)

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
