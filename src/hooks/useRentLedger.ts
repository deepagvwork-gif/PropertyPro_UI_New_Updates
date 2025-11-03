import { useState, useEffect } from 'react';
import { getRentStatusFromLedger } from '../utils/rentLedger';

export interface RentLedgerStatus {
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
}

/**
 * Hook to fetch rent status from the ledger for a property
 */
export function useRentLedger(propertyId: string | null, upToDate?: Date) {
  const [status, setStatus] = useState<RentLedgerStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!propertyId) {
      setStatus(null);
      setLoading(false);
      return;
    }

    let mounted = true;

    const fetchStatus = async () => {
      try {
        setLoading(true);
        const ledgerStatus = await getRentStatusFromLedger(propertyId, upToDate);
        
        if (mounted) {
          setStatus(ledgerStatus);
          setError(null);
        }
      } catch (err) {
        if (mounted) {
          setError(err as Error);
          setStatus(null);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchStatus();

    return () => {
      mounted = false;
    };
  }, [propertyId, upToDate]);

  return { status, loading, error };
}

