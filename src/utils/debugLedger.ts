import { supabase } from '../lib/supabase';

/**
 * Debug utility to check ledger and payment data for a property
 */
export async function debugPropertyLedger(propertyId: string) {
  console.log('\n========== DEBUG PROPERTY LEDGER ==========');
  console.log('Property ID:', propertyId);
  
  // 1. Get property and lease info
  const { data: property, error: propError } = await supabase
    .from('properties')
    .select(`
      id,
      name,
      leases (
        id,
        start_date,
        end_date,
        monthly_rent,
        is_active
      )
    `)
    .eq('id', propertyId)
    .single();
  
  if (propError) {
    console.error('Error fetching property:', propError);
    return;
  }
  
  console.log('\n1. PROPERTY INFO:');
  console.log('Name:', property.name);
  console.log('Lease ID:', (property.leases as any)?.[0]?.id);
  console.log('Start Date:', (property.leases as any)?.[0]?.start_date);
  console.log('End Date:', (property.leases as any)?.[0]?.end_date);
  console.log('Monthly Rent:', (property.leases as any)?.[0]?.monthly_rent);
  
  const leaseId = (property.leases as any)?.[0]?.id;
  
  // 2. Get all rent ledger entries
  const { data: ledgerEntries, error: ledgerError } = await supabase
    .from('rent_ledger')
    .select('*')
    .eq('property_id', propertyId)
    .order('period_start', { ascending: true });
  
  if (ledgerError) {
    console.error('Error fetching ledger:', ledgerError);
    return;
  }
  
  console.log('\n2. RENT LEDGER ENTRIES:', ledgerEntries?.length || 0);
  console.table(ledgerEntries?.map(e => ({
    period: e.period_start.substring(0, 7),
    rent_due: Number(e.rent_due).toFixed(2),
    rent_paid: Number(e.rent_paid).toFixed(2),
    balance: Number(e.balance).toFixed(2),
    payment_id: e.payment_id?.substring(0, 8) || 'none'
  })));
  
  // Calculate totals
  const totalDue = ledgerEntries?.reduce((sum, e) => sum + Number(e.rent_due), 0) || 0;
  const totalPaid = ledgerEntries?.reduce((sum, e) => sum + Number(e.rent_paid), 0) || 0;
  const totalBalance = ledgerEntries?.reduce((sum, e) => sum + Number(e.balance), 0) || 0;
  
  console.log('\nLEDGER TOTALS:');
  console.log('Total Due:', totalDue.toFixed(2));
  console.log('Total Paid:', totalPaid.toFixed(2));
  console.log('Total Balance:', totalBalance.toFixed(2));
  
  // 3. Get all payments
  const { data: payments, error: paymentError } = await supabase
    .from('payments')
    .select('*')
    .eq('lease_id', leaseId)
    .order('payment_date', { ascending: true });
  
  if (paymentError) {
    console.error('Error fetching payments:', paymentError);
    return;
  }
  
  console.log('\n3. PAYMENTS:', payments?.length || 0);
  console.table(payments?.map(p => ({
    date: p.payment_date.substring(0, 10),
    amount: Number(p.payment_amount).toFixed(2),
    period: p.payment_period?.substring(0, 7) || 'none',
    method: p.payment_method,
    status: p.status
  })));
  
  const totalPayments = payments?.reduce((sum, p) => sum + Number(p.payment_amount), 0) || 0;
  console.log('\nPAYMENT TOTAL:', totalPayments.toFixed(2));
  
  // 4. Check for discrepancies
  console.log('\n4. DISCREPANCY CHECK:');
  console.log('Total Paid (from ledger):', totalPaid.toFixed(2));
  console.log('Total Payments (from payments table):', totalPayments.toFixed(2));
  console.log('Difference:', (totalPayments - totalPaid).toFixed(2));
  
  if (Math.abs(totalPayments - totalPaid) > 0.01) {
    console.warn('⚠️ MISMATCH: Payments do not match ledger allocations!');
  } else {
    console.log('✅ Payments match ledger allocations');
  }
  
  console.log('\n========================================\n');
  
  return {
    property,
    ledgerEntries,
    payments,
    totals: {
      totalDue,
      totalPaid,
      totalBalance,
      totalPayments
    }
  };
}

// Export for use in browser console
(window as any).debugPropertyLedger = debugPropertyLedger;

