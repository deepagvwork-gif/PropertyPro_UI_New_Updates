import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { PeriodSelection } from '../context/PeriodContext';

export interface PropertyRentStatus {
  propertyId: string;
  totalDue: number;
  totalPaid: number;
  totalBalance: number;
  overdueAmount: number;
  pendingAmount: number;
  accumulatedAmount: number;
}

/**
 * Hook to fetch rent status from ledger for all user properties
 * Uses PeriodSelection directly to match Dashboard/PropertiesList context
 */
export function usePropertiesRentLedger(
  userId: string | undefined, 
  selectedPeriod: PeriodSelection
) {
  const [propertiesStatus, setPropertiesStatus] = useState<PropertyRentStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!userId) {
      setPropertiesStatus([]);
      setLoading(false);
      return;
    }

    let mounted = true;

    const fetchPropertiesStatus = async () => {
      try {
        setLoading(true);
        
        // Get today's date for overdue/pending determination
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        // For "rent in arrears", if selected period is Nov-25, show data up to (not including) Nov
        // So we filter by period_start < Nov 1, 2025
        const filterDate = new Date(selectedPeriod.year, selectedPeriod.month, 1);
        const filterYear = filterDate.getFullYear();
        const filterMonth = String(filterDate.getMonth() + 1).padStart(2, '0');
        const filterDay = String(filterDate.getDate()).padStart(2, '0');
        const filterDateStr = `${filterYear}-${filterMonth}-${filterDay}`;
        
        console.log('[usePropertiesRentLedger] Fetching for userId:', userId);
        console.log('[usePropertiesRentLedger] Filter date (period_start <):', filterDateStr);

        // First, get all properties for this owner
        const { data: ownerProperties, error: propsError } = await supabase
          .from('properties')
          .select('id')
          .eq('owner_id', userId);

        if (propsError) {
          console.error('[usePropertiesRentLedger] Error fetching properties:', propsError);
          throw propsError;
        }

        const propertyIds = ownerProperties?.map(p => p.id) || [];

        if (propertyIds.length === 0) {
          if (mounted) {
            setPropertiesStatus([]);
            setError(null);
            setLoading(false);
          }
          return;
        }

        // Then get all active lease IDs for these properties
        const { data: activeLeases, error: leasesError } = await supabase
          .from('leases')
          .select('id')
          .eq('is_active', true)
          .in('property_id', propertyIds);

        if (leasesError) {
          console.error('[usePropertiesRentLedger] Error fetching active leases:', leasesError);
          throw leasesError;
        }

        const activeLeaseIds = activeLeases?.map(l => l.id) || [];

        // If no active leases, return empty array
        if (activeLeaseIds.length === 0) {
          if (mounted) {
            setPropertiesStatus([]);
            setError(null);
            setLoading(false);
          }
          return;
        }

        // Query ledger entries for this owner up to the selected period
        // Only include entries from ACTIVE leases (is_active = true)
        const { data, error: queryError } = await supabase
          .from('rent_ledger')
          .select('*')
          .eq('owner_id', userId)
          .in('lease_id', activeLeaseIds)  // Only include active leases
          .lt('period_start', filterDateStr)  // period_start < selected date (rent in arrears)
          .order('property_id, period_start', { ascending: true });

        if (queryError) {
          console.error('[usePropertiesRentLedger] Query error:', queryError);
          throw queryError;
        }

        console.log('[usePropertiesRentLedger] Fetched', data?.length || 0, 'ledger entries');

        if (!data || data.length === 0) {
          if (mounted) {
            setPropertiesStatus([]);
            setError(null);
          }
          return;
        }

        // Group by property_id and aggregate
        const statusMap = new Map<string, PropertyRentStatus>();

        for (const entry of data) {
          const propertyId = entry.property_id;
          
          if (!statusMap.has(propertyId)) {
            statusMap.set(propertyId, {
              propertyId,
              totalDue: 0,
              totalPaid: 0,
              totalBalance: 0,
              overdueAmount: 0,
              pendingAmount: 0,
              accumulatedAmount: 0
            });
          }

          const status = statusMap.get(propertyId)!;
          
          const rentDue = Number(entry.rent_due);
          const rentPaid = Number(entry.rent_paid);
          const balance = Number(entry.balance);
          
          status.totalDue += rentDue;
          status.totalPaid += rentPaid;
          status.totalBalance += balance;
          status.accumulatedAmount += balance;  // Same as totalBalance
          
          // Determine if this entry is overdue or pending with 5-day grace period
          if (balance > 0) {
            const periodEnd = new Date(entry.period_end);
            periodEnd.setHours(0, 0, 0, 0);
            
            // Grace period: 5 days after period_end
            const overdueDate = new Date(periodEnd);
            overdueDate.setDate(overdueDate.getDate() + 5);
            
            // Overdue only if today > (period_end + 5 days)
            if (today > overdueDate) {
              status.overdueAmount += balance;
            } else {
              status.pendingAmount += balance;
            }
          }
        }

        const result = Array.from(statusMap.values());
        
        console.log('[usePropertiesRentLedger] Aggregated status for', result.length, 'properties:');
        result.forEach(s => {
          console.log(`  - ${s.propertyId}: Due=₹${s.totalDue}, Paid=₹${s.totalPaid}, Balance=₹${s.totalBalance}, Overdue=₹${s.overdueAmount}, Pending=₹${s.pendingAmount}`);
        });

        if (mounted) {
          setPropertiesStatus(result);
          setError(null);
        }
      } catch (err) {
        console.error('[usePropertiesRentLedger] Error:', err);
        if (mounted) {
          setError(err as Error);
          setPropertiesStatus([]);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchPropertiesStatus();

    return () => {
      mounted = false;
    };
  }, [userId, selectedPeriod.year, selectedPeriod.month]);

  return { propertiesStatus, loading, error };
}
