-- Plan edits used to leave quotas on the old UAV limit; the concurrent-UAV limit has no
-- per-account override, so it always equals the plan's.
UPDATE user_quotas q
SET concurrent_uavs_limit = p.max_concurrent_uavs
FROM service_plans p
WHERE q.plan_id = p.id
  AND q.concurrent_uavs_limit <> p.max_concurrent_uavs;
