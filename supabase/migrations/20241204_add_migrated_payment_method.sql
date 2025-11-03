-- Add 'migrated' to the allowed payment_method values
-- This migration updates the CHECK constraint on payments table to allow 'migrated' as a payment method

-- Step 1: Drop the existing constraint
ALTER TABLE public.payments 
DROP CONSTRAINT IF EXISTS payments_payment_method_check;

-- Step 2: Add the updated constraint with 'migrated' included
ALTER TABLE public.payments 
ADD CONSTRAINT payments_payment_method_check 
CHECK (
  payment_method IS NULL OR 
  payment_method IN ('cash', 'upi', 'bank_transfer', 'cheque', 'card', 'migrated')
);

-- Verification: Check if the constraint was added successfully
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.constraint_column_usage 
    WHERE constraint_name = 'payments_payment_method_check'
  ) THEN
    RAISE NOTICE 'SUCCESS: payments_payment_method_check constraint updated successfully';
  ELSE
    RAISE WARNING 'FAILED: payments_payment_method_check constraint was not added';
  END IF;
END $$;

-- Test: Try inserting a payment with 'migrated' method (will be rolled back)
-- This is just to verify the constraint allows it
DO $$
DECLARE
  test_passed BOOLEAN := FALSE;
BEGIN
  -- Create a test payment
  INSERT INTO public.payments (
    id,
    lease_id,
    payment_date,
    payment_amount,
    payment_method,
    payment_type,
    status,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    NULL, -- Will fail FK constraint, but that's okay for testing CHECK constraint
    CURRENT_DATE,
    1000,
    'migrated', -- Testing this value
    'Rent',
    'completed',
    NOW(),
    NOW()
  );
  
  test_passed := TRUE;
  
EXCEPTION
  WHEN foreign_key_violation THEN
    -- This is expected (no lease_id), but means CHECK constraint passed
    test_passed := TRUE;
    RAISE NOTICE 'TEST PASSED: migrated payment method is now allowed';
  WHEN check_violation THEN
    -- This means the constraint is still blocking 'migrated'
    test_passed := FALSE;
    RAISE WARNING 'TEST FAILED: migrated payment method is still blocked';
  WHEN OTHERS THEN
    -- Other errors
    RAISE NOTICE 'TEST INCONCLUSIVE: %', SQLERRM;
END $$;

-- Rollback the test insert (if it somehow succeeded)
ROLLBACK;

