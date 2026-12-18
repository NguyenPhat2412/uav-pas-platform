# P8: Nâng chất lượng các package backend

Đọc trước: `docs/architecture/TESTING.md`. Chỉ sửa trong `backend/`.

Mục tiêu điểm: `service` 6,5 → 8, `config` 6,5 → 8, `error` 6 → 8,5, `dao` 7 → 8, `transport` 7,5 → 8,5, `dto` 7,5 → 8. Toàn backend từ khoảng 7,5 lên 8,5.

Đã làm, không làm lại: `common/` (commit `0ceb89dd`); quy tắc `IllegalStateException` thành 500 trong `GlobalExceptionHandler`; chặn HQL injection ở `appendPageableSort`.

## Luật chung (bắt buộc)
1. **Một file nguồn = một commit.** Commit message ghi số test trước/sau. Ví dụ: `refactor(service): split MissionExtendedWorkflowServiceImpl (1542 -> 1542)`.
2. **Tách file thì không đổi hành vi.** Không sửa assertion, không đổi API, không đổi mã lỗi hay câu thông báo. Câu thông báo lỗi tiếng Anh là hợp đồng với frontend: `*/src/lib/api/messages.ts` so khớp đúng từng chữ.
3. Sau mỗi commit chạy `cd backend && ./mvnw -B -Duav.build.directory=/tmp/uav-verify verify`. Phải xanh, đạt JaCoCo 80% dòng / 65% nhánh, Spotless sạch.
4. Class mới nằm cùng package với class cũ. Giữ cách đặt tên đang có (`*Operations` cho phần tách ra từ `*ServiceImpl`).
5. Thấy bug thì **dừng, không sửa lẫn vào commit tách file.** Ghi vào báo cáo cuối kèm file:dòng và cách tái hiện. Nếu bug liên quan bảo mật hoặc tiền thì báo ngay.

## Phần A: `service` (ưu tiên cao nhất)
Tách 15 file trên 500 dòng. Mục tiêu: mỗi file **≤ 450 dòng**, mỗi class chỉ làm một việc.

| File | Dòng | Gợi ý tách |
|---|---|---|
| MissionExtendedWorkflowServiceImpl | 965 | theo nhóm hành động (chấp nhận, nghiệm thu, báo cáo) |
| MailOtpSettingsServiceImpl | 903 | cấu hình SMTP / mã hoá mật khẩu / gửi thử |
| MissionDispatchServiceImpl | 846 | chọn ứng viên / giao việc / điều phối lại |
| StoragePoolServiceImpl | 832 | OAuth Google Drive / quản lý node / thống kê |
| InvoiceMailServiceImpl | 803 | dựng nội dung / PDF / gửi |
| TrainingCourseServiceImpl | 783 | khoá học / bài học / tiến độ |
| WeatherServiceImpl | 755 | gọi provider / cache / đánh giá điều kiện bay |
| SimulationServiceImpl | 750 | |
| GoogleDriveClientOperations | 733 | xác thực / upload / download |
| MarketplaceProviderFleetServiceImpl | 723 | UAV / phi công / tài liệu |
| SarServiceImpl | 686 | |
| TrainingServiceImpl | 658 | |
| AirspaceGeometryOperations | 647 | hình học thuần / kiểm tra vùng cấm |
| (2 file còn lại trên 500 dòng) | | xem `find service -name '*.java' -exec wc -l {} + \| sort -n` |

Bước kiểm tra cho mỗi file: số test trước bằng số test sau, `git diff --stat` chỉ có file đó và class mới, không file test nào bị sửa assertion.

### A2. Bỏ `catch (Exception)` nuốt lỗi
Có 34 chỗ, nhiều nhất ở: TrainingCourseServiceImpl (3), NotificationDeliveryOperations (3), TrainingServiceImpl, TlsCertificateServiceImpl, InvoiceMailServiceImpl, GoogleDriveClientOperations (mỗi file 2).

Với từng chỗ, chọn một trong ba:
- **Bắt đúng loại lỗi có thể xảy ra** (`IOException`, `JsonProcessingException`…) thay cho `Exception`.
- **Giữ `catch (Exception)`** nếu đây là ranh giới cần sống sót: vòng lặp gửi thông báo, broadcaster, job nền. Khi đó phải có `log.warn/error(..., ex)` kèm stack trace, và một dòng comment giải thích vì sao.
- **Bỏ catch** để lỗi đi tới `GlobalExceptionHandler`.

Riêng `JwtTokenProvider.getTokenIdFromToken`: `catch (Exception ignored)` nuốt mọi lỗi rồi băm token. Chỉ bắt `JwtException | IllegalArgumentException`.

Mỗi chỗ đổi hành vi phải có một test chứng minh, ví dụ: lỗi gửi một thông báo không chặn các thông báo khác.

## Phần B: `error`
1. Chuyển 18 chỗ `throw new IllegalArgumentException("…")` có ý báo lỗi cho người dùng sang `SystemException.badRequest(…)`, giữ nguyên message và code. Code cũ là `message` nếu message dạng `CHỮ_HOA`, ngược lại là `INVALID_ARGUMENT`; truyền code đó vào tham số thứ hai.
   - **Không đổi** các chỗ đang được bắt cục bộ: `SimulationServiceImpl:414`, `StorageAllocationOperations`, `PublicAddressPolicy`, `MarketplaceProvider*` (dạng `throw new IllegalArgumentException()` không có message).
2. Sau đó `handleBadArgument` chỉ còn nhận lỗi do thư viện ném ra (ví dụ `Enum.valueOf`). Đổi để không gửi message thô ra ngoài (message có thể chứa tên class như `No enum constant com.uav…`): trả 400 với code `INVALID_ARGUMENT` và câu chung `Invalid request`, giữ dòng `log.warn`.
3. Test trong `GlobalExceptionHandlerTest` cho cả hai trường hợp.

## Phần C: `config`
1. `Phase1SchemaInitializer`: tự sửa schema song song với Flyway, mặc định đã tắt ở mọi profile. **Xoá** class này và dòng `app.phase1.compatibility-schema.enabled` trong các file properties.
2. 5 class `*DataInitializer` (784 dòng): dữ liệu bắt buộc (permission, system settings, bản dịch UI) phải chuyển thành migration Flyway, hoặc ít nhất phải idempotent và có test chạy hai lần không nhân đôi dữ liệu. `DevSeedDataInitializer` và `MissionDataInitializer` chỉ được chạy ở profile dev; kiểm tra có `@Profile` hoặc điều kiện tương đương.
3. `ApiRoutes` (746 dòng, 418 hằng số): tách theo nhóm thành file riêng trong `config/routes/`. **Chỉ làm khi không còn ai đang sửa các route**, vì file này bị đụng nhiều nhất.

## Phần D: `dao`
1. `HibernateGenericDao` (653 dòng): tách phần dựng câu truy vấn (sort, page, fetch graph) ra `HibernateQuerySupport` cùng package. Không đổi API protected mà các DAO con đang dùng.
2. Có 25 chỗ gọi `PageRequest.of(...)` trực tiếp. Chỗ nào nhận `page`/`size` từ request thì chuyển sang `Pageables` để có giới hạn 1–100. Chỗ đã tự giới hạn thì giữ.

## Phần E: `dto` và `transport`
1. `MissionResponse` (433 dòng): tách các record con ra file riêng; JSON trả về phải giống hệt. Dùng test so sánh JSON trước/sau.
2. `transport`: 3 chỗ `catch (Exception)` theo luật A2. `RealtimeEventBroadcaster` (383 dòng) tách phần quản lý session và phần gửi.

## Báo cáo cuối
Một bảng gồm: file, số dòng trước/sau, số test trước/sau, các bug phát hiện (chưa sửa).
