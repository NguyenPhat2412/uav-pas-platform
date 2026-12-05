# CHƯƠNG 5. ĐẶC TẢ YÊU CẦU CHỨC NĂNG (FR) VÀ TÌNH HUỐNG SỬ DỤNG (UC) CHO 16 MIỀN NGHIỆP VỤ

## 5.1 Tổng quan biểu đồ Use Case hệ thống

Chương này đặc tả chi tiết toàn bộ **84 Yêu cầu Chức năng (`FR-01` đến `FR-84`)** và **48 Tình huống Sử dụng cốt lõi (`UC-01` đến `UC-48`)** bao phủ đủ **16 miền nghiệp vụ** của nền tảng UAV PAS. Mọi mô tả Use Case đều được viết thuần theo góc nhìn nghiệp vụ và người dùng cuối, không pha trộn thuật ngữ triển khai mã nguồn, kèm đầy đủ **tiền điều kiện, luồng chính, luồng rẽ nhánh, luồng ngoại lệ — khôi phục** và liên kết tới mã quy tắc nghiệp vụ (`BR-*`).

![H04. Sơ đồ Use Case Tổng thể Toàn nền tảng UAV PAS](../figures_v4/H04_usecase_overall.png)

![H05. Sơ đồ Use Case Cổng Khách hàng & Website Công khai](../figures_v4/H05_usecase_customer.png)

![H07. Sơ đồ Use Case Cổng Vận hành, Điều phối, Phi công & Kỹ thuật](../figures_v4/H07_usecase_operations.png)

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
