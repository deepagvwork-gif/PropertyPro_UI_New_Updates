-- =====================================================
-- Rollback Script for Period-Based Rent Migration
-- Date: 2024-12-03
-- Purpose: Rollback period-based rent tracking changes
-- WARNING: This will remove the payment_period column and all indexes
-- =====================================================

RAISE NOTICE '========================================';
RAISE NOTICE 'Starting Rollback Process';
RAISE NOTICE '========================================';

-- =====================================================
-- DROP INDEXES
-- =====================================================

RAISE NOTICE 'Dropping indexes...';

DROP INDEX IF EXISTS idx_payments_lease_date;
RAISE NOTICE '✓ Dropped idx_payments_lease_date';

DROP INDEX IF EXISTS idx_leases_dates;
RAISE NOTICE '✓ Dropped idx_leases_dates';

DROP INDEX IF EXISTS idx_leases_active_period;
RAISE NOTICE '✓ Dropped idx_leases_active_period';

DROP INDEX IF EXISTS idx_payments_period;
RAISE NOTICE '✓ Dropped idx_payments_period';

-- =====================================================
-- REMOVE PAYMENT_PERIOD COLUMN
-- =====================================================

RAISE NOTICE 'Removing payment_period column...';

DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'payments' 
        AND column_name = 'payment_period'
    ) THEN
        ALTER TABLE payments DROP COLUMN payment_period;
        RAISE NOTICE '✓ Removed payment_period column';
    ELSE
        RAISE NOTICE 'ℹ payment_period column does not exist (already removed)';
    END IF;
END $$;

-- =====================================================
-- DROP VERIFICATION FUNCTION
-- =====================================================

DROP FUNCTION IF EXISTS verify_payment_period_migration();
RAISE NOTICE '✓ Dropped verification function';

-- =====================================================
-- ANALYZE TABLES
-- =====================================================

ANALYZE payments;
ANALYZE leases;
RAISE NOTICE '✓ Tables analyzed';

-- =====================================================
-- VERIFICATION
-- =====================================================

DO $$
DECLARE
    v_column_exists BOOLEAN;
    v_index_count INT;
BEGIN
    -- Check if payment_period column still exists
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'payments' 
        AND column_name = 'payment_period'
    ) INTO v_column_exists;
    
    -- Count remaining period-related indexes
    SELECT COUNT(*) INTO v_index_count
    FROM pg_indexes 
    WHERE indexname IN (
        'idx_payments_lease_date',
        'idx_leases_dates', 
        'idx_leases_active_period',
        'idx_payments_period'
    );
    
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Rollback Verification';
    RAISE NOTICE '========================================';
    
    IF v_column_exists THEN
        RAISE WARNING '✗ payment_period column still exists!';
    ELSE
        RAISE NOTICE '✓ payment_period column removed';
    END IF;
    
    IF v_index_count > 0 THEN
        RAISE WARNING '✗ % period-related indexes still exist', v_index_count;
    ELSE
        RAISE NOTICE '✓ All period-related indexes removed';
    END IF;
    
    IF NOT v_column_exists AND v_index_count = 0 THEN
        RAISE NOTICE '========================================';
        RAISE NOTICE '✓ Rollback completed successfully!';
        RAISE NOTICE '========================================';
    ELSE
        RAISE WARNING '========================================';
        RAISE WARNING '⚠ Rollback incomplete - manual intervention required';
        RAISE WARNING '========================================';
    END IF;
END $$;

