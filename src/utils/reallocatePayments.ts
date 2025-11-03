import { supabase } from '../lib/supabase';
import { allocatePaymentToLedger } from './rentLedger';

/**
 * Re-allocate all unallocated payments for a specific lease
 * Use this to fix payments that were inserted but not allocated to the ledger
 */
export async function reallocatePaymentsForLease(leaseId: string) {
  console.log('\n========== RE-ALLOCATING PAYMENTS FOR LEASE ==========');
  console.log('Lease ID:', leaseId);
  
  // 1. Get all payments for this lease
  const { data: payments, error: paymentError } = await supabase
    .from('payments')
    .select('*')
    .eq('lease_id', leaseId)
    .order('payment_date', { ascending: true });
  
  if (paymentError) {
    console.error('Error fetching payments:', paymentError);
    throw paymentError;
  }
  
  if (!payments || payments.length === 0) {
    console.log('No payments found for this lease');
    return;
  }
  
  console.log(`Found ${payments.length} payments`);
  
  // 2. Check which payments are already allocated
  const { data: ledgerEntries, error: ledgerError } = await supabase
    .from('rent_ledger')
    .select('payment_id')
    .eq('lease_id', leaseId)
    .not('payment_id', 'is', null);
  
  if (ledgerError) {
    console.error('Error fetching ledger entries:', ledgerError);
    throw ledgerError;
  }
  
  const allocatedPaymentIds = new Set(ledgerEntries?.map(e => e.payment_id) || []);
  console.log(`${allocatedPaymentIds.size} payments already allocated`);
  
  // 3. Find unallocated payments
  const unallocatedPayments = payments.filter(p => !allocatedPaymentIds.has(p.id));
  console.log(`${unallocatedPayments.length} payments need allocation`);
  
  if (unallocatedPayments.length === 0) {
    console.log('✅ All payments are already allocated');
    return;
  }
  
  // 4. Allocate each unallocated payment
  for (const payment of unallocatedPayments) {
    console.log(`\nAllocating payment ${payment.id}:`, {
      amount: payment.payment_amount,
      date: payment.payment_date,
      period: payment.payment_period
    });
    
    try {
      await allocatePaymentToLedger(
        payment.id,
        leaseId,
        Number(payment.payment_amount),
        new Date(payment.payment_date),
        payment.payment_period ? new Date(payment.payment_period) : undefined
      );
      console.log('✅ Allocated payment', payment.id);
    } catch (err) {
      console.error('❌ Failed to allocate payment', payment.id, err);
      throw err;
    }
  }
  
  console.log('\n✅ All unallocated payments have been allocated!');
  console.log('========================================\n');
}

// Export for use in browser console
(window as any).reallocatePaymentsForLease = reallocatePaymentsForLease;

