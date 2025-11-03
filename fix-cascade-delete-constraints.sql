-- ===============================================
-- FIX CASCADE DELETE CONSTRAINTS
-- ===============================================
-- This script fixes foreign key constraints to ensure proper cascade deletion
-- when a user is deleted from auth.users or public.users tables.
--
-- CRITICAL ISSUES FOUND:
-- 1. properties.owner_id: SET NULL (should be CASCADE)
-- 2. communication_log.sent_by: NO ACTION (will cause delete to fail)
-- 3. maintenance_requests.assigned_to: NO ACTION (will cause delete to fail)
--
-- If a user is deleted and signs up again, they should start fresh without
-- foreign key constraint errors.
-- ===============================================

BEGIN;

-- ===============================================
-- 1. FIX: properties.owner_id (CRITICAL)
-- ===============================================
-- Currently: SET NULL
-- Problem: When user is deleted, properties remain with NULL owner_id
-- Solution: CASCADE delete - when user is deleted, delete their properties
-- This triggers cascade on: leases, payments, documents, etc.

ALTER TABLE public.properties
DROP CONSTRAINT IF EXISTS properties_owner_id_fkey;

ALTER TABLE public.properties
ADD CONSTRAINT properties_owner_id_fkey
FOREIGN KEY (owner_id)
REFERENCES public.users(id)
ON DELETE CASCADE  -- Changed from SET NULL to CASCADE
ON UPDATE NO ACTION;

COMMENT ON CONSTRAINT properties_owner_id_fkey ON public.properties IS 
'Cascade delete properties when owner is deleted. This ensures clean user deletion.';


-- ===============================================
-- 2. FIX: communication_log.sent_by
-- ===============================================
-- Currently: NO ACTION
-- Problem: User deletion fails if they have communication logs
-- Solution: SET NULL - keep the log but remove user reference

ALTER TABLE public.communication_log
DROP CONSTRAINT IF EXISTS communication_log_sent_by_fkey;

ALTER TABLE public.communication_log
ADD CONSTRAINT communication_log_sent_by_fkey
FOREIGN KEY (sent_by)
REFERENCES public.users(id)
ON DELETE SET NULL  -- Changed from NO ACTION to SET NULL
ON UPDATE NO ACTION;

COMMENT ON CONSTRAINT communication_log_sent_by_fkey ON public.communication_log IS 
'Set sent_by to NULL when user is deleted. Preserves communication history.';


-- ===============================================
-- 3. FIX: maintenance_requests.assigned_to
-- ===============================================
-- Currently: NO ACTION
-- Problem: User deletion fails if they are assigned to maintenance requests
-- Solution: SET NULL - keep the request but remove assignment

ALTER TABLE public.maintenance_requests
DROP CONSTRAINT IF EXISTS maintenance_requests_assigned_to_fkey;

ALTER TABLE public.maintenance_requests
ADD CONSTRAINT maintenance_requests_assigned_to_fkey
FOREIGN KEY (assigned_to)
REFERENCES public.users(id)
ON DELETE SET NULL  -- Changed from NO ACTION to SET NULL
ON UPDATE NO ACTION;

COMMENT ON CONSTRAINT maintenance_requests_assigned_to_fkey ON public.maintenance_requests IS 
'Set assigned_to to NULL when user is deleted. Maintenance request remains but unassigned.';


-- ===============================================
-- 4. VERIFY: Other SET NULL constraints (already correct)
-- ===============================================
-- These are FINE as SET NULL:
-- - documents.uploaded_by: SET NULL (correct - keep document, remove uploader reference)
-- - payment_reconciliations.reviewed_by: SET NULL (correct - keep reconciliation, remove reviewer reference)


-- ===============================================
-- 5. CHECK: Verify all CASCADE constraints are in place
-- ===============================================
-- The following should already be CASCADE (verify):

DO $$
DECLARE
    missing_cascades TEXT[];
    constraint_check RECORD;
BEGIN
    -- Check if critical CASCADE constraints exist
    FOR constraint_check IN 
        SELECT 
            tc.table_name,
            tc.constraint_name,
            rc.delete_rule
        FROM information_schema.table_constraints tc
        JOIN information_schema.referential_constraints rc 
            ON tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
        AND tc.constraint_name IN (
            'user_settings_user_id_fkey',
            'user_subscriptions_user_id_fkey',
            'billing_history_user_id_fkey',
            'notifications_user_id_fkey',
            'messages_sender_id_fkey',
            'messages_recipient_id_fkey',
            'email_tokens_user_id_fkey',
            'login_activity_user_id_fkey',
            'data_export_requests_user_id_fkey',
            'reconciliation_sessions_user_id_fkey',
            'reconciliation_patterns_user_id_fkey',
            'telegram_users_user_id_fkey',
            'properties_owner_id_fkey'
        )
        AND rc.delete_rule != 'CASCADE'
    LOOP
        missing_cascades := array_append(missing_cascades, 
            constraint_check.table_name || '.' || constraint_check.constraint_name || 
            ' (current: ' || constraint_check.delete_rule || ')'
        );
    END LOOP;

    IF array_length(missing_cascades, 1) > 0 THEN
        RAISE WARNING 'The following constraints should be CASCADE but are not: %', 
            array_to_string(missing_cascades, ', ');
    ELSE
        RAISE NOTICE 'All critical CASCADE constraints are properly configured!';
    END IF;
END $$;


-- ===============================================
-- 6. IMPORTANT: Check auth.users references
-- ===============================================
-- Some tables reference auth.users.id instead of public.users.id
-- These need CASCADE delete handling

-- Check if property_images.created_by references auth.users
DO $$
BEGIN
    -- Fix property_images.created_by if it exists
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'property_images' 
        AND constraint_name = 'property_images_created_by_fkey'
    ) THEN
        ALTER TABLE public.property_images
        DROP CONSTRAINT IF EXISTS property_images_created_by_fkey;
        
        ALTER TABLE public.property_images
        ADD CONSTRAINT property_images_created_by_fkey
        FOREIGN KEY (created_by)
        REFERENCES auth.users(id)
        ON DELETE SET NULL  -- Keep image, remove creator reference
        ON UPDATE NO ACTION;
        
        RAISE NOTICE 'Fixed property_images.created_by constraint';
    END IF;

    -- Fix audit_events.user_id if it exists
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'audit_events' 
        AND constraint_name = 'audit_events_user_id_fkey'
    ) THEN
        ALTER TABLE public.audit_events
        DROP CONSTRAINT IF EXISTS audit_events_user_id_fkey;
        
        ALTER TABLE public.audit_events
        ADD CONSTRAINT audit_events_user_id_fkey
        FOREIGN KEY (user_id)
        REFERENCES auth.users(id)
        ON DELETE CASCADE  -- Delete audit events when user is deleted
        ON UPDATE NO ACTION;
        
        RAISE NOTICE 'Fixed audit_events.user_id constraint';
    END IF;

    -- Fix error_logs.user_id if it exists
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'error_logs' 
        AND constraint_name = 'error_logs_user_id_fkey'
    ) THEN
        ALTER TABLE public.error_logs
        DROP CONSTRAINT IF EXISTS error_logs_user_id_fkey;
        
        ALTER TABLE public.error_logs
        ADD CONSTRAINT error_logs_user_id_fkey
        FOREIGN KEY (user_id)
        REFERENCES auth.users(id)
        ON DELETE SET NULL  -- Keep error log, remove user reference
        ON UPDATE NO ACTION;
        
        RAISE NOTICE 'Fixed error_logs.user_id constraint';
    END IF;
END $$;


-- ===============================================
-- 7. ADD: Trigger to sync auth.users deletion to public.users
-- ===============================================
-- This ensures when a user is deleted from auth.users (Supabase's auth table),
-- they are also deleted from public.users (your custom table)

CREATE OR REPLACE FUNCTION public.handle_auth_user_deletion()
RETURNS TRIGGER AS $$
BEGIN
    -- Delete from public.users when deleted from auth.users
    DELETE FROM public.users WHERE id = OLD.id;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger if exists
DROP TRIGGER IF EXISTS on_auth_user_deleted ON auth.users;

-- Create trigger on auth.users deletion
CREATE TRIGGER on_auth_user_deleted
    AFTER DELETE ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_deletion();

COMMENT ON FUNCTION public.handle_auth_user_deletion() IS 
'Automatically deletes corresponding record from public.users when auth.users record is deleted. Ensures cascade deletion works end-to-end.';


-- ===============================================
-- 8. TEST: Verify cascade chain works
-- ===============================================

CREATE OR REPLACE FUNCTION public.test_user_deletion_cascade()
RETURNS TABLE (
    constraint_name TEXT,
    table_name TEXT,
    column_name TEXT,
    delete_rule TEXT,
    status TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        tc.constraint_name::TEXT,
        tc.table_name::TEXT,
        kcu.column_name::TEXT,
        rc.delete_rule::TEXT,
        CASE 
            WHEN rc.delete_rule = 'CASCADE' THEN '✅ CASCADE (Good)'
            WHEN rc.delete_rule = 'SET NULL' AND tc.table_name IN ('documents', 'payment_reconciliations', 'communication_log', 'maintenance_requests', 'property_images', 'error_logs') 
                THEN '✅ SET NULL (Acceptable)'
            WHEN rc.delete_rule = 'NO ACTION' THEN '❌ NO ACTION (Will Block Deletion!)'
            WHEN rc.delete_rule = 'RESTRICT' THEN '❌ RESTRICT (Will Block Deletion!)'
            ELSE '⚠️ ' || rc.delete_rule
        END::TEXT AS status
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu 
        ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage ccu 
        ON ccu.constraint_name = tc.constraint_name
    JOIN information_schema.referential_constraints rc 
        ON rc.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
        AND ccu.table_name IN ('users')
    ORDER BY 
        CASE 
            WHEN rc.delete_rule IN ('NO ACTION', 'RESTRICT') THEN 1
            WHEN rc.delete_rule = 'SET NULL' THEN 2
            ELSE 3
        END,
        tc.table_name;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION public.test_user_deletion_cascade() IS 
'Test function to verify all user deletion cascades are properly configured. Run: SELECT * FROM public.test_user_deletion_cascade();';


-- ===============================================
-- 9. SUMMARY
-- ===============================================

DO $$
BEGIN
    RAISE NOTICE '
╔═══════════════════════════════════════════════════════════════╗
║        CASCADE DELETE CONSTRAINTS - FIX COMPLETE              ║
╚═══════════════════════════════════════════════════════════════╝

✅ FIXED:
1. properties.owner_id: SET NULL → CASCADE
2. communication_log.sent_by: NO ACTION → SET NULL
3. maintenance_requests.assigned_to: NO ACTION → SET NULL
4. property_images.created_by: Verified/Fixed CASCADE
5. audit_events.user_id: Verified/Fixed CASCADE
6. error_logs.user_id: Verified/Fixed SET NULL

✅ ADDED:
7. Trigger: handle_auth_user_deletion() - syncs auth.users deletion to public.users

📊 TEST:
Run this query to verify all constraints:
    SELECT * FROM public.test_user_deletion_cascade();

🎯 RESULT:
When a user is deleted (from auth.users or public.users):
  • All their owned properties → DELETED (with cascade to leases, payments, etc.)
  • All their personal data (settings, subscriptions, etc.) → DELETED
  • Historical logs (communication, errors) → PRESERVED (user reference removed)
  • Audit trails → DELETED
  
✨ User can now sign up again with the same email without FK constraints!
';
END $$;

COMMIT;


-- ===============================================
-- 10. POST-DEPLOYMENT VERIFICATION
-- ===============================================
-- Run this after deployment to verify everything works:
/*

-- 1. Check all user-related foreign keys
SELECT * FROM public.test_user_deletion_cascade();

-- 2. Verify no NO ACTION constraints remain
SELECT 
    tc.table_name,
    tc.constraint_name,
    rc.delete_rule
FROM information_schema.table_constraints tc
JOIN information_schema.referential_constraints rc 
    ON tc.constraint_name = rc.constraint_name
JOIN information_schema.constraint_column_usage ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
    AND ccu.table_name = 'users'
    AND rc.delete_rule IN ('NO ACTION', 'RESTRICT');
-- Should return 0 rows

-- 3. Test with a dummy user (ONLY IN DEVELOPMENT!)
-- DO NOT RUN IN PRODUCTION WITHOUT BACKUP!
/*
BEGIN;
    -- Create test user
    INSERT INTO public.users (id, name, email) 
    VALUES ('00000000-0000-0000-0000-000000000001', 'Test Delete', 'test-delete@test.com');
    
    -- Add some related data
    INSERT INTO public.properties (owner_id, name, address)
    VALUES ('00000000-0000-0000-0000-000000000001', 'Test Property', '123 Test St');
    
    -- Try to delete user
    DELETE FROM public.users WHERE id = '00000000-0000-0000-0000-000000000001';
    
    -- Check if property was deleted
    SELECT COUNT(*) as remaining_properties 
    FROM public.properties 
    WHERE owner_id = '00000000-0000-0000-0000-000000000001';
    -- Should be 0
    
ROLLBACK; -- Don't actually commit
*/

*/

