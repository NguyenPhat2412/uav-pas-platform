# P6: Tái cấu trúc và nâng chất lượng test

Repo `uav-pas-platform`. Mục tiêu: test kiểm tra **hành vi thật**, được chia thư mục rõ ràng, và CI chạy đủ các loại test.
Làm theo thứ tự các phần. Mỗi phần một hoặc nhiều commit nhỏ.

## Hiện trạng (đã đo)
- **Web:** customer 26, operations 12, admin 24 file test. **Toàn bộ** là kiểu đọc mã nguồn như văn bản rồi so regex (`readFileSync` + `assert.match`). Chỉ 3, 3 và 0 file thực sự chạy code (qua `ts.transpileModule`). Không có test component. Vì vậy 4 lỗi KYC đã lọt qua mà test vẫn xanh.
- **Mobile:** 14 file, 9 file có chạy code thật.
- **Backend:** 245 file, 1.502 test, coverage 91,6% dòng. Nhưng:
  - 140 file dồn trong `service/`, 7 file ở thư mục gốc;
  - 23 file `*CoverageTest` (viết để đẩy coverage);
  - 38 file đặt tên theo đợt làm việc (`stabilization`, `overnight`, `NewCapabilities`…);
  - 61 controller nhưng chỉ khoảng 5 file test controller, **0 `@WebMvcTest`**;
  - test mặc định chạy trên H2. CI có chạy bộ Postgres + MinIO thật (`backend/infra/ci/compose.test.yml`, `infra/ci/backend_tests.py`), nhưng ở máy local thì bị skip.
- E2E (`customer/tests/e2e/*.mjs`, `backend/infra/ci/run.py`) có viết nhưng **CI không chạy**.

## Quy tắc chung (bắt buộc)
- **Khi di chuyển hoặc đổi tên test: không sửa assertion.** Commit di chuyển chỉ được chứa thay đổi đường dẫn, package và import, để reviewer thấy rõ là không đổi logic.
- **Không xóa test cũ.** Test regex hiện có được giữ lại làm "hàng rào kiến trúc" (contract), chỉ chuyển thư mục.
- Không viết test chỉ để đẩy coverage. Mỗi test mới phải trả lời được câu hỏi: "nếu code sai kiểu gì thì test này fail?".
- Chỉ thêm thư viện khi cần chạy component hoặc import TypeScript có alias `@/`. Cụ thể là `vitest`, `@testing-library/react`, `jsdom` cho web, và **riêng** `@sentry/react-native` cho mobile (Phần 5). Không thêm Testcontainers (CI đã có Postgres/MinIO thật).
- Sau mỗi phần: backend `./mvnw spotless:apply && ./mvnw -B -Duav.build.directory=/tmp/uav-verify verify`. Web/mobile: `npm run lint && npm run typecheck && npm run architecture:check && npm test`. Số test sau khi di chuyển **phải bằng hoặc lớn hơn** số test trước đó.

## Phần 1: Viết quy chuẩn trước
Tạo `docs/architecture/TESTING.md` (ngắn gọn, khoảng 1–2 trang), gồm:
1. **Cấu trúc thư mục backend:**
   ```
   backend/src/test/java/com/uav/platform/
     unit/<feature>/          Mockito thuần, không khởi động Spring. Mặc định cho logic service.
     web/<feature>/           @WebMvcTest: phân quyền, validate input, mã lỗi HTTP, JSON trả về.
     persistence/<feature>/   DAO và query, chạy H2 (nhanh).
     integration/<feature>/   @SpringBootTest + Postgres/MinIO thật (env UAV_STABILIZATION_*). CI luôn chạy.
     architecture/            Test quy tắc kiến trúc, governance migration.
     support/                 Fixture và helper dùng chung.
   ```
   `<feature>` dùng đúng tên feature trong `src/main` (marketplace, mission, billing, auth, media, …).
2. **Cấu trúc web/mobile:**
   ```
   <app>/tests/
     unit/        Import hàm thật trong src/ (api, hooks logic, utils). Chạy bằng vitest.
     component/   Render component bằng @testing-library/react (chỉ web).
     contract/    Các test regex hiện có. Chạy bằng node --test như cũ.
     e2e/         Playwright, chạy với server thật.
   ```
3. **Quy tắc đặt tên:** đặt theo hành vi hoặc tính năng (`ProviderDocumentUploadTest`, `kyc-upload.test.ts`). Không đặt theo đợt (`overnight`, `phase`, `new-capabilities`) hay theo mục đích coverage (`*CoverageTest`).
4. **Mỗi loại thay đổi cần loại test nào:** sửa bug thì cần một test tái hiện bug; thêm endpoint thì cần `@WebMvcTest` cho quyền và validate; đụng tới tiền hoặc bảo mật thì cần cả unit và integration.
5. Cách chạy từng loại test, kể cả cách chạy bộ Postgres/MinIO ở local bằng `backend/infra/ci/compose.test.yml`. Thêm script `backend/scripts/test-integration-local.sh` để chạy giống CI.

## Phần 2: Chia lại thư mục test backend (chỉ di chuyển)
1. Phân loại 245 file vào `unit/`, `web/`, `persistence/`, `integration/`, `architecture/`, `support/` theo cách chúng chạy thực tế: dùng Mockito thuần, `@SpringBootTest`, dùng H2 hay Postgres. Không phân theo tên file.
2. Di chuyển và đổi package. Đổi tên những file đặt theo đợt sang tên theo hành vi.
3. `*CoverageTest` (23 file): đổi tên theo hành vi mà chúng kiểm tra. Nếu một file chứa nhiều hành vi không liên quan thì tách theo hành vi. Assertion giữ nguyên.
4. Cập nhật `infra/ci/backend_tests.py` và cấu hình surefire nếu chúng lọc theo package hoặc tên cũ.
5. Báo cáo: bảng `đường dẫn cũ → đường dẫn mới`, số test trước và sau (phải bằng nhau).

## Phần 3: Lấp chỗ trống quan trọng ở backend
1. **`@WebMvcTest` cho controller**, ưu tiên các nhóm: auth, marketplace provider (KYC), billing/thanh toán, media/storage gateway, mission, admin access. Mỗi controller kiểm tra:
   - chưa đăng nhập thì 401; sai quyền thì 403; đúng quyền thì 2xx;
   - input sai thì 400 với mã lỗi đúng định dạng của `GlobalExceptionHandler`;
   - endpoint `permitAll` trong `SecurityConfig` (storage gateway PUT/GET, training asset, webhook) thì từ chối khi **chữ ký sai hoặc đã hết hạn**.
2. **Integration test với Postgres thật** cho các luồng:
   - Upload KYC đầy đủ: register → PUT lên MinIO → confirm; confirm thất bại khi dung lượng khác (lỗi KYC #1 đã sửa).
   - Thanh toán: tạo hóa đơn → xác nhận chuyển khoản → trạng thái và số tiền đúng, kể cả VAT.
   - Vòng đời nhiệm vụ: tạo → dispatch → hoàn tất; hai yêu cầu dispatch đồng thời chỉ có một thành công (khóa `forceIncrementLock`).
3. Chỉ test hành vi qua API công khai của service hoặc controller. Không test hàm private.

## Phần 4: Test hành vi thật cho web
1. Thêm `vitest`, `@testing-library/react`, `jsdom` vào `devDependencies` của từng cổng. Thêm `vitest.config.ts` dùng alias `@/` theo `tsconfig`. Trong `package.json`:
   - `"test": "npm run test:contract && npm run test:unit"`
   - `"test:contract": "node --test tests/contract/*.test.mjs"`
   - `"test:unit": "vitest run"`
2. Chuyển các test regex hiện có vào `tests/contract/`, giữ nguyên nội dung.
3. Chuyển 6 file đang dùng `ts.transpileModule` sang `tests/unit/*.test.ts` chạy bằng vitest. Assertion giữ nguyên.
4. Viết test mới. Mỗi mục 2–5 test, chạy code thật, mock `fetch` hoặc `apiClient`:
   - **KYC upload** (`uploadDocumentFile`/`uploadPresignedBinary`): đúng thứ tự xin URL → PUT → confirm; PUT lỗi thì không gọi confirm; gửi đúng `Content-Type` và `If-None-Match`; không gửi cookie (`credentials: 'omit'`).
   - **Component tài liệu KYC** (customer `ProviderDocumentsSection`, operations `ProviderOnboardingDocumentsStep`): lưu thất bại thì preview và `mediaAssetId` vẫn còn (lỗi #2); chưa có hồ sơ thì nút upload bị khóa (lỗi #4); bấm mở giấy tờ thì gọi lấy link mới (lỗi #3).
   - **Billing:** hàm tính hoặc hiển thị tiền và VAT, bảng hóa đơn admin.
   - **Auth:** chuyển hướng `next` an toàn (không cho mở chuyển hướng ra domain ngoài), xử lý hết phiên.
   - **OfflineConnectionOverlay:** không hiện overlay khi `navigator.onLine` sai nhưng API vẫn trả lời.
5. Coverage: cấu hình `vitest` với `coverage.include: ['src/**/*.{ts,tsx}']` và `coverage.all: true`, để tính trên **toàn bộ file nguồn**, kể cả file chưa có test. Lưu ý `npm run test:coverage` hiện tại (`node --experimental-test-coverage`) báo 99% nhưng chỉ đo chính các file test, không đo file nào trong `src/`; xóa script này hoặc thay bằng `vitest run --coverage`. Ghi % dòng/nhánh của `src/` vào báo cáo. Không đặt ngưỡng ở prompt này; ngưỡng sẽ đặt sau khi có số liệu thật.

## Phần 5: Mobile
Hiện trạng: 14 file test cho 340 file nguồn, 12/14 file kiểu regex. CI không build app. Không có E2E trên thiết bị. Không có báo cáo crash.

1. **Chia thư mục:** chuyển test vào `mobile/tests/unit/` và `mobile/tests/contract/` theo cùng quy tắc ở Phần 1 (không sửa assertion).
2. **Test chạy code thật:** test cho `uploadDocumentAsset` (thiếu `fileSize` thì dùng `blob.size`; PUT lỗi thì không confirm) và cho hàm lấy link tải giấy tờ mới. Chỉ test logic thuần (api, hooks không import `react-native`). Không thêm framework test component cho React Native.
3. **CI build được bundle:** thêm bước vào job mobile của `ci.yml`:
   ```bash
   npx expo export --platform android --platform ios --output-dir /tmp/expo-export
   ```
   Nếu `app.config.js` cần biến môi trường thì đặt giá trị giả **công khai** trong bước CI (URL staging, không dùng secret). Bước này phải fail khi bundle lỗi.
4. **Báo cáo crash bằng Sentry** (`@sentry/react-native` qua `npx expo install`, kèm config plugin trong `app.config.js`):
   - DSN đọc từ biến `EXPO_PUBLIC_SENTRY_DSN`. **Không có DSN thì Sentry tắt hẳn**, app vẫn chạy bình thường (dev, CI, test).
   - `sendDefaultPii: false`. Không gửi email, số điện thoại, token, hay nội dung giấy tờ KYC. Thêm `beforeSend` xóa header `Authorization` và query string của URL có chữ ký (`sig`, `X-Amz-*`).
   - `environment` lấy theo môi trường (development/staging/production). `tracesSampleRate` mặc định `0.1`.
   - Bọc root component bằng error boundary của Sentry, đặt đúng chỗ provider gốc hiện có.
   - Không upload source map trong prompt này (cần auth token). Chỉ ghi hướng dẫn vào `mobile/README.md`.
5. **E2E trên thiết bị bằng Maestro** (file YAML, không thêm dependency vào `package.json`):
   - Tạo `mobile/tests/e2e/maestro/` với 3 luồng: (a) đăng nhập và vào trang chủ; (b) khách hàng tìm dịch vụ, xem chi tiết, tới bước thanh toán (dừng trước khi trả tiền thật); (c) nhà cung cấp mở màn hình hồ sơ, tải ảnh giấy tờ, thấy giấy tờ trong danh sách.
   - Tài khoản test đọc từ biến môi trường (`MAESTRO_CUSTOMER_EMAIL`…), không ghi cứng mật khẩu. Chỉ chạy với staging hoặc local.
   - Thêm `testID` cho các phần tử Maestro cần bấm nếu chưa có. Chỉ thêm `testID`, không đổi UI.
   - Ghi cách chạy (`maestro test mobile/tests/e2e/maestro/`) vào `mobile/README.md`. **Chưa đưa vào CI** vì cần emulator. Ghi vào báo cáo đề xuất đưa vào CI sau.

## Phần 6: CI chạy đủ
1. `.github/workflows/ci.yml`: các job web/mobile chạy `npm test` (gồm contract và unit).
2. Thêm job `e2e` chạy Playwright (`customer/tests/e2e/critical-flows.mjs`, `ui-ux-suite.mjs`):
   - Dùng hạ tầng `backend/infra/ci/run.py` nếu phù hợp, nếu không thì dựng `docker-compose.yml` local trong CI.
   - Chạy khi push lên `main` và khi PR có nhãn `e2e`. Không chạy mọi PR vì chậm.
   - Upload screenshot và report làm artifact khi fail. **Không** upload log có thể chứa token hay dữ liệu cá nhân (theo cách `backend_tests.py` đang tách `safe`/`private`).
3. Backend: giữ nguyên bước chạy Postgres/MinIO thật hiện có.

## Báo cáo khi xong
- Bảng di chuyển test backend (cũ → mới), số test trước và sau từng app.
- Danh sách test mới, mỗi test một dòng "test này bắt lỗi gì".
- Coverage web/mobile (vitest) và backend (JaCoCo) sau khi xong.
- Test nào mới viết đã **fail trên code hiện tại** (tức là phát hiện bug), và đã xử lý ra sao.
- Mobile: bước `expo export` trong CI chạy thành công chưa; Sentry đã tắt hẳn khi không có DSN chưa (nêu cách đã kiểm tra); 3 luồng Maestro đã chạy thử với staging hay local, kết quả ra sao.
