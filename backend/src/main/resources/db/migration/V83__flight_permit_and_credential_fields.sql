-- Decree 288/2025: every flight needs a permit, and drones, pilots and partner papers must be
-- registered, licensed and in date. New columns stay nullable: rows created before this migration
-- have no data yet and are refused when the order is assigned or started.
ALTER TABLE uavs ADD COLUMN IF NOT EXISTS registration_number VARCHAR(40);
ALTER TABLE uavs ADD COLUMN IF NOT EXISTS max_takeoff_weight_kg NUMERIC(7, 3);

ALTER TABLE provider_pilots ADD COLUMN IF NOT EXISTS license_class VARCHAR(10);
ALTER TABLE provider_pilots ADD COLUMN IF NOT EXISTS license_expires_on DATE;

ALTER TABLE provider_documents ADD COLUMN IF NOT EXISTS expires_on DATE;

ALTER TABLE missions ALTER COLUMN permit_status SET DEFAULT 'PENDING';

-- Search and rescue is exempt from the permit, so those missions keep NOT_REQUIRED.
UPDATE missions
SET permit_status = 'PENDING'
WHERE permit_status = 'NOT_REQUIRED'
  AND status IN ('DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'RESOURCE_RESERVED', 'READY')
  AND NOT EXISTS (SELECT 1 FROM sar_missions s WHERE s.mission_id = missions.id);

-- Stored texts override the ones shipped with the apps. Drop the outdated wording that nobody edited
-- so the startup seeder writes the new one.
DELETE FROM ui_translations
WHERE updated_by = 'SYSTEM'
  AND translation_key IN (
      'permit.guidance.PENDING',
      'permit.empty.notRequired',
      'missions.errors.MISSION_PERMIT_REQUIRED',
      'opsMissions.apiErrors.MISSION_PERMIT_REQUIRED',
      'mobile.provider.uavFieldsRequired');
