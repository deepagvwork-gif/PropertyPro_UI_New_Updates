# Step 4 Termination Handling Documentation

## Problem Statement

During the "Add Property" flow, if a user reaches Step 4 (Historical Payments Wizard) and terminates the process (closes browser, navigates away, etc.), the following records are left in the database:

- ✅ Property record
- ✅ Tenant record
- ✅ Lease record
- ✅ Property images (in storage)
- ❌ Historical payments (NOT created - wizard incomplete)

**Is this a problem?**
**No.** The property exists in a valid state. The user simply hasn't recorded historical payments yet, which they can do later via the "Record Payment" page.

---

## Potential Issues & Solutions

### Issue 1: User Presses "Previous" from Step 4

**Problem:** If the user clicks "Previous" after property creation, they could attempt to create duplicate records.

**Solution:** Disable the "Previous" button once property is created.

**Implementation:**
```typescript
const handlePrevious = () => {
  // Prevent going back from Step 4 after property is created
  if (currentStep === 4 && createdLeaseId) {
    alert('Property has already been created. Please complete or skip the historical payments step.');
    return;
  }
  setCurrentStep(currentStep - 1);
};
```

---

### Issue 2: Accidental Re-submission on Step 3

**Problem:** User clicks "Next" multiple times on Step 3, potentially creating duplicate properties.

**Solution:** Guard the `createPropertyAndLease` function to prevent re-execution.

**Implementation:**
```typescript
const createPropertyAndLease = async () => {
  // Prevent duplicate creation if already created
  if (createdLeaseId) {
    console.log('Property already created, skipping...');
    return;
  }
  
  // ... rest of creation logic
};
```

---

### Issue 3: Orphaned Properties from Abandoned Flows

**Problem:** Over time, properties created without completing Step 4 might accumulate (though they are valid).

**Solution:** Provide utility functions to identify and optionally clean up very recent incomplete properties.

**Implementation:** See `src/utils/propertyCleanup.ts`

**Usage:**
```typescript
import { findOrphanedProperties, deletePropertyWithRelated } from '../utils/propertyCleanup';

// Find properties created in last 24h with no payments
const orphaned = await findOrphanedProperties(userId);

// Optionally delete a specific property
await deletePropertyWithRelated(propertyId, userId);
```

---

## RLS Policy Verification

✅ **Users CAN delete their own properties and related records:**

| Table | DELETE Policy | Status |
|-------|--------------|--------|
| `properties` | `FOR DELETE USING (owner_id = auth.uid())` | ✅ |
| `tenants` | `FOR DELETE USING (EXISTS ... properties.owner_id = auth.uid())` | ✅ |
| `leases` | `FOR DELETE USING (EXISTS ... properties.owner_id = auth.uid())` | ✅ |
| `payments` | `FOR DELETE USING (EXISTS ... properties.owner_id = auth.uid())` | ✅ |

**Database CASCADE Constraints:**
- Deleting a property will automatically cascade delete:
  - All leases for that property
  - All payments for those leases
  - All property images
  - Related tenant records (if `ON DELETE CASCADE` is configured)

---

## User Flow Scenarios

### Scenario 1: User Completes Normally
1. Steps 1-3: Enter details
2. Step 3 → "Next": Property/Tenant/Lease created
3. Step 4: Mark historical payments
4. Step 4 → "Record Payments": Payments inserted
5. Navigate to `/properties` ✅

**Result:** Fully complete property with historical data.

---

### Scenario 2: User Skips Historical Payments
1. Steps 1-3: Enter details
2. Step 3 → "Next": Property/Tenant/Lease created
3. Step 4: Click "Skip for Now"
4. Navigate to `/properties` ✅

**Result:** Valid property without historical payments. User can add payments later via "Record Payment" page.

---

### Scenario 3: User Closes Browser on Step 4
1. Steps 1-3: Enter details
2. Step 3 → "Next": Property/Tenant/Lease created
3. Step 4: **Closes browser/tab** ❌
4. Records left in database:
   - Property: ✅ EXISTS
   - Tenant: ✅ EXISTS
   - Lease: ✅ EXISTS
   - Payments: ❌ NONE

**Result:** Valid property without historical payments. User can:
- Add payments later via "Record Payment" page
- Delete the property via Properties page if it was a mistake
- Property will appear in their dashboard/list normally

---

### Scenario 4: User Tries to Go Back from Step 4
1. Steps 1-3: Enter details
2. Step 3 → "Next": Property/Tenant/Lease created
3. Step 4: Clicks "Previous" ⚠️
4. Alert shown: "Property has already been created..."
5. "Previous" button is disabled ✅

**Result:** User cannot create duplicates. Must complete or skip Step 4.

---

### Scenario 5: User Creates Vacant Property
1. Steps 1-3: Enter details (NO tenant info)
2. Step 3 → "Add Property": Property created
3. Immediately navigate to `/properties` ✅

**Result:** Vacant property. Step 4 is skipped entirely (no lease = no historical payments).

---

## Edge Case: Multiple Properties in Quick Succession

**Scenario:**
1. User creates Property A, reaches Step 4
2. User opens a new tab and starts creating Property B
3. Both tabs show Step 4 simultaneously

**Concern:** Will `createdLeaseId` state conflict?

**Answer:** ❌ No conflict.
- Each tab/component instance has its own React state
- `createdLeaseId` is stored in component-local state, not global/shared
- Each property creation generates a unique UUID

**Safety:** Each tab operates independently and creates separate records.

---

## Cleanup Utilities (Optional)

For debugging or admin purposes, the following utilities are available:

### Find Recently Created Properties Without Payments
```typescript
import { findOrphanedProperties } from '../utils/propertyCleanup';

const orphaned = await findOrphanedProperties(userId);
// Returns properties created in last 24h with no payments
```

### Delete a Property and All Related Records
```typescript
import { deletePropertyWithRelated } from '../utils/propertyCleanup';

await deletePropertyWithRelated(propertyId, userId);
// Cascades to leases, payments, images, etc.
```

### Auto-cleanup Very Recent Incomplete Properties
```typescript
import { cleanupRecentIncompleteProperties } from '../utils/propertyCleanup';

const deletedCount = await cleanupRecentIncompleteProperties(userId);
// Only deletes properties created in last 1 hour with no payments
```

**⚠️ Warning:** These utilities are for edge cases only. In normal operation, properties without historical payments are **valid** and should not be deleted automatically.

---

## Summary

| Concern | Status | Solution |
|---------|--------|----------|
| Property left without payments | ✅ Valid state | User can add later |
| Duplicate creation on "Previous" | ✅ Prevented | Button disabled + guard |
| Accidental re-submission | ✅ Prevented | `createdLeaseId` check |
| RLS allows deletion | ✅ Confirmed | User can delete own records |
| Orphaned property cleanup | ✅ Optional | Utilities provided |
| Multi-tab conflicts | ✅ No issue | Independent state |

**Conclusion:** The Step 4 termination scenario is **safely handled**. Properties remain in a valid state, and users have multiple ways to complete or clean up their data.

