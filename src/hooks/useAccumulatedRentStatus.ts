import { useState, useEffect, useMemo, useCallback } from 'react';
import { usePeriod } from '../context/PeriodContext';
import { PaymentService, type Lease } from '../services/paymentService';
import { 
  calculateAccumulatedRentStatus, 
  calculateAccumulatedRentSummary,
  type EnhancedRentStatus,
  type AccumulatedRentSummary
} from '../utils/accumulatedRentCalculations';

interface Property {
  id: string;
  name: string;
  address: string;
  lease_id: string;
  monthly_rent: number;
  start_date: string;
  end_date?: string | null;
  is_active: boolean;
}

interface UseAccumulatedRentStatusResult {
  /** Enhanced rent status for individual properties */
  getPropertyStatus: (propertyId: string) => EnhancedRentStatus | null;
  /** Summary across all properties */
  summary: AccumulatedRentSummary | null;
  /** Loading state */
  loading: boolean;
  /** Error state */
  error: string | null;
  /** Refresh data */
  refresh: () => void;
}

/**
 * Hook to calculate accumulated rent status for properties
 * Integrates with PeriodContext for selected period
 */
export const useAccumulatedRentStatus = (
  properties: Property[],
  propertyIds: string[]
): UseAccumulatedRentStatusResult => {
  const { selectedPeriod, lastUpdated } = usePeriod();
  const [allLeases, setAllLeases] = useState<Lease[]>([]);
  const [allPayments, setAllPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusCache, setStatusCache] = useState<Map<string, EnhancedRentStatus>>(new Map());
  const [summary, setSummary] = useState<AccumulatedRentSummary | null>(null);

  // Memoize propertyIds string to prevent infinite loops
  const propertyIdsKey = useMemo(() => propertyIds.sort().join(','), [propertyIds]);

  // Fetch leases and payments
  useEffect(() => {
    const fetchData = async () => {
      if (propertyIds.length === 0) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // Fetch all leases (including historical) and payments
        const [leases, payments] = await Promise.all([
          PaymentService.getAllLeasesForProperties(propertyIds),
          PaymentService.getPaymentsForProperties(propertyIds)
        ]);

        setAllLeases(leases);
        setAllPayments(payments);
      } catch (err) {
        console.error('Error fetching rent data:', err);
        setError('Failed to load rent data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyIdsKey, lastUpdated]);

  // Memoize properties key to prevent infinite loops
  const propertiesKey = useMemo(() => 
    properties.map(p => p.id).sort().join(','), 
    [properties]
  );

  // Calculate statuses when data changes
  useEffect(() => {
    if (loading || allLeases.length === 0 || properties.length === 0) {
      setStatusCache(new Map());
      setSummary(null);
      return;
    }

    try {
      // Create selected period date
      const selectedDate = new Date(selectedPeriod.year, selectedPeriod.month, 15);
      const currentDate = new Date();

      // Calculate status for each property
      const newCache = new Map<string, EnhancedRentStatus>();
      const propertiesWithLeases = properties.map(prop => ({
        ...prop,
        property_id: prop.id
      }));

      for (const property of propertiesWithLeases) {
        const status = calculateAccumulatedRentStatus(
          property,
          allLeases,
          allPayments,
          selectedDate,
          currentDate
        );
        newCache.set(property.id, status);
      }

      setStatusCache(newCache);

      // Calculate summary
      const summaryData = calculateAccumulatedRentSummary(
        propertiesWithLeases,
        allLeases,
        allPayments,
        selectedDate,
        currentDate
      );
      setSummary(summaryData);
    } catch (err) {
      console.error('Error calculating rent status:', err);
      setError('Failed to calculate rent status');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertiesKey, allLeases, allPayments, selectedPeriod.year, selectedPeriod.month, loading]);

  const getPropertyStatus = useCallback((propertyId: string): EnhancedRentStatus | null => {
    return statusCache.get(propertyId) || null;
  }, [statusCache]);

  const refresh = useCallback(() => {
    // Trigger re-fetch by updating a dependency
    setLoading(true);
  }, []);

  return {
    getPropertyStatus,
    summary,
    loading,
    error,
    refresh
  };
};

