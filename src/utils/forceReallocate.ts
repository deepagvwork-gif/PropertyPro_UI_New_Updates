import { reallocatePaymentsForLease } from './reallocatePayments';

/**
 * Force reallocation - clears the flag and runs immediately
 * This will execute on import
 */
(async () => {
  const LEASE_ID = '8c17b8df-7510-464e-a9a1-6ff42aa876d6';
  
  console.log('\n========== FORCING PAYMENT REALLOCATION ==========');
  console.log('Clearing localStorage flag...');
  
  // Clear the flag
  const fixedLeases = JSON.parse(localStorage.getItem('fixedPaymentLeases') || '[]');
  const filtered = fixedLeases.filter((id: string) => id !== LEASE_ID);
  localStorage.setItem('fixedPaymentLeases', JSON.stringify(filtered));
  
  console.log('Running reallocation for lease:', LEASE_ID);
  
  try {
    await reallocatePaymentsForLease(LEASE_ID);
    console.log('✅ Reallocation completed successfully!');
    console.log('Refreshing page in 2 seconds...');
    setTimeout(() => {
      window.location.reload();
    }, 2000);
  } catch (err) {
    console.error('❌ Reallocation failed:', err);
  }
})();

