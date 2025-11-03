-- Change payment_amount column from integer to numeric(10,2) to support decimal values
-- This allows storing prorated rent amounts like 241.94, 164.52, etc.

ALTER TABLE public.payments 
ALTER COLUMN payment_amount TYPE NUMERIC(10, 2);

-- Add comment to document the change
COMMENT ON COLUMN public.payments.payment_amount IS 'Payment amount in rupees, supports decimals for prorated rent (e.g., 241.94)';

