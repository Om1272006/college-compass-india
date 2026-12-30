-- ROLLBACK MIGRATION: Revert changes from 0001_remove_no_service_and_add_lead_segregation.sql

-- Step 1: Re-add "no_service" to lead_status enum
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumlabel = 'no_service'
    AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'lead_status')
  ) THEN
    RAISE NOTICE 'Re-adding "no_service" to lead_status enum...';

    -- Create new enum type with "no_service"
    CREATE TYPE lead_status_old AS ENUM (
      'new',
      'contacted',
      'interested',
      'follow_up',
      'converted',
      'not_interested',
      'connected',
      'call_back',
      'wrong_number',
      'connected_other_counselor',
      'future_prospects',
      'switch_off',
      'no_service',
      'admission_another_university',
      'no_answer'
    );

    -- Alter column to use old enum
    ALTER TABLE erp_leads
    ALTER COLUMN status TYPE lead_status_old
    USING status::text::lead_status_old;

    -- Drop current enum and rename
    DROP TYPE lead_status;
    ALTER TYPE lead_status_old RENAME TO lead_status;

    RAISE NOTICE 'Successfully re-added "no_service" to lead_status enum';
  ELSE
    RAISE NOTICE '"no_service" already exists in lead_status enum, skipping';
  END IF;
END $$;

-- Step 2: Drop segregation columns from erp_leads
ALTER TABLE erp_leads
DROP COLUMN IF EXISTS lead_source,
DROP COLUMN IF EXISTS upload_batch_name,
DROP COLUMN IF EXISTS uploaded_by,
DROP COLUMN IF EXISTS upload_date;

-- Step 3: Drop segregation columns from leads
ALTER TABLE leads
DROP COLUMN IF EXISTS lead_source,
DROP COLUMN IF EXISTS upload_batch_name,
DROP COLUMN IF EXISTS uploaded_by,
DROP COLUMN IF EXISTS upload_date;

-- Step 4: Drop indexes
DROP INDEX IF EXISTS idx_erp_leads_lead_source;
DROP INDEX IF EXISTS idx_erp_leads_upload_batch;
DROP INDEX IF EXISTS idx_erp_leads_uploaded_by;
DROP INDEX IF EXISTS idx_erp_leads_upload_date;
DROP INDEX IF EXISTS idx_leads_lead_source;
DROP INDEX IF EXISTS idx_leads_upload_batch;
DROP INDEX IF EXISTS idx_leads_uploaded_by;
DROP INDEX IF EXISTS idx_leads_upload_date;

RAISE NOTICE 'Rollback complete';