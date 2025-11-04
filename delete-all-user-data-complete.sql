-- ============================================================================
-- COMPLETE USER DATA DELETION SCRIPT
-- Created: 2025-11-04
-- Purpose: Delete all user property/tenant/payment data while preserving users
-- ============================================================================
-- ⚠️  WARNING: This will permanently delete all data listed below
-- ✅  SAFE: Preserves auth.users, public.users, subscriptions, settings
-- ============================================================================

-- Disable triggers temporarily for faster deletion
SET session_replication_role = replica;

-- ============================================================================
-- PHASE 1: DELETE CHILD TABLES (respecting foreign keys)
-- ============================================================================

-- Delete reconciliation data (depends on sessions, payments)
DELETE FROM public.payment_reconciliations;
DELETE FROM public.bank_transactions;
DELETE FROM public.reconciliation_patterns;
DELETE FROM public.reconciliation_sessions;

-- Delete rent ledger (depends on payments, leases)
DELETE FROM public.rent_ledger;

-- Delete payments (depends on leases)
DELETE FROM public.payments;

-- Delete documents (depends on properties, tenants, leases)
DELETE FROM public.documents;

-- Delete leases (depends on properties, tenants)
DELETE FROM public.leases;

-- Delete property images (depends on properties)
DELETE FROM public.property_images;

-- Delete notifications (depends on properties, leases, tenants)
DELETE FROM public.notifications;

-- Delete messages (depends on properties, tenants)
DELETE FROM public.messages;

-- Delete communication logs (optional, may be empty)
DELETE FROM public.communication_log;

-- Delete maintenance requests (optional, may be empty)
DELETE FROM public.maintenance_requests;

-- Delete rental increases (optional, may be empty)
DELETE FROM public.rental_increases;

-- Delete reminder logs (optional, may be empty)
DELETE FROM public.reminder_logs;

-- Delete rent cycles (optional, may be empty)
DELETE FROM public.rent_cycles;

-- ============================================================================
-- PHASE 2: DELETE PARENT TABLES
-- ============================================================================

-- Delete tenants (no longer referenced)
DELETE FROM public.tenants;

-- Delete properties (no longer referenced)
DELETE FROM public.properties;

-- ============================================================================
-- PHASE 3: DELETE AUDIT & ERROR LOGS
-- ============================================================================

DELETE FROM public.audit_events;
DELETE FROM public.error_logs;

-- ============================================================================
-- PHASE 4: DELETE BILLING HISTORY
-- ============================================================================

DELETE FROM public.billing_history;

-- ============================================================================
-- PHASE 5: CLEAR STORAGE BUCKETS
-- ============================================================================

-- Delete all files from property-images bucket
DELETE FROM storage.objects 
WHERE bucket_id = 'property-images';

-- Delete all files from documents bucket
DELETE FROM storage.objects 
WHERE bucket_id = 'documents';

-- Delete all files from bank-statements bucket
DELETE FROM storage.objects 
WHERE bucket_id = 'bank-statements';

-- Note: Keep profile-pictures bucket (currently empty, for user profiles)

-- ============================================================================
-- PHASE 6: RESET SEQUENCES (if needed)
-- ============================================================================

-- No sequences to reset in this database

-- Re-enable triggers
SET session_replication_role = DEFAULT;

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check all tables are empty (should return 0 for all)
SELECT 
    'properties' as table_name,
    COUNT(*) as remaining_rows,
    CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END as status
FROM public.properties
UNION ALL
SELECT 'property_images', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.property_images
UNION ALL
SELECT 'tenants', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.tenants
UNION ALL
SELECT 'leases', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.leases
UNION ALL
SELECT 'payments', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.payments
UNION ALL
SELECT 'documents', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.documents
UNION ALL
SELECT 'reconciliation_sessions', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.reconciliation_sessions
UNION ALL
SELECT 'bank_transactions', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.bank_transactions
UNION ALL
SELECT 'payment_reconciliations', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.payment_reconciliations
UNION ALL
SELECT 'reconciliation_patterns', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.reconciliation_patterns
UNION ALL
SELECT 'rent_ledger', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.rent_ledger
UNION ALL
SELECT 'notifications', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.notifications
UNION ALL
SELECT 'messages', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.messages
UNION ALL
SELECT 'audit_events', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.audit_events
UNION ALL
SELECT 'error_logs', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.error_logs
UNION ALL
SELECT 'billing_history', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.billing_history
UNION ALL
SELECT 'communication_log', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.communication_log
UNION ALL
SELECT 'maintenance_requests', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.maintenance_requests
UNION ALL
SELECT 'rental_increases', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.rental_increases
UNION ALL
SELECT 'reminder_logs', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.reminder_logs
UNION ALL
SELECT 'rent_cycles', COUNT(*), CASE WHEN COUNT(*) = 0 THEN '✅ DELETED' ELSE '❌ FAILED' END FROM public.rent_cycles
ORDER BY table_name;

-- Check storage buckets are empty
SELECT 
    bucket_id,
    COUNT(*) as remaining_files,
    CASE WHEN COUNT(*) = 0 THEN '✅ CLEARED' ELSE '❌ FILES REMAIN' END as status
FROM storage.objects
WHERE bucket_id IN ('property-images', 'documents', 'bank-statements')
GROUP BY bucket_id
ORDER BY bucket_id;

-- ============================================================================
-- VERIFY PRESERVED DATA (should have rows)
-- ============================================================================

SELECT 
    'users' as table_name,
    COUNT(*) as row_count,
    CASE WHEN COUNT(*) > 0 THEN '✅ PRESERVED' ELSE '❌ DELETED!' END as status
FROM public.users
UNION ALL
SELECT 'user_settings', COUNT(*), CASE WHEN COUNT(*) > 0 THEN '✅ PRESERVED' ELSE '⚠️  EMPTY' END FROM public.user_settings
UNION ALL
SELECT 'user_subscriptions', COUNT(*), CASE WHEN COUNT(*) > 0 THEN '✅ PRESERVED' ELSE '⚠️  EMPTY' END FROM public.user_subscriptions
UNION ALL
SELECT 'subscription_plans', COUNT(*), CASE WHEN COUNT(*) > 0 THEN '✅ PRESERVED' ELSE '❌ DELETED!' END FROM public.subscription_plans
UNION ALL
SELECT 'telegram_users', COUNT(*), CASE WHEN COUNT(*) > 0 THEN '✅ PRESERVED' ELSE '⚠️  EMPTY' END FROM public.telegram_users
UNION ALL
SELECT 'auth.users', COUNT(*), CASE WHEN COUNT(*) > 0 THEN '✅ PRESERVED' ELSE '❌ DELETED!' END FROM auth.users
ORDER BY table_name;

-- ============================================================================
-- SUCCESS MESSAGE
-- ============================================================================
SELECT 
    '✅ DELETION COMPLETED SUCCESSFULLY!' as status,
    NOW() as deletion_timestamp,
    'All user property/payment data deleted. Users and settings preserved.' as message;

