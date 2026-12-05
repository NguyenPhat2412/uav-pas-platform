# Load Test Baseline — UAV PAS Platform

- **Ngày đo:** 2026-12-04
- **Kịch bản:** [`deploy/load/smoke.js`](../../deploy/load/smoke.js)
- **Công cụ:** `grafana/k6` chạy qua Docker (`docker run --rm -i grafana/k6 run - < deploy/load/smoke.js`), không cài vào dependency của dự án.
- **Môi trường đo:** Local Docker Compose stack (`backend` giới hạn `1536m` với `-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError`, `postgres:16-alpine` giới hạn `512m`) trên máy Apple Silicon Docker Desktop (12 vCPU, 8 GB Docker RAM).
- **Bảo vệ production:** Đã kiểm chứng `BASE_URL=https://uav.all1.vn` bị từ chối ngay ở bước khởi tạo trước khi gửi request. Không gọi bất kỳ endpoint OTP hay gửi email nào.

---

## 1. Các endpoint kiểm thử

| Nhóm | Method & Path | Xác thực |
|---|---|---|
| Setup (1 lần đầu) | `POST /api/v1/auth/login` | Tài khoản test cục bộ (`usernameOrEmail` + `password`) |
| Public read | `GET /api/v1/public/marketplace/listings?page=0&size=12` | Không |
| Public read | `GET /api/v1/public/i18n/vi` | Không |
| Public read | `GET /api/v1/public/site-info` | Không |
| Authenticated read | `GET /api/v1/missions?page=0&size=10` | `Authorization: Bearer <accessToken>` |

Mỗi VU lặp 4 request đọc + `sleep(0.5)` qua 3 mức tải nối tiếp: **10 VUs (2 phút) → 50 VUs (2 phút) → 100 VUs (2 phút)** (tổng 6 phút).

---

## 2. Kết quả đo chi tiết

### Ngưỡng tổng thể (Thresholds)

| Ngưỡng | Mục tiêu | Kết quả đo | Trạng thái |
|---|---:|---:|---|
| `http_req_duration` (p95) | `< 800 ms` | **33.74 ms** | PASS |
| `http_req_failed` | `< 1.00%` | **0.0057%** (`8 / 140,757`) | PASS |

### Kết quả theo từng mức tải

| Mức tải | Thời lượng | Tổng request | avg | med (p50) | p90 | **p95** | max | Lỗi (`http_req_failed`) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **10 VUs** | 2 phút | 8,608 | 13.83 ms | 8.21 ms | 35.06 ms | **38.66 ms** | 133.14 ms | `0 / 8,608` (**0.00%**) |
| **50 VUs** | 2 phút | 43,928 | 9.92 ms | 5.24 ms | 24.29 ms | **36.51 ms** | 147.58 ms | `1 / 43,928` (**0.002%**) |
| **100 VUs** | 2 phút | 88,220 | 8.69 ms | 4.74 ms | 17.92 ms | **28.83 ms** | 275.35 ms | `7 / 88,220` (**0.008%**) |
| **Tổng cộng** | **6 phút** | **140,757** (`390.4 req/s`) | **9.39 ms** | **5.04 ms** | **21.72 ms** | **33.74 ms** | **275.35 ms** | **`8 / 140,757` (0.0057%)** |

*(Lưu ý: p95 ở mức 10 VUs cao hơn nhẹ so với 50/100 VUs do JVM JIT warm-up và cold cache i18n trong 30 giây đầu tiên.)*

### Tài nguyên container sau 6 phút chịu tải (`docker stats --no-stream`)

| Service | RAM sử dụng / `mem_limit` | % RAM | Ghi chú |
|---|---|---:|---|
| `backend` | `677.2 MiB / 1.5 GiB` | 44.09% | Không có lỗi `ERROR`/`WARN` trong log suốt quá trình chạy tải |
| `postgres` | `67.69 MiB / 512 MiB` | 13.22% | Ổn định |
| `customer` | `41.7 MiB / 512 MiB` | 8.15% | Ổn định |
| `operations` | `42.47 MiB / 384 MiB` | 11.06% | Ổn định |
| `admin` | `41.66 MiB / 384 MiB` | 10.85% | Ổn định |

---

## 3. Điểm nghẽn quan sát được & khuyến nghị cho VPS production

1. **Giới hạn chưa chạm ngưỡng trên local tới 100 VUs:** Ở 100 VUs (~390 req/s), p95 duy trì ở **28.83 ms** (rất xa ngưỡng 800 ms) và backend chỉ dùng 44% RAM giới hạn. 8 lỗi ghi nhận (đều rơi vào `marketplace public 200`, `0.0057%`) là timeout kết nối TCP phía Docker bridge (`iteration_duration max=30.53s`), log backend ghi nhận **0 exception**.
2. **Băng thông payload `/api/v1/public/i18n/vi`:** Tổng dữ liệu nhận đạt **23 GB (~65 MB/s)** vì bundle JSON i18n không nén khi gọi trực tiếp Spring Boot không qua nginx. Trên VPS 1–2 vCPU production, **bắt buộc bật `gzip on` + `Cache-Control` / Cloudflare edge cache** cho `/api/v1/public/i18n/*` để tránh nghẽn băng thông trước khi chạm giới hạn CPU/DB.
3. **Đo lại trên Staging (1–2 vCPU VPS thật):** Số liệu trên chạy trên máy local 12 vCPU. Trước khi tăng traffic thật, chạy lại cùng lệnh trên với `BASE_URL=https://uav-staging.all1.vn` để xác định ngưỡng CPU/Hikari pool thực tế của VPS.
