import { supabase } from '../lib/supabase';

// Debug flag - set to false in production
const DEBUG_RENT_LEDGER = false;

// Conditional logging helper
const debugLog = (...args: any[]) => {
  if (DEBUG_RENT_LEDGER) {
    console.log(...args);
  }
};

const debugWarn = (...args: any[]) => {
  if (DEBUG_RENT_LEDGER) {
    console.warn(...args);
  }
};

const debugError = (...args: any[]) => {
  // Always log errors
  console.error(...args);
};

/**
 * Format date as YYYY-MM-DD without timezone issues
 */
function formatDateYYYYMMDD(year: number, month: number, day: number): string {
  const yyyy = year;
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Calculate prorated rent for a period
 */
function calculateProratedRent(
  monthlyRent: number,
  periodStart: Date,
  periodEnd: Date,
  leaseStart: Date,
  leaseEnd: Date | null
): number {
  const effectiveStart = new Date(Math.max(periodStart.getTime(), leaseStart.getTime()));
  const effectiveEnd = leaseEnd 
    ? new Date(Math.min(periodEnd.getTime(), leaseEnd.getTime()))
    : periodEnd;

  if (effectiveStart > effectiveEnd) {
    return 0;
  }

  // If full month, return monthly rent
  const isFullMonth = 
    effectiveStart.getTime() === periodStart.getTime() &&
    effectiveEnd.getTime() === periodEnd.getTime();
  
  if (isFullMonth) {
    return monthlyRent;
  }

  // Calculate prorated amount
  // daysInMonth = total days in calendar month
  const daysInMonth = Math.floor((periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  // daysOccupied = (effectiveEnd - effectiveStart) + 1
  const daysOccupied = Math.floor((effectiveEnd.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  
  // proratedRent = (monthlyRent / daysInMonth) * daysOccupied
  const proratedRent = (monthlyRent / daysInMonth) * daysOccupied;
  
  debugLog('[calculateProratedRent]', {
    periodStart: periodStart.toISOString().split('T')[0],
    periodEnd: periodEnd.toISOString().split('T')[0],
    effectiveStart: effectiveStart.toISOString().split('T')[0],
    effectiveEnd: effectiveEnd.toISOString().split('T')[0],
    daysInMonth,
    daysOccupied,
    monthlyRent,
    proratedRent: proratedRent.toFixed(2)
  });
  
  return proratedRent;
}

/**
 * Generate rent ledger entries for a lease
 * Creates one entry per period (month) from lease start to end
 */
export async function generateLedgerEntriesForLease(
  leaseId: string,
  propertyId: string,
  tenantId: string,
  ownerId: string,
  leaseStart: Date,
  leaseEnd: Date | null,
  monthlyRent: number
): Promise<void> {
  debugLog('[rentLedger] generateLedgerEntriesForLease called', {
    leaseId,
    propertyId,
    tenantId,
    ownerId,
    leaseStart: leaseStart.toISOString(),
    leaseEnd: leaseEnd?.toISOString(),
    monthlyRent
  });
  
  const entries = [];
  
  // Determine end date for generation (if no end, use 1 year from start)
  const endDate = leaseEnd || new Date(leaseStart.getFullYear() + 1, leaseStart.getMonth(), leaseStart.getDate());
  
  debugLog('[rentLedger] Generating entries from', leaseStart, 'to', endDate);
  
  // Generate entries for each month
  let currentPeriodStart = new Date(leaseStart.getFullYear(), leaseStart.getMonth(), 1);
  
  while (currentPeriodStart <= endDate) {
    // Get last day of month and set to end of day (23:59:59.999)
    const currentPeriodEnd = new Date(currentPeriodStart.getFullYear(), currentPeriodStart.getMonth() + 1, 0, 23, 59, 59, 999);
    
    // Calculate prorated rent for this period
    const rentDue = calculateProratedRent(
      monthlyRent,
      currentPeriodStart,
      currentPeriodEnd,
      leaseStart,
      leaseEnd
    );
    
    debugLog('[rentLedger] Period:', currentPeriodStart.toISOString().split('T')[0], 'Rent due:', rentDue);
    
    if (rentDue > 0) {
      // Use formatDateYYYYMMDD to avoid timezone issues
      const periodStartStr = formatDateYYYYMMDD(
        currentPeriodStart.getFullYear(),
        currentPeriodStart.getMonth() + 1,
        1
      );
      const lastDayOfMonth = new Date(currentPeriodStart.getFullYear(), currentPeriodStart.getMonth() + 1, 0).getDate();
      const periodEndStr = formatDateYYYYMMDD(
        currentPeriodStart.getFullYear(),
        currentPeriodStart.getMonth() + 1,
        lastDayOfMonth
      );
      
      entries.push({
        property_id: propertyId,
        lease_id: leaseId,
        tenant_id: tenantId,
        owner_id: ownerId,
        period_start: periodStartStr,
        period_end: periodEndStr,
        rent_due: rentDue,
        rent_paid: 0
      });
    }
    
    // Move to next month
    currentPeriodStart = new Date(currentPeriodStart.getFullYear(), currentPeriodStart.getMonth() + 1, 1);
  }
  
  debugLog('[rentLedger] Generated', entries.length, 'entries, inserting...');
  
  // Insert all entries
  if (entries.length > 0) {
    const { error } = await supabase
      .from('rent_ledger')
      .insert(entries);
    
    if (error) {
      debugError('[rentLedger] ❌ Error inserting ledger entries:', error);
      throw error;
    }
    debugLog('[rentLedger] ✅ Successfully inserted', entries.length, 'ledger entries');
  } else {
    debugWarn('[rentLedger] ⚠️ No entries to insert');
  }
}

/**
 * Allocate a payment to ledger entries using FIFO
 */
export async function allocatePaymentToLedger(
  paymentId: string,
  leaseId: string,
  paymentAmount: number,
  paymentDate: Date,
  paymentPeriod?: Date
): Promise<void> {
  debugLog('[allocatePaymentToLedger] Starting allocation:', {
    paymentId,
    leaseId,
    paymentAmount,
    paymentPeriod: paymentPeriod ? paymentPeriod.toISOString().split('T')[0] : 'none'
  });
  
  // Fetch unpaid ledger entries for this lease, ordered by period_start (FIFO)
  const { data: ledgerEntries, error: fetchError } = await supabase
    .from('rent_ledger')
    .select('*')
    .eq('lease_id', leaseId)
    .gt('balance', 0)
    .order('period_start', { ascending: true });
  
  if (fetchError) {
    debugError('[allocatePaymentToLedger] ❌ Error fetching ledger entries:', fetchError);
    throw fetchError;
  }
  
  if (!ledgerEntries || ledgerEntries.length === 0) {
    debugWarn('[allocatePaymentToLedger] ⚠️ No unpaid ledger entries found for lease:', leaseId);
    return;
  }
  
  debugLog('[allocatePaymentToLedger] Found', ledgerEntries.length, 'unpaid entries');
  
  let remainingAmount = paymentAmount;
  const updates = [];
  
  // If payment_period is specified, allocate ONLY to that period (no overflow)
  if (paymentPeriod) {
    const periodYear = paymentPeriod.getFullYear();
    const periodMonth = paymentPeriod.getMonth() + 1; // JavaScript months are 0-indexed
    const periodStartStr = formatDateYYYYMMDD(periodYear, periodMonth, 1);
    
    debugLog('[allocatePaymentToLedger] Looking for period_start:', periodStartStr);
    debugLog('[allocatePaymentToLedger] Available periods:', ledgerEntries.map(e => e.period_start));
    
    const targetEntry = ledgerEntries.find(e => e.period_start === periodStartStr);
    
    if (targetEntry) {
      debugLog('[allocatePaymentToLedger] Found target entry:', {
        id: targetEntry.id,
        period_start: targetEntry.period_start,
        balance: targetEntry.balance
      });
      
      if (targetEntry.balance > 0) {
        const allocationAmount = Math.min(remainingAmount, Number(targetEntry.balance));
        
        updates.push({
          id: targetEntry.id,
          rent_paid: Number(targetEntry.rent_paid) + allocationAmount,
          payment_id: paymentId,
          allocation_amount: allocationAmount
        });
        
        remainingAmount -= allocationAmount;
      } else {
        debugLog('[allocatePaymentToLedger] Target entry has zero balance, skipping');
      }
    } else {
      debugWarn('[allocatePaymentToLedger] ⚠️ No ledger entry found for period:', periodStartStr);
    }
    
    // When payment_period is specified, do NOT apply overflow - stop here
  } else {
    // Apply remaining amount using FIFO (only when payment_period is NOT specified)
    for (const entry of ledgerEntries) {
      if (remainingAmount <= 0) break;
      
      const allocationAmount = Math.min(remainingAmount, entry.balance);
      
      updates.push({
        id: entry.id,
        rent_paid: entry.rent_paid + allocationAmount,
        payment_id: paymentId,
        allocation_amount: allocationAmount
      });
      
      remainingAmount -= allocationAmount;
    }
  }
  
  debugLog('[allocatePaymentToLedger] Prepared', updates.length, 'updates');
  
  // Update all entries (balance is auto-calculated as generated column)
  for (const update of updates) {
    debugLog('[allocatePaymentToLedger] Updating entry:', {
      id: update.id,
      rent_paid: update.rent_paid,
      allocation_amount: update.allocation_amount
    });
    
    const { error: updateError } = await supabase
      .from('rent_ledger')
      .update({
        rent_paid: update.rent_paid,
        payment_id: update.payment_id,
        allocation_amount: update.allocation_amount
      })
      .eq('id', update.id);
    
    if (updateError) {
      debugError('[allocatePaymentToLedger] ❌ Error updating ledger entry:', updateError);
      throw updateError;
    }
  }
  
  debugLog('[allocatePaymentToLedger] ✅ Successfully allocated payment');
}

/**
 * Reverse a payment allocation in the ledger
 */
export async function reversePaymentInLedger(paymentId: string): Promise<void> {
  // Find all ledger entries with this payment
  const { data: entries, error: fetchError } = await supabase
    .from('rent_ledger')
    .select('*')
    .eq('payment_id', paymentId);
  
  if (fetchError) {
    debugError('Error fetching ledger entries for reversal:', fetchError);
    throw fetchError;
  }
  
  if (!entries || entries.length === 0) {
    return;
  }
  
  // Reverse each allocation
  for (const entry of entries) {
    const { error: updateError } = await supabase
      .from('rent_ledger')
      .update({
        rent_paid: entry.rent_paid - (entry.allocation_amount || 0),
        payment_id: null,
        allocation_amount: null
      })
      .eq('id', entry.id);
    
    if (updateError) {
      debugError('Error reversing ledger entry:', updateError);
      throw updateError;
    }
  }
}

/**
 * Get rent status from ledger for a property
 * For "rent in arrears": if upToDate is Nov-25, shows data up to (not including) Nov
 */
export async function getRentStatusFromLedger(
  propertyId: string,
  upToDate?: Date
): Promise<{
  accumulatedAmount: number;
  pendingAmount: number;
  overdueAmount: number;
  paidAmount: number;
  monthlyBreakdown: Array<{
    month: string;
    year: number;
    rentDue: number;
    rentPaid: number;
    balance: number;
    status: 'paid' | 'pending' | 'overdue';
  }>;
}> {
  debugLog('[getRentStatusFromLedger] Called for property:', propertyId);
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const filterDate = upToDate || today;
  
  // Format date as YYYY-MM-DD without timezone issues
  const filterYear = filterDate.getFullYear();
  const filterMonth = String(filterDate.getMonth() + 1).padStart(2, '0');
  const filterDay = String(filterDate.getDate()).padStart(2, '0');
  const filterDateStr = `${filterYear}-${filterMonth}-${filterDay}`;
  
  debugLog('[getRentStatusFromLedger] Filter date (period_start <):', filterDateStr);
  
  // Fetch ledger entries up to the filter date (rent in arrears: period_start < filterDate)
  const { data: entries, error } = await supabase
    .from('rent_ledger')
    .select('*')
    .eq('property_id', propertyId)
    .lt('period_start', filterDateStr)  // ← Changed from lte(period_end) to lt(period_start)
    .order('period_start', { ascending: true });
  
  if (error) {
    debugError('[getRentStatusFromLedger] Error fetching ledger entries:', error);
    throw error;
  }
  
  debugLog('[getRentStatusFromLedger] Fetched', entries?.length || 0, 'ledger entries');
  
  if (!entries || entries.length === 0) {
    return {
      accumulatedAmount: 0,
      pendingAmount: 0,
      overdueAmount: 0,
      paidAmount: 0,
      monthlyBreakdown: []
    };
  }
  
  let accumulatedAmount = 0;
  let pendingAmount = 0;
  let overdueAmount = 0;
  let paidAmount = 0;
  
  // Grace period: 5 days after period_end
  const GRACE_PERIOD_DAYS = 5;
  
  const monthlyBreakdown = entries.map(entry => {
    const periodStart = new Date(entry.period_start);
    const periodEnd = new Date(entry.period_end);
    periodEnd.setHours(0, 0, 0, 0);
    
    // Calculate overdue date = period_end + grace period
    const overdueDate = new Date(periodEnd);
    overdueDate.setDate(overdueDate.getDate() + GRACE_PERIOD_DAYS);
    
    // Convert all numeric values from strings to numbers
    const rentDue = Number(entry.rent_due);
    const rentPaid = Number(entry.rent_paid);
    const balance = Number(entry.balance);
    
    // Determine status with 5-day grace period
    let status: 'paid' | 'pending' | 'overdue' = 'paid';
    
    if (balance > 0) {
      // Overdue only if today > (period_end + grace_period_days)
      if (today > overdueDate) {
        status = 'overdue';
        overdueAmount += balance;
      } else {
        status = 'pending';
        pendingAmount += balance;
      }
      accumulatedAmount += balance;
    }
    
    paidAmount += rentPaid;
    
    return {
      month: periodStart.toLocaleString('default', { month: 'short' }),
      year: periodStart.getFullYear(),
      rentDue,
      rentPaid,
      balance,
      status
    };
  });
  
  debugLog('[getRentStatusFromLedger] Result:', {
    accumulatedAmount,
    overdueAmount,
    pendingAmount,
    paidAmount,
    monthlyBreakdownCount: monthlyBreakdown.length
  });
  
  return {
    accumulatedAmount,
    pendingAmount,
    overdueAmount,
    paidAmount,
    monthlyBreakdown
  };
}

/**
 * Delete ledger entries for a lease (used when lease is deleted)
 */
export async function deleteLedgerEntriesForLease(leaseId: string): Promise<void> {
  const { error } = await supabase
    .from('rent_ledger')
    .delete()
    .eq('lease_id', leaseId);
  
  if (error) {
    debugError('Error deleting ledger entries:', error);
    throw error;
  }
}

