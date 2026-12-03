# P4: Hoàn tất database, dọn frontend, test edge

Repo `uav-pas-platform`. Prompt này hoàn tất phần còn dở của đợt sửa trước.
**Không** đụng code Java trong `backend/src/main/java`, trừ khi một mục dưới đây yêu cầu rõ.
Mỗi phần một commit.

## Quy tắc chung
- Không sửa, đổi tên hay di chuyển migration đã có (V1–V72). Chỉ được thêm migration mới.
- Không thêm thư viện nếu vài dòng code hoặc thư viện có sẵn làm được.
- Backend: `cd backend && ./mvnw spotless:apply && ./mvnw -B -Duav.build.directory=/tmp/uav-verify verify` phải pass.
- Web/mobile: trong thư mục bị đụng tới, `npm run lint && npm run typecheck && npm run architecture:check && npm test` phải pass.
- Text hiển thị cho người dùng phải dùng i18n, có đủ vi/en/ja.

## Phần 1: Hoàn tất V73 (đang làm dở, chưa commit)
Các file: `V73__neutralize_seed_demo_accounts.sql`, `SeedDemoAccountsNeutralizedMigrationTest.java`, `FlywayMigrationGovernanceTest.java` (đã sửa).
- Đã đối chiếu với DB production: điều kiện `WHERE` của V73 khớp **đúng 7 tài khoản** đang có trên prod (`aerogrid_inspect`, `demo_customer`, `demo_fleet`, `demo_fleet_north`, `demo_pilot`, `mekong_agrodrone`, `skysurvey_vn`). Trên prod, các tài khoản `demo_*` đang dùng email `@uav.local`. **Giữ nguyên điều kiện WHERE hiện tại.**
- Test phải kiểm tra được 3 điều: sau migration không còn user seed nào có email ngoài `@demo.invalid`; không còn user nào dùng hash cũ `$2a$10$7EqJtq98hPqEX7fNZaFWoO…`; một user thật trùng username nhưng khác email thì **không** bị đổi.
- Chạy `verify`, rồi commit.

## Phần 2: Dữ liệu demo không được vào migration nữa
1. Tạo `backend/src/main/resources/db/seed/` (để một file `README.md` ngắn giải thích mục đích). Chỉ nạp thư mục này ở local/staging qua `spring.flyway.locations=classpath:db/migration,classpath:db/seed` trong profile tương ứng. Production không bao giờ nạp.
2. Thêm `scripts/check-migrations.mjs` và gọi nó trong job backend của `.github/workflows/ci.yml`. Script fail khi:
   - hai file trùng số version;
   - file mới (so với `origin/main`) có version nhỏ hơn version lớn nhất trên `origin/main`;
   - file mới trong `db/migration/` có tên chứa `seed` hoặc `demo`.

   Nếu `FlywayMigrationGovernanceTest` đã kiểm tra một phần các điều này thì **không lặp lại**; script chỉ kiểm tra phần test chưa làm được (so với `origin/main`).
3. Thêm test cho script bằng `node --test`.
4. Ghi quy tắc này vào tài liệu quy chuẩn migration trong `docs/architecture/` (tạo `BACKEND_DATABASE_MIGRATIONS.md` nếu chưa có).

## Phần 3: Frontend
1. `admin/src/components/billing/invoices/AdminInvoicesPanel.tsx`: bảng `table-fixed w-full` thiếu `min-w`, nên ở khoảng 700px cột item co về gần 0.
   - Thêm `min-w-[760px]` để bảng cuộn ngang trong container `overflow`.
   - Đổi tiêu đề cột viết cứng "Hạn / Thu" thành key i18n.
2. `customer/src/styles/globals.css` (khoảng dòng 253 và trong media query `40rem`): padding đáy 5.5rem không đủ chỗ cho 2 nút nổi xếp chồng (hỗ trợ + trợ lý).
   - Tính chiều cao thật của 2 nút cộng khoảng cách, rồi đặt padding đủ để dòng cuối luôn bấm được ở 375px và 1440px.
   - Không đổi admin/operations.
3. `customer/next-env.d.ts` đang trỏ tới `.next/dev/types/...` (file chỉ sinh ra khi chạy `next dev`).
   - Revert về nội dung chuẩn do `next build` sinh ra.
   - Kiểm tra cả `operations/` và `admin/`.
   - Thêm `next-env.d.ts` vào `.gitignore` của từng cổng nếu tài liệu Next 16 khuyên làm vậy. Nếu không thì giữ file nhưng ở bản chuẩn.
4. `customer/tests/e2e/ui-ux-suite.mjs` chưa được script nào gọi. Thêm `"test:ui-ux": "node tests/e2e/ui-ux-suite.mjs"` vào `customer/package.json`. Không đưa vào CI ở prompt này.

## Phần 4: Edge KV260 (`edge/kv260/`)
Đã có 14 test trong `tests/test_agent.py`.
1. Đo coverage:
   ```bash
   python3 -m pip install coverage   # chỉ để đo, không thêm vào requirements.txt
   cd edge/kv260 && coverage run -m unittest discover -s tests && coverage report -m
   ```
2. Thêm test cho các trường hợp dưới đây, **chỉ những trường hợp chưa có**:
   - `offline_spool.py`: file spool hỏng hoặc ghi dở khi khởi động lại; đĩa đầy; gửi lại sau khi có mạng mà không trùng, không mất bản ghi.
   - `mavlink_bridge.py`: mất kết nối rồi kết nối lại; gói tin sai định dạng không làm crash vòng lặp.
   - `cloud_client.py`: server trả 401, 5xx hoặc timeout thì dữ liệu đi vào spool, không bị mất.
3. Có thể tách test mới thành các file theo module (`tests/test_offline_spool.py`…), nhưng không di chuyển test cũ.
4. **Không đổi logic điều khiển phần cứng** (MAVLink, DPU). Nếu tìm thấy bug ở đó thì ghi vào báo cáo, không tự sửa.

## Báo cáo khi xong
- Danh sách commit.
- Kết quả backend `verify` (số test, coverage), test từng cổng web, test mobile.
- Coverage edge trước và sau.
- Bug tìm thấy nhưng không sửa.
