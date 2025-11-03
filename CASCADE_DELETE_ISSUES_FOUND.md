# 🚨 CASCADE DELETE ISSUES - CRITICAL FINDINGS

## Executive Summary

User deletion is **NOT properly cascading** through the database. When a user account is deleted, several foreign key constraints will either **block the deletion** or **leave orphaned data**, preventing users from re-registering with the same email.

---

## 🔍 Issues Found

### 1. **CRITICAL: Properties Not Deleted** 🔴

**Table:** `properties`  
**Column:** `owner_id`  
**Current:** `ON DELETE SET NULL`  
**Problem:** When user is deleted, their properties remain in database with `owner_id = NULL`

**Impact:**
- Orphaned properties accumulate in database
- If user signs up again with same email, they won't see their old properties
- No way to know who owned these properties
- Database bloat over time

**Fix:** Change to `ON DELETE CASCADE`

---

### 2. **CRITICAL: Communication Log Blocks Deletion** 🔴

**Table:** `communication_log`  
**Column:** `sent_by`  
**Current:** `ON DELETE NO ACTION`  
**Problem:** User deletion **FAILS** if they have any communication logs

**Impact:**
- User cannot delete their account
- `DELETE FROM users WHERE id = xxx` will throw error:
  ```
  ERROR: update or delete on table "users" violates foreign key constraint
  "communication_log_sent_by_fkey" on table "communication_log"
  ```

**Fix:** Change to `ON DELETE SET NULL` (preserve logs, remove user reference)

---

### 3. **CRITICAL: Maintenance Requests Block Deletion** 🔴

**Table:** `maintenance_requests`  
**Column:** `assigned_to`  
**Current:** `ON DELETE NO ACTION`  
**Problem:** User deletion **FAILS** if they are assigned to any maintenance requests

**Impact:**
- User cannot delete their account
- Similar FK constraint violation error

**Fix:** Change to `ON DELETE SET NULL` (preserve request, remove assignment)

---

## 📊 Complete Foreign Key Analysis

### ✅ Already Correct (CASCADE)
These will properly delete when user is deleted:

| Table | Column | Delete Rule | Status |
|-------|--------|-------------|--------|
| `user_settings` | `user_id` | CASCADE | ✅ Good |
| `user_subscriptions` | `user_id` | CASCADE | ✅ Good |
| `billing_history` | `user_id` | CASCADE | ✅ Good |
| `notifications` | `user_id` | CASCADE | ✅ Good |
| `messages` | `sender_id` | CASCADE | ✅ Good |
| `messages` | `recipient_id` | CASCADE | ✅ Good |
| `email_tokens` | `user_id` | CASCADE | ✅ Good |
| `login_activity` | `user_id` | CASCADE | ✅ Good |
| `data_export_requests` | `user_id` | CASCADE | ✅ Good |
| `reconciliation_sessions` | `user_id` | CASCADE | ✅ Good |
| `reconciliation_patterns` | `user_id` | CASCADE | ✅ Good |
| `telegram_users` | `user_id` | CASCADE | ✅ Good |

### ✅ Acceptable (SET NULL - for historical logs)
These preserve data but remove user reference:

| Table | Column | Delete Rule | Status |
|-------|--------|-------------|--------|
| `documents` | `uploaded_by` | SET NULL | ✅ Good |
| `payment_reconciliations` | `reviewed_by` | SET NULL | ✅ Good |

### ❌ MUST FIX

| Table | Column | Current Rule | Required Fix |
|-------|--------|-------------|--------------|
| `properties` | `owner_id` | SET NULL ❌ | CASCADE |
| `communication_log` | `sent_by` | NO ACTION ❌ | SET NULL |
| `maintenance_requests` | `assigned_to` | NO ACTION ❌ | SET NULL |

---

## 🔗 Cascade Chain When Properties Are Fixed

Once `properties.owner_id` is set to CASCADE, the deletion will properly cascade through:

```
users (deleted)
  ↓ CASCADE
properties (deleted)
  ↓ CASCADE
├── leases (deleted)
│   ↓ CASCADE
│   ├── payments (deleted)
│   │   ↓ CASCADE
│   │   └── payment_reconciliations (deleted)
│   ├── rental_increases (deleted)
│   ├── rent_cycles (deleted)
│   ├── reminder_logs (deleted)
│   └── notifications (deleted)
├── documents (deleted)
├── property_images (deleted)
├── maintenance_requests (deleted)
└── tenants.current_property_id (SET NULL)
```

---

## 🧪 Test Scenario

### Current Behavior (BROKEN):

```sql
-- User creates account
INSERT INTO users (id, email, name) 
VALUES ('user-123', 'john@example.com', 'John Doe');

-- User creates property
INSERT INTO properties (owner_id, name, address)
VALUES ('user-123', 'My House', '123 Main St');

-- User sends message
INSERT INTO communication_log (sent_by, message)
VALUES ('user-123', 'Hello');

-- User tries to delete account
DELETE FROM users WHERE id = 'user-123';
-- ❌ ERROR: FK constraint violation on communication_log.sent_by

-- Even if communication_log didn't exist:
DELETE FROM users WHERE id = 'user-123';
-- ❌ Property remains with owner_id = NULL (orphaned)

-- User tries to sign up again
INSERT INTO users (id, email, name) 
VALUES ('user-456', 'john@example.com', 'John Doe');
-- ✅ Works, but they can't see their old property!
```

### Expected Behavior (AFTER FIX):

```sql
-- User creates account
INSERT INTO users (id, email, name) 
VALUES ('user-123', 'john@example.com', 'John Doe');

-- User creates property
INSERT INTO properties (owner_id, name, address)
VALUES ('user-123', 'My House', '123 Main St');

-- User sends message
INSERT INTO communication_log (sent_by, message)
VALUES ('user-123', 'Hello');

-- User deletes account
DELETE FROM users WHERE id = 'user-123';
-- ✅ SUCCESS!
-- • user record deleted
-- • property deleted (CASCADE)
-- • communication_log.sent_by set to NULL (preserved)

-- User signs up again
INSERT INTO users (id, email, name) 
VALUES ('user-456', 'john@example.com', 'John Doe');
-- ✅ Clean start, no FK constraints, no orphaned data
```

---

## 🛠️ Solution Provided

I've created a comprehensive SQL migration script:

**File:** `fix-cascade-delete-constraints.sql`

### What It Does:

1. ✅ **Fixes `properties.owner_id`** → CASCADE
2. ✅ **Fixes `communication_log.sent_by`** → SET NULL
3. ✅ **Fixes `maintenance_requests.assigned_to`** → SET NULL
4. ✅ **Fixes auth.users references** (property_images, audit_events, error_logs)
5. ✅ **Creates trigger** to sync auth.users deletion → public.users
6. ✅ **Adds test function** to verify cascades work
7. ✅ **Comprehensive logging** and verification

### How to Apply:

#### Option 1: Using Supabase MCP (Recommended)
```bash
# The script is ready to run via MCP
# Just confirm and I'll apply it
```

#### Option 2: Supabase SQL Editor
1. Go to Supabase Dashboard
2. Navigate to SQL Editor
3. Copy contents of `fix-cascade-delete-constraints.sql`
4. Run the script
5. Verify with test function

---

## ⚠️ Important Notes

### Before Running Fix:

1. **Backup your database** (automatically done by Supabase, but verify)
2. **Check for active users** - this won't affect existing data
3. **Read the script** - it's well-commented and safe

### After Running Fix:

1. **Run test query:**
   ```sql
   SELECT * FROM public.test_user_deletion_cascade();
   ```
   
2. **Verify no blocking constraints:**
   ```sql
   SELECT table_name, constraint_name, delete_rule
   FROM information_schema.table_constraints tc
   JOIN information_schema.referential_constraints rc 
       ON tc.constraint_name = rc.constraint_name
   JOIN information_schema.constraint_column_usage ccu
       ON ccu.constraint_name = tc.constraint_name
   WHERE tc.constraint_type = 'FOREIGN KEY'
       AND ccu.table_name = 'users'
       AND rc.delete_rule IN ('NO ACTION', 'RESTRICT');
   ```
   Should return 0 rows.

---

## 🎯 Expected Results After Fix

### User Deletion Flow:

```
1. User clicks "Delete Account" in app
   ↓
2. App calls Supabase deleteUser()
   ↓
3. Supabase deletes from auth.users
   ↓
4. Trigger deletes from public.users
   ↓
5. CASCADE deletes:
   • All properties owned by user
   • All leases for those properties
   • All payments for those leases
   • All documents uploaded by user
   • All notifications
   • All settings
   • All subscriptions
   • All billing history
   ↓
6. SET NULL for:
   • Communication logs (preserves history)
   • Error logs (preserves debugging info)
   • Maintenance requests assigned to user
   ↓
7. ✅ User successfully deleted
8. ✅ User can sign up again with same email
9. ✅ Clean slate, no FK constraint errors
```

---

## 📋 Testing Checklist

After applying the fix, test these scenarios:

- [ ] **Create test user** in development
- [ ] **Add property** for test user
- [ ] **Add lease** for that property
- [ ] **Add payment** for that lease
- [ ] **Delete test user**
- [ ] **Verify cascade:**
  - [ ] User deleted from public.users
  - [ ] Property deleted
  - [ ] Lease deleted
  - [ ] Payment deleted
- [ ] **Sign up again** with same email
- [ ] **Verify:** No FK constraint errors
- [ ] **Verify:** Clean user with no old data

---

## 🚀 Priority

**CRITICAL - HIGH PRIORITY**

This affects:
- ✅ User account deletion feature
- ✅ GDPR compliance (right to be forgotten)
- ✅ Data integrity
- ✅ User re-registration flow
- ✅ Database health (prevents orphaned data)

---

## 📝 Summary

| Issue | Severity | Impact | Fix |
|-------|----------|--------|-----|
| Properties not deleted | 🔴 Critical | Orphaned data | CASCADE |
| Communication log blocks deletion | 🔴 Critical | Can't delete account | SET NULL |
| Maintenance requests block deletion | 🔴 Critical | Can't delete account | SET NULL |

**Status:** ⚠️ Fix Ready - Awaiting Approval to Apply

**Next Step:** Run `fix-cascade-delete-constraints.sql` via MCP

---

**Would you like me to apply this fix now using Supabase MCP?**

