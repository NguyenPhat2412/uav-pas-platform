-- V72 inserted missions with fixed codes (MSN-2026-000002, -000003) without moving
-- mission_code_seq, so the next nextval() could hand out a code that already exists and every
-- new mission would fail on missions_code_key. Same rule as V14: continue above every canonical
-- code. GREATEST with the sequence's own next value means this never rewinds it.
SELECT setval('mission_code_seq', GREATEST(
    COALESCE((SELECT MAX(substring(code FROM '^MSN-[0-9]{4}-([0-9]+)$')::bigint)
                FROM missions
               WHERE code ~ '^MSN-[0-9]{4}-[0-9]+$'), 0) + 1,
    (SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END FROM mission_code_seq)
), false);

-- V72 also named its invoice 'INV-MKT-3', but the app names marketplace invoices
-- INV-MKT-<mission id> (MarketplaceEscrowServiceImpl). Whenever V72's mission did not get id 3
-- (any fresh database), the real mission with id 3 failed on invoices_code_key when its provider
-- accepted the order. Rename the invoice after the mission it belongs to.
UPDATE invoices i
   SET code = 'INV-MKT-' || i.mission_id
 WHERE i.code = 'INV-MKT-3'
   AND i.mission_id IS NOT NULL
   AND i.mission_id <> 3
   AND NOT EXISTS (SELECT 1 FROM invoices o WHERE o.code = 'INV-MKT-' || i.mission_id);
