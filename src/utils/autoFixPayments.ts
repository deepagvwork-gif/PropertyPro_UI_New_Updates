import { reallocatePaymentsForLease } from './reallocatePayments';

/**
 * Auto-fix payments for specific properties that have unallocated payments
 * This runs automatically on app load
 */
export async function autoFixPaymentsIfNeeded() {
  // List of lease IDs that need payment reallocation
  const LEASES_TO_FIX = [
    '8c17b8df-7510-464e-a9a1-6ff42aa876d6', // Property: ff3791a2-f535-4264-a4bc-4c4b49baf4eb
  ];
  
  // Check if we've already run the fix (use localStorage to track)
  const fixedLeases = JSON.parse(localStorage.getItem('fixedPaymentLeases') || '[]');
  
  for (const leaseId of LEASES_TO_FIX) {
    if (fixedLeases.includes(leaseId)) {
      console.log(`[autoFixPayments] Lease ${leaseId} already fixed, skipping`);
      continue;
    }
    
    console.log(`[autoFixPayments] Attempting to fix payments for lease: ${leaseId}`);
    
    try {
      await reallocatePaymentsForLease(leaseId);
      
      // Mark as fixed
      fixedLeases.push(leaseId);
      localStorage.setItem('fixedPaymentLeases', JSON.stringify(fixedLeases));
      
      console.log(`[autoFixPayments] ✅ Successfully fixed lease ${leaseId}`);
    } catch (err) {
      console.error(`[autoFixPayments] ❌ Failed to fix lease ${leaseId}:`, err);
      // Don't mark as fixed so we can retry later
    }
  }
}

// Run automatically after a short delay to let the app initialize
setTimeout(() => {
  autoFixPaymentsIfNeeded().catch(err => {
    console.error('[autoFixPayments] Error during auto-fix:', err);
  });
}, 3000); // Wait 3 seconds after app loads

