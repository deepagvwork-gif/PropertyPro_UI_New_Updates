# Fix: "migrated" Payment Method Not Allowed

## Error

```
Property created but failed to record historical payments: 
new row for relation "payments" violates check constraint "payments_payment_method_check"
```

## Root Cause

The database has a **CHECK constraint** on the `payments` table that restricts `payment_method` to specific values. The constraint was defined as:

```sql
CHECK (payment_method IN ('cash', 'upi', 'bank_transfer', 'cheque', 'card'))
```

However, the application code expects `'migrated'` to be a valid payment method for **historical payments** recorded during property onboarding.

---

## The Fix

### Option 1: Run Migration (Recommended)

**Step 1:** Navigate to your Supabase Dashboard → SQL Editor

**Step 2:** Run the migration script:

```bash
# File: supabase/migrations/20241204_add_migrated_payment_method.sql
```

Or copy-paste this SQL directly:

```sql
-- Drop the existing constraint
ALTER TABLE public.payments 
DROP CONSTRAINT IF EXISTS payments_payment_method_check;

-- Add the updated constraint with 'migrated' included
ALTER TABLE public.payments 
ADD CONSTRAINT payments_payment_method_check 
CHECK (
  payment_method IS NULL OR 
  payment_method IN ('cash', 'upi', 'bank_transfer', 'cheque', 'card', 'migrated')
);
```

**Step 3:** Verify the fix:

```sql
-- Test query (should return 0 errors)
SELECT constraint_name, check_clause
FROM information_schema.check_constraints
WHERE constraint_name = 'payments_payment_method_check';
```

---

### Option 2: Alternative Fix (Temporary)

If you can't update the database immediately, you can temporarily change the application code to use `'cash'` instead of `'migrated'`:

**File:** `src/components/properties/AddProperty.tsx` (Line 413)

```typescript
// BEFORE:
payment_method: 'migrated',

// AFTER (temporary workaround):
payment_method: 'cash',
notes: 'Historical payment - migrated during property onboarding'
```

⚠️ **Warning:** This is a workaround only. The proper fix is to update the database constraint.

---

## Why 'migrated' is Important

The `'migrated'` payment method serves a specific purpose:

1. **Distinguishes Historical Data:** Clearly marks payments that were recorded retroactively during property onboarding
2. **Audit Trail:** Makes it easy to identify which payments were entered as historical data vs actual new payments
3. **Reporting:** Allows filtering/excluding migrated payments in financial reports if needed
4. **Data Quality:** Prevents confusion between "payments received today" and "payments that happened in the past"

---

## Verification Steps

After applying the fix:

1. **Test Historical Payments Wizard:**
   - Add a new property with a tenant
   - Click "Add Property" → Success modal appears
   - Click "Yes, Add Payments"
   - Mark some periods as paid
   - Click "Record Payments"
   - ✅ Should succeed without errors

2. **Verify Database:**
   ```sql
   SELECT payment_method, COUNT(*) 
   FROM public.payments 
   GROUP BY payment_method;
   ```
   
   You should see `'migrated'` in the results.

3. **Check Payment History:**
   - Navigate to Property Details
   - Check "Recent Payments" section
   - Historical payments should show with "Migrated" badge

---

## Rollback (If Needed)

If you need to rollback the migration:

**File:** `supabase/migrations/rollback_20241204_add_migrated_payment_method.sql`

⚠️ **Warning:** Before rolling back, ensure no payments with `method='migrated'` exist in the database, or they will violate the constraint.

---

## Related Files

- **Migration:** `supabase/migrations/20241204_add_migrated_payment_method.sql`
- **Rollback:** `supabase/migrations/rollback_20241204_add_migrated_payment_method.sql`
- **Application Code:** `src/components/properties/AddProperty.tsx` (Line 413)
- **Type Definitions:** 
  - `src/components/properties/PropertyDetails.tsx` (Line 67)
  - `src/components/payments/RecordPayment.tsx` (Line 31)

---

## Summary

✅ **Root Cause:** Database CHECK constraint doesn't allow `'migrated'` as a payment method

✅ **Solution:** Update the constraint to include `'migrated'`

✅ **Migration:** `20241204_add_migrated_payment_method.sql`

✅ **Impact:** Historical Payments Wizard will now work correctly

✅ **Verification:** Test the property creation flow with historical payments

