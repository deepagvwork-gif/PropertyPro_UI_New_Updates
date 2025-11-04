-- ============================================================================
-- BACKUP SCRIPT - User Data Before Deletion
-- Created: 2025-11-04
-- Purpose: Backup all user data before complete deletion
-- ============================================================================

-- Create backup schema if not exists
CREATE SCHEMA IF NOT EXISTS backup_20251104;

-- ============================================================================
-- BACKUP TABLES WITH DATA
-- ============================================================================

-- 1. Properties (52 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.properties AS 
SELECT * FROM public.properties;

-- 2. Property Images (60 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.property_images AS 
SELECT * FROM public.property_images;

-- 3. Tenants (56 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.tenants AS 
SELECT * FROM public.tenants;

-- 4. Leases (46 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.leases AS 
SELECT * FROM public.leases;

-- 5. Payments (166 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.payments AS 
SELECT * FROM public.payments;

-- 6. Documents (38 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.documents AS 
SELECT * FROM public.documents;

-- 7. Reconciliation Sessions (28 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.reconciliation_sessions AS 
SELECT * FROM public.reconciliation_sessions;

-- 8. Bank Transactions (292 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.bank_transactions AS 
SELECT * FROM public.bank_transactions;

-- 9. Payment Reconciliations (80 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.payment_reconciliations AS 
SELECT * FROM public.payment_reconciliations;

-- 10. Reconciliation Patterns (9 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.reconciliation_patterns AS 
SELECT * FROM public.reconciliation_patterns;

-- 11. Rent Ledger (50 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.rent_ledger AS 
SELECT * FROM public.rent_ledger;

-- 12. Notifications (105 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.notifications AS 
SELECT * FROM public.notifications;

-- 13. Messages (32 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.messages AS 
SELECT * FROM public.messages;

-- 14. Audit Events (1 row)
CREATE TABLE IF NOT EXISTS backup_20251104.audit_events AS 
SELECT * FROM public.audit_events;

-- 15. Error Logs (111 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.error_logs AS 
SELECT * FROM public.error_logs;

-- 16. Billing History (13 rows)
CREATE TABLE IF NOT EXISTS backup_20251104.billing_history AS 
SELECT * FROM public.billing_history;

-- ============================================================================
-- BACKUP PRESERVED DATA (for reference)
-- ============================================================================

-- Users (15 rows) - NOT DELETING
CREATE TABLE IF NOT EXISTS backup_20251104.users AS 
SELECT * FROM public.users;

-- User Settings (15 rows) - NOT DELETING
CREATE TABLE IF NOT EXISTS backup_20251104.user_settings AS 
SELECT * FROM public.user_settings;

-- User Subscriptions (15 rows) - NOT DELETING
CREATE TABLE IF NOT EXISTS backup_20251104.user_subscriptions AS 
SELECT * FROM public.user_subscriptions;

-- Subscription Plans (3 rows) - NOT DELETING
CREATE TABLE IF NOT EXISTS backup_20251104.subscription_plans AS 
SELECT * FROM public.subscription_plans;

-- Telegram Users (5 rows) - NOT DELETING
CREATE TABLE IF NOT EXISTS backup_20251104.telegram_users AS 
SELECT * FROM public.telegram_users;

-- ============================================================================
-- BACKUP STORAGE BUCKET INFORMATION
-- ============================================================================

-- Storage buckets metadata
CREATE TABLE IF NOT EXISTS backup_20251104.storage_buckets_info AS
SELECT 
    id,
    name,
    public,
    created_at,
    updated_at
FROM storage.buckets;

-- Storage objects metadata (file list before deletion)
CREATE TABLE IF NOT EXISTS backup_20251104.storage_objects_info AS
SELECT 
    id,
    bucket_id,
    name,
    owner,
    created_at,
    updated_at,
    last_accessed_at,
    metadata
FROM storage.objects;

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Count rows backed up
SELECT 
    'properties' as table_name,
    COUNT(*) as row_count
FROM backup_20251104.properties
UNION ALL
SELECT 'property_images', COUNT(*) FROM backup_20251104.property_images
UNION ALL
SELECT 'tenants', COUNT(*) FROM backup_20251104.tenants
UNION ALL
SELECT 'leases', COUNT(*) FROM backup_20251104.leases
UNION ALL
SELECT 'payments', COUNT(*) FROM backup_20251104.payments
UNION ALL
SELECT 'documents', COUNT(*) FROM backup_20251104.documents
UNION ALL
SELECT 'reconciliation_sessions', COUNT(*) FROM backup_20251104.reconciliation_sessions
UNION ALL
SELECT 'bank_transactions', COUNT(*) FROM backup_20251104.bank_transactions
UNION ALL
SELECT 'payment_reconciliations', COUNT(*) FROM backup_20251104.payment_reconciliations
UNION ALL
SELECT 'reconciliation_patterns', COUNT(*) FROM backup_20251104.reconciliation_patterns
UNION ALL
SELECT 'rent_ledger', COUNT(*) FROM backup_20251104.rent_ledger
UNION ALL
SELECT 'notifications', COUNT(*) FROM backup_20251104.notifications
UNION ALL
SELECT 'messages', COUNT(*) FROM backup_20251104.messages
UNION ALL
SELECT 'audit_events', COUNT(*) FROM backup_20251104.audit_events
UNION ALL
SELECT 'error_logs', COUNT(*) FROM backup_20251104.error_logs
UNION ALL
SELECT 'billing_history', COUNT(*) FROM backup_20251104.billing_history
UNION ALL
SELECT 'storage_objects_info', COUNT(*) FROM backup_20251104.storage_objects_info
ORDER BY table_name;

-- ============================================================================
-- SUCCESS MESSAGE
-- ============================================================================
SELECT 
    '✅ BACKUP COMPLETED SUCCESSFULLY!' as status,
    NOW() as backup_timestamp,
    'All user data backed up to schema: backup_20251104' as message;

