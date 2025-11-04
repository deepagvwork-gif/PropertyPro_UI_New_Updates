-- Migration: Split phone numbers into country code and phone number
-- This migration adds phone_country_code and phone_number columns to users and tenants tables
-- and migrates existing phone data

-- Step 1: Add new columns to users table
-- Note: Using BIGINT for phone_number to handle large numbers safely
-- If INTEGER is preferred, change BIGINT to INTEGER but may cause issues with some phone numbers
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS phone_country_code INTEGER,
ADD COLUMN IF NOT EXISTS phone_number BIGINT;

-- Step 2: Add new columns to tenants table
ALTER TABLE public.tenants 
ADD COLUMN IF NOT EXISTS phone_country_code INTEGER,
ADD COLUMN IF NOT EXISTS phone_number BIGINT;

-- Step 3: Migrate existing phone data in users table
-- Strategy:
-- 1. If phone starts with '+', extract country code (1-4 digits after +)
-- 2. Otherwise, default to 91 (India) for existing data
-- 3. Extract remaining digits as phone number

UPDATE public.users
SET 
  phone_country_code = CASE
    -- If phone starts with +, extract country code
    WHEN phone LIKE '+%' THEN
      CASE
        -- Try to match known country code patterns (1-4 digits)
        WHEN phone ~ '^\+\d{1,4}' THEN
          CAST(SUBSTRING(phone FROM '^\+(\d{1,4})') AS INTEGER)
        ELSE 91 -- Default to India if pattern doesn't match
      END
    -- If phone doesn't start with +, assume it's an Indian number
    ELSE 91
  END,
  phone_number = CASE
    -- If phone starts with +, extract remaining digits
    WHEN phone LIKE '+%' THEN
      CAST(SUBSTRING(phone FROM '^\+\d{1,4}(.+)') AS INTEGER)
    -- If phone is just digits, assume it's the phone number (country code already set to 91)
    WHEN phone ~ '^\d+$' THEN
      CAST(phone AS INTEGER)
    ELSE NULL
  END
WHERE phone IS NOT NULL AND phone != '';

-- Step 4: Migrate existing phone data in tenants table
UPDATE public.tenants
SET 
  phone_country_code = CASE
    -- If phone starts with +, extract country code
    WHEN phone LIKE '+%' THEN
      CASE
        -- Try to match known country code patterns (1-4 digits)
        WHEN phone ~ '^\+\d{1,4}' THEN
          CAST(SUBSTRING(phone FROM '^\+(\d{1,4})') AS INTEGER)
        ELSE 91 -- Default to India if pattern doesn't match
      END
    -- If phone doesn't start with +, assume it's an Indian number
    ELSE 91
  END,
  phone_number = CASE
    -- If phone starts with +, extract remaining digits
    WHEN phone LIKE '+%' THEN
      CAST(SUBSTRING(phone FROM '^\+\d{1,4}(.+)') AS INTEGER)
    -- If phone is just digits, assume it's the phone number (country code already set to 91)
    WHEN phone ~ '^\d+$' THEN
      CAST(phone AS INTEGER)
    ELSE NULL
  END
WHERE phone IS NOT NULL AND phone != '';

-- Step 5: Add comments to document the columns
COMMENT ON COLUMN public.users.phone_country_code IS 'Country code for phone number (e.g., 91 for India, 1 for US)';
COMMENT ON COLUMN public.users.phone_number IS 'Phone number without country code (stored as integer)';
COMMENT ON COLUMN public.tenants.phone_country_code IS 'Country code for phone number (e.g., 91 for India, 1 for US)';
COMMENT ON COLUMN public.tenants.phone_number IS 'Phone number without country code (stored as integer)';

-- Note: The old 'phone' column is kept for backward compatibility but should be deprecated
-- In a future migration, we can drop the 'phone' column after all code is updated

