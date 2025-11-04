import { supabase } from '../lib/supabase';
import { generateLedgerEntriesForLease, allocatePaymentToLedger } from './rentLedger';
import { parseDateColumn } from './timezoneUtils';

/**
 * Regenerate rent ledger for all leases and re-apply all payments
 * This should be run once to fix existing data after the payment allocation bug fix
 */
export async function regenerateAllLedgers(ownerId: string) {
  console.log('Starting ledger regeneration for owner:', ownerId);
  
  try {
    // Step 1: Fetch all leases for the owner
    const { data: leases, error: leasesError } = await supabase
      .from('leases')
      .select(`
        id,
        property_id,
        tenant_id,
        start_date,
        end_date,
        monthly_rent,
        properties!inner(owner_id)
      `)
      .eq('properties.owner_id', ownerId)
      .order('start_date', { ascending: true });

    if (leasesError) throw leasesError;

    console.log(`Found ${leases?.length || 0} leases`);

    // Step 2: Generate ledger entries for each lease
    for (const lease of leases || []) {
      console.log(`Generating ledger for lease ${lease.id}...`);
      
      await generateLedgerEntriesForLease(
        lease.id,
        lease.property_id,
        lease.tenant_id,
        ownerId,
        parseDateColumn(lease.start_date),
        lease.end_date ? parseDateColumn(lease.end_date) : null,
        lease.monthly_rent
      );
    }

    console.log('✅ Ledger entries generated');

    // Step 3: Fetch all payments for the owner (ordered by date)
    const { data: payments, error: paymentsError } = await supabase
      .from('payments')
      .select(`
        id,
        lease_id,
        payment_amount,
        payment_date,
        payment_period,
        leases!inner(properties!inner(owner_id))
      `)
      .eq('leases.properties.owner_id', ownerId)
      .eq('payment_type', 'Rent')
      .order('payment_date', { ascending: true })
      .order('created_at', { ascending: true });

    if (paymentsError) throw paymentsError;

    console.log(`Found ${payments?.length || 0} payments to allocate`);

    // Step 4: Re-apply all payments to the ledger
    for (const payment of payments || []) {
      console.log(`Allocating payment ${payment.id} (₹${payment.payment_amount})...`);
      
      const paymentPeriod = payment.payment_period 
        ? new Date(payment.payment_period)
        : undefined;

      await allocatePaymentToLedger(
        payment.id,
        payment.lease_id,
        payment.payment_amount,
        new Date(payment.payment_date),
        paymentPeriod
      );
    }

    console.log('✅ All payments allocated');
    console.log('🎉 Ledger regeneration complete!');
    
    return {
      success: true,
      leasesProcessed: leases?.length || 0,
      paymentsAllocated: payments?.length || 0
    };

  } catch (error) {
    console.error('❌ Error regenerating ledger:', error);
    throw error;
  }
}

