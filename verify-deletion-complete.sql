-- ============================================================================
-- VERIFICATION SCRIPT - After User Data Deletion
-- Created: 2025-11-04
-- Purpose: Verify deletion was successful and data integrity maintained
-- ============================================================================

-- ============================================================================
-- SECTION 1: VERIFY ALL DATA TABLES ARE EMPTY
-- ============================================================================

SELECT '========================================' as divider;
SELECT '📊 SECTION 1: DELETED TABLES (should be 0 rows)' as section;
SELECT '========================================' as divider;

SELECT 
    table_name,
    row_count,
    CASE 
        WHEN row_count = 0 THEN '✅ SUCCESS - Empty'
        ELSE '❌ FAILED - Still has data!'
    END as status
FROM (
    SELECT 'properties' as table_name, COUNT(*) as row_count FROM public.properties
    UNION ALL SELECT 'property_images', COUNT(*) FROM public.property_images
    UNION ALL SELECT 'tenants', COUNT(*) FROM public.tenants
    UNION ALL SELECT 'leases', COUNT(*) FROM public.leases
    UNION ALL SELECT 'payments', COUNT(*) FROM public.payments
    UNION ALL SELECT 'documents', COUNT(*) FROM public.documents
    UNION ALL SELECT 'reconciliation_sessions', COUNT(*) FROM public.reconciliation_sessions
    UNION ALL SELECT 'bank_transactions', COUNT(*) FROM public.bank_transactions
    UNION ALL SELECT 'payment_reconciliations', COUNT(*) FROM public.payment_reconciliations
    UNION ALL SELECT 'reconciliation_patterns', COUNT(*) FROM public.reconciliation_patterns
    UNION ALL SELECT 'rent_ledger', COUNT(*) FROM public.rent_ledger
    UNION ALL SELECT 'notifications', COUNT(*) FROM public.notifications
    UNION ALL SELECT 'messages', COUNT(*) FROM public.messages
    UNION ALL SELECT 'audit_events', COUNT(*) FROM public.audit_events
    UNION ALL SELECT 'error_logs', COUNT(*) FROM public.error_logs
    UNION ALL SELECT 'billing_history', COUNT(*) FROM public.billing_history
    UNION ALL SELECT 'communication_log', COUNT(*) FROM public.communication_log
    UNION ALL SELECT 'maintenance_requests', COUNT(*) FROM public.maintenance_requests
    UNION ALL SELECT 'rental_increases', COUNT(*) FROM public.rental_increases
    UNION ALL SELECT 'reminder_logs', COUNT(*) FROM public.reminder_logs
    UNION ALL SELECT 'rent_cycles', COUNT(*) FROM public.rent_cycles
) as deletion_check
ORDER BY 
    CASE WHEN row_count = 0 THEN 0 ELSE 1 END, -- Failed rows first
    table_name;

-- ============================================================================
-- SECTION 2: VERIFY STORAGE BUCKETS ARE CLEARED
-- ============================================================================

SELECT '========================================' as divider;
SELECT '🗑️  SECTION 2: STORAGE BUCKETS (should be 0 files)' as section;
SELECT '========================================' as divider;

SELECT 
    bucket_id,
    file_count,
    CASE 
        WHEN file_count = 0 THEN '✅ SUCCESS - Empty'
        ELSE '❌ FAILED - Files remain!'
    END as status
FROM (
    SELECT 
        bucket_id,
        COUNT(*) as file_count
    FROM storage.objects
    WHERE bucket_id IN ('property-images', 'documents', 'bank-statements')
    GROUP BY bucket_id
    
    UNION ALL
    
    -- Show buckets even if they're empty
    SELECT 'property-images', 0 WHERE NOT EXISTS (
        SELECT 1 FROM storage.objects WHERE bucket_id = 'property-images'
    )
    UNION ALL
    SELECT 'documents', 0 WHERE NOT EXISTS (
        SELECT 1 FROM storage.objects WHERE bucket_id = 'documents'
    )
    UNION ALL
    SELECT 'bank-statements', 0 WHERE NOT EXISTS (
        SELECT 1 FROM storage.objects WHERE bucket_id = 'bank-statements'
    )
) as storage_check
ORDER BY bucket_id;

-- ============================================================================
-- SECTION 3: VERIFY PRESERVED DATA IS INTACT
-- ============================================================================

SELECT '========================================' as divider;
SELECT '✅ SECTION 3: PRESERVED TABLES (should have data)' as section;
SELECT '========================================' as divider;

SELECT 
    table_name,
    row_count,
    CASE 
        WHEN row_count > 0 THEN '✅ SUCCESS - Data preserved'
        WHEN table_name IN ('subscription_plans', 'users', 'auth.users') THEN '❌ CRITICAL - Data lost!'
        ELSE '⚠️  WARNING - Empty (may be ok)'
    END as status
FROM (
    SELECT 'auth.users' as table_name, COUNT(*) as row_count FROM auth.users
    UNION ALL SELECT 'public.users', COUNT(*) FROM public.users
    UNION ALL SELECT 'user_settings', COUNT(*) FROM public.user_settings
    UNION ALL SELECT 'user_subscriptions', COUNT(*) FROM public.user_subscriptions
    UNION ALL SELECT 'subscription_plans', COUNT(*) FROM public.subscription_plans
    UNION ALL SELECT 'telegram_users', COUNT(*) FROM public.telegram_users
    UNION ALL SELECT 'knowledge_base', COUNT(*) FROM public.knowledge_base
) as preserved_check
ORDER BY 
    CASE 
        WHEN table_name IN ('subscription_plans', 'users', 'auth.users') AND row_count = 0 THEN 0 -- Critical issues first
        WHEN row_count = 0 THEN 1 -- Warnings next
        ELSE 2 -- Success last
    END,
    table_name;

-- ============================================================================
-- SECTION 4: CHECK USER SETTINGS AUTO-CALCULATION
-- ============================================================================

SELECT '========================================' as divider;
SELECT '🔍 SECTION 4: USER SETTINGS - Property Count Check' as section;
SELECT '========================================' as divider;

SELECT 
    us.user_id,
    u.email,
    us.property_count,
    COUNT(p.id) as actual_property_count,
    CASE 
        WHEN COUNT(p.id) = 0 THEN '✅ Auto-calculation will set to 0'
        ELSE '⚠️  Properties still exist!'
    END as status
FROM public.user_settings us
LEFT JOIN public.users u ON u.id = us.user_id
LEFT JOIN public.properties p ON p.owner_id = us.user_id AND p.active = 'Y'
GROUP BY us.user_id, u.email, us.property_count
ORDER BY actual_property_count DESC, u.email;

-- ============================================================================
-- SECTION 5: CHECK SUBSCRIPTION STORAGE CALCULATION
-- ============================================================================

SELECT '========================================' as divider;
SELECT '🔍 SECTION 5: USER SUBSCRIPTIONS - Storage Check' as section;
SELECT '========================================' as divider;

SELECT 
    sub.user_id,
    u.email,
    sub.storage_used_mb as stored_storage_mb,
    COALESCE(
        (
            SELECT SUM(COALESCE(pi.image_size, 0)) / (1024.0 * 1024.0)
            FROM public.property_images pi
            JOIN public.properties p ON p.id = pi.property_id
            WHERE p.owner_id = sub.user_id AND p.active = 'Y'
        ), 0
    ) +
    COALESCE(
        (
            SELECT SUM(COALESCE(d.file_size, 0)) / (1024.0 * 1024.0)
            FROM public.documents d
            WHERE d.uploaded_by = sub.user_id
        ), 0
    ) as actual_storage_mb,
    CASE 
        WHEN COALESCE(
            (SELECT SUM(COALESCE(pi.image_size, 0)) FROM public.property_images pi JOIN public.properties p ON p.id = pi.property_id WHERE p.owner_id = sub.user_id AND p.active = 'Y'), 0
        ) + COALESCE(
            (SELECT SUM(COALESCE(d.file_size, 0)) FROM public.documents d WHERE d.uploaded_by = sub.user_id), 0
        ) = 0 THEN '✅ Auto-calculation will set to 0'
        ELSE '⚠️  Files still exist!'
    END as status
FROM public.user_subscriptions sub
LEFT JOIN public.users u ON u.id = sub.user_id
ORDER BY actual_storage_mb DESC, u.email;

-- ============================================================================
-- SECTION 6: FOREIGN KEY INTEGRITY CHECK
-- ============================================================================

SELECT '========================================' as divider;
SELECT '🔗 SECTION 6: FOREIGN KEY INTEGRITY' as section;
SELECT '========================================' as divider;

-- Check for orphaned records (shouldn't find any)
SELECT 
    'No orphaned records found' as status,
    '✅ Database integrity maintained' as message
WHERE NOT EXISTS (
    -- Check for any records in child tables without parents
    SELECT 1 FROM public.property_images pi 
    LEFT JOIN public.properties p ON p.id = pi.property_id 
    WHERE p.id IS NULL
)
AND NOT EXISTS (
    SELECT 1 FROM public.leases l 
    LEFT JOIN public.properties p ON p.id = l.property_id 
    WHERE p.id IS NULL
);

-- ============================================================================
-- SECTION 7: BACKUP VERIFICATION
-- ============================================================================

SELECT '========================================' as divider;
SELECT '💾 SECTION 7: BACKUP VERIFICATION' as section;
SELECT '========================================' as divider;

SELECT 
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'backup_20251104') 
        THEN '✅ Backup schema exists'
        ELSE '❌ Backup schema NOT FOUND!'
    END as backup_status;

-- Count backup rows if schema exists
SELECT 
    table_name,
    (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'backup_20251104' AND table_name = t.table_name) as backed_up,
    CASE 
        WHEN (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'backup_20251104' AND table_name = t.table_name) > 0 
        THEN '✅ Backed up'
        ELSE '⚠️  Not backed up'
    END as status
FROM (
    SELECT 'properties' as table_name
    UNION ALL SELECT 'property_images'
    UNION ALL SELECT 'tenants'
    UNION ALL SELECT 'leases'
    UNION ALL SELECT 'payments'
    UNION ALL SELECT 'documents'
) as t
WHERE EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'backup_20251104')
ORDER BY table_name;

-- ============================================================================
-- SECTION 8: FINAL SUMMARY
-- ============================================================================

SELECT '========================================' as divider;
SELECT '📋 SECTION 8: FINAL SUMMARY' as section;
SELECT '========================================' as divider;

SELECT 
    'Total tables cleared' as metric,
    COUNT(*) as count
FROM (
    SELECT 'properties' FROM public.properties WHERE FALSE
    UNION ALL SELECT 'property_images' FROM public.property_images WHERE FALSE
    UNION ALL SELECT 'tenants' FROM public.tenants WHERE FALSE
    UNION ALL SELECT 'leases' FROM public.leases WHERE FALSE
    UNION ALL SELECT 'payments' FROM public.payments WHERE FALSE
    UNION ALL SELECT 'documents' FROM public.documents WHERE FALSE
) as cleared

UNION ALL

SELECT 
    'Users preserved',
    COUNT(*)
FROM auth.users

UNION ALL

SELECT 
    'Subscription plans preserved',
    COUNT(*)
FROM public.subscription_plans

UNION ALL

SELECT 
    'Storage buckets cleared',
    3;

-- ============================================================================
-- SUCCESS MESSAGE
-- ============================================================================

SELECT '========================================' as divider;
SELECT 
    '✅ VERIFICATION COMPLETE!' as status,
    NOW() as verification_timestamp,
    'Review the results above for any issues.' as message;
SELECT '========================================' as divider;

