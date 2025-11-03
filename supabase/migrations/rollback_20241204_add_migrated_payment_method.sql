-- Rollback: Remove 'migrated' from allowed payment_method values
-- This script reverts the changes made by 20241204_add_migrated_payment_method.sql

-- Step 1: Drop the constraint with 'migrated'
ALTER TABLE public.payments 
DROP CONSTRAINT IF EXISTS payments_payment_method_check;

-- Step 2: Restore the original constraint (without 'migrated')
ALTER TABLE public.payments 
ADD CONSTRAINT payments_payment_method_check 
CHECK (
  payment_method IS NULL OR 
  payment_method IN ('cash', 'upi', 'bank_transfer', 'cheque', 'card')
);

-- Verification
DO $$
BEGIN
  RAISE NOTICE 'ROLLBACK COMPLETE: payments_payment_method_check constraint restored to original state (without migrated)';
END $$;

-- Warning: Check for existing 'migrated' payments
DO $$
DECLARE
  migrated_count INT;
BEGIN
  SELECT COUNT(*) INTO migrated_count 
  FROM public.payments 
  WHERE payment_method = 'migrated';
  
  IF migrated_count > 0 THEN
    RAISE WARNING 'WARNING: % payment(s) with method=migrated exist in database. These will violate the constraint!', migrated_count;
    RAISE NOTICE 'You may need to update these payments to a different method before applying this rollback.';
  ELSE
    RAISE NOTICE 'No migrated payments found. Rollback is safe.';
  END IF;
END $$;

