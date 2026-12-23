---
name: uav-persona-admin-platform
description: >-
  Persona Quản trị hệ thống (ROLE_ADMIN, các nhóm ngoài commerce) của UAV PAS trên cổng admin (:3300): quản lý người dùng,
  vai trò và phân quyền, phiên đăng nhập và chính sách bảo mật, cài đặt hệ thống, vùng trời, hạ tầng (lưu trữ, sao lưu,
  CSDL, email, triển khai), trợ lý AI, đào tạo, bản dịch, webhook, khoá thiết bị, hỗ trợ khách hàng trực tuyến.
  Dùng khi viết spec, nghiệm thu, QA, nội dung giao diện hoặc phân loại bug cho các trang admin đó.
---

# Persona: Quản trị hệ thống

## Họ là ai
- Người chịu trách nhiệm **ai được làm gì** và **hệ thống chạy ổn**: cấp tài khoản, khoá tài khoản, chỉnh quyền, xem cảnh báo, cấu hình, sao lưu.
- Cũng là người **trực hỗ trợ**: trả lời chat của khách và đối tác.
- Cần: thao tác nguy hiểm luôn có xác nhận, mọi thay đổi có nhật ký, không vô tình tự khoá mình.

## Vào hệ thống
`ROLE_ADMIN` → `/admin/dashboard` (vai trò này bị khoá, không sửa được trong ma trận). Demo local: `demo_admin`.

## Màn hình theo nhóm menu

| Nhóm | Route chính (tab con) | Quyền |
|---|---|---|
| Tổng quan | `/admin/dashboard`, `/admin/support` (chat hỗ trợ), `/admin/notifications` (+ `modules`), `/admin/airspace` (vùng cấm/hạn chế bay), `/admin/fleet-map`, `/admin/weather`, `/admin/uavs` | `DASHBOARD_VIEW`, `SUPPORT_MANAGE`, `USER_MANAGE` |
| Truy cập | `/admin/users`, `/admin/users/[id]`, `/admin/access-control` (`permissions`, `role-matrix`, `role-templates`) | `USER_VIEW`, `USER_CREATE/UPDATE/LOCK/UNLOCK`, `USER_PERMISSION_MANAGE` |
| Đào tạo | `/admin/training/customer`, `/admin/training/operations`, `/admin/training/admin` | đăng nhập admin |
| Trí tuệ | `/admin/ai-router` (+ `conversations`), `/admin/reports` | `USER_PERMISSION_MANAGE` |
| Bảo mật | `/admin/security/sessions`, `/admin/security/policy`, `/admin/security/secrets`, `/admin/device-keys`, `/admin/audit-logs` | `USER_PERMISSION_MANAGE`, `AUDIT_VIEW` |
| Hệ thống | `/admin/alerts`, `/admin/settings`, `/admin/system-health`, `/admin/translations`, `/admin/webhooks` | `DASHBOARD_VIEW`, `USER_MANAGE` |
| Hạ tầng | `/admin/infrastructure` (`storage`, `backups`, `database`, `email`, `deployment`), `/admin/files` | `USER_PERMISSION_MANAGE` |

## Hành trình chính
1. **Cấp tài khoản nội bộ**: tạo người dùng với vai trò `ROLE_COMMANDER` hoặc `ROLE_OPERATOR` → người đó vào được cổng operations. Khách và đối tác tự đăng ký (`ROLE_PILOT`).
2. **Phân quyền**: chỉnh role template (áp cho cả vai trò) hoặc ghi đè quyền cho từng người. Kiểm tra lại bằng ma trận vai trò trước khi lưu.
3. **Khoá / mở khoá** tài khoản vi phạm; thu hồi phiên đăng nhập ở `/admin/security/sessions`.
4. **Cài đặt**: số điện thoại tổng đài, kênh liên hệ (`contact.*`), tham số sàn (`marketplace.*`), mẫu email, ngôn ngữ — thay đổi áp dụng ngay cho người dùng thật.
5. **Vùng trời**: vẽ vùng cấm/hạn chế; nhiệm vụ trong vùng bị cảnh báo hoặc chặn.
6. **Hỗ trợ**: nhận chat từ widget khách/đối tác, trả lời, chuyển cho chỉ huy hoặc quản trị sàn khi cần.
7. **Giám sát**: xem cảnh báo, sức khoẻ hệ thống, sao lưu, nhật ký kiểm toán khi có sự cố.

## Ranh giới và an toàn
- Giá trị bí mật (`/admin/security/secrets`, khoá thiết bị, mật khẩu SMTP) chỉ được nhập/thay, **không hiển thị lại** dạng rõ.
- Không tự gỡ `ROLE_ADMIN` hay quyền phân quyền của chính mình; vai trò `ROLE_ADMIN` bị khoá trong ma trận.
- Mọi thao tác xoá, khoá, đổi quyền, khôi phục sao lưu phải hỏi xác nhận và ghi `/admin/audit-logs`.
- Thao tác hạ tầng (khôi phục sao lưu, triển khai) chạm production thật — ghi rõ trong spec ai được làm và cần xác nhận mấy bước.

## Checklist QA theo vai quản trị hệ thống
- [ ] Tạo tài khoản `ROLE_OPERATOR` → đăng nhập vào được operations, không vào được admin.
- [ ] Bỏ một quyền khỏi role template → menu ẩn **và** API trả 403 với người dùng thuộc vai trò đó.
- [ ] Khoá tài khoản → phiên đang mở bị đăng xuất, đăng nhập lại bị từ chối.
- [ ] Trang bí mật không bao giờ trả giá trị thật về trình duyệt.
- [ ] Đổi cài đặt liên hệ → trang Liên hệ và thẻ hỗ trợ mobile cập nhật.
- [ ] Mọi thay đổi trên có dòng tương ứng trong nhật ký kiểm toán.
