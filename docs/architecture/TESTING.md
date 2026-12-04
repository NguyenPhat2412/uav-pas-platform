# Quy chuẩn kiểm thử

Áp dụng cho `backend/`, `customer/`, `operations/`, `admin/`, `mobile/`. Code mới phải theo quy chuẩn này. Test cũ được chuyển dần sang (xem phần "Trạng thái chuyển đổi").

## 1. Nguyên tắc
1. **Test kiểm tra hành vi, không kiểm tra chữ trong file.** Test phải chạy code thật và fail khi code sai. Test đọc mã nguồn rồi so regex chỉ được dùng làm "hàng rào kiến trúc" (contract), không được tính là test hành vi.
2. **Mỗi test trả lời được câu hỏi: "code sai kiểu gì thì test này fail?"** Không viết test chỉ để đẩy coverage.
3. **Sửa bug thì phải có một test tái hiện bug đó**, và test fail trước khi sửa.
4. **Coverage đo trên toàn bộ mã nguồn** (`src/**`, kể cả file chưa có test), không đo trên file test.
5. **Di chuyển hoặc đổi tên test thì không sửa assertion.** Commit di chuyển chỉ chứa thay đổi đường dẫn, package, import.
6. **Đặt tên theo tính năng và hành vi** (`provider-document-upload.test.ts`, `ProviderDocumentUploadTest`). Không đặt theo đợt làm việc (`overnight`, `new-capabilities`, `qa-fixes`) hay theo mục đích (`*CoverageTest`).

## 2. Cấu trúc thư mục

### Web (customer / operations / admin)
**Thư mục test phản chiếu đúng `src/`**: mở thư mục là biết file nào đã có test.
```
<app>/tests/
  unit/
    api/       <tên>.api.test.ts      ← src/api/<tên>.api.ts
    forms/     <tên>.test.ts          ← src/forms/<tên>.ts
    hooks/     <tên>.test.ts(x)       ← src/hooks/<tên>.ts
    lib/       <đường dẫn>.test.ts    ← src/lib/<đường dẫn>.ts   (vd lib/api/index.test.ts)
    utils/     <tên>.test.ts          ← src/utils/<tên>.ts
  component/
    <feature>/<Component>.test.tsx    ← src/components/<feature>/<Component>.tsx
  contract/    <chủ-đề>.test.mjs      Hàng rào kiến trúc: đọc mã nguồn, so regex. node --test.
  e2e/                                Playwright với server thật.
```
Quy tắc: **một file nguồn ↔ một file test cùng tên, cùng đường dẫn tương đối**. Test của luồng đi qua nhiều file thì đặt theo file "điểm vào" của luồng.

### Mobile
Giống web: `tests/unit/` phản chiếu `src/api`, `src/forms`, `src/hooks`, `src/lib`, `src/utils`, `src/shared` (chỉ phần không import `react-native`), chạy bằng vitest. Màn hình và component React Native test theo luồng bằng Maestro (`tests/e2e/maestro/`).

### Backend
Java khác web: **test nằm cùng package với class được test** (code chính có khoảng 334 hàm package-private mà test cần gọi). Loại test phân biệt bằng **hậu tố tên và annotation**, không phải bằng thư mục.

| Loại | Đặt ở đâu | Tên | Cách chạy |
|---|---|---|---|
| Unit | Cùng package với class (`service/impl/…`) | `<Class>Test`; nếu đã có thì `<Class><HànhVi>Test` | Mockito thuần, không khởi động Spring |
| Web | `controller/` | `<Tên>WebTest` | `@WebMvcTest` + `@Import(SecurityConfig.class)`: 401/403, 400, mã lỗi, JSON |
| Persistence | `dao/` | `<Dao>Test` | H2 |
| Integration | `integration/` (hộp đen, dùng API công khai) | `<Luồng>IntegrationTest` | `@SpringBootTest` + MockMvc + H2 |
| Integration stack thật | `integration/realstack/` | `<Luồng>Test` | Postgres + MinIO thật (biến `UAV_STABILIZATION_*`). CI luôn chạy, local tự skip nếu thiếu biến |
| Kiến trúc | `architecture/` | `<QuyTắc>Test` | Quét class/file, governance migration |
| Hỗ trợ | `support/` | — | Fixture dùng chung |

`UavPlatformApplicationTests` giữ ở package gốc theo quy ước Spring Boot.

## 3. Thay đổi nào cần test nào
| Thay đổi | Test bắt buộc |
|---|---|
| Sửa bug | Một test tái hiện bug (đúng tầng xảy ra bug) |
| Endpoint mới hoặc đổi quyền | `web/`: 401, 403, 2xx, 400 cho input sai |
| Logic tiền, thanh toán, bảo mật, upload | `unit/` + `integration/` (backend); `unit/` cho hàm gọi API (web) |
| Migration mới | `architecture/` (governance) + test dữ liệu nếu migration đổi dữ liệu |
| Component có trạng thái (form, upload, optimistic UI) | `component/` cho trường hợp lỗi và thành công |
| Chỉ đổi giao diện tĩnh, text | Không bắt buộc |

## 4. Cách chạy
| Lệnh | Việc |
|---|---|
| `npm test` (trong từng app web & mobile) | `test:contract` + `test:unit` |
| `npm run test:unit` | Vitest (unit + component) |
| `npm run test:coverage` | Vitest + coverage trên toàn bộ `src/` (CI chạy `test:contract && test:coverage` để cưỡng chế `coverage.thresholds`) |
| `npm run test:contract` | Hàng rào kiến trúc (`node --test`) |
| `cd backend && ./mvnw -B -Duav.build.directory=/tmp/uav-verify verify` | Toàn bộ backend + cổng JaCoCo (80% dòng / 65% nhánh) |

Yêu cầu **Node ≥ 22** (giống CI). Node 20 không chạy được các test import thẳng file `.ts`.

Mẹo viết test gọi API ở web: stub `fetch` toàn cục bằng `vi.stubGlobal('fetch', …)` và để `apiClient` thật chạy. Không mock `apiClient`, vì như vậy sẽ không kiểm tra được header, cookie, URL thật. Ví dụ: `customer/tests/unit/api/provider-documents.api.test.ts`.

## 5. Trạng thái chuyển đổi
| App | Thư mục mới | Coverage trên toàn `src/` | Ngưỡng CI (`vitest.config.ts`) | Test (contract + unit/component) | Ghi chú |
|---|---|---|---|---|---|
| customer | ✅ `contract/`, `unit/`, `component/` phản chiếu `src/` | ✅ vitest: **41,09% dòng** (`api 99,5%`, `forms 98,7%`, `utils 89,8%`, `lib 83,2%`, `hooks 70,0%`, `components 16,5%`) | 39% tổng (`api 97`, `forms 96`, `utils 87`, `lib 81`) | 41 + 215 (90 file Vitest) | Đã tách toàn bộ file trộn, đổi tên file đặt theo đợt |
| operations | ✅ `contract/`, `unit/`, `component/` phản chiếu `src/` | ✅ vitest: **46,25% dòng** (`api 99,2%`, `forms 98,9%`, `utils 85,6%`, `lib 91,9%`, `hooks 89,1%`, `components 24,0%`) | 44% tổng (`api 97`, `forms 96`, `utils 83`, `lib 89`) | 26 + 340 (124 file Vitest; gồm 1 `it.fails` ghi nhận bug `isDaytime`) | Đã tách file trộn, phủ đầy đủ luồng dispatch/SAR/simulation/provider/maintenance |
| admin | ✅ `contract/`, `unit/`, `component/` phản chiếu `src/` | ✅ vitest: **42,65% dòng** (`api 99,5%`, `forms 99,4%`, `utils 99,0%`, `lib 93,8%`, `hooks 97,0%`, `components 15,6%`) | 40% tổng (`api 97`, `forms 97`, `utils 97`, `lib 91`) | 49 + 413 (145 file Vitest) | Đã tách 15 file trộn, phủ RBAC/KYC/billing/airspace/webhooks/device-key/users/mail-OTP |
| mobile | ✅ `contract/`, `unit/` phản chiếu `src/` (Vitest) | ✅ vitest (logic `src/{api,forms,hooks,lib,utils,shared}`): **95,94% dòng** (`api 100%`, `forms 100%`, `utils 98,9%`, `lib 97,4%`, `shared 98,9%`, `hooks 91,0%`) | 93% tổng (`api 98`, `forms 98`, `utils 96`, `lib 95`, `shared 96`, `hooks 89`) | 23 + 261 (105 file Vitest) | Đã chuyển hoàn toàn unit test sang Vitest; màn hình React Native kiểm thử bằng Maestro |
| backend | ✅ cùng package + hậu tố; `architecture/`, `integration/realstack/` | JaCoCo: 91,6% dòng / 70,2% nhánh | JaCoCo 80% dòng / 65% nhánh | 1.527 | Đã đổi tên 23 `*CoverageTest`. 3 `*WebTest`: storage gateway, KYC provider, billing (xác nhận thanh toán/hoàn tiền) |

Số liệu cập nhật sau hoàn tất P7 (05/12/2026). CI (`.github/workflows/ci.yml`) chạy `npm run test:contract && npm run test:coverage` ở cả 3 cổng web và mobile để cưỡng chế ngưỡng `coverage.thresholds`.

**Ghi chú đo coverage:**
- `node --experimental-test-coverage` (lệnh `test:coverage` cũ của web & mobile) chỉ đo các file đã được nạp và từng báo ảo ~97–99%. Hiện cả 4 app đều đo bằng Vitest (`@vitest/coverage-v8`) trên toàn bộ mã nguồn đích (`src/**` cho web, `src/{api,forms,hooks,lib,utils,shared}/**` cho mobile).

**Việc còn lại:**
- Backend: thêm `*WebTest` cho auth, admin access (phân quyền/role); chia `integration/` (37 file phẳng) theo luồng.
- Sửa bug `isDaytime` trong `operations/src/utils/conditions.ts:24` (đang được khoá bằng `it.fails` trong `operations/tests/unit/utils/conditions.test.ts`).
