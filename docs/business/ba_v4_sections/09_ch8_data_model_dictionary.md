# CHƯƠNG 8. MÔ HÌNH DỮ LIỆU NGHIỆP VỤ (81 BẢNG FLYWAY V1–V73) VÀ TỪ ĐIỂN TRƯỜNG

## 8.1 Tổng quan kiến trúc dữ liệu nghiệp vụ

Cơ sở dữ liệu quan hệ PostgreSQL 16 của UAV PAS Platform được quản lý chặt chẽ qua **73 kịch bản nâng cấp tuần tự (`V1` đến `V73`)**, hình thành **81 bảng dữ liệu duy nhất** không dư thừa. Để bảo đảm trực quan và dễ tra cứu trong tài liệu BA, toàn bộ 81 bảng được phân tách thành **4 cụm thực thể nghiệp vụ (Business ERD)** tương ứng với 4 sơ đồ chuẩn `H22` đến `H25`.

### 8.1.1 Cụm 1 — Danh tính, Phân quyền RBAC, Bảo mật 2FA và Kiểm toán

![H22. Business ERD Cụm 1 — Danh tính, Phân quyền RBAC, Bảo mật 2FA & Kiểm toán](../figures_v4/H22_erd_identity_rbac.png)

### 8.1.2 Cụm 2 — Đội bay UAV, Trạm căn cứ, Kho thiết bị, Bảo trì và Nhiệm vụ 1P

![H23. Business ERD Cụm 2 — Đội bay UAV, Trạm, Kho thiết bị, Bảo trì & Nhiệm vụ 1P](../figures_v4/H23_erd_fleet_missions.png)

### 8.1.3 Cụm 3 — Sàn Giao dịch 3P, Báo giá RFQ, Ví Ký quỹ, Thanh toán và Hóa đơn

![H24. Business ERD Cụm 3 — Sàn Giao dịch 3P, Báo giá RFQ, Ví Ký quỹ, Thanh toán & Hóa đơn](../figures_v4/H24_erd_marketplace_billing.png)

### 8.1.4 Cụm 4 — Không phận, Thời tiết, Cứu hộ SAR, Học viện, Drive Pool, Thông báo và Chat/AI

![H25. Business ERD Cụm 4 — Không phận, Thời tiết, SAR, Học viện, Drive Pool, Thông báo & Chat/AI](../figures_v4/H25_erd_airspace_ops_support.png)

## 8.2 Danh mục đầy đủ 81 bảng cơ sở dữ liệu (Flyway `V1–V73`)

| STT | Tên bảng (Table) | Mốc Flyway | Cụm dữ liệu | Khóa ngoại liên kết (FK) | Vai trò nghiệp vụ |
|---:|---|---|---|---|---|
| 1 | `ai_detections` | `V4` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `ai_tasks`, `missions` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 2 | `ai_router_settings` | `V20` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 3 | `ai_tasks` | `V4` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `media_assets`, `missions` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 4 | `airspace_zones` | `V42` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 5 | `assistant_attachments` | `V23` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `assistant_messages` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 6 | `assistant_conversations` | `V22` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `users` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 7 | `assistant_messages` | `V22` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `assistant_conversations` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 8 | `audit_logs` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 9 | `auth_otp_tokens` | `V21` | Cụm 1 (Danh tính & Quản trị) | `users` | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 10 | `auth_session_revocations` | `V28` | Cụm 1 (Danh tính & Quản trị) | `users` | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 11 | `billing_payment_guard` | `V12` | Cụm 3 (Sàn 3P & Tài chính) | — | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 12 | `customer_billing_profiles` | `V17` | Cụm 3 (Sàn 3P & Tài chính) | `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 13 | `device_api_keys` | `V26` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `uavs` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 14 | `equipment` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 15 | `financial_outbox_events` | `V15` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `invoices`, `users` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 16 | `invalidated_tokens` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 17 | `inventory_movements` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 18 | `inventory_request_guard` | `V12` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 19 | `invoices` | `V6` | Cụm 3 (Sàn 3P & Tài chính) | `missions`, `service_plans`, `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 20 | `mail_otp_settings` | `V60` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 21 | `maintenance_schedules` | `V9` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `uavs` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 22 | `marketplace_listings` | `V52` | Cụm 3 (Sàn 3P & Tài chính) | `provider_profiles`, `uav_services` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 23 | `media_assets` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 24 | `mission_bids` | `V54` | Cụm 3 (Sàn 3P & Dự án) | `missions`, `provider_profiles` | Lưu báo giá RFQ cạnh tranh hoặc đăng ký gói dự án định kỳ |
| 25 | `mission_billing_jobs` | `V12` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `invoices`, `missions` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 26 | `mission_equipment_reservations` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 27 | `mission_events` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 28 | `mission_media` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 29 | `mission_preflight_logs` | `V43` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `missions`, `users` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 30 | `mission_reviews` | `V43` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `missions`, `users` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 31 | `missions` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 32 | `notification_module_policies` | `V57` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 33 | `notifications` | `V5` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `users` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 34 | `payment_transactions` | `V8` | Cụm 3 (Sàn 3P & Tài chính) | `invoices`, `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 35 | `permissions` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 36 | `project_subscriptions` | `V62` | Cụm 3 (Sàn 3P & Dự án) | `marketplace_listings`, `projects`, `users` | Lưu báo giá RFQ cạnh tranh hoặc đăng ký gói dự án định kỳ |
| 37 | `projects` | `V62` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `users` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 38 | `provider_documents` | `V52` | Cụm 3 (Sàn 3P & Tài chính) | `media_assets`, `provider_profiles` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 39 | `provider_payouts` | `V54` | Cụm 3 (Sàn 3P & Tài chính) | `provider_profiles` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 40 | `provider_pilots` | `V62` | Cụm 3 (Sàn 3P & Tài chính) | `provider_profiles`, `uavs`, `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 41 | `provider_profiles` | `V52` | Cụm 3 (Sàn 3P & Tài chính) | `users` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 42 | `provider_wallets` | `V54` | Cụm 3 (Sàn 3P & Tài chính) | `provider_profiles` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 43 | `push_device_tokens` | `V42` | Cụm 1 (Danh tính & Quản trị) | `users` | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 44 | `refresh_tokens` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 45 | `repair_materials` | `V9` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `repair_orders` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 46 | `repair_orders` | `V9` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `uavs` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 47 | `role_template_permissions` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 48 | `role_templates` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 49 | `sar_missions` | `V4` | Cụm 4 (SAR & AI) | `missions` | Lưu thông tin nhiệm vụ cứu hộ tìm kiếm khẩn cấp SAR |
| 50 | `saved_flight_sites` | `V43` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `users` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 51 | `service_plans` | `V6` | Cụm 3 (Sàn 3P & Tài chính) | — | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 52 | `simulation_run_logs` | `V44` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `missions`, `uavs` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 53 | `storage_drive_nodes` | `V56` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 54 | `storage_drive_objects` | `V56` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `storage_drive_nodes` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 55 | `support_messages` | `V46` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `support_threads` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 56 | `support_quick_replies` | `V46` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 57 | `support_threads` | `V46` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 58 | `system_configuration_history` | `V27` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 59 | `system_configurations` | `V7` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 60 | `training_assets` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 61 | `training_documents` | `V24` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 62 | `training_lesson_progress` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `training_lessons`, `users` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 63 | `training_lesson_resources` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `training_assets`, `training_lessons` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 64 | `training_lesson_slides` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `training_assets`, `training_lessons` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 65 | `training_lessons` | `V34` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | `training_assets`, `training_documents` | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 66 | `uav_services` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 67 | `uav_stations` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 68 | `uav_status_history` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 69 | `uav_telemetry` | `V18` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | `missions`, `uavs` | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 70 | `uavs` | `V1` | Cụm 2 (Đội bay & Nhiệm vụ 1P) | — | Lưu trữ tài nguyên trạm/UAV/kho, bảo trì, nhiệm vụ bay, Telemetry và tư liệu bàn giao |
| 71 | `ui_translations` | `V59` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 72 | `user_notification_preferences` | `V57` | Cụm 4 (Thông báo) | `users` | Lưu tùy chọn bật/tắt 9 nhóm thông báo theo tài khoản |
| 73 | `user_permissions` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 74 | `user_quotas` | `V6` | Cụm 3 (Tài chính) | `service_plans`, `users` | Quản lý hạn mức / thông tin thanh toán của người dùng |
| 75 | `user_training_progress` | `V24` | Cụm 4 (Học viện) | `training_documents`, `users` | Theo dõi tiến độ học tập an toàn bay của người dùng |
| 76 | `users` | `V1` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 77 | `wallet_transactions` | `V54` | Cụm 3 (Sàn 3P & Tài chính) | `invoices`, `provider_payouts`, `provider_wallets` | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 78 | `weather_observations_cache` | `V36` | Cụm 4 (Không phận, Thời tiết, Hỗ trợ & Hệ sinh thái) | — | Lưu dữ liệu không phận, thời tiết, SAR/AI, học viện, Google Drive Pool, thông báo, chat hoặc i18n |
| 79 | `weather_provider_settings` | `V36` | Cụm 3 (Sàn 3P & Tài chính) | — | Lưu hồ sơ NCC, tin đăng 3P, đơn hàng, ví ký quỹ, thanh toán VietQR, hóa đơn và rút tiền |
| 80 | `webhook_delivery_logs` | `V8` | Cụm 1 (Danh tính & Quản trị) | `webhook_subscriptions` | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |
| 81 | `webhook_subscriptions` | `V8` | Cụm 1 (Danh tính & Quản trị) | — | Lưu trữ danh tính, phân quyền RBAC, bảo mật, cấu hình hoặc nhật ký kiểm toán |

## 8.3 Từ điển trường dữ liệu và quy tắc kiểm tra hợp lệ (Validation Rules)

Để thống nhất quy tắc kiểm tra dữ liệu đầu vào đồng bộ giữa 4 giao diện (Web/Mobile) và lõi xử lý, bảng dưới đây chuẩn hóa các trường dữ liệu trọng yếu của 10 thực thể cốt lõi:

| Thực thể | Trường dữ liệu | Kiểu & Định dạng | Bắt buộc | Quy tắc kiểm tra hợp lệ (Validation & Business Constraint) |
|---|---|---|:---:|---|
| **Tài khoản (`users`)** | `email` | Chuỗi email (≤ 255 ký tự) | Có | Đúng chuẩn RFC 5322, chuẩn hóa chữ thường, duy nhất toàn hệ thống (không phân biệt hoa/thường). |
| **Tài khoản (`users`)** | `phone` | Chuỗi số ĐT (10–15 ký tự) | Tùy chọn | Đúng định dạng số điện thoại VN/quốc tế; lưu mã hóa AES-256-GCM tại tầng bảo mật PII (`V68`). |
| **Tài khoản (`users`)** | `password` | Chuỗi ≥ 8 ký tự | Có | Tối thiểu 8 ký tự gồm chữ hoa, chữ thường và chữ số; băm một chiều trước khi lưu, không ghi vào log. |
| **Đội bay (`uavs`)** | `serial_number` | Chuỗi mã định danh (≤ 64) | Có | Duy nhất toàn hệ thống; chỉ gồm chữ, số, dấu gạch ngang (`-`); không được sửa khi đã gắn nhiệm vụ. |
| **Đội bay (`uavs`)** | `airframe_type` | Enum 3 giá trị | Có | Chỉ nhận `QUADCOPTER_RTK`, `HEXACOPTER_SAR`, `VTOL_FIXED_WING`; quyết định mô hình giả lập 3D & sức nâng. |
| **Kho (`equipments`)** | `qty_reserved` / `qty_total` | Số nguyên ≥ 0 | Có | Luôn thỏa `0 ≤ qty_reserved ≤ qty_total`; mọi thao tác giữ chỗ phải thực thi nguyên tử chống race condition. |
| **Nhiệm vụ (`missions`)** | `scheduled_start` / `end` | Timestamp (ISO-8601 UTC) | Có | `scheduled_end > scheduled_start`; thời lượng tối thiểu 15 phút; không cho đặt lùi về quá khứ khi gửi duyệt. |
| **Nhiệm vụ (`missions`)** | `latitude` / `longitude` | Số thực thập phân | Có | `latitude ∈ [-90, 90]`, `longitude ∈ [-180, 180]`; bắt buộc kiểm tra giao cắt với `airspace_zones`. |
| **Nhiệm vụ (`missions`)** | `flight_altitude_m` | Số thực > 0 | Có | Không vượt trần độ cao tối đa của vùng không phận tương ứng nếu chưa có `FLIGHT_PERMIT: VERIFIED`. |
| **Hồ sơ NCC (`provider_profiles`)** | `tax_code` | Chuỗi 10–14 ký tự | Có (DN) | Bắt buộc với `COMPANY`; đúng chuẩn mã số thuế doanh nghiệp/cá nhân; không trùng hồ sơ đang `VERIFIED`. |
| **Chứng từ NCC (`provider_documents`)** | `doc_type` & `media_asset_id` | Enum 8 loại + Tệp PDF/Ảnh | Có | Dung lượng tệp ≤ 20 MB; chỉ chấp nhận PDF, JPG, PNG; khi `REJECTED` bắt buộc có `review_note` ≥ 10 ký tự. |
| **Tin đăng 3P (`marketplace_listings`)** | `base_price` & `pricing_model` | Số tiền VND > 0 + Enum | Có | `base_price ≥ 100.000 VND`; chỉ hiển thị công khai khi NCC `VERIFIED` và tin đạt `PUBLISHED`. |
| **Báo giá (`mission_bids`)** | `bid_amount` & `eta_days` | Số tiền VND > 0, Số nguyên > 0 | Có | Mỗi NCC chỉ có tối đa 1 báo giá `PENDING` cho cùng một yêu cầu RFQ; không sửa giá sau khi đã `ACCEPTED`. |
| **Hóa đơn (`invoices`)** | `payment_reference` | Chuỗi duy nhất (≤ 64) | Có | Sinh tự động làm khóa chống trùng IPN (Idempotency Key); số tiền chuyển khoản phải khớp 100% `total_amount`. |
| **Rút tiền (`provider_payouts`)** | `amount` | Số tiền VND > 0 | Có | `amount ≥ ngưỡng tối thiểu` và `amount ≤ provider_wallets.balance_available`; trừ tạm giữ ngay khi tạo lệnh `PENDING`. |
| **Không phận (`airspace_zones`)** | `geojson` & `zone_type` | GeoJSON hợp lệ + Enum 3 loại | Có | Đa giác khép kín hợp lệ (`POLYGON`) hoặc tâm + bán kính > 0 (`CIRCLE`); không cho phép tự cắt cạnh. |
| **Thời tiết (`weather_provider_settings`)** | `api_key_encrypted` | Chuỗi mã hóa AES-256-GCM | Có (OWM) | Mã hóa tại máy chủ trước khi ghi DB; giao diện quản trị chỉ hiển thị 4 ký tự cuối dạng che giấu (`****XXXX`). |
| **Drive Pool (`storage_drive_nodes`)** | `quota_used` / `quota_total` | Số nguyên (Bytes) ≥ 0 | Có | Tự động đánh dấu `QUOTA_FULL` khi tỷ lệ sử dụng ≥ 95% để `StorageGateway` chuyển luồng ghi sang node trống. |
| **Thông báo (`notification_policies`)** | `locked_enabled` | Boolean | Có | Bắt buộc `true` đối với hai nhóm an toàn `SAR` và `AIRSPACE`; chặn API người dùng tắt hai nhóm này. |
| **Chat (`support_messages`)** | `content` / `attachment` | Chuỗi ≤ 4.000 ký tự / Ảnh ≤ 6 MB | Có (≥1) | Mỗi tin nhắn phải có nội dung văn bản không rỗng hoặc tệp đính kèm hợp lệ; gán `client_msg_id` chống gửi đúp khi bấm Thử lại. |
