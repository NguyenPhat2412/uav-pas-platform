-- V71: Assign dedicated, theme-accurate cover imagery to all 9 marketplace services
-- and seed two additional real, interactive customer projects with GeoJSON polygons & subscriptions.

UPDATE marketplace_listings
SET cover_image_url = '/images/services/service-bridge-inspection.webp',
    updated_at      = NOW()
WHERE slug = 'kiem-tra-hanh-lang-cau-cang-ha-tang-minh-hoa';

UPDATE marketplace_listings
SET cover_image_url = '/images/services/service-urban-3d-model.webp',
    updated_at      = NOW()
WHERE slug = 'mo-hinh-3d-hien-trang-quy-hoach-minh-hoa';

UPDATE marketplace_listings
SET cover_image_url = '/images/services/service-construction-4k.webp',
    updated_at      = NOW()
WHERE slug = 'quay-phim-tien-do-cong-trinh-4k-minh-hoa';

UPDATE marketplace_listings
SET cover_image_url = '/images/services/service-ortho-2d-map.webp',
    updated_at      = NOW()
WHERE slug = 'khao-sat-ban-do-2d-du-an-minh-hoa';

UPDATE marketplace_listings
SET cover_image_url = '/images/services/service-crop-multispectral.webp',
    updated_at      = NOW()
WHERE slug = 'danh-gia-chi-so-cay-trong-da-pho-minh-hoa';

UPDATE marketplace_listings
SET cover_image_url = '/images/services/service-solar-thermal.webp',
    updated_at      = NOW()
WHERE slug = 'kiem-tra-nhiet-dien-mat-troi-minh-hoa';

UPDATE marketplace_listings
SET cover_image_url = '/images/services/service-agri-spraying.webp',
    updated_at      = NOW()
WHERE slug = 'phun-thuoc-rai-phan-nong-nghiep-uav';

UPDATE marketplace_listings
SET cover_image_url = '/images/services/service-wet-lease-crew.webp',
    updated_at      = NOW()
WHERE slug = 'thue-uav-khao-sat-kem-to-lai';

UPDATE marketplace_listings
SET cover_image_url = '/images/services/service-dry-lease-hardware.webp',
    updated_at      = NOW()
WHERE slug = 'thue-thiet-bi-uav-cong-nghiep-dai-ngay';

-- Seed two additional real interactive projects for demo_customer (with valid GeoJSON flight zones)
INSERT INTO projects (
    customer_id, code, name, province, area_geojson, note, status, deleted, created_at, updated_at
)
SELECT
    u.id,
    'PRJ-AGRI-CT01',
    'Khu Nông Nghiệp Công Nghệ Cao Cần Thơ',
    'Cần Thơ',
    '{"type":"Polygon","coordinates":[[[105.735,10.032],[105.752,10.032],[105.752,10.046],[105.735,10.046],[105.735,10.032]]]}',
    'Theo dõi sức khỏe cây trồng và phun thuốc định kỳ cho vùng canh tác 45 ha.',
    'ACTIVE',
    FALSE,
    NOW(),
    NOW()
FROM users u
WHERE u.username = 'demo_customer'
  AND NOT EXISTS (SELECT 1 FROM projects WHERE code = 'PRJ-AGRI-CT01');

INSERT INTO projects (
    customer_id, code, name, province, area_geojson, note, status, deleted, created_at, updated_at
)
SELECT
    u.id,
    'PRJ-SOLAR-NT02',
    'Nhà Máy Điện Mặt Trời Áp Mái Bình Dương',
    'Bình Dương',
    '{"type":"Polygon","coordinates":[[[106.671,11.124],[106.686,11.124],[106.686,11.136],[106.671,11.136],[106.671,11.124]]]}',
    'Kiểm tra ảnh nhiệt định kỳ hàng tháng hệ thống pin áp mái khu công nghiệp.',
    'ACTIVE',
    FALSE,
    NOW(),
    NOW()
FROM users u
WHERE u.username = 'demo_customer'
  AND NOT EXISTS (SELECT 1 FROM projects WHERE code = 'PRJ-SOLAR-NT02');

-- Seed active subscriptions on the new projects so customers can interact with them immediately
INSERT INTO project_subscriptions (
    project_id, customer_id, listing_id, area_geojson, schedule_type,
    start_date, next_run_date, units, status, note, deleted, created_at, updated_at
)
SELECT
    p.id,
    p.customer_id,
    l.id,
    p.area_geojson,
    'WEEKLY',
    CURRENT_DATE + INTERVAL '2 days',
    CURRENT_DATE + INTERVAL '9 days',
    10.00,
    'ACTIVE',
    'Lịch bay phun thuốc & theo dõi sinh trưởng tự động hàng tuần.',
    FALSE,
    NOW(),
    NOW()
FROM projects p
JOIN marketplace_listings l ON l.slug = 'phun-thuoc-rai-phan-nong-nghiep-uav'
WHERE p.code = 'PRJ-AGRI-CT01'
  AND NOT EXISTS (
      SELECT 1 FROM project_subscriptions ps
      WHERE ps.project_id = p.id AND ps.listing_id = l.id AND ps.deleted = FALSE
  );

INSERT INTO project_subscriptions (
    project_id, customer_id, listing_id, area_geojson, schedule_type,
    start_date, next_run_date, units, status, note, deleted, created_at, updated_at
)
SELECT
    p.id,
    p.customer_id,
    l.id,
    p.area_geojson,
    'MONTHLY',
    CURRENT_DATE + INTERVAL '5 days',
    CURRENT_DATE + INTERVAL '35 days',
    2.00,
    'ACTIVE',
    'Kiểm tra điểm nóng bất thường trên dàn pin áp mái định kỳ đầu tháng.',
    FALSE,
    NOW(),
    NOW()
FROM projects p
JOIN marketplace_listings l ON l.slug = 'kiem-tra-nhiet-dien-mat-troi-minh-hoa'
WHERE p.code = 'PRJ-SOLAR-NT02'
  AND NOT EXISTS (
      SELECT 1 FROM project_subscriptions ps
      WHERE ps.project_id = p.id AND ps.listing_id = l.id AND ps.deleted = FALSE
  );
