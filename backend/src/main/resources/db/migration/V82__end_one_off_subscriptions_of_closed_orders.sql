-- One-off project services stayed ACTIVE ("Đang chạy") after their only order was cancelled,
-- rejected, failed or completed; the app now ends them on that transition.
UPDATE project_subscriptions s
SET status = 'ENDED',
    next_run_date = NULL,
    updated_at = NOW()
WHERE s.schedule_type = 'ONCE'
  AND s.status = 'ACTIVE'
  AND EXISTS (SELECT 1 FROM missions m WHERE m.subscription_id = s.id)
  AND NOT EXISTS (
      SELECT 1 FROM missions m
      WHERE m.subscription_id = s.id
        AND m.status NOT IN ('CANCELLED', 'REJECTED', 'FAILED', 'COMPLETED'));
