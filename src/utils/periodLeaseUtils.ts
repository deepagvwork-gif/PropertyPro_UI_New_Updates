import { PeriodSelection } from '../context/PeriodContext';
import { parseDateColumn } from './timezoneUtils';

/**
 * Calculate the period under consideration based on selected period
 * When Nov-25 is selected, period under consideration is Oct-25 (previous month)
 */
export function getPeriodUnderConsideration(selectedPeriod: PeriodSelection): { year: number; month: number } {
  const periodMonth = selectedPeriod.month === 0 ? 11 : selectedPeriod.month - 1;
  const periodYear = selectedPeriod.month === 0 ? selectedPeriod.year - 1 : selectedPeriod.year;
  
  return {
    year: periodYear,
    month: periodMonth
  };
}

/**
 * Check if a lease was active during a given period
 * A lease is active during a period if:
 * - lease.start_date <= last day of period AND
 * - (lease.end_date is null OR lease.end_date >= first day of period)
 */
export function isLeaseActiveInPeriod(
  lease: {
    start_date: string;
    end_date?: string | null;
  },
  periodYear: number,
  periodMonth: number
): boolean {
  const periodStart = new Date(periodYear, periodMonth, 1);
  const periodEnd = new Date(periodYear, periodMonth + 1, 0, 23, 59, 59);
  
  // Use timezone-safe parsing to avoid day shifts in different timezones
  const leaseStart = parseDateColumn(lease.start_date);
  const leaseEnd = lease.end_date ? parseDateColumn(lease.end_date) : new Date(2099, 11, 31);
  
  // Lease overlaps with period if:
  // lease start <= period end AND lease end >= period start
  return leaseStart <= periodEnd && leaseEnd >= periodStart;
}

/**
 * Get all leases active during a period, sorted by:
 * 1. Active leases first (is_active = true)
 * 2. Then inactive leases (is_active = false)
 * Within each group, sorted by start_date descending (newest first)
 */
export function getLeasesForPeriod<T extends {
  start_date: string;
  end_date?: string | null;
  is_active: boolean;
}>(
  leases: T[],
  periodYear: number,
  periodMonth: number
): T[] {
  const activeLeases = leases
    .filter(lease => isLeaseActiveInPeriod(lease, periodYear, periodMonth) && lease.is_active)
    .sort((a, b) => parseDateColumn(b.start_date).getTime() - parseDateColumn(a.start_date).getTime());
  
  const inactiveLeases = leases
    .filter(lease => isLeaseActiveInPeriod(lease, periodYear, periodMonth) && !lease.is_active)
    .sort((a, b) => parseDateColumn(b.start_date).getTime() - parseDateColumn(a.start_date).getTime());
  
  return [...activeLeases, ...inactiveLeases];
}

/**
 * Get the latest lease (by start_date) active during a period
 */
export function getLatestLeaseForPeriod<T extends {
  start_date: string;
  end_date?: string | null;
  is_active: boolean;
}>(
  leases: T[],
  periodYear: number,
  periodMonth: number
): T | null {
  const leasesForPeriod = getLeasesForPeriod(leases, periodYear, periodMonth);
  return leasesForPeriod.length > 0 ? leasesForPeriod[0] : null;
}

/**
 * Check if current period (system date) matches selected period
 */
export function isCurrentPeriod(selectedPeriod: PeriodSelection): boolean {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  
  return selectedPeriod.year === currentYear && selectedPeriod.month === currentMonth;
}

