# P5: Làm production chạy ổn định

Repo `uav-pas-platform`. Bạn chỉ sửa **file trong repo** (compose, Dockerfile, script, workflow, docs, code backend khi được nêu rõ).
**Không SSH vào server, không deploy.** Người vận hành sẽ tự áp dụng theo hướng dẫn bạn viết.
Mỗi phần một commit.

## Thực tế trên VPS production (đã kiểm tra ngày 04/12/2026)
- 1 VPS: 4 CPU, **7,8 GB RAM**, swap 4 GB (đang dùng 2,9 GB), ổ 50 GB (đã dùng 71%).
- Máy **dùng chung** với 3 dự án khác (vju-club, quiz-all1, tta), tổng cộng 23 container. UAV có cả prod (`uav-pas-*`) lẫn staging (`uav-pas-staging-*`).
- Các container của dự án khác đều có giới hạn RAM. **5 container UAV đều không có giới hạn** (`mem=0`).
- Kernel đã kill một process `java` vì hết RAM (OOM) ngày 23/11 lúc 16:08, đúng lúc deploy.
- Docker build cache **17 GB**, tức là image đang được build ngay trên VPS.
- RAM thực tế đang dùng: backend UAV prod khoảng 485 MB, staging backend khoảng 445 MB, mỗi cổng Next.js 6–75 MB, postgres khoảng 30 MB.
- Backend chạy bằng `root`, lệnh chạy chỉ là `java -Duser.timezone=Asia/Ho_Chi_Minh -jar app.jar`. Backend và 3 cổng web không có healthcheck.
- **UAV không có backup tự động.** `/opt/uav-pas/backups` chỉ có các bản dump thủ công trước deploy, bản mới nhất là 23/11. Cron của máy có backup cho vju-club và quiz-all1, không có cho UAV.
- Không có cron giám sát hay cảnh báo cho UAV (vju-club thì có `vju-club-healthcheck`).
- Code nằm ở `/opt/uav-pas`, file env là `/opt/uav-pas/deploy/.env.production`.

## Quy tắc chung
- Backend: `./mvnw spotless:apply && ./mvnw -B -Duav.build.directory=/tmp/uav-verify verify` phải pass. Web: `npm run lint && npm run typecheck && npm test`.
- Mọi script shell dùng `set -euo pipefail`, không in secret, không ghi secret vào log.

## Phần 1: Backup tự động hằng ngày (làm trước)
1. Thêm `deploy/scripts/backup-daily.sh`:
   - `docker exec uav-pas-postgres-1 pg_dump -Fc` ra `/opt/uav-pas/backups/uav_pas-daily-YYYYMMDD-HHMM.dump`, chmod 600.
   - Giữ 14 bản gần nhất, xóa bản cũ hơn. Chỉ xóa file khớp mẫu `uav_pas-daily-*`, **không đụng các bản `predeploy`**.
   - Đẩy bản mới lên bucket R2 `uavpas-backups` như DEPLOY.md mục 9 mô tả. Dùng công cụ DEPLOY.md đã chọn (rclone hoặc aws cli); nếu DEPLOY.md chưa chọn thì dùng `rclone`.
   - Tên container và DB đọc từ biến môi trường, có giá trị mặc định.
2. Nối với script đã có `deploy/scripts/verify-backup-restore.sh`: thêm cờ để kiểm tra bản daily mới nhất.
3. Thêm `deploy/cron/uav-pas`: file cron dạng `/etc/cron.d` với backup lúc 02:30 hằng ngày, verify restore Chủ nhật 04:00, log ra `/var/log/uav-pas-backup.log`.
4. DEPLOY.md mục 9: viết các bước cài đặt (copy file cron, cấu hình rclone, chạy thử một lần).

## Phần 2: Không build image trên VPS
CD (`.github/workflows/cd-staging-production.yml`) đã build và đẩy image lên GHCR.
1. Đọc `deploy/scripts/remote-deploy.sh` và workflow CD. Xác định xem deploy đang `docker compose build` trên VPS hay `pull` image từ GHCR.
2. Nếu vẫn build trên VPS thì chuyển sang chỉ `pull` theo tag `sha-<commit>` bằng `deploy/docker-compose.ghcr.yml`, cho cả prod và staging. Rollback (`rollback.yml`) phải vẫn hoạt động với tag cũ.
3. DEPLOY.md: thêm bước dọn một lần `docker builder prune -f` và ghi rõ là từ giờ không build trên VPS nữa.

## Phần 3: Giới hạn RAM, healthcheck, không chạy root
Áp dụng cho `deploy/docker-compose.prod.yml`, `deploy/docker-compose.ghcr.yml`, và file compose của staging nếu có.
1. `mem_limit` (với Compose v2 có thể dùng `deploy.resources.limits.memory`, chọn đúng cú pháp compose đang dùng ở các dự án khác trên VPS):
   - Prod: backend `1g`, postgres `512m`, mỗi cổng web `256m`.
   - Staging: backend `768m`, postgres `384m`, mỗi cổng web `192m`.
   - Ghi comment giải thích: VPS 7,8 GB dùng chung 4 dự án.
2. `backend/Dockerfile`:
   - Đổi ENTRYPOINT thành `java -XX:MaxRAMPercentage=70 -XX:+ExitOnOutOfMemoryError -Duser.timezone=Asia/Ho_Chi_Minh -jar app.jar`.
   - Tạo user thường và `USER app`. Đảm bảo user này đọc được `/backups` (mount `:ro`) và ghi được các thư mục ứng dụng cần ghi.
3. Kiểm tra Dockerfile 3 cổng web: container đang chạy bằng `node` (đã đúng), giữ nguyên.
4. `healthcheck`:
   - Backend gọi `/actuator/health/liveness`: interval 15s, timeout 5s, retries 5, start_period 120s.
   - Mỗi cổng web gọi trang gốc. Dùng `wget` hoặc `curl` nếu image có; nếu không thì `node -e "fetch('http://127.0.0.1:3100').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"`.
   - Cổng web: `depends_on: backend: condition: service_healthy`.
5. Chạy thử local: `docker compose up --build`, đợi mọi service `healthy`, ghi output `docker compose ps` vào báo cáo.

## Phần 4: Cảnh báo khi sập
1. `deploy/scripts/healthcheck-cron.sh`:
   - Kiểm tra `https://api.uav.all1.vn/actuator/health`, trang gốc 3 cổng, dung lượng đĩa `/` (cảnh báo khi trên 85%), swap (cảnh báo khi trên 80%), và tuổi bản backup daily mới nhất (cảnh báo khi cũ hơn 26 giờ).
   - Gửi tới `ALERT_WEBHOOK_URL` dạng JSON `{"text": ...}`.
   - Mỗi sự cố chỉ báo 1 lần, và báo khi đã phục hồi (lưu trạng thái trong `/var/tmp/uav-pas-health/`).
2. Thêm dòng chạy mỗi phút vào `deploy/cron/uav-pas`.
3. DEPLOY.md mục 10: hướng dẫn cài đặt. Giữ khuyến nghị dùng thêm dịch vụ uptime bên ngoài VPS.

## Phần 5: Backend không nuốt lỗi
1. Lập bảng 37 chỗ `catch (Exception …)` trong `backend/src/main/java`, phân nhóm:
   - (a) việc phụ (thông báo, webhook): giữ nguyên, nhưng phải có `log.warn` kèm id liên quan;
   - (b) đang che lỗi của luồng chính (ghi DB, tiền, trạng thái nhiệm vụ): sửa;
   - (c) bắt rồi ném lại: giữ nguyên.
2. Chỉ sửa nhóm (b). Mỗi chỗ sửa có một test chứng minh lỗi giờ được báo ra.
3. Liệt kê những chỗ `catch` exception đến từ một bean `@Transactional` khác. Transaction đã bị đánh dấu rollback, nên sẽ gặp `UnexpectedRollbackException`. Chỉ ghi vào báo cáo, không tự sửa.

## Phần 6: Thời hạn access token (chỉ khi an toàn)
Access token hiện sống 24h. Backend đã có refresh token.
- Kiểm tra cả 3 cổng web (`src/lib/api`), mobile (`mobile/src/lib/api/core.ts`) và WebSocket realtime: có tự refresh hoặc kết nối lại khi token hết hạn không.
- Chỉ khi **cả 4** client đều tự refresh được thì hạ mặc định `app.jwt.expiration-ms` xuống `3600000` (1 giờ). Nếu không thì dừng và ghi lý do.

## Phần 7: Đo tải một lần
1. `deploy/load/smoke.js` (k6), chạy bằng `docker run --rm -i -e BASE_URL=... grafana/k6 run - < deploy/load/smoke.js`. Không thêm k6 vào dependency của project nào.
2. Kịch bản: các API đọc công khai (marketplace public, i18n, site info), đăng nhập một tài khoản test rồi gọi danh sách nhiệm vụ. Tải 10, 30 rồi 50 người dùng ảo, mỗi mức 2 phút. Ngưỡng: p95 < 800ms, lỗi < 1%. Mức tải thấp vì staging dùng chung VPS với prod.
3. Script **từ chối chạy** nếu `BASE_URL` là production (`uav.all1.vn` hoặc `api.uav.all1.vn` không có tiền tố staging). Không gọi endpoint gửi OTP/email.
4. Viết hướng dẫn chạy và mẫu báo cáo trong `docs/reports/load-baseline.md`. Bạn không tự chạy với server thật.

## Báo cáo khi xong
- Danh sách commit.
- Output `docker compose ps` lúc chạy local.
- Bảng 37 chỗ catch, quyết định ở phần 6.
- **Danh sách việc người vận hành phải tự làm trên VPS**, theo thứ tự, mỗi việc kèm lệnh cụ thể.
