# 🚀 Future Lease Queue Feature - Complete Implementation Guide

## 📋 Table of Contents
1. [Overview](#overview)
2. [Feature Requirements](#feature-requirements)
3. [Database Schema Changes](#database-schema-changes)
4. [Backend Implementation](#backend-implementation)
5. [Frontend Implementation](#frontend-implementation)
6. [Testing Strategy](#testing-strategy)
7. [Deployment Checklist](#deployment-checklist)

---

## 🎯 Overview

**Feature**: Allow users to queue future leases that will automatically activate when the current lease expires.

**Business Value**: 
- Proactive lease renewal planning
- Seamless tenant transitions
- Reduced manual work for lease management

**Key Behaviors**:
- Queue leases before current lease expires
- Automatic activation when start date arrives
- Only one queued lease per property
- Full editability before activation
- Notifications on activation

---

## 📝 Feature Requirements

### 1. Button Visibility Logic
- **Show "Add Future Lease" button** when:
  - Property has an active lease (`is_active = 'active'`)
  - Current lease `end_date` is in the **selected period** (NOT period under consideration)
  - No queued lease exists for this property
  - Property status is 'occupied'

- **Hide button** when:
  - Property is vacant
  - No active lease exists
  - Lease end date is NOT in selected period
  - A queued lease already exists

### 2. Queued Lease Rules
- **Only 1 queued lease per property** (enforced by validation)
- **Start date validation**: Must be after current active lease end date
- **Status**: Stored as `is_active = 'queued'` in database
- **Editable**: All fields can be edited before activation
- **Deletable**: Can be deleted before activation

### 3. Automatic Activation
- **Trigger**: Daily at 12:01 AM IST (18:31 UTC previous day)
- **Actions**:
  1. Find all leases with `is_active = 'queued'` and `start_date <= CURRENT_DATE`
  2. Activate these leases (`is_active = 'active'`)
  3. Deactivate old leases for the same property
  4. Generate ledger entries for new active leases
  5. Create notifications for users

### 4. UI/UX Requirements
- Display queued lease with "Queued" badge
- Show days until activation
- Allow editing queued lease
- Allow deleting queued lease
- Show notification when lease auto-activates
- Property status remains "occupied" with visual indicator

---

## 🗄️ Database Schema Changes

### Step 1: Migration to Change `is_active` Column Type

**File**: `supabase/migrations/YYYYMMDD_add_lease_queue_status.sql`

```sql
-- =====================================================
-- Future Lease Queue Feature - Database Migration
-- Date: YYYY-MM-DD
-- Purpose: Change is_active from BOOLEAN to VARCHAR to support 'queued' status
-- =====================================================

-- Step 1: Add new column with VARCHAR type
ALTER TABLE leases 
  ADD COLUMN IF NOT EXISTS is_active_new VARCHAR(20);

-- Step 2: Migrate existing data
-- Convert true -> 'active', false -> 'inactive'
UPDATE leases 
SET is_active_new = CASE 
  WHEN is_active = true THEN 'active'
  WHEN is_active = false THEN 'inactive'
  ELSE 'inactive'
END;

-- Step 3: Drop old column
ALTER TABLE leases 
  DROP COLUMN IF EXISTS is_active;

-- Step 4: Rename new column
ALTER TABLE leases 
  RENAME COLUMN is_active_new TO is_active;

-- Step 5: Add CHECK constraint
ALTER TABLE leases 
  ADD CONSTRAINT check_lease_status 
  CHECK (is_active IN ('active', 'inactive', 'queued'));

-- Step 6: Set NOT NULL constraint
ALTER TABLE leases 
  ALTER COLUMN is_active SET NOT NULL;

-- Step 7: Set default value
ALTER TABLE leases 
  ALTER COLUMN is_active SET DEFAULT 'inactive';

-- Step 8: Add comment
COMMENT ON COLUMN leases.is_active IS 'Lease status: active (currently active), inactive (ended/deleted), queued (scheduled for future activation)';

-- Step 9: Update indexes (if needed)
-- The existing index idx_leases_active_period should still work
-- But we may want to add a specific index for queued leases

CREATE INDEX IF NOT EXISTS idx_leases_queued 
ON leases(property_id, is_active, start_date) 
WHERE is_active = 'queued';

-- Step 10: Verify migration
DO $$
DECLARE
  v_active_count INTEGER;
  v_inactive_count INTEGER;
  v_queued_count INTEGER;
  v_total_count INTEGER;
BEGIN
  SELECT COUNT(*) FILTER (WHERE is_active = 'active') INTO v_active_count FROM leases;
  SELECT COUNT(*) FILTER (WHERE is_active = 'inactive') INTO v_inactive_count FROM leases;
  SELECT COUNT(*) FILTER (WHERE is_active = 'queued') INTO v_queued_count FROM leases;
  SELECT COUNT(*) INTO v_total_count FROM leases;
  
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Lease Status Migration Verification';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Total leases: %', v_total_count;
  RAISE NOTICE 'Active leases: %', v_active_count;
  RAISE NOTICE 'Inactive leases: %', v_inactive_count;
  RAISE NOTICE 'Queued leases: %', v_queued_count;
  RAISE NOTICE '========================================';
  
  IF v_total_count != (v_active_count + v_inactive_count + v_queued_count) THEN
    RAISE WARNING 'Migration verification failed! Count mismatch.';
  ELSE
    RAISE NOTICE '✓ Migration completed successfully!';
  END IF;
END $$;

-- Analyze table for query optimizer
ANALYZE leases;

RAISE NOTICE '========================================';
RAISE NOTICE 'Migration Complete!';
RAISE NOTICE 'Lease status column changed to VARCHAR with queued support';
RAISE NOTICE '========================================';
```

### Step 2: Database Function for Lease Activation

**File**: `supabase/migrations/YYYYMMDD_add_activate_queued_leases_function.sql`

```sql
-- =====================================================
-- Activate Queued Leases Function
-- Purpose: Automatically activate queued leases when start_date arrives
-- =====================================================

CREATE OR REPLACE FUNCTION activate_queued_leases()
RETURNS TABLE(
  activated_leases INTEGER,
  deactivated_leases INTEGER,
  properties_affected INTEGER
) AS $$
DECLARE
  v_activated_count INTEGER := 0;
  v_deactivated_count INTEGER := 0;
  v_properties_affected INTEGER := 0;
  v_lease_record RECORD;
  v_property_ids INTEGER[] := ARRAY[]::INTEGER[];
BEGIN
  -- Find all queued leases that should be activated today
  FOR v_lease_record IN
    SELECT 
      id,
      property_id,
      tenant_id,
      start_date,
      end_date,
      monthly_rent,
      security_deposit,
      maintenance_charges
    FROM leases
    WHERE is_active = 'queued'
      AND start_date <= CURRENT_DATE
    ORDER BY property_id, start_date
  LOOP
    -- Track affected properties
    IF NOT (v_lease_record.property_id = ANY(v_properties_affected)) THEN
      v_properties_affected := array_append(v_properties_affected, v_lease_record.property_id);
    END IF;
    
    -- Deactivate old active leases for this property
    WITH deactivated AS (
      UPDATE leases
      SET 
        is_active = 'inactive',
        updated_at = CURRENT_TIMESTAMP
      WHERE property_id = v_lease_record.property_id
        AND is_active = 'active'
        AND id != v_lease_record.id
      RETURNING id
    )
    SELECT COUNT(*) INTO v_deactivated_count FROM deactivated;
    
    -- Activate the queued lease
    UPDATE leases
    SET 
      is_active = 'active',
      updated_at = CURRENT_TIMESTAMP
    WHERE id = v_lease_record.id;
    
    v_activated_count := v_activated_count + 1;
    
    -- Generate ledger entries for the newly activated lease
    -- This calls the existing generateLedgerEntriesForLease logic
    -- Note: You may need to adapt this based on your ledger generation function
    PERFORM generate_ledger_entries_for_lease(
      v_lease_record.id,
      v_lease_record.property_id,
      v_lease_record.tenant_id,
      (SELECT owner_id FROM properties WHERE id = v_lease_record.property_id),
      v_lease_record.start_date,
      v_lease_record.end_date,
      v_lease_record.monthly_rent
    );
    
    -- Create notification for lease activation
    INSERT INTO notifications (
      user_id,
      type,
      title,
      message,
      property_id,
      lease_id,
      tenant_id,
      priority,
      notification_data
    )
    SELECT 
      p.owner_id,
      'lease_activated',
      'Lease Activated',
      'Queued lease for ' || p.name || ' has been activated automatically',
      v_lease_record.property_id,
      v_lease_record.id,
      v_lease_record.tenant_id,
      3,
      jsonb_build_object(
        'property_name', p.name,
        'lease_start_date', v_lease_record.start_date,
        'lease_end_date', v_lease_record.end_date,
        'monthly_rent', v_lease_record.monthly_rent
      )
    FROM properties p
    WHERE p.id = v_lease_record.property_id;
    
  END LOOP;
  
  -- Return summary
  RETURN QUERY SELECT 
    v_activated_count,
    v_deactivated_count,
    array_length(v_properties_affected, 1);
END;
$$ LANGUAGE plpgsql;

-- Add comment
COMMENT ON FUNCTION activate_queued_leases() IS 'Activates queued leases whose start_date has arrived, deactivates old leases, generates ledger entries, and creates notifications';

-- Grant execute permission
GRANT EXECUTE ON FUNCTION activate_queued_leases() TO authenticated;
GRANT EXECUTE ON FUNCTION activate_queued_leases() TO service_role;
```

---

## ⚙️ Backend Implementation

### Step 3: Supabase Edge Function for Activation

**File**: `supabase/functions/activate-queued-leases/index.ts`

```typescript
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Create Supabase client with service role key for admin access
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    console.log('🔄 Starting queued lease activation...');
    console.log('⏰ Time:', new Date().toISOString());

    // Call the activate_queued_leases database function
    const { data, error } = await supabase.rpc('activate_queued_leases');

    if (error) {
      console.error('❌ Error activating queued leases:', error);
      throw error;
    }

    const result = data[0];
    console.log('✅ Queued lease activation completed successfully');
    console.log(`   - Activated leases: ${result.activated_leases}`);
    console.log(`   - Deactivated leases: ${result.deactivated_leases}`);
    console.log(`   - Properties affected: ${result.properties_affected}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Queued leases activated successfully',
        data: result
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error('❌ Error in activate-queued-leases function:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Failed to activate queued leases'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
```

**File**: `supabase/functions/activate-queued-leases/README.md`

```markdown
# Activate Queued Leases Edge Function

This Edge Function automatically activates queued leases when their start date arrives.

## Deployment

Deploy this function with:
```bash
npx supabase functions deploy activate-queued-leases
```

## Cron Schedule

This function is configured to run automatically every day at 12:01 AM IST (18:31 UTC previous day).

The cron schedule is configured in the `supabase/config.toml` file:
```toml
[functions.activate-queued-leases]
verify_jwt = false  # Cron jobs don't need authentication

[functions.activate-queued-leases.cron]
schedule = "31 18 * * *"  # Daily at 18:31 UTC (12:01 AM IST next day)
```

## Manual Trigger

You can manually trigger this function using:
```bash
curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/activate-queued-leases \
  -H "Authorization: Bearer YOUR_ANON_KEY"
```

## How It Works

1. **Connects to Database**: Uses service role key for admin access
2. **Calls RPC Function**: Executes `activate_queued_leases()` database function
3. **Activates Leases**: Changes `is_active` from 'queued' to 'active'
4. **Deactivates Old Leases**: Marks old leases as 'inactive'
5. **Generates Ledger**: Creates rent ledger entries for new leases
6. **Creates Notifications**: Sends notifications to property owners

## Features

- ✅ Runs automatically via cron trigger
- ✅ No authentication required (cron jobs bypass auth)
- ✅ Handles multiple properties
- ✅ Generates ledger entries
- ✅ Creates user notifications
- ✅ Comprehensive logging
- ✅ Error handling
```

### Step 4: Update Supabase Config

**File**: `supabase/config.toml`

Add this section:

```toml
[functions.activate-queued-leases]
verify_jwt = false  # Cron jobs don't need authentication

[functions.activate-queued-leases.cron]
schedule = "31 18 * * *"  # Daily at 18:31 UTC (12:01 AM IST next day)
```

---

## 🎨 Frontend Implementation

### Step 5: Update Lease Status Utilities

**File**: `src/utils/leaseStatus.ts`

Add to the existing file:

```typescript
export interface LeaseStatus {
  status: 'active' | 'expiring_today' | 'expiring_soon' | 'expired' | 'inactive' | 'queued';
  message: string;
  daysRemaining: number;
  priority: number;
}

// ... existing calculateLeaseStatus function ...

/**
 * Calculate lease status for queued leases
 * @param startDate - ISO date string (YYYY-MM-DD)
 * @param currentDate - Optional current date (defaults to today)
 * @returns LeaseStatus object for queued lease
 */
export const calculateQueuedLeaseStatus = (
  startDate: string,
  currentDate: Date = new Date()
): LeaseStatus => {
  const start = new Date(startDate);
  const today = new Date(currentDate);
  
  // Set time to start of day for accurate comparison
  today.setHours(0, 0, 0, 0);
  start.setHours(0, 0, 0, 0);
  
  const daysUntilStart = Math.ceil((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  
  if (daysUntilStart < 0) {
    // Start date is in the past (should be activated by cron, but handle edge case)
    return {
      status: 'queued',
      message: 'Queued - Should activate soon',
      daysRemaining: 0,
      priority: 3
    };
  }
  
  if (daysUntilStart === 0) {
    return {
      status: 'queued',
      message: 'Queued - Activates today',
      daysRemaining: 0,
      priority: 4
    };
  }
  
  return {
    status: 'queued',
    message: `Queued - Starts in ${daysUntilStart} day${daysUntilStart === 1 ? '' : 's'}`,
    daysRemaining: daysUntilStart,
    priority: 2
  };
};

// Update getLeaseStatusColor to include 'queued'
export const getLeaseStatusColor = (status: string): string => {
  switch (status) {
    case 'expiring_today':
      return 'text-red-700 bg-red-100 border-red-200';
    case 'expired':
      return 'text-red-800 bg-red-200 border-red-300';
    case 'expiring_soon':
      return 'text-orange-700 bg-orange-100 border-orange-200';
    case 'active':
      return 'text-green-700 bg-green-100 border-green-200';
    case 'inactive':
      return 'text-gray-700 bg-gray-200 border-gray-300';
    case 'queued':
      return 'text-blue-700 bg-blue-100 border-blue-200';
    default:
      return 'text-gray-600 bg-gray-100 border-gray-200';
  }
};

// Update getLeaseStatusIcon to include 'queued'
export const getLeaseStatusIcon = (status: string): string => {
  switch (status) {
    case 'expiring_today':
      return '⚠️';
    case 'expired':
      return '❌';
    case 'expiring_soon':
      return '⏰';
    case 'active':
      return '✅';
    case 'inactive':
      return '🔒';
    case 'queued':
      return '📅';
    default:
      return '📅';
  }
};
```

### Step 6: Update PropertyDetails Component

**File**: `src/components/properties/PropertyDetails.tsx`

#### 6.1: Add State for Queued Lease

Add after existing state declarations (around line 156):

```typescript
const [showAddFutureLeaseForm, setShowAddFutureLeaseForm] = useState(false);
const [showEditQueuedLeaseForm, setShowEditQueuedLeaseForm] = useState(false);
const [showDeleteQueuedLeaseConfirm, setShowDeleteQueuedLeaseConfirm] = useState(false);
const [queuedLease, setQueuedLease] = useState<any>(null);
```

#### 6.2: Add Helper to Check Button Visibility

Add after the `useMemo` hooks (around line 786):

```typescript
// Check if "Add Future Lease" button should be visible
const shouldShowAddFutureLeaseButton = React.useMemo(() => {
  if (!currentProperty || !leaseId || currentProperty.status !== 'occupied') {
    return false;
  }
  
  // Check if queued lease already exists
  if (queuedLease) {
    return false;
  }
  
  // Check if current lease end date is in selected period
  if (!currentProperty.leaseEnd) {
    return false;
  }
  
  const leaseEndDate = new Date(currentProperty.leaseEnd);
  const selectedYear = selectedPeriod.year;
  const selectedMonth = selectedPeriod.month; // 0-indexed (0 = Jan, 10 = Nov)
  
  return (
    leaseEndDate.getFullYear() === selectedYear &&
    leaseEndDate.getMonth() === selectedMonth
  );
}, [currentProperty, leaseId, selectedPeriod, queuedLease]);
```

#### 6.3: Fetch Queued Lease in useEffect

Add to the property fetch useEffect (around line 420):

```typescript
// After fetching property data, also fetch queued lease
if (data && data.leases) {
  const queued = data.leases.find((lease: any) => lease.is_active === 'queued');
  setQueuedLease(queued || null);
}
```

#### 6.4: Add "Add Future Lease" Button

Add in the action buttons section (after line 2326, before closing `</div>`):

```typescript
{/* Add Future Lease Button - Only show if lease expires in selected period */}
{shouldShowAddFutureLeaseButton && (
  <Button 
    className="flex items-center gap-2 justify-start border-blue-300 text-blue-700 hover:bg-blue-50"
    onClick={() => setShowAddFutureLeaseForm(true)}
    title="Add a future lease that will activate when current lease expires"
  >
    <Calendar size={16} />
    Add Future Lease
  </Button>
)}

{/* Edit Queued Lease Button - Only show if queued lease exists */}
{queuedLease && (
  <Button 
    variant="outline"
    className="flex items-center gap-2 justify-start border-blue-300 text-blue-700 hover:bg-blue-50"
    onClick={() => {
      // Populate edit form with queued lease data
      setEditForm({
        name: property?.name || '',
        address: property?.address || '',
        // ... populate other fields from queuedLease
        tenantName: queuedLease.tenants?.name || '',
        // ... etc
      });
      setShowEditQueuedLeaseForm(true);
    }}
    title="Edit the queued lease"
  >
    <Edit size={16} />
    Edit Queued Lease
  </Button>
)}

{/* Delete Queued Lease Button - Only show if queued lease exists */}
{queuedLease && (
  <Button 
    variant="outline"
    className="flex items-center gap-2 justify-start border-red-300 text-red-700 hover:bg-red-50"
    onClick={() => setShowDeleteQueuedLeaseConfirm(true)}
    title="Delete the queued lease"
  >
    <Trash2 size={16} />
    Delete Queued Lease
  </Button>
)}
```

#### 6.5: Add Handler for Adding Future Lease

Add after `handleAddNewLease` function (around line 1318):

```typescript
const handleAddFutureLease = async () => {
  if (!property) return;

  // Validation for new tenant
  if (!useExistingTenant) {
    const phoneValidation = validatePhoneWithCountryCode(newLeaseForm.tenantPhoneCountryCode, newLeaseForm.tenantPhoneNumber);
    if (!newLeaseForm.tenantName.trim() || !phoneValidation.isValid || 
        !newLeaseForm.leaseStart || !newLeaseForm.leaseEnd) {
      alert('Please fill in all required fields');
      return;
    }
  } else {
    // Validation for existing tenant
    if (!selectedTenantId || !newLeaseForm.leaseStart || !newLeaseForm.leaseEnd) {
      alert('Please select a tenant and fill in all lease details');
      return;
    }
  }

  // Validate lease dates
  const dateValidationError = validateLeaseDates(newLeaseForm.leaseStart, newLeaseForm.leaseEnd);
  if (dateValidationError) {
    alert(`Lease date validation error: ${dateValidationError}`);
    return;
  }

  // CRITICAL: Validate that start date is after current lease end date
  if (currentProperty.leaseEnd) {
    const currentLeaseEnd = new Date(currentProperty.leaseEnd);
    const newLeaseStart = new Date(newLeaseForm.leaseStart);
    
    if (newLeaseStart <= currentLeaseEnd) {
      alert(`Start date must be after current lease end date (${formatDateDDMMYYYY(currentProperty.leaseEnd)})`);
      return;
    }
  }

  // Check for existing queued lease
  if (queuedLease) {
    alert('A queued lease already exists for this property. Please delete it first.');
    return;
  }

  setLoading(true);
  try {
    let tenantId: string;
    const newLeaseId = crypto.randomUUID();

    if (useExistingTenant) {
      // Use existing tenant
      tenantId = selectedTenantId;
      
      // Don't update tenant's current_property_id or is_active yet
      // (will be done when lease activates)
    } else {
      // Create new tenant
      tenantId = crypto.randomUUID();
      
      const { error: tenantError } = await supabase
        .from('tenants')
        .insert({
          id: tenantId,
          name: newLeaseForm.tenantName,
          phone: formatPhoneNumber(newLeaseForm.tenantPhoneCountryCode, newLeaseForm.tenantPhoneNumber) || newLeaseForm.tenantPhone || '',
          phone_country_code: newLeaseForm.tenantPhoneCountryCode,
          phone_number: newLeaseForm.tenantPhoneNumber,
          email: newLeaseForm.tenantEmail,
          current_property_id: null, // Will be set when activated
          is_active: false // Will be activated when lease activates
        });

      if (tenantError) throw tenantError;
    }

    // Create queued lease
    const { error: leaseError } = await supabase
      .from('leases')
      .insert({
        id: newLeaseId,
        property_id: property.id,
        tenant_id: tenantId,
        start_date: newLeaseForm.leaseStart,
        end_date: newLeaseForm.leaseEnd,
        monthly_rent: newLeaseForm.rent,
        security_deposit: newLeaseForm.securityDeposit,
        maintenance_charges: newLeaseForm.maintenanceCharges,
        is_active: 'queued', // CRITICAL: Set as queued
        created_at: getCurrentUTC(),
        updated_at: getCurrentUTC()
      });

    if (leaseError) throw leaseError;

    // Don't generate ledger entries yet - will be done when lease activates
    // Don't update property status - remains 'occupied'

    setShowAddFutureLeaseForm(false);
    
    // Reset form
    setNewLeaseForm({
      tenantName: '',
      tenantPhone: '',
      tenantPhoneCountryCode: null,
      tenantPhoneNumber: null,
      tenantEmail: '',
      leaseStart: '',
      leaseEnd: '',
      rent: 0,
      securityDeposit: 0,
      maintenanceCharges: 0,
      leaseDuration: { value: 1, unit: 'years' }
    });
    
    alert('Future lease queued successfully! It will activate automatically on the start date.');
    
    // Refresh the page to reload all data
    window.location.reload();
  } catch (err: any) {
    console.error('Error adding future lease:', err);
    setLoading(false);
    alert(`Failed to queue future lease: ${err.message}`);
  }
};
```

#### 6.6: Add Handler for Editing Queued Lease

Add after `handleAddFutureLease`:

```typescript
const handleEditQueuedLease = async () => {
  if (!queuedLease || !property) return;

  // Validation
  if (!editForm.tenantName.trim() || !editForm.leaseStart || !editForm.leaseEnd) {
    alert('Please fill in all required fields');
    return;
  }

  const dateValidationError = validateLeaseDates(editForm.leaseStart, editForm.leaseEnd);
  if (dateValidationError) {
    alert(`Lease date validation error: ${dateValidationError}`);
    return;
  }

  // Validate that start date is after current active lease end date
  const activeLease = rawPropertyData?.leases?.find((l: any) => l.is_active === 'active');
  if (activeLease?.end_date) {
    const activeLeaseEnd = new Date(activeLease.end_date);
    const newLeaseStart = new Date(editForm.leaseStart);
    
    if (newLeaseStart <= activeLeaseEnd) {
      alert(`Start date must be after current lease end date (${formatDateDDMMYYYY(activeLease.end_date)})`);
      return;
    }
  }

  setLoading(true);
  try {
    // Update queued lease
    const { error: leaseError } = await supabase
      .from('leases')
      .update({
        start_date: editForm.leaseStart,
        end_date: editForm.leaseEnd,
        monthly_rent: editForm.rent,
        security_deposit: editForm.securityDeposit,
        maintenance_charges: editForm.maintenanceCharges,
        updated_at: getCurrentUTC()
      })
      .eq('id', queuedLease.id)
      .eq('is_active', 'queued');

    if (leaseError) throw leaseError;

    // Update tenant info if needed
    if (queuedLease.tenant_id) {
      const { error: tenantError } = await supabase
        .from('tenants')
        .update({
          name: editForm.tenantName,
          phone: formatPhoneNumber(editForm.tenantPhoneCountryCode, editForm.tenantPhoneNumber) || editForm.tenantPhone || '',
          phone_country_code: editForm.tenantPhoneCountryCode,
          phone_number: editForm.tenantPhoneNumber,
          email: editForm.tenantEmail
        })
        .eq('id', queuedLease.tenant_id);

      if (tenantError) {
        console.warn('Error updating tenant info:', tenantError);
      }
    }

    setShowEditQueuedLeaseForm(false);
    alert('Queued lease updated successfully!');
    
    // Refresh the page to reload all data
    window.location.reload();
  } catch (err: any) {
    console.error('Error editing queued lease:', err);
    setLoading(false);
    alert(`Failed to update queued lease: ${err.message}`);
  }
};
```

#### 6.7: Add Handler for Deleting Queued Lease

Add after `handleEditQueuedLease`:

```typescript
const handleDeleteQueuedLease = async () => {
  if (!queuedLease) return;
  
  setLoading(true);
  try {
    // Delete the queued lease
    const { error: deleteError } = await supabase
      .from('leases')
      .delete()
      .eq('id', queuedLease.id)
      .eq('is_active', 'queued');

    if (deleteError) throw deleteError;

    // If tenant was created only for this queued lease, delete tenant
    // Check if tenant has any other leases
    const { data: otherLeases } = await supabase
      .from('leases')
      .select('id')
      .eq('tenant_id', queuedLease.tenant_id)
      .limit(1);

    if (!otherLeases || otherLeases.length === 0) {
      // No other leases, delete tenant
      await supabase
        .from('tenants')
        .delete()
        .eq('id', queuedLease.tenant_id);
    }

    setShowDeleteQueuedLeaseConfirm(false);
    alert('Queued lease deleted successfully!');
    
    // Refresh the page to reload all data
    window.location.reload();
  } catch (err: any) {
    console.error('Error deleting queued lease:', err);
    setLoading(false);
    alert(`Failed to delete queued lease: ${err.message}`);
  }
};
```

#### 6.8: Display Queued Lease in Overview Tab

Add in the Overview tab section (around line 2686, in the Lease Information section):

```typescript
{/* Display Queued Lease */}
{queuedLease && (
  <div className="glass rounded-lg p-4 space-y-2 border-2 border-blue-200">
    <div className="flex items-center justify-between mb-2">
      <span className="text-sm font-medium text-glass">
        Queued Lease (Upcoming)
      </span>
      <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getLeaseStatusColor('queued')}`}>
        {getLeaseStatusIcon('queued')} {calculateQueuedLeaseStatus(queuedLease.start_date).message}
      </span>
    </div>
    <div className="flex justify-between">
      <span className="text-glass-muted">Tenant:</span>
      <span className="text-glass">{queuedLease.tenants?.name || 'N/A'}</span>
    </div>
    <div className="flex justify-between">
      <span className="text-glass-muted">Start Date:</span>
      <span className="text-glass">{queuedLease.start_date ? formatDateDDMMYYYY(queuedLease.start_date) : 'Not set'}</span>
    </div>
    <div className="flex justify-between">
      <span className="text-glass-muted">End Date:</span>
      <span className="text-glass">{queuedLease.end_date ? formatDateDDMMYYYY(queuedLease.end_date) : 'Not set'}</span>
    </div>
    <div className="flex justify-between">
      <span className="text-glass-muted">Monthly Rent:</span>
      <span className="text-glass">₹{(queuedLease.monthly_rent || 0).toLocaleString()}</span>
    </div>
  </div>
)}
```

#### 6.9: Add Modal Forms

Add modals similar to existing ones:

```typescript
{/* Add Future Lease Modal - Similar to Add New Lease Modal */}
{showAddFutureLeaseForm && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
    <div className="glass-card rounded-xl max-w-2xl w-full p-6 my-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-glass">Add Future Lease</h2>
        <button
          onClick={() => {
            setShowAddFutureLeaseForm(false);
            setUseExistingTenant(false);
            setSelectedTenantId('');
          }}
          className="p-2 hover:bg-white hover:bg-opacity-10 rounded-lg transition-colors"
        >
          <X className="w-5 h-5 text-glass" />
        </button>
      </div>

      {/* Info Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <p className="text-sm text-blue-800">
          <strong>ℹ️ Future Lease:</strong> This lease will be queued and automatically activated on the start date. 
          The current lease will be deactivated when this lease becomes active.
        </p>
        {currentProperty.leaseEnd && (
          <p className="text-sm text-blue-700 mt-2">
            <strong>Current lease ends:</strong> {formatDateDDMMYYYY(currentProperty.leaseEnd)}. 
            Start date must be after this date.
          </p>
        )}
      </div>

      {/* Same form fields as Add New Lease Modal */}
      {/* ... (copy from Add New Lease modal, but call handleAddFutureLease on submit) ... */}
    </div>
  </div>
)}

{/* Edit Queued Lease Modal - Similar structure */}
{showEditQueuedLeaseForm && queuedLease && (
  // ... Similar modal structure for editing ...
)}

{/* Delete Queued Lease Confirmation Modal */}
{showDeleteQueuedLeaseConfirm && queuedLease && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
    <div className="glass-card rounded-xl max-w-md w-full p-6">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 glass rounded-lg flex items-center justify-center flex-shrink-0 bg-red-100">
          <AlertTriangle className="w-5 h-5 text-red-600" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-glass">Delete Queued Lease</h3>
          <p className="text-glass-muted">This action cannot be undone</p>
        </div>
      </div>
      
      <p className="text-glass-muted mb-6">
        Are you sure you want to delete the queued lease? This will cancel the scheduled lease activation.
      </p>
      
      <div className="flex gap-3">
        <Button
          variant="outline"
          onClick={() => setShowDeleteQueuedLeaseConfirm(false)}
          className="flex-1"
        >
          Cancel
        </Button>
        <Button
          onClick={handleDeleteQueuedLease}
          loading={loading}
          className="flex-1 bg-red-600 hover:bg-red-700"
        >
          Delete Queued Lease
        </Button>
      </div>
    </div>
  </div>
)}
```

### Step 7: Update Other Components That Use is_active

You'll need to update all places where `is_active` is used as a boolean:

**Files to update**:
- `src/components/properties/PropertiesList.tsx`
- `src/components/dashboard/Dashboard.tsx`
- `src/utils/documentLeaseStatus.ts`
- `src/utils/periodLeaseUtils.ts`
- Any other files that filter by `is_active`

**Change pattern**:
```typescript
// OLD:
.filter(lease => lease.is_active)

// NEW:
.filter(lease => lease.is_active === 'active')

// OLD:
.eq('is_active', true)

// NEW:
.eq('is_active', 'active')
```

---

## 🧪 Testing Strategy

### Unit Tests

1. **Button Visibility Logic**
   - Test button shows when lease end date matches selected period
   - Test button hides when queued lease exists
   - Test button hides when property is vacant

2. **Date Validation**
   - Test start date must be after current lease end date
   - Test prevents past dates
   - Test handles edge cases (same day, etc.)

3. **Lease Status Calculation**
   - Test queued lease status calculation
   - Test days remaining calculation
   - Test status colors and icons

### Integration Tests

1. **Database Migration**
   - Verify all existing leases migrated correctly
   - Verify CHECK constraint works
   - Verify indexes created

2. **Edge Function**
   - Test activation of queued leases
   - Test deactivation of old leases
   - Test ledger generation
   - Test notification creation

3. **Frontend Flow**
   - Test adding future lease
   - Test editing queued lease
   - Test deleting queued lease
   - Test automatic refresh after operations

### Manual Testing Checklist

- [ ] Migrate database successfully
- [ ] Deploy Edge Function
- [ ] Configure cron schedule
- [ ] Test button visibility with different periods
- [ ] Add future lease
- [ ] Edit queued lease
- [ ] Delete queued lease
- [ ] Verify queued lease displays correctly
- [ ] Test automatic activation (manually trigger function)
- [ ] Verify notifications created
- [ ] Verify ledger entries generated
- [ ] Test with multiple properties
- [ ] Test edge cases (same day activation, etc.)

---

## 🚀 Deployment Checklist

### Pre-Deployment

- [ ] Review all code changes
- [ ] Test database migration on staging
- [ ] Test Edge Function locally
- [ ] Verify cron schedule syntax
- [ ] Update all TypeScript types
- [ ] Update all queries using `is_active`

### Database Migration

- [ ] Create migration file with proper timestamp
- [ ] Test migration on staging database
- [ ] Backup production database
- [ ] Run migration on production
- [ ] Verify migration success
- [ ] Check constraint is active
- [ ] Verify indexes created

### Edge Function Deployment

- [ ] Create Edge Function directory structure
- [ ] Write function code
- [ ] Test function locally
- [ ] Deploy function to Supabase
- [ ] Update `config.toml` with cron schedule
- [ ] Verify cron schedule in Supabase dashboard
- [ ] Test manual trigger
- [ ] Monitor first few automatic runs

### Frontend Deployment

- [ ] Update all TypeScript files
- [ ] Update all component files
- [ ] Test in development environment
- [ ] Build and test production build
- [ ] Deploy to production
- [ ] Verify all features work
- [ ] Monitor for errors

### Post-Deployment

- [ ] Monitor Edge Function logs
- [ ] Check for any errors
- [ ] Verify notifications are created
- [ ] Verify ledger entries are generated
- [ ] Gather user feedback
- [ ] Document any issues found

---

## 📝 Additional Notes

### Important Considerations

1. **Time Zones**: All date comparisons should use UTC or handle timezones consistently
2. **Edge Cases**: Handle cases where multiple leases might activate on same day
3. **Performance**: Index on `is_active` and `start_date` for fast queries
4. **Notifications**: Ensure notification system can handle new 'lease_activated' type
5. **Ledger**: Ensure ledger generation function handles activation correctly

### Future Enhancements

- Allow multiple queued leases (with priority)
- Add lease renewal reminders
- Add lease transition notifications
- Add lease comparison tools
- Add lease history tracking

---

## 🔗 Related Files

- `src/components/properties/PropertyDetails.tsx` - Main component
- `src/utils/leaseStatus.ts` - Status utilities
- `src/utils/periodLeaseUtils.ts` - Period utilities
- `supabase/migrations/` - Database migrations
- `supabase/functions/activate-queued-leases/` - Edge Function
- `supabase/config.toml` - Cron configuration

---

## 📞 Support

If you encounter any issues during implementation:

1. Check Edge Function logs in Supabase Dashboard
2. Verify database migration completed successfully
3. Check browser console for frontend errors
4. Verify all queries updated to use string comparison
5. Test database function manually: `SELECT activate_queued_leases();`

---

**Document Version**: 1.0  
**Last Updated**: [Current Date]  
**Status**: Ready for Implementation
