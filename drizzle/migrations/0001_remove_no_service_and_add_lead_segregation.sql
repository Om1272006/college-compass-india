-- Migration: Remove "no_service" lead status and add lead segregation fields
-- This migration:
-- 1. Counts leads with "no_service" status and migrates them to "not_interested"
-- 2. Removes "no_service" from the lead_status enum
-- 3. Adds lead segregation columns to erp_leads table

-- Step 1: Check current count of leads with "no_service" status
DO $$
DECLARE
  no_service_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO no_service_count
  FROM erp_leads
  WHERE status = 'no_service';

  RAISE NOTICE 'Found % leads with "no_service" status', no_service_count;
END $$;

-- Step 2: Migrate "no_service" leads to "not_interested" (recommended: not_interested is the closest semantic match)
UPDATE erp_leads
SET status = 'not_interested',
    updated_at = NOW()
WHERE status = 'no_service';

-- Verify migration
DO $$
DECLARE
  remaining_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO remaining_count
  FROM erp_leads
  WHERE status = 'no_service';

  RAISE NOTICE 'Remaining "no_service" leads after migration: %', remaining_count;
END $$;

-- Step 3: Add new segregation columns to erp_leads
-- These columns will help identify the source, batch, and uploader of leads
ALTER TABLE erp_leads
ADD COLUMN IF NOT EXISTS lead_source TEXT,
ADD COLUMN IF NOT EXISTS upload_batch_name TEXT,
ADD COLUMN IF NOT EXISTS uploaded_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS upload_date TIMESTAMPTZ;

-- Add index for filtering
CREATE INDEX IF NOT EXISTS idx_erp_leads_lead_source ON erp_leads(lead_source);
CREATE INDEX IF NOT EXISTS idx_erp_leads_upload_batch ON erp_leads(upload_batch_name);
CREATE INDEX IF NOT EXISTS idx_erp_leads_uploaded_by ON erp_leads(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_erp_leads_upload_date ON erp_leads(upload_date);

-- Step 4: Also add segregation to the public leads table (website leads)
ALTER TABLE leads
ADD COLUMN IF NOT EXISTS lead_source TEXT,
ADD COLUMN IF NOT EXISTS upload_batch_name TEXT,
ADD COLUMN IF NOT EXISTS uploaded_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS upload_date TIMESTAMPTZ;

-- Add index for filtering
CREATE INDEX IF NOT EXISTS idx_leads_lead_source ON leads(lead_source);
CREATE INDEX IF NOT EXISTS idx_leads_upload_batch ON leads(upload_batch_name);
CREATE INDEX IF NOT EXISTS idx_leads_uploaded_by ON leads(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_leads_upload_date ON leads(upload_date);

-- Step 5: Set default lead_source for existing website leads
UPDATE leads
SET lead_source = 'website'
WHERE lead_source IS NULL AND source_page IS NOT NULL;

UPDATE erp_leads
SET lead_source = source
WHERE lead_source IS NULL AND source IS NOT NULL;

-- Step 6: Remove "no_service" from the lead_status enum
-- PostgreSQL doesn't support DROP VALUE from enum directly, so we need to:
-- 1. Create a new enum without "no_service"
-- 2. Alter the column to use the new enum
-- 3. Drop the old enum

-- First, check if the enum type exists and has the value
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumlabel = 'no_service'
    AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'lead_status')
  ) THEN
    RAISE NOTICE 'Removing "no_service" from lead_status enum...';

    -- Create new enum type
    CREATE TYPE lead_status_new AS ENUM (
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
      'admission_another_university',
      'no_answer'
    );

    -- Alter column to use new enum (via text cast)
    ALTER TABLE erp_leads
    ALTER COLUMN status TYPE lead_status_new
    USING status::text::lead_status_new;

    -- Drop old enum and rename new
    DROP TYPE lead_status;
    ALTER TYPE lead_status_new RENAME TO lead_status;

    RAISE NOTICE 'Successfully removed "no_service" from lead_status enum';
  ELSE
    RAISE NOTICE '"no_service" not found in lead_status enum, skipping removal';
  END IF;
END $$;

-- Step 7: Also update the RLS policies if needed (they use the enum)
-- The RLS policy on erp_leads should still work since we only removed an enum value
-- that no longer exists in the data

-- Final verification
DO $$
DECLARE
  enum_values TEXT[];
BEGIN
  SELECT array_agg(enumlabel ORDER BY enumsortorder) INTO enum_values
  FROM pg_enum
  WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'lead_status');

  RAISE NOTICE 'Current lead_status enum values: %', enum_values;
END $$;