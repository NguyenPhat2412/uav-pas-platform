-- V75: Point marketplace listing cover images to Cloudflare R2 CDN (https://cdn.uav.all1.vn/static/images/services/*)
-- and populate missing covers on the 3 official catalog listings.

UPDATE marketplace_listings
SET cover_image_url = 'https://cdn.uav.all1.vn/static' || cover_image_url
WHERE cover_image_url LIKE '/images/%';

UPDATE marketplace_listings
SET cover_image_url = 'https://cdn.uav.all1.vn/static/images/services/aerial-inspection-grid.webp'
WHERE slug = 'area-inspection-official' AND cover_image_url IS NULL;

UPDATE marketplace_listings
SET cover_image_url = 'https://cdn.uav.all1.vn/static/images/services/service-ortho-2d-map.webp'
WHERE slug = 'data-collection-official' AND cover_image_url IS NULL;

UPDATE marketplace_listings
SET cover_image_url = 'https://cdn.uav.all1.vn/static/images/services/aerial-recording-cinema.webp'
WHERE slug = 'aerial-recording-official' AND cover_image_url IS NULL;
