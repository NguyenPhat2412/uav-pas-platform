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
| `npm test` (trong từng app web) | `test:contract` + `test:unit` |
| `npm run test:unit` | Vitest (unit + component) |
| `npm run test:coverage` | Vitest + coverage trên toàn bộ `src/` |
| `npm run test:contract` | Hàng rào kiến trúc (`node --test`) |
| `cd backend && ./mvnw -B -Duav.build.directory=/tmp/uav-verify verify` | Toàn bộ backend + cổng JaCoCo (80% dòng / 65% nhánh) |

Yêu cầu **Node ≥ 22** (giống CI). Node 20 không chạy được các test import thẳng file `.ts`.

Mẹo viết test gọi API ở web: stub `fetch` toàn cục bằng `vi.stubGlobal('fetch', …)` và để `apiClient` thật chạy. Không mock `apiClient`, vì như vậy sẽ không kiểm tra được header, cookie, URL thật. Ví dụ: `customer/tests/unit/marketplace/provider-document-upload.test.ts`.

## 5. Trạng thái chuyển đổi
| App | Thư mục mới | Coverage trên toàn `src/` | Test (contract + unit) | Ghi chú |
|---|---|---|---|---|
| customer | ✅ `contract/`, `unit/`, `component/` | ✅ vitest: **6,25% dòng** | 71 + 58 | 0,54% → 3,24% (chuyển test cũ) → 6,25% (test KYC, VietQR, giá) |
| operations | ✅ `contract/`, `unit/`, `component/` | ✅ vitest: **2,38% dòng** | 37 + 35 | |
| admin | ✅ `contract/`, `unit/` | ✅ vitest: **0,31% dòng** | 163 + 8 | |
| mobile | ✅ `contract/`, `unit/` | ⚠️ ước tính **≈ 5,8% dòng** | 60 | Xem cảnh báo bên dưới |
| backend | ✅ cùng package + hậu tố; `architecture/`, `integration/realstack/` | JaCoCo: 91,6% dòng / 70,2% nhánh | 1.527 | Đã đổi tên 23 `*CoverageTest`. 3 `*WebTest`: storage gateway, KYC provider, billing (xác nhận thanh toán/hoàn tiền) |

Số liệu ngày 05/12/2026. Coverage web thấp vì đa số test cũ là contract (đọc văn bản), không chạy code.

**Cảnh báo về coverage:**
- `node --experimental-test-coverage` (lệnh `test:coverage` cũ của web) chỉ đo các file đã được nạp. Với test dạng đọc văn bản, nó đo chính file test và báo **99%**. Đã thay bằng vitest với `coverage.include: ['src/**']`.
- Mobile vẫn dùng coverage của Node (`--test-coverage-include='src/**'`), nên con số nó báo (≈ 97%) **chỉ tính 26/340 file đã được nạp**. Con số đúng là khoảng 5,8%. Khi mobile chuyển logic thuần sang vitest thì con số này sẽ chính xác.

**Việc còn lại:**
- File trộn (vừa đọc văn bản vừa chạy code) cần tách: customer 10 file (`customer-workflows`, `core-flows-logic`…), operations 3, admin 15, mobile `unit/` có 4 file trộn (`kyc-and-checkout-flow`, `marketplace-mobile`, `operations-portal`, `overnight-s1-flows`).
- Đổi tên các file đặt theo đợt (`overnight-*`, `new-capabilities`, `ab-experiments-and-qa-fixes`, `ui-ux-polish`).
- Backend: thêm `*WebTest` cho auth, admin access (phân quyền/role); chia `integration/` (37 file phẳng) theo luồng.
- Admin web: chưa có test component/unit mới (coverage 0,31%).
