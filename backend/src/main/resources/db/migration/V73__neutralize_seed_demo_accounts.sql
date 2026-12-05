-- Security hardening: neutralize login paths for all 7 seed/demo accounts introduced in V59, V63,
-- and V64 (some emails were rewritten from @gmail.com to @uav.local in V65).
--
-- Keeps marketplace demo records (listings, provider profiles, projects) intact while:
--   1. Moving each seed email to RFC 2606 `<username>@demo.invalid` (non-routable; blocks OTP /
--      password-reset takeover by any real owner of those domains/addresses).
--   2. Replacing the shared placeholder bcrypt hash with a one-time random bcrypt hash whose
--      plaintext was discarded at migration authoring time.
--   3. Matching strictly on BOTH username AND known seeded email so real accounts are never modified.

UPDATE users
SET email = username || '@demo.invalid',
    password_hash = '$2a$10$MQAzYh5MKFa/fHIBNPLzP.B8Yqx9OBzHQqQZiNGO8TSX3GimpHChK',
    updated_at = CURRENT_TIMESTAMP
WHERE (username = 'skysurvey_vn' AND LOWER(email) = 'contact@skysurvey.vn')
   OR (username = 'aerogrid_inspect' AND LOWER(email) = 'ops@aerogrid.vn')
   OR (username = 'mekong_agrodrone' AND LOWER(email) = 'dispatch@mekongdrone.vn')
   OR (username = 'demo_fleet' AND LOWER(email) IN ('demo.fleet@gmail.com', 'demo.fleet@uav.local'))
   OR (username = 'demo_fleet_north' AND LOWER(email) IN ('demo.fleet.north@gmail.com', 'demo.fleet.north@uav.local'))
   OR (username = 'demo_customer' AND LOWER(email) IN ('demo.customer@gmail.com', 'demo.customer@uav.local'))
   OR (username = 'demo_pilot' AND LOWER(email) IN ('demo.pilot@gmail.com', 'demo.pilot@uav.local'));
