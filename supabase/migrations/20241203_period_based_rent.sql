-- =====================================================
-- Period-Based Rent Accumulation Migration
-- Date: 2024-12-03
-- Purpose: Add support for period-based rent tracking with accumulated amounts
-- =====================================================

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

-- Index for payment queries by lease and date
CREATE INDEX IF NOT EXISTS idx_payments_lease_date 
ON payments(lease_id, payment_date);

-- Index for lease queries by property and date range
CREATE INDEX IF NOT EXISTS idx_leases_dates 
ON leases(property_id, start_date, end_date);

-- Index for active lease queries with date filtering
CREATE INDEX IF NOT EXISTS idx_leases_active_period 
ON leases(property_id, is_active, start_date, end_date);

-- =====================================================
-- ADD PAYMENT_PERIOD COLUMN
-- =====================================================

-- Add payment_period column to track which month a payment is allocated to
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'payments' 
        AND column_name = 'payment_period'
    ) THEN
        ALTER TABLE payments 
        ADD COLUMN payment_period DATE;
    END IF;
END $$;

-- Add comment to explain the column
COMMENT ON COLUMN payments.payment_period IS 'First day of month this payment is allocated to (YYYY-MM-01). Used for FIFO payment allocation across periods.';

-- Create index on payment_period for fast filtering
CREATE INDEX IF NOT EXISTS idx_payments_period 
ON payments(payment_period);

-- =====================================================
-- BACKFILL PAYMENT_PERIOD FOR EXISTING PAYMENTS
-- =====================================================

-- Set payment_period to first day of the month of payment_date
-- This ensures existing payments are allocated to the month they were made
UPDATE payments 
SET payment_period = DATE_TRUNC('month', payment_date)::DATE
WHERE payment_period IS NULL;

-- =====================================================
-- VERIFICATION
-- =====================================================

-- Create verification function
CREATE OR REPLACE FUNCTION verify_payment_period_migration()
RETURNS TABLE(
    total_payments BIGINT,
    payments_with_period BIGINT,
    payments_without_period BIGINT,
    migration_status TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*)::BIGINT AS total_payments,
        COUNT(payment_period)::BIGINT AS payments_with_period,
        COUNT(*) FILTER (WHERE payment_period IS NULL)::BIGINT AS payments_without_period,
        CASE 
            WHEN COUNT(*) FILTER (WHERE payment_period IS NULL) = 0 THEN 'SUCCESS'
            ELSE 'FAILED - ' || COUNT(*) FILTER (WHERE payment_period IS NULL)::TEXT || ' payments missing period'
        END AS migration_status
    FROM payments;
END;
$$ LANGUAGE plpgsql;

-- Run verification and display results
DO $$
DECLARE
    v_total BIGINT;
    v_with_period BIGINT;
    v_without_period BIGINT;
    v_status TEXT;
BEGIN
    SELECT * INTO v_total, v_with_period, v_without_period, v_status
    FROM verify_payment_period_migration();
    
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Payment Period Migration Verification';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Total payments: %', v_total;
    RAISE NOTICE 'Payments with period: %', v_with_period;
    RAISE NOTICE 'Payments without period: %', v_without_period;
    RAISE NOTICE 'Status: %', v_status;
    RAISE NOTICE '========================================';
    
    IF v_without_period > 0 THEN
        RAISE WARNING 'Migration incomplete! % payments still missing payment_period', v_without_period;
    ELSE
        RAISE NOTICE '✓ Migration completed successfully!';
    END IF;
END $$;

-- =====================================================
-- INDEX VERIFICATION
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Index Verification';
    RAISE NOTICE '========================================';
    
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_payments_lease_date') THEN
        RAISE NOTICE '✓ idx_payments_lease_date created';
    ELSE
        RAISE WARNING '✗ idx_payments_lease_date missing';
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_leases_dates') THEN
        RAISE NOTICE '✓ idx_leases_dates created';
    ELSE
        RAISE WARNING '✗ idx_leases_dates missing';
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_leases_active_period') THEN
        RAISE NOTICE '✓ idx_leases_active_period created';
    ELSE
        RAISE WARNING '✗ idx_leases_active_period missing';
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_payments_period') THEN
        RAISE NOTICE '✓ idx_payments_period created';
    ELSE
        RAISE WARNING '✗ idx_payments_period missing';
    END IF;
    
    RAISE NOTICE '========================================';
END $$;

-- =====================================================
-- PERFORMANCE ANALYSIS
-- =====================================================

-- Analyze tables to update statistics for query optimizer
ANALYZE payments;
ANALYZE leases;

RAISE NOTICE '========================================';
RAISE NOTICE 'Migration Complete!';
RAISE NOTICE 'Tables analyzed for optimal query performance';
RAISE NOTICE '========================================';

