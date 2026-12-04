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
