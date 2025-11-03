-- Rollback: Change payment_amount back to integer
-- WARNING: This will truncate decimal values if any exist

ALTER TABLE public.payments 
ALTER COLUMN payment_amount TYPE INTEGER USING payment_amount::INTEGER;

-- Remove comment
COMMENT ON COLUMN public.payments.payment_amount IS NULL;

