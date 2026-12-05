-- V72: Seed real interactive IN_PROGRESS and COMPLETED missions, live UAV GPS telemetry,
-- released escrow invoice, and a verified 5-star customer review for live cross-portal operations.

-- 1. Live IN_PROGRESS mission on Can Tho High-Tech Agriculture project (Agras T50 Spray)
INSERT INTO missions (
    code, customer_id, title, description, mission_type, priority, status,
    requested_date, start_time, expected_end_time, location_name, latitude, longitude,
    flight_plan, uav_id, operator_id, provider_id, listing_id, project_id, subscription_id,
    operator_accepted, billing_status, permit_status, provider_response_status,
    pricing_model_snapshot, unit_price_snapshot_vnd, booking_units, quoted_subtotal_vnd,
    version, created_at, updated_at
)
SELECT
    'MSN-2026-000002',
    p.customer_id,
    'Phun thuốc & rải phân nông nghiệp UAV tự động · ' || p.name,
    'Đợt bay phun sinh học tự động diện tích 10 ha tại phân khu A, giữ độ cao ổn định 8m theo bản đồ vùng bay.',
    'AREA_INSPECTION',
    'HIGH',
    'IN_PROGRESS',
    CURRENT_DATE,
    NOW() - INTERVAL '20 minutes',
    NOW() + INTERVAL '70 minutes',
    'Khu Nông Nghiệp Công Nghệ Cao Cần Thơ · Cần Thơ',
    10.0390000,
    105.7435000,
    '{"areaType":"POLYGON","centerLatitude":10.039,"centerLongitude":105.7435,"takeoffLatitude":10.0335,"takeoffLongitude":105.737,"areaSquareMeters":100000,"altitudeAglMeters":10,"targetGsdCm":2.0,"forwardOverlap":75,"sideOverlap":70,"sensors":["RGB","MULTISPECTRAL"],"vertices":[[10.032,105.735],[10.032,105.752],[10.046,105.752],[10.046,105.735]]}',
    uav.id,
    op.id,
    prov.id,
    lst.id,
    p.id,
    sub.id,
    TRUE,
    'ISSUED',
    'VERIFIED',
    'ACCEPTED',
    'PER_HECTARE',
    280000.00,
    10.00,
    2800000.00,
    0,
    NOW() - INTERVAL '2 days',
    NOW()
FROM projects p
JOIN marketplace_listings lst ON lst.slug = 'phun-thuoc-rai-phan-nong-nghiep-uav'
JOIN uavs uav ON uav.serial_number = 'DEMO-SGN-UAV-10'
JOIN users op ON op.username = 'demo_pilot'
JOIN provider_profiles prov ON prov.id = uav.provider_id
LEFT JOIN project_subscriptions sub ON sub.project_id = p.id AND sub.listing_id = lst.id AND sub.deleted = FALSE
WHERE p.code = 'PRJ-AGRI-CT01'
  AND NOT EXISTS (SELECT 1 FROM missions WHERE code = 'MSN-2026-000002');

-- Mark Agras T50 Spray as IN_USE while flying MSN-2026-000002
UPDATE uavs
SET status = 'IN_USE', updated_at = NOW()
WHERE serial_number = 'DEMO-SGN-UAV-10'
  AND EXISTS (SELECT 1 FROM missions WHERE code = 'MSN-2026-000002' AND status = 'IN_PROGRESS');

-- 2. Live COMPLETED mission on Binh Duong Solar Rooftop project (Mavic 3 Thermal)
INSERT INTO missions (
    code, customer_id, title, description, mission_type, priority, status,
    requested_date, start_time, expected_end_time, completed_at, completion_note,
    location_name, latitude, longitude,
    flight_plan, uav_id, operator_id, provider_id, listing_id, project_id, subscription_id,
    operator_accepted, billing_status, permit_status, provider_response_status,
    pricing_model_snapshot, unit_price_snapshot_vnd, booking_units, quoted_subtotal_vnd,
    version, created_at, updated_at
)
SELECT
    'MSN-2026-000003',
    p.customer_id,
    'Kiểm tra ảnh nhiệt áp mái điện mặt trời · ' || p.name,
    'Hoàn tất quét ảnh nhiệt bức xạ hồng ngoại toàn bộ 4 phân khu pin áp mái, phát hiện 2 điểm nóng cục bộ đã bàn giao báo cáo PDF.',
    'AREA_INSPECTION',
    'NORMAL',
    'COMPLETED',
    CURRENT_DATE - INTERVAL '3 days',
    NOW() - INTERVAL '3 days',
    NOW() - INTERVAL '3 days' + INTERVAL '2 hours',
    NOW() - INTERVAL '3 days' + INTERVAL '110 minutes',
    'Hoàn tất 100% đường bay ảnh nhiệt, đã tải lên bộ ảnh RJPEG và báo cáo vị trí điểm nóng.',
    'Nhà Máy Điện Mặt Trời Áp Mái Bình Dương · Bình Dương',
    11.1300000,
    106.6785000,
    '{"areaType":"POLYGON","centerLatitude":11.13,"centerLongitude":106.6785,"takeoffLatitude":11.125,"takeoffLongitude":106.6725,"areaSquareMeters":140000,"altitudeAglMeters":45,"targetGsdCm":1.5,"forwardOverlap":80,"sideOverlap":75,"sensors":["THERMAL","RGB"],"vertices":[[11.124,106.671],[11.124,106.686],[11.136,106.686],[11.136,106.671]]}',
    uav.id,
    op.id,
    prov.id,
    lst.id,
    p.id,
    sub.id,
    TRUE,
    'PAID',
    'VERIFIED',
    'ACCEPTED',
    'PER_HOUR',
    3800000.00,
    2.00,
    7600000.00,
    0,
    NOW() - INTERVAL '5 days',
    NOW() - INTERVAL '3 days'
FROM projects p
JOIN marketplace_listings lst ON lst.slug = 'kiem-tra-nhiet-dien-mat-troi-minh-hoa'
JOIN uavs uav ON uav.serial_number = 'DEMO-SGN-UAV-08'
JOIN users op ON op.username = 'demo_pilot'
JOIN provider_profiles prov ON prov.id = uav.provider_id
LEFT JOIN project_subscriptions sub ON sub.project_id = p.id AND sub.listing_id = lst.id AND sub.deleted = FALSE
WHERE p.code = 'PRJ-SOLAR-NT02'
  AND NOT EXISTS (SELECT 1 FROM missions WHERE code = 'MSN-2026-000003');

-- 3. Paid & Released Escrow Invoice for COMPLETED mission MSN-2026-000003
INSERT INTO invoices (
    code, user_id, mission_id, amount, status, due_date, paid_at, notes,
    provider_id, escrow_status, platform_fee_rate, platform_fee_vnd, provider_net_vnd,
    escrow_released_at, created_at, updated_at
)
SELECT
    'INV-MKT-3',
    m.customer_id,
    m.id,
    7600000.00,
    'PAID',
    NOW() - INTERVAL '2 days',
    NOW() - INTERVAL '4 days',
    'Thanh toán ký quỹ hoàn tất & đã giải ngân cho đội bay sau bàn giao báo cáo ảnh nhiệt.',
    m.provider_id,
    'RELEASED',
    0.1000,
    760000.00,
    6840000.00,
    NOW() - INTERVAL '2 days',
    NOW() - INTERVAL '5 days',
    NOW() - INTERVAL '2 days'
FROM missions m
WHERE m.code = 'MSN-2026-000003'
  AND NOT EXISTS (SELECT 1 FROM invoices WHERE code = 'INV-MKT-3');

-- 4. Verified 5-star customer handover review for COMPLETED mission MSN-2026-000003
INSERT INTO mission_reviews (
    mission_id, customer_id, overall_rating, data_quality_rating, timeliness_rating,
    deliverables_accepted, comment, created_at, updated_at
)
SELECT
    m.id,
    m.customer_id,
    5,
    5,
    5,
    TRUE,
    'Đội bay triển khai đúng lịch, ảnh nhiệt rõ nét phát hiện chính xác 2 tấm pin bị suy giảm hiệu suất. Báo cáo bàn giao gọn và dễ đối chiếu.',
    NOW() - INTERVAL '2 days',
    NOW() - INTERVAL '2 days'
FROM missions m
WHERE m.code = 'MSN-2026-000003'
  AND NOT EXISTS (SELECT 1 FROM mission_reviews mr WHERE mr.mission_id = m.id);

-- 5. Live GPS telemetry track for active airborne mission MSN-2026-000002 (Agras T50 Spray)
INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT m.uav_id, m.id, NOW() - INTERVAL '12 minutes', NOW() - INTERVAL '12 minutes',
       10.0342000, 105.7380000, 8.5, 5.2, 65.0, 86, 'FIXED', 18, 'demo_pilot'
FROM missions m
WHERE m.code = 'MSN-2026-000002'
  AND m.uav_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM uav_telemetry t WHERE t.mission_id = m.id);

INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT m.uav_id, m.id, NOW() - INTERVAL '8 minutes', NOW() - INTERVAL '8 minutes',
       10.0378000, 105.7418000, 9.8, 6.1, 72.0, 81, 'FIXED', 19, 'demo_pilot'
FROM missions m
WHERE m.code = 'MSN-2026-000002'
  AND m.uav_id IS NOT NULL
  AND (SELECT COUNT(*) FROM uav_telemetry t WHERE t.mission_id = m.id) = 1;

INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT m.uav_id, m.id, NOW() - INTERVAL '4 minutes', NOW() - INTERVAL '4 minutes',
       10.0412000, 105.7462000, 10.2, 6.4, 88.0, 76, 'FIXED', 19, 'demo_pilot'
FROM missions m
WHERE m.code = 'MSN-2026-000002'
  AND m.uav_id IS NOT NULL
  AND (SELECT COUNT(*) FROM uav_telemetry t WHERE t.mission_id = m.id) = 2;

INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT m.uav_id, m.id, NOW() - INTERVAL '30 seconds', NOW() - INTERVAL '30 seconds',
       10.0431000, 105.7489000, 10.0, 5.9, 145.0, 72, 'FIXED', 20, 'demo_pilot'
FROM missions m
WHERE m.code = 'MSN-2026-000002'
  AND m.uav_id IS NOT NULL
  AND (SELECT COUNT(*) FROM uav_telemetry t WHERE t.mission_id = m.id) = 3;

-- 6. Telemetry replay points for COMPLETED mission MSN-2026-000003 (Mavic 3 Thermal)
INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT m.uav_id, m.id, NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days',
       11.1275000, 106.6745000, 44.0, 7.2, 52.0, 91, 'FIXED', 17, 'demo_pilot'
FROM missions m
WHERE m.code = 'MSN-2026-000003'
  AND m.uav_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM uav_telemetry t WHERE t.mission_id = m.id);

INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT m.uav_id, m.id, NOW() - INTERVAL '3 days' + INTERVAL '45 minutes', NOW() - INTERVAL '3 days' + INTERVAL '45 minutes',
       11.1322000, 106.6815000, 45.5, 6.8, 128.0, 64, 'FIXED', 18, 'demo_pilot'
FROM missions m
WHERE m.code = 'MSN-2026-000003'
  AND m.uav_id IS NOT NULL
  AND (SELECT COUNT(*) FROM uav_telemetry t WHERE t.mission_id = m.id) = 1;

-- 7. Live standby fleet GPS telemetry pins (South & North hubs) so /admin/fleet-map shows active fleet telemetry
INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT u.id, NULL, NOW() - INTERVAL '2 minutes', NOW() - INTERVAL '2 minutes',
       10.7312000, 106.7054000, 0.0, 0.0, 0.0, 98, 'FIXED', 16, 'demo_fleet'
FROM uavs u
WHERE u.serial_number = 'DEMO-SGN-UAV-09'
  AND NOT EXISTS (SELECT 1 FROM uav_telemetry t WHERE t.uav_id = u.id);

INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT u.id, NULL, NOW() - INTERVAL '3 minutes', NOW() - INTERVAL '3 minutes',
       10.7448000, 106.7458000, 0.0, 0.0, 0.0, 95, 'FIXED', 15, 'demo_fleet'
FROM uavs u
WHERE u.serial_number = 'DEMO-SGN-UAV-01'
  AND NOT EXISTS (SELECT 1 FROM uav_telemetry t WHERE t.uav_id = u.id);

INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT u.id, NULL, NOW() - INTERVAL '1 minute', NOW() - INTERVAL '1 minute',
       21.0285000, 105.8542000, 0.0, 0.0, 0.0, 97, 'FIXED', 17, 'demo_fleet_north'
FROM uavs u
WHERE u.serial_number = 'DEMO-HAN-UAV-01'
  AND NOT EXISTS (SELECT 1 FROM uav_telemetry t WHERE t.uav_id = u.id);

INSERT INTO uav_telemetry (
    uav_id, mission_id, recorded_at, received_at, latitude, longitude,
    altitude_agl_m, ground_speed_ms, heading_deg, battery_pct, rtk_status, satellites, reported_by
)
SELECT u.id, NULL, NOW() - INTERVAL '4 minutes', NOW() - INTERVAL '4 minutes',
       20.8449000, 106.6881000, 0.0, 0.0, 0.0, 92, 'FLOAT', 14, 'demo_fleet_north'
FROM uavs u
WHERE u.serial_number = 'DEMO-HAN-UAV-02'
  AND NOT EXISTS (SELECT 1 FROM uav_telemetry t WHERE t.uav_id = u.id);
