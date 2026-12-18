# P7: Sắp xếp lại toàn bộ test và viết đủ test cho customer, operations, admin, mobile

Repo `uav-pas-platform`. Quy chuẩn bắt buộc: **`docs/architecture/TESTING.md`** (đọc trước khi làm).
Phạm vi: chỉ `customer/`, `operations/`, `admin/`, `mobile/` và CI. **Không sửa code tính năng** trong `src/`, trừ khi một test mới phát hiện bug (xem quy tắc 6).

## Hiện trạng (05/12/2026, commit `dcd2f6af`)
| App | File nguồn `src/` | Test hiện có | Coverage thật |
|---|---|---|---|
| customer | api 27, forms 9, hooks 44, lib 19, utils 26, components 214 | `contract/` 19 file (71 test), `unit/` + `component/` 13 file (58 test) | 6,25% dòng |
| operations | api 28, forms 12, hooks 48, lib 16, utils 25, components 183 | `contract/` 10 (37), `unit/` + `component/` 3 (35) | 2,38% |
| admin | api 35, forms 21, hooks 54, lib 15, utils 23, components 227 | `contract/` 23 (163), `unit/` 1 (8) | 0,31% |
| mobile | api 22, forms 4, hooks 28, lib 8, utils 8, shared 62, components 127, app 73 | `contract/` 5, `unit/` 9 (tổng 60 test, chạy `node --test`) | ≈ 5,8% (Node chỉ đo file đã nạp) |

Hạ tầng đã có: vitest + `@vitest/coverage-v8` + `@testing-library/react` + `jsdom` ở 3 cổng web (`vitest.config.ts`, alias `@/`, coverage tính trên toàn `src/`). Mẫu test nên theo:
- Test API thật với `fetch` giả: `customer/tests/unit/marketplace/provider-document-upload.test.ts`.
- Test component: `customer/tests/component/marketplace/ProviderDocumentsSection.test.tsx`.
- Mock i18n: `operations/tests/component/marketplace/ProviderOnboardingDocumentsStep.test.tsx`.
- Mock `@/lib/api` bằng `vi.mock`: `operations/tests/unit/mission/operations-workflows.test.mjs`.

## Quy tắc bắt buộc
1. **Di chuyển hoặc đổi tên test thì không sửa assertion.** Commit di chuyển tách riêng khỏi commit viết test mới. Sau mỗi commit di chuyển, số test của từng app phải **bằng đúng** trước đó (ghi số trước/sau vào commit message).
2. Mỗi test mới phải chạy code thật trong `src/` và trả lời được câu hỏi "code sai kiểu gì thì test này fail?". **Cấm** test chỉ gọi hàm rồi `expect(...).toBeDefined()`, cấm snapshot cả trang, cấm test lặp lại đúng implementation.
3. Gọi API thì stub `fetch` toàn cục và để `apiClient` thật chạy, **hoặc** `vi.mock('@/lib/api')` khi chỉ cần kiểm tra service gọi đúng route và payload. Không gọi mạng thật.
4. Component: dùng `screen.getByRole` / `getByLabelText` (giống cách người dùng tìm phần tử), test **trạng thái lỗi** và **trạng thái thành công**. Mock provider (i18n, react-query) ở mức tối thiểu.
5. Không thêm thư viện test mới ngoài những thứ đã có. Riêng mobile được thêm `vitest` + `@vitest/coverage-v8` (cùng phiên bản với web).
6. Nếu test mới **fail trên code hiện tại** và đó là bug thật: để test ở trạng thái `test.fails(...)` kèm comment `BUG: <mô tả>`, ghi vào báo cáo, **không tự sửa code tính năng**. Riêng bug bảo mật hoặc tiền thì dừng lại báo ngay.
7. Sau mỗi phần, trong từng app bị đụng tới: `npm run lint && npm run typecheck && npm run architecture:check && npm test` phải pass (Node ≥ 22).

## Phần A: Sắp xếp lại toàn bộ (chỉ di chuyển, đổi tên, tách file)
Làm lần lượt customer → operations → admin → mobile, mỗi app một commit.

1. **`tests/unit/` phản chiếu `src/`** theo `TESTING.md` mục 2: `unit/api/`, `unit/forms/`, `unit/hooks/`, `unit/lib/`, `unit/utils/`. Test đang nằm ở thư mục nhóm tự đặt (`unit/auth/`, `unit/billing/`, `unit/ui/`, `unit/navigation/`, `unit/mission/`, `unit/maintenance/`, `unit/weather/`, `unit/support/`, `unit/training/`, `unit/marketplace/`…) thì chuyển về đúng đường dẫn của file nguồn mà nó test. Ví dụ:
   - `customer/tests/unit/auth/auth-entry.test.mjs` → `tests/unit/utils/auth-entry.test.mjs` (test `src/utils/auth-entry.ts`).
   - `customer/tests/unit/auth/api-session.test.mjs` → `tests/unit/lib/api/index.test.mjs`.
   - `admin/tests/unit/navigation/workspace-tabs.test.mjs` → `tests/unit/lib/workspace-tabs.test.mjs`.
   - Một file test nhiều file nguồn (vd `vietqr-and-booking-price.test.ts`) thì **tách** thành `unit/utils/vietqr.test.ts` và `unit/forms/marketplace-forms.test.ts`.
2. **`tests/component/<feature>/`** phải đúng tên thư mục feature trong `src/components/`.
3. **Tách file trộn** (vừa đọc văn bản so regex, vừa chạy code): phần chạy code chuyển sang `tests/unit/...` bằng vitest (`import` thẳng từ `@/...`, bỏ `ts.transpileModule`/base64), phần regex giữ ở `tests/contract/`. Các file trộn hiện có:
   - customer: `ab-experiments-and-qa-fixes`, `api-origin`, `apple-auth-and-account-deletion`, `billing-email-contract`, `core-flows-logic`, `customer-workflows`, `marketplace-contracts`, `overnight-shopee-marketplace`, `realtime-ws`;
   - operations: `algorithms`, `mission-presentation`, `operations-marketplace-studio`;
   - admin: `admin-files`, `admin-marketplace-platform`, `airspace-and-permit`, `billing-receipt`, `business-route-contract`, `forms-layer`, `mail-otp-and-billing-email`, `new-capabilities`, `notification-modules`, `plan-stats`, `portal-guard-regression`, `ui-navigation`, `unified-navigation`, `weather-safety`, `webhook-contract`;
   - mobile `unit/`: `kyc-and-checkout-flow`, `marketplace-mobile`, `operations-portal`, `overnight-s1-flows` (phần đọc văn bản chuyển sang `contract/`).
4. **Đổi tên file contract đặt theo đợt** sang tên theo chủ đề: `overnight-*`, `new-capabilities`, `ab-experiments-and-qa-fixes`, `ui-ux-polish`, `core-flows-logic`, `critical-flows-contract`… (ví dụ `marketplace-catalog-contract.test.mjs`, `kyc-upload-contract.test.mjs`). Tên phải nói được nó canh giữ điều gì.
5. **Mobile chuyển sang vitest cho `tests/unit/`**: thêm `vitest.config.ts` (alias `@/` → `src/`, `coverage.include` = `src/{api,forms,hooks,lib,utils,shared}/**/*.{ts,tsx}`). Bỏ `registerHooks` trong test. `npm test` = `test:contract` (node --test) + `test:unit` (vitest). Hook/file nào import `react-native` thì mock module đó ở mức tối thiểu, hoặc để cho Maestro (không tính vào coverage).
6. Sau Phần A: chạy lại đối chiếu (giống cách đã làm ở commit `87fadc18`) rằng mọi assertion của file cũ có mặt nguyên vẹn ở file mới. Ghi kết quả vào báo cáo.

## Phần B: Viết đủ test
Thứ tự ưu tiên trong mỗi app: `api/` → `forms/` → `utils/` + `lib/` → `hooks/` → `components/`.

### Chỉ tiêu cho từng app
| Thư mục | Chỉ tiêu |
|---|---|
| `src/api/` | **Mọi file** có test: đúng route, method, payload, query string; xử lý lỗi HTTP (401/403/409/500) đúng như code. |
| `src/forms/` | **Mọi file**: validate (đúng/sai/biên), chuẩn hoá payload, map lỗi từ backend (`fields`, mã lỗi). |
| `src/utils/`, `src/lib/` | **Mọi file có logic** (bỏ qua file chỉ chứa hằng số hoặc type). Trường hợp biên: rỗng, null, số 0, múi giờ Asia/Ho_Chi_Minh, làm tròn tiền VND. |
| `src/hooks/` | Mọi hook **có logic** (trạng thái, optimistic update, rollback, polling, phân trang). Dùng `renderHook` + `QueryClientProvider` thật với `retry: false`. |
| `src/components/` | Các component **có trạng thái, gọi API hoặc đụng tới tiền, quyền, hồ sơ** (danh sách gợi ý bên dưới). Mỗi component ít nhất: 1 trường hợp thành công, 1 trường hợp lỗi, 1 trường hợp quyền hoặc dữ liệu rỗng. Không test component chỉ hiển thị tĩnh. |
| Mobile `src/shared/` | Mọi file logic (forms, lib, utils, hooks không dùng `react-native`). |

### Component cần test (tối thiểu; bổ sung nếu thấy component khác cùng tính chất)
- **customer:** đặt dịch vụ/checkout trong marketplace, thanh toán hoá đơn (VietQR, chuyển khoản), tạo và sửa nhiệm vụ, modal đăng nhập/đăng ký (OTP, Google/Apple), hồ sơ thanh toán, dự án/subscription, trung tâm hỗ trợ (gửi tin, trạng thái tin nhắn), `OfflineConnectionOverlay`.
- **operations:** điều phối/dispatch nhiệm vụ, nhận và từ chối việc, bảo trì (lịch, phiếu sửa chữa), SAR cockpit, simulation console, studio marketplace của nhà cung cấp (listing, đơn hàng), onboarding nhà cung cấp (các bước).
- **admin:** phân quyền (`RoleMatrix`, `PermissionEditor`, `TemplateEditor`, `AccessControl`), duyệt KYC nhà cung cấp, xác nhận thanh toán/hoàn tiền/bảng hoá đơn, vùng trời (`AirspaceZoneFormCard`, nhập toạ độ), webhook và device key (tạo, thu hồi, hiện secret một lần), quản lý người dùng (khoá/mở, đổi vai trò), cài đặt hệ thống, mail OTP.
- **mobile:** `uploadDocumentAsset` (dung lượng thật từ blob), lấy link tải mới, `core.ts` (refresh token, không gửi token tới URL có chữ ký), query cache, realtime WebSocket (kết nối lại), forms đăng nhập/nhiệm vụ.

### Cách làm
- Mỗi commit một nhóm nhỏ (ví dụ "customer: tests for src/api"), không gộp cả app vào một commit.
- Với mỗi test bảo vệ quyền, tiền hoặc bảo mật: **thử làm hỏng code** (bỏ điều kiện, đổi số) để chắc test fail, rồi khôi phục bằng `git checkout -- <file>`. Ghi lại mỗi lần thử vào báo cáo.

## Phần C: Khoá mức đã đạt trong CI
Sau Phần B, đặt ngưỡng trong `vitest.config.ts` của từng app (`coverage.thresholds`), lấy **bằng mức thực tế đạt được làm tròn xuống 2 điểm %**:
- toàn `src/`: một ngưỡng chung;
- `src/api/**`, `src/forms/**`, `src/utils/**`, `src/lib/**`: ngưỡng riêng, mục tiêu ≥ 80% dòng.

`npm test` trong CI phải chạy `vitest run --coverage` để ngưỡng có hiệu lực. Cập nhật bảng "Trạng thái chuyển đổi" trong `TESTING.md`.

## Mục tiêu dự kiến sau P7
| App | Coverage dòng toàn `src/` | Logic (api/forms/utils/lib) |
|---|---|---|
| customer | 35–45% | ≥ 80% |
| operations | 30–40% | ≥ 80% |
| admin | 30–40% | ≥ 80% |
| mobile (phần logic) | ≥ 60% | ≥ 80% |

Nếu không đạt thì giải thích vì sao trong báo cáo, đừng viết test cho có để đạt số.

## Báo cáo khi xong
1. Bảng số test trước/sau Phần A của từng app (phải bằng nhau), và kết quả đối chiếu assertion.
2. Cây thư mục `tests/` mới của từng app (`find tests -type d`).
3. Bảng coverage theo thư mục `src/` của từng app (trước và sau).
4. Danh sách file nguồn trong `api/`, `forms/`, `utils/`, `lib/` **chưa** có test, kèm lý do (vd chỉ chứa hằng số).
5. Danh sách bug tìm được (`test.fails`), mức độ, file và dòng.
6. Danh sách các lần thử làm hỏng code và kết quả.
7. Ngưỡng coverage đã đặt cho từng app.
