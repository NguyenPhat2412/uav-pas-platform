# Triển khai UAV PAS lên VPS

Kiến trúc: **một domain `https://uav.all1.vn`**.

```
Trình duyệt ──HTTPS──> nginx trên VPS (chứng chỉ Let's Encrypt qua certbot)
                                                      ├─ /api/**          → backend  127.0.0.1:18080 (Spring Boot)
                                                      ├─ /actuator/health → backend
                                                      └─ /**              → frontend 127.0.0.1:13100 (Next.js)
Ảnh/tệp: trình duyệt ⇄ Cloudflare R2 (bucket uavpas) qua URL ký tạm thời
PostgreSQL: chỉ trong mạng Docker, không mở cổng ra ngoài
```

Vì sao không dùng `api.uav.all1.vn`: SSL miễn phí của Cloudflare chỉ phủ `*.all1.vn` (một cấp), không phủ tên hai cấp.
Chạy chung một domain cũng giúp cookie đăng nhập chỉ thuộc `uav.all1.vn` và không cần CORS giữa web và API.

Các file trong thư mục này:

| File | Dùng để |
|---|---|
| `docker-compose.ghcr.yml` | stack chạy bằng image bất biến từ GitHub Container Registry (dùng cho cả `staging` & `production`) |
| `docker-compose.prod.yml` | stack build trực tiếp từ mã nguồn trên VPS (dự phòng khi chạy tay) |
| `scripts/remote-deploy.sh` | script cập nhật không gián đoạn, sao lưu DB trước migration, kiểm tra `/actuator/health` và tự động rollback |
| `.env.production` | cấu hình thật Production (R2, mật khẩu DB, JWT). **Không commit, không gửi qua chat.** |
| `.env.production.example` | bản mẫu Production không có bí mật |
| `.env.staging.example` | bản mẫu Staging cô lập (`uav-staging.all1.vn`, cổng `28080` / `23100`, DB `uav_pas_staging`) |
| `nginx/uav.all1.vn.conf` | server block Production cho nginx trên VPS |
| `nginx/uav-staging.all1.vn.conf` | server block Staging cho nginx trên VPS (chặn index tìm kiếm) |
| mục 10 & 11 bên dưới | giám sát uptime, log, chứng chỉ và quy trình tự động CI/CD `Staging → Production` trên GitHub |

---

## 0. Trước khi bắt đầu (bảo mật)

Mật khẩu root đã từng được gửi qua chat, nên hãy đổi nó và chuyển sang đăng nhập bằng SSH key.

Trên **máy Mac**:

```bash
ssh-keygen -t ed25519 -C "uav-pas-deploy"        # bỏ qua nếu đã có ~/.ssh/id_ed25519
ssh-copy-id root@160.22.123.184
ssh root@160.22.123.184                          # thử đăng nhập bằng key
```

Trên **VPS**:

```bash
passwd                                           # đặt mật khẩu root mới
```

## 1. Kiểm tra VPS

```bash
ssh root@160.22.123.184
free -h                                          # build Next.js + Maven cần khoảng 3 GB RAM (kể cả swap)
docker --version; docker compose version
nginx -v
ss -ltnp | grep -E ':(80|443|13100|18080) '      # 13100/18080 phải đang trống
ls /etc/nginx/sites-enabled/                     # xem trang âm nhạc đang được cấu hình ở đâu
```

Nếu RAM dưới 3 GB, thêm swap:

```bash
fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

Nếu chưa có Docker:

```bash
curl -fsSL https://get.docker.com | sh
```

## 2. Chép mã nguồn và cấu hình lên VPS

Trên **máy Mac**, tại thư mục gốc repo (`uav-pas-platform`):

```bash
rsync -az --delete \
  --exclude node_modules --exclude .next --exclude target --exclude .git --exclude .claude \
  --exclude .DS_Store --exclude .idea --exclude .vscode \
  --exclude '/.env' --exclude '/backend/.env' --exclude '/frontend/.env' --exclude '.env.local' \
  --exclude 'deploy/.env.production' --exclude 'deploy/build.log' \
  --exclude 'docs/archive' --exclude '/backups' \
  ./ root@160.22.123.184:/opt/uav-pas/
scp deploy/.env.production root@160.22.123.184:/opt/uav-pas/deploy/.env.production
ssh root@160.22.123.184 'chmod 600 /opt/uav-pas/deploy/.env.production'
```

> Dùng `rsync` thay vì `git clone`, vì trên máy còn nhiều thay đổi chưa commit. Sau khi commit và push đầy đủ, có thể chuyển sang `git pull`.
>
> `--exclude '/backups'` là bắt buộc: `--delete` sẽ xóa mọi thứ trên VPS không có trong repo, kể cả bản sao lưu hằng ngày ở `/opt/uav-pas/backups` (mục 9).

Nếu có số hotline điều phối, sửa `NEXT_PUBLIC_DISPATCH_HOTLINE` trong `/opt/uav-pas/deploy/.env.production` trước khi build.

## 3. Build và chạy

Trên **VPS**:

```bash
cd /opt/uav-pas/deploy
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f backend   # chờ dòng "Started UavPlatformApplication", Ctrl+C để thoát
curl -s http://127.0.0.1:18080/actuator/health                                          # {"status":"UP"...}
curl -sI http://127.0.0.1:13100 | head -1                                                # HTTP/1.1 200
```

Lần đầu khởi động, Flyway tự tạo toàn bộ bảng trong database mới.

## 4. Cloudflare

- **DNS**: bản ghi `uav` đã trỏ về VPS `160.22.123.184` (đang chạy).
- **R2 → uavpas → Settings → CORS Policy**: phải có `https://uav.all1.vn` trong `AllowedOrigins` (dùng JSON đã gửi trước đó).

## 5. nginx + HTTPS (certbot, giống các site khác trên VPS)

Trên **VPS**:

```bash
cp /opt/uav-pas/deploy/nginx/uav.all1.vn.conf /etc/nginx/sites-available/uav.all1.vn
ln -sf /etc/nginx/sites-available/uav.all1.vn /etc/nginx/sites-enabled/uav.all1.vn
nginx -t && systemctl reload nginx
certbot --nginx -d uav.all1.vn --redirect      # tự thêm HTTPS, tự gia hạn
```

API chạy ở tên miền riêng `api.uav.all1.vn` (frontend gọi API qua địa chỉ này):

```bash
cp /opt/uav-pas/deploy/nginx/api.uav.all1.vn.conf /etc/nginx/sites-available/api.uav.all1.vn
ln -sf /etc/nginx/sites-available/api.uav.all1.vn /etc/nginx/sites-enabled/api.uav.all1.vn
nginx -t && systemctl reload nginx
certbot --nginx -d api.uav.all1.vn --redirect
```

Đi kèm trong `.env.production`: `NEXT_PUBLIC_API_URL=https://api.uav.all1.vn` (phải build lại frontend) và
`APP_COOKIE_DOMAIN=uav.all1.vn` để cookie phiên và `XSRF-TOKEN` dùng chung giữa hai host. `uav.all1.vn/api/**` vẫn
được giữ cho các liên kết cũ.

Không có server block này thì `uav.all1.vn` rơi vào site `banquyenviet.vn` (site đó khai báo `server_name … _` để bắt mọi domain).
Khi chạy lại `cp` sau này, các dòng HTTPS do certbot thêm sẽ mất: chạy lại lệnh `certbot --nginx -d uav.all1.vn --redirect`.

**Trang "đang nâng cấp"**: khi container của một cổng đang tắt hoặc khởi động lại, nginx hiện
`deploy/nginx/pages/uav-upgrading.html` (chú UAV, tự thử lại sau 30 giây) thay cho "502 Bad Gateway". nginx đọc tệp này
trực tiếp trên VPS nên phải chép cả thư mục `deploy/nginx/pages/`, và người dùng chạy nginx phải đọc được nó:

```bash
sudo -u www-data test -r /opt/uav-pas/deploy/nginx/pages/uav-upgrading.html && echo "nginx đọc được"
```

Nếu cấu hình trên VPS đã có HTTPS, đừng `cp` đè: thêm khối `location = /uav-upgrading.html` và dòng
`error_page 502 504 =503 /uav-upgrading.html;` ở ba `location` của các cổng vào tệp đang chạy, rồi
`nginx -t && systemctl reload nginx`.

## 6. Kiểm tra

```bash
curl -s https://api.uav.all1.vn/actuator/health    # {"status":"UP"...}
curl -s -o /dev/null -w "%{http_code}\n" https://api.uav.all1.vn/api/v1/auth/me   # 401 khi chưa đăng nhập
curl -s -o /dev/null -w "%{http_code}\n" https://uav.all1.vn/customer/login   # 200
```

Mở `https://uav.all1.vn` trên trình duyệt, đăng ký, rồi thử tải ảnh đại diện ở trang **Tài khoản** để kiểm tra R2.

## 7. Tạo tài khoản quản trị đầu tiên

Database mới không có admin. Đăng ký một tài khoản tại `https://uav.all1.vn/customer/register`, rồi nâng quyền trên **VPS**:

```bash
cd /opt/uav-pas/deploy
docker compose --env-file .env.production -f docker-compose.prod.yml exec postgres \
  psql -U uav_pas -d uav_pas -c "UPDATE users SET role='ROLE_ADMIN' WHERE email='EMAIL_CUA_BAN';"
```

Sau đó đăng nhập lại tại `https://uav.all1.vn/admin/login`.

## 8. Cập nhật phiên bản mới

Thư mục `.git` không được rsync lên VPS, nên mã commit và thời điểm build phải lấy trên **máy Mac** rồi truyền sang.
Chúng được gắn vào image backend (build args `APP_VERSION`, `APP_GIT_COMMIT`, `APP_BUILD_TIME`) và hiện ở
**Quản trị → Hạ tầng → Triển khai**. Build mà không truyền thì trang hiện `unknown`, hệ thống vẫn chạy bình thường.

```bash
# trên Mac, tại thư mục gốc repo: chạy lại lệnh rsync ở bước 2 (không cần scp lại .env.production nếu không đổi), rồi:
BUILD_ENV="APP_VERSION=$(git describe --tags --always --dirty) \
APP_GIT_COMMIT=$(git rev-parse --short HEAD)$(git diff --quiet HEAD || echo -dirty) \
APP_BUILD_TIME=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
ssh root@160.22.123.184 "cd /opt/uav-pas/deploy && $BUILD_ENV \
  docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build"
```

Hậu tố `-dirty` nghĩa là bản build có thay đổi chưa commit. Biến shell được ưu tiên hơn `--env-file`, nên không cần
(và không nên) ghi ba biến này vào `.env.production`.

## 9. Sao lưu database (Google Drive + giữ 3 bản mới nhất trên VPS)

Bản sao lưu phải nằm ngoài VPS: nếu VPS hỏng ổ đĩa thì bản nằm trên chính nó cũng mất theo.
Script `deploy/scripts/backup-db.sh` thực hiện đồng bộ:
1. Dump PostgreSQL bằng `pg_dump --format=custom --compress=9 --no-owner` và kiểm tra đọc được bằng `pg_restore --list`.
2. Đẩy bản dump lên **Google Drive** (`gdrivebackup:uav-pas-backups/db/daily/`, giữ 30 ngày; riêng Chủ nhật sao thêm sang `weekly/`, giữ 180 ngày) **trước khi** dọn bản cũ trên VPS.
3. Chỉ giữ đúng **3 bản mới nhất** (`KEEP_LOCAL_COPIES=3`) tại `/opt/uav-pas/backups/db/daily/` để tiết kiệm đĩa VPS.
4. Ghi mốc thời gian vào `/opt/uav-pas/backups/LAST_SUCCESS` để trang **Quản trị → Hạ tầng & Sức khoẻ hệ thống** hiển thị trạng thái `OK`.

**9.1. Cài `rclone` và kết nối Google Drive trên VPS (làm một lần)**

```bash
apt-get update && apt-get install -y rclone
rclone config
# Chọn: n (New remote)
# name> gdrivebackup
# Storage> drive   (Google Drive)
# client_id / client_secret> để trống (Enter) hoặc dùng OAuth client riêng của bạn
# scope> 1         (Full access, hoặc 3 nếu chỉ muốn truy cập thư mục do rclone tạo)
# Use web browser to automatically authenticate?> n  (vì VPS không có trình duyệt)
# -> Trên máy Mac đã cài rclone, chạy lệnh `rclone authorize "drive"` rồi dán token JSON về VPS
chmod 600 /root/.config/rclone/rclone.conf
rclone mkdir gdrivebackup:uav-pas-backups/db/daily
rclone mkdir gdrivebackup:uav-pas-backups/db/weekly
rclone lsd gdrivebackup:uav-pas-backups/db
```

Token trong `/root/.config/rclone/rclone.conf` chỉ nằm trên VPS (`chmod 600`); không ghi vào repo, không gửi qua chat.

**9.2. Cài cron sao lưu hằng ngày (`deploy/scripts/backup-db.sh`)**

```bash
chmod 700 /opt/uav-pas/deploy/scripts/backup-db.sh
cat > /etc/cron.d/uav-pas-backup <<'CRON'
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
0 3 * * * root COMPOSE_PROJECT=uav-pas KEEP_LOCAL_COPIES=3 OFFSITE_REMOTE=gdrivebackup:uav-pas-backups/db /opt/uav-pas/deploy/scripts/backup-db.sh >> /var/log/uav-pas-backup.log 2>&1
CRON
chmod 644 /etc/cron.d/uav-pas-backup

# Chạy thử ngay 1 lần và kiểm tra kết quả cả trên VPS lẫn Google Drive:
/opt/uav-pas/deploy/scripts/backup-db.sh
ls -lh /opt/uav-pas/backups/db/daily/
cat /opt/uav-pas/backups/LAST_SUCCESS
rclone ls gdrivebackup:uav-pas-backups/db/daily/
```

Nếu script lỗi ở bất kỳ bước nào (kể cả lỗi đẩy Google Drive), `LAST_SUCCESS` sẽ không được cập nhật và các bản local cũ **không bị xoá**.

**9.3. Thử khôi phục (tự động hằng tuần bằng `deploy/scripts/verify-backup-restore.sh`)**

Bản sao lưu chỉ có giá trị khi khôi phục được. Script `deploy/scripts/verify-backup-restore.sh` (và wrapper `verify-backup.sh`) tự tạo container `postgres:16-alpine` tạm, bung bản mới nhất trong `/opt/uav-pas/backups` (tự nhận cả `db/daily/*.dump` lẫn `*.sql.gz`), kiểm tra `flyway_schema_history` không có migration lỗi, đếm bản ghi `users`/`missions`/`invoices`, ghi `LAST_RESTORE_VERIFIED` rồi tự xoá container tạm mà không chạm vào DB production:

```bash
chmod 700 /opt/uav-pas/deploy/scripts/verify-backup-restore.sh /opt/uav-pas/deploy/scripts/verify-backup.sh
BACKUP_DIR=/opt/uav-pas/backups /opt/uav-pas/deploy/scripts/verify-backup-restore.sh
```

Lịch đề xuất chạy **hằng tuần** (04:30 sáng Chủ nhật):

```cron
30 4 * * 0 root BACKUP_DIR=/opt/uav-pas/backups /opt/uav-pas/deploy/scripts/verify-backup-restore.sh >> /var/log/uav-pas-verify-backup.log 2>&1
```

## 10. Giám sát

Ứng dụng không được phép điều khiển Docker hay chạy lệnh trên VPS. Trang **Quản trị → Hạ tầng** chỉ *đọc*:
phiên bản đang chạy, lịch sử migration, hạn chứng chỉ TLS, bản sao lưu, dung lượng R2, database, cấu hình email.
Mọi thao tác thay đổi (khởi động lại, khôi phục, gia hạn chứng chỉ, xem log container) làm qua SSH như dưới đây,
vì cấp quyền Docker cho ứng dụng web đồng nghĩa cấp quyền root trên VPS cho bất kỳ ai chiếm được một tài khoản admin.

**10.1. Theo dõi uptime và cảnh báo**

Nên dùng dịch vụ **bên ngoài VPS** (UptimeRobot, Better Stack, Healthchecks…): nếu VPS chết thì công cụ giám sát chạy
trên chính nó cũng chết theo và không báo được.

- Monitor kiểu HTTP(S) keyword: URL `https://uav.all1.vn/actuator/health`, từ khoá `"UP"`, chu kỳ 1–5 phút.
- Thêm một monitor cho `https://uav.all1.vn/` (trang web, mong đợi 200).
- Bật cảnh báo qua email/Telegram, và cảnh báo hết hạn SSL nếu dịch vụ có (thường báo trước 14 ngày).

Bổ sung song song với giám sát ngoài VPS, cài script nội bộ `deploy/scripts/healthcheck-cron.sh` chạy mỗi phút để kiểm tra `/actuator/health`, trang gốc 3 cổng web (`customer`, `operations`, `admin`) và dung lượng ổ đĩa VPS (cảnh báo khi vượt `85%`, vì PostgreSQL và thư mục backup cùng nằm trên ổ đĩa này). Script lưu trạng thái tại `/var/tmp/uav-pas-healthcheck` để mỗi sự cố chỉ báo 1 lần và tự báo lại khi hệ thống phục hồi:

```bash
chmod 700 /opt/uav-pas/deploy/scripts/healthcheck-cron.sh
# Tạo file chứa webhook (Slack / Discord / Telegram gateway tương thích JSON {"text": ...}), chỉ root đọc được:
cat > /opt/uav-pas/deploy/.env.alerts <<'EOF'
ALERT_WEBHOOK_URL=https://hooks.slack.com/services/REPLACE/ME/HERE
EOF
chmod 600 /opt/uav-pas/deploy/.env.alerts

# Cài cron chạy mỗi phút (không truyền URL webhook trực tiếp trên dòng lệnh crontab):
cat > /etc/cron.d/uav-pas-healthcheck <<'CRON'
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
* * * * * root set -a; source /opt/uav-pas/deploy/.env.alerts; set +a; /opt/uav-pas/deploy/scripts/healthcheck-cron.sh >> /var/log/uav-pas-healthcheck.log 2>&1 || true
CRON
chmod 644 /etc/cron.d/uav-pas-healthcheck
```

> Luôn giữ dịch vụ uptime **bên ngoài VPS** (UptimeRobot / Better Stack) song song với cron trên — nếu cả VPS mất điện hoặc rớt mạng, cron cục bộ sẽ không gửi được cảnh báo.

Nếu muốn tự host, chạy **Uptime Kuma** trên VPS, chỉ mở trên 127.0.0.1 và truy cập qua SSH tunnel:

```bash
docker run -d --name uptime-kuma --restart unless-stopped \
  --log-opt max-size=10m --log-opt max-file=3 \
  -p 127.0.0.1:3001:3001 -v uptime-kuma:/app/data louislam/uptime-kuma:1
# trên Mac: ssh -L 3001:127.0.0.1:3001 root@160.22.123.184  rồi mở http://localhost:3001
```

`/actuator/health` công khai chỉ trả `UP/DOWN`. Chi tiết (mail, sao lưu, TLS, webhook…) nằm ở **Quản trị → Sức khoẻ
hệ thống**, cần đăng nhập admin.

**10.2. Log container**

```bash
cd /opt/uav-pas/deploy
C="docker compose --env-file .env.production -f docker-compose.prod.yml"
$C ps                                   # trạng thái, số lần restart
$C logs --tail 200 backend              # 200 dòng cuối
$C logs -f --since 10m backend          # theo dõi trực tiếp 10 phút gần nhất, Ctrl+C để thoát
$C logs --since 1h backend | grep -E 'ERROR|WARN'
docker stats --no-stream                # CPU/RAM từng container
```

Log Docker mặc định không bao giờ xoay vòng và có thể làm đầy ổ đĩa. `docker-compose.prod.yml` đã giới hạn mỗi
container 5 file × 20 MB (`logging: json-file max-size/max-file`). Cấu hình này chỉ áp dụng cho container tạo mới:
lần `up -d --build` tiếp theo sẽ tạo lại container. Kiểm tra:

```bash
docker inspect --format '{{.HostConfig.LogConfig}}' $($C ps -q backend)   # {json-file map[max-file:5 max-size:20m]}
df -h /; docker system df                                                  # dung lượng ổ đĩa, image, volume
```

**10.3. Chứng chỉ HTTPS (certbot)**

```bash
certbot certificates                    # hạn của chứng chỉ uav.all1.vn trên nginx
systemctl list-timers | grep certbot    # timer tự gia hạn phải đang chạy
certbot renew --dry-run                 # thử gia hạn, không thay chứng chỉ thật
```

Trang **Hạ tầng → Triển khai** kiểm tra chứng chỉ mà trình duyệt nhìn thấy tại `APP_PUBLIC_URL`
(mỗi giờ một lần, báo vàng khi còn dưới 14 ngày). Nếu bản ghi DNS `uav` bật proxy Cloudflare (đám mây màu cam),
đó là chứng chỉ của Cloudflare, không phải của certbot: khi đó vẫn phải kiểm tra `certbot certificates` trên VPS.

**10.4. Sao lưu trong trang quản trị**

Thư mục `/opt/uav-pas/backups` (mục 9) được gắn **chỉ đọc** vào backend tại `/backups` (`APP_BACKUP_DIR`).
Trang **Hạ tầng → Sao lưu** đọc `LAST_SUCCESS` và danh sách `*.sql.gz`, báo **quá hạn** khi bản cuối cũ hơn 36 giờ
(`APP_BACKUP_STALE_AFTER_HOURS`). Ứng dụng không thấy bucket `uavpas-backups`: kiểm tra bản off-site bằng
`rclone ls r2backup:uavpas-backups/db/`. Khôi phục chỉ làm qua SSH theo mục 9.4.

## Xử lý sự cố

| Triệu chứng | Kiểm tra |
|---|---|
| Lỗi 502 | `docker compose ... ps`; backend/frontend đã chạy chưa; `curl 127.0.0.1:18080/actuator/health` |
| Lỗi SSL 525/526 | `certbot certificates`; `nginx -t`; chạy lại `certbot --nginx -d uav.all1.vn` |
| Đăng nhập xong bị đăng xuất ngay | `APP_COOKIE_SECURE=true` yêu cầu HTTPS; nginx phải gửi `X-Forwarded-Proto https` |
| Tải ảnh lên báo lỗi | CORS của bucket R2 thiếu `https://uav.all1.vn` |
| Build bị dừng giữa chừng (killed) | Thiếu RAM; thêm swap ở bước 1 |
| Trang Hạ tầng → Sao lưu báo "Thiếu" | `ls -l /opt/uav-pas/backups`; script ở mục 9.3 đã chạy chưa; container backend đã được tạo lại sau khi thêm volume chưa |
| Trang Triển khai hiện `unknown` | Build không qua lệnh ở mục 8 hoặc qua GHCR CI/CD (thiếu `APP_GIT_COMMIT`…); không ảnh hưởng hoạt động |

---

## 11. Tự động hóa CI/CD `Staging → Production` trên GitHub Actions

Kho mã nguồn đã tích hợp sẵn 2 workflow triển khai tự động dùng **GitHub Container Registry (GHCR)** để VPS không tốn RAM biên dịch Maven/Next.js:

- `.github/workflows/cd-staging-production.yml`: Tự động kiểm thử (`frontend`, `mobile`, `backend`) → đóng gói image `ghcr.io/<owner>/uav-pas-backend:sha-<commit>` → tự động triển khai & kiểm tra sức khỏe lên **Staging** (`uav-pas-staging`) → dừng chờ người quản trị bấm **Approve** → sao lưu PostgreSQL tự động và nâng cấp **Production** (`uav-pas`). Nếu cổng `/actuator/health` hoặc web không phản hồi, `scripts/remote-deploy.sh` tự động quay lui về bản `.last-good-release`.
- `.github/workflows/rollback.yml`: Khôi phục khẩn cấp 1 cú nhấp chuột trên tab **Actions → Rollback Release** về `previous` (bản chạy tốt liền trước) hoặc bất kỳ mã commit 8 ký tự nào trên GHCR mà không đụng chạm dữ liệu database.

### 11.1. Chuẩn bị thư mục Staging trên VPS (làm một lần)

Nếu chạy Staging chung trên VPS hiện tại (cô lập hoàn toàn ở cổng `127.0.0.1:28080`, `127.0.0.1:23100` và volume `uav-pas-staging_postgres_data`):

```bash
mkdir -p /opt/uav-pas-staging/deploy /opt/uav-pas-staging/backups
chmod 700 /opt/uav-pas-staging/deploy /opt/uav-pas-staging/backups
cp /opt/uav-pas/deploy/.env.staging.example /opt/uav-pas-staging/deploy/.env.staging
chmod 600 /opt/uav-pas-staging/deploy/.env.staging
nano /opt/uav-pas-staging/deploy/.env.staging    # điền mật khẩu DB staging, JWT secret riêng và R2 bucket uavpas-staging
```

Cấu hình DNS bản ghi `uav-staging` trỏ về IP VPS (tên miền một cấp dưới `*.all1.vn` tương thích sẵn với SSL miễn phí của Cloudflare) và bật Nginx:

```bash
cp /opt/uav-pas/deploy/nginx/uav-staging.all1.vn.conf /etc/nginx/sites-available/uav-staging.all1.vn
ln -sf /etc/nginx/sites-available/uav-staging.all1.vn /etc/nginx/sites-enabled/uav-staging.all1.vn
nginx -t && systemctl reload nginx
certbot --nginx -d uav-staging.all1.vn --redirect
```

### 11.2. Cấu hình GitHub Environments (`Settings → Environments`)

Trên trang GitHub của repository, mở **Settings → Environments** và tạo hai môi trường:

1. **Môi trường `staging`** (triển khai tự động mỗi khi merge vào `main`):
   - **Environment Secrets:**
     - `DEPLOY_SSH_HOST`: IP máy chủ Staging (ví dụ `160.22.123.184`)
     - `DEPLOY_SSH_KEY`: Nội dung khóa riêng SSH (`~/.ssh/id_ed25519` chuyên dụng cho deploy)
     - `DEPLOY_SSH_USER` *(tuỳ chọn, mặc định `root`)* và `DEPLOY_SSH_PORT` *(mặc định `22`)*
   - **Environment Variables:**
     - `NEXT_PUBLIC_APP_URL`: `https://uav-staging.all1.vn`
     - `NEXT_PUBLIC_API_URL`: `https://uav-staging.all1.vn`
     - `DEPLOY_PATH`: `/opt/uav-pas-staging/deploy`

2. **Môi trường `production`** (chỉ chạy sau khi Staging xanh & được duyệt):
   - Bật **Required reviewers** (chọn tài khoản GitHub của bạn để bắt buộc bấm **Review deployments → Approve and deploy** trước khi lên bản thật) và giới hạn **Deployment branches = `main` only**.
   - **Environment Secrets:**
     - `DEPLOY_SSH_HOST`: `160.22.123.184`
     - `DEPLOY_SSH_KEY`: Nội dung khóa riêng SSH
     - `DEPLOY_SSH_USER` *(mặc định `root`)* và `DEPLOY_SSH_PORT` *(mặc định `22`)*
   - **Environment Variables:**
     - `NEXT_PUBLIC_APP_URL`: `https://uav.all1.vn`
     - `NEXT_PUBLIC_API_URL`: `https://api.uav.all1.vn`
     - `DEPLOY_PATH`: `/opt/uav-pas/deploy`


---

## 12. Nâng cấp secret (tách khỏi `APP_JWT_SECRET`)

Hệ thống tách riêng khóa mã hóa dữ liệu lưu trữ (`APP_CRYPTO_AES_SECRET`) và khóa ký URL tạm thời (`APP_STORAGE_SIGNING_SECRET`) khỏi khóa ký JWT (`APP_JWT_SECRET`). Backend sẽ **không khởi động** nếu thiếu một trong hai biến này.

Trước khi kéo bản phát hành mới trên Staging/Production, bổ sung 2 biến vào `.env.production` (hoặc `.env.staging`):

1. **`APP_CRYPTO_AES_SECRET` (giữ giải mã được dữ liệu cũ):**
   - Lần nâng cấp đầu tiên, đặt **bằng đúng giá trị `APP_JWT_SECRET` hiện tại** đang dùng trên môi trường đó để toàn bộ dữ liệu PII/KYC, mật khẩu SMTP, khóa Google Drive, API key AI và thời tiết đã mã hóa trong DB vẫn giải mã được bình thường.
   - Sau khi bản mới chạy ổn định, có thể xoay vòng `APP_JWT_SECRET` sang khóa mới độc lập mà không ảnh hưởng dữ liệu trong DB.
2. **`APP_STORAGE_SIGNING_SECRET` (khóa ký URL ~15 phút):**
   - Sinh mới ngẫu nhiên ít nhất 32 ký tự: `openssl rand -hex 32`. Không cần trùng giá trị cũ vì URL đã ký tự hết hạn trong vài phút.
3. Khởi động lại stack (`docker compose --env-file .env.production -f docker-compose.prod.yml up -d`) và kiểm tra trạng thái các secret tại **Quản trị → Bảo mật**.
