/**
 * Accumulated Rent Calculation Engine
 * 
 * This module provides enhanced rent calculation with period-based accumulation,
 * FIFO payment allocation, and historical reporting capabilities.
 * 
 * Key Features:
 * - Accumulates unpaid rent across multiple months
 * - Applies payments using FIFO (oldest debt first)
 * - Supports historical period selection
 * - Handles prorated rent for partial months
 * - Classifies amounts as pending vs overdue
 */

import { parseDateColumn } from './timezoneUtils';

export interface MonthlyBreakdown {
  /** Period identifier in YYYY-MM format */
  period: string;
  /** Year of the period */
  year: number;
  /** Month number (0-11) */
  month: number;
  /** Month name (e.g., "January") */
  monthName: string;
  /** Amount that was due for this month (prorated if applicable) */
  dueAmount: number;
  /** Amount paid for this month (after FIFO allocation) */
  paidAmount: number;
  /** Amount still unpaid for this month */
  unpaidAmount: number;
  /** Status of this month's rent */
  status: 'paid' | 'pending' | 'overdue';
  /** Days the property was occupied this month */
  daysOccupied: number;
  /** Date when rent was due (1st of next month) */
  dueDate: Date;
  /** Date when rent becomes overdue (6th of next month) */
  overdueDate: Date;
  /** Whether this is a partial month (prorated) */
  isPartialMonth: boolean;
}

export interface EnhancedRentStatus {
  /** Overall status based on accumulated amounts */
  status: 'paid' | 'pending' | 'overdue';
  /** Current selected month's unpaid amount */
  currentMonthAmount: number;
  /** Total accumulated unpaid amount up to selected period */
  accumulatedAmount: number;
  /** Portion of accumulated amount that is pending (within grace period) */
  pendingAmount: number;
  /** Portion of accumulated amount that is overdue */
  overdueAmount: number;
  /** Days occupied in the selected month */
  daysOccupied: number;
  /** Effective start date for the selected month */
  effectiveStartDate: Date;
  /** Due date for the selected month */
  dueDate: Date;
  /** Overdue date for the selected month */
  overdueDate: Date;
  /** Detailed breakdown of all months up to selected period */
  monthlyBreakdown: MonthlyBreakdown[];
  /** Total amount paid across all months */
  totalPaid: number;
  /** Total amount due across all months */
  totalDue: number;
}

export interface PropertyWithLease {
  id: string;
  lease_id: string;
  monthly_rent: number;
  start_date: string;
  end_date?: string | null;
  is_active: boolean;
  grace_period_days?: number;
}

export interface Payment {
  id: string;
  lease_id: string;
  payment_date: string;
  payment_amount: number;
  status: 'completed' | 'pending' | 'failed';
  payment_type?: string;
  payment_period?: string | null;
}

/**
 * Get all historical leases for a property within a date range
 */
export const getHistoricalLeasesForProperty = (
  propertyId: string,
  allLeases: Array<PropertyWithLease & { property_id: string }>,
  fromDate: Date,
  toDate: Date
): Array<PropertyWithLease & { property_id: string }> => {
  return allLeases.filter(lease => {
    if (lease.property_id !== propertyId) return false;
    
    // Use timezone-safe parsing to avoid day shifts in different timezones
    const leaseStart = parseDateColumn(lease.start_date);
    const leaseEnd = lease.end_date ? parseDateColumn(lease.end_date) : toDate;
    
    // Check if lease overlaps with the date range
    return leaseStart <= toDate && leaseEnd >= fromDate;
  });
};

/**
 * Get the active lease for a specific period
 */
export const getLeaseForPeriod = (
  propertyId: string,
  allLeases: Array<PropertyWithLease & { property_id: string }>,
  periodDate: Date
): (PropertyWithLease & { property_id: string }) | null => {
  const leases = allLeases.filter(lease => {
    if (lease.property_id !== propertyId) return false;
    
    // Use timezone-safe parsing to avoid day shifts in different timezones
    const leaseStart = parseDateColumn(lease.start_date);
    const leaseEnd = lease.end_date ? parseDateColumn(lease.end_date) : new Date(9999, 11, 31);
    
    // Check if period falls within lease dates
    return periodDate >= leaseStart && periodDate <= leaseEnd;
  });
  
  // Return the most recent lease if multiple overlap (shouldn't happen with proper data)
  return leases.sort((a, b) => 
    parseDateColumn(b.start_date).getTime() - parseDateColumn(a.start_date).getTime()
  )[0] || null;
};

/**
 * Calculate rent for a single month considering lease dates and prorating
 */
const calculateMonthlyRent = (
  lease: PropertyWithLease,
  periodYear: number,
  periodMonth: number
): { dueAmount: number; daysOccupied: number; isPartialMonth: boolean } => {
  const firstDayOfPeriod = new Date(periodYear, periodMonth, 1);
  const lastDayOfPeriod = new Date(periodYear, periodMonth + 1, 0);
  // Use timezone-safe parsing to avoid day shifts in different timezones
  const leaseStartDate = parseDateColumn(lease.start_date);
  const leaseEndDate = lease.end_date ? parseDateColumn(lease.end_date) : new Date(9999, 11, 31);
  
  // If lease doesn't overlap with this period, no rent due
  if (leaseEndDate < firstDayOfPeriod || leaseStartDate > lastDayOfPeriod) {
    return { dueAmount: 0, daysOccupied: 0, isPartialMonth: false };
  }
  
  // Calculate effective dates within the period
  const effectiveStart = leaseStartDate > firstDayOfPeriod ? leaseStartDate : firstDayOfPeriod;
  const effectiveEnd = leaseEndDate < lastDayOfPeriod ? leaseEndDate : lastDayOfPeriod;
  
  // Calculate days occupied
  const daysOccupied = Math.ceil((effectiveEnd.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const daysInMonth = lastDayOfPeriod.getDate();
  
  // Check if this is a full month or partial
  const isPartialMonth = daysOccupied < daysInMonth;
  
  // Calculate prorated rent
  const dailyRate = lease.monthly_rent / daysInMonth;
  const dueAmount = Math.round(dailyRate * daysOccupied);
  
  return { dueAmount, daysOccupied, isPartialMonth };
};

/**
 * Get all months between start and end dates (end date exclusive)
 * If you select Nov-25, it will return months up to Oct-25
 */
const getMonthsInRange = (startDate: Date, endDate: Date): Array<{ year: number; month: number }> => {
  const months: Array<{ year: number; month: number }> = [];
  const current = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
  const end = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
  
  while (current < end) {  // Changed from <= to < (exclude end month)
    months.push({
      year: current.getFullYear(),
      month: current.getMonth()
    });
    current.setMonth(current.getMonth() + 1);
  }
  
  return months;
};

/**
 * Apply payments to months using FIFO allocation
 */
const applyFIFOPayments = (
  monthlyBreakdowns: MonthlyBreakdown[],
  payments: Payment[],
  allLeases: Array<PropertyWithLease & { property_id: string }>
): MonthlyBreakdown[] => {
  // Get all relevant lease IDs for this property
  const leaseIds = new Set(allLeases.map(l => l.lease_id || (l as any).id));
  
  // Filter completed rent payments (exclude security deposits and maintenance)
  const relevantPayments = payments
    .filter(p => 
      leaseIds.has(p.lease_id) &&
      p.status === 'completed' &&
      p.payment_type !== 'Security Deposit' &&
      p.payment_type !== 'Maintenance'
    )
    .sort((a, b) => {
      // Sort by payment_period if both have it, otherwise by payment_date
      const aPeriod = a.payment_period ? new Date(a.payment_period).getTime() : new Date(a.payment_date).getTime();
      const bPeriod = b.payment_period ? new Date(b.payment_period).getTime() : new Date(b.payment_date).getTime();
      return aPeriod - bPeriod;
    });
  
  // Create a copy of breakdowns to modify
  const result = monthlyBreakdowns.map(m => ({ ...m }));
  
  // Apply each payment - if payment_period is specified, allocate to that month first
  for (const payment of relevantPayments) {
    let remainingPayment = payment.payment_amount;
    
    // If payment has a specific period, try to allocate to that month first
    if (payment.payment_period) {
      // Extract YYYY-MM from payment_period (which might be YYYY-MM-DD, YYYY-MM, or a Date object)
      // Convert to string first if it's a Date object, then extract YYYY-MM
      let paymentPeriod: string;
      if (payment.payment_period instanceof Date) {
        const year = payment.payment_period.getFullYear();
        const month = String(payment.payment_period.getMonth() + 1).padStart(2, '0');
        paymentPeriod = `${year}-${month}`;
      } else {
        const periodStr = String(payment.payment_period);
        paymentPeriod = periodStr.substring(0, 7); // Get YYYY-MM part
      }
      
      // Find the target month
      const targetMonthIndex = result.findIndex(m => m.period === paymentPeriod);
      if (targetMonthIndex !== -1 && result[targetMonthIndex].unpaidAmount > 0) {
        const targetMonth = result[targetMonthIndex];
        const amountToApply = Math.min(remainingPayment, targetMonth.unpaidAmount);
        targetMonth.paidAmount += amountToApply;
        targetMonth.unpaidAmount -= amountToApply;
        remainingPayment -= amountToApply;
        
        if (targetMonth.unpaidAmount === 0) {
          targetMonth.status = 'paid';
        }
        
        // If there's remaining payment, apply to subsequent months using FIFO
        if (remainingPayment > 0) {
          for (let i = targetMonthIndex + 1; i < result.length; i++) {
            if (remainingPayment <= 0) break;
            if (result[i].unpaidAmount <= 0) continue;
            
            const amountToApply = Math.min(remainingPayment, result[i].unpaidAmount);
            result[i].paidAmount += amountToApply;
            result[i].unpaidAmount -= amountToApply;
            remainingPayment -= amountToApply;
            
            if (result[i].unpaidAmount === 0) {
              result[i].status = 'paid';
            }
          }
        }
        continue; // Move to next payment
      }
    }
    
    // If no payment_period or target month not found, use pure FIFO
    for (const month of result) {
      if (remainingPayment <= 0) break;
      if (month.unpaidAmount <= 0) continue;
      
      const amountToApply = Math.min(remainingPayment, month.unpaidAmount);
      month.paidAmount += amountToApply;
      month.unpaidAmount -= amountToApply;
      remainingPayment -= amountToApply;
      
      // Update status
      if (month.unpaidAmount === 0) {
        month.status = 'paid';
      }
    }
  }
  
  return result;
};

/**
 * Calculate enhanced rent status with accumulation and FIFO allocation
 */
export const calculateAccumulatedRentStatus = (
  property: PropertyWithLease & { property_id: string },
  allLeases: Array<PropertyWithLease & { property_id: string }>,
  payments: Payment[],
  selectedPeriod: Date = new Date(),
  currentDate: Date = new Date()
): EnhancedRentStatus => {
  // Get all leases for this property up to selected period
  // Use timezone-safe parsing to avoid day shifts in different timezones
  const leaseStartDate = parseDateColumn(property.start_date);
  const historicalLeases = getHistoricalLeasesForProperty(
    property.property_id,
    allLeases,
    leaseStartDate,
    selectedPeriod
  );
  
  if (historicalLeases.length === 0) {
    // No lease data - return empty status
    return {
      status: 'paid',
      currentMonthAmount: 0,
      accumulatedAmount: 0,
      pendingAmount: 0,
      overdueAmount: 0,
      daysOccupied: 0,
      effectiveStartDate: selectedPeriod,
      dueDate: new Date(selectedPeriod.getFullYear(), selectedPeriod.getMonth() + 1, 1),
      overdueDate: new Date(selectedPeriod.getFullYear(), selectedPeriod.getMonth() + 1, 6),
      monthlyBreakdown: [],
      totalPaid: 0,
      totalDue: 0
    };
  }
  
  // Get the earliest lease start date
  const earliestLeaseStart = historicalLeases
    .map(l => parseDateColumn(l.start_date))
    .sort((a, b) => a.getTime() - b.getTime())[0];
  
  // Find the latest lease end date (or use selected period if no end date)
  const latestLeaseEnd = historicalLeases
    .map(l => l.end_date ? parseDateColumn(l.end_date) : new Date(9999, 11, 31))
    .sort((a, b) => b.getTime() - a.getTime())[0];
  
  // Cap the selected period at the latest lease end date
  // This prevents generating months beyond when the lease actually ended
  let effectiveEndPeriod = new Date(Math.min(selectedPeriod.getTime(), latestLeaseEnd.getTime()));
  
  // If we capped at lease end, we need to add 1 month to include the final month
  // because getMonthsInRange is exclusive of the end date
  if (effectiveEndPeriod.getTime() === latestLeaseEnd.getTime() && latestLeaseEnd.getTime() < selectedPeriod.getTime()) {
    effectiveEndPeriod = new Date(effectiveEndPeriod.getFullYear(), effectiveEndPeriod.getMonth() + 1, 1);
  }
  
  // Generate all months from earliest lease start to effective end period
  const months = getMonthsInRange(earliestLeaseStart, effectiveEndPeriod);
  
  // Calculate rent for each month
  const monthlyBreakdowns: MonthlyBreakdown[] = months.map(({ year, month }) => {
    // Find the lease active during this period
    const periodDate = new Date(year, month, 15); // Mid-month date for checking
    const activeLease = getLeaseForPeriod(property.property_id, allLeases, periodDate);
    
    if (!activeLease) {
      // No active lease for this period
      const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                          'July', 'August', 'September', 'October', 'November', 'December'];
      return {
        period: `${year}-${String(month + 1).padStart(2, '0')}`,
        year,
        month,
        monthName: monthNames[month],
        dueAmount: 0,
        paidAmount: 0,
        unpaidAmount: 0,
        status: 'paid' as const,
        daysOccupied: 0,
        dueDate: new Date(year, month + 1, 1),
        overdueDate: new Date(year, month + 1, 6),
        isPartialMonth: false
      };
    }
    
    const { dueAmount, daysOccupied, isPartialMonth } = calculateMonthlyRent(activeLease, year, month);
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                        'July', 'August', 'September', 'October', 'November', 'December'];
    
    // Initially, all due amount is unpaid (will be updated by FIFO allocation)
    const dueDate = new Date(year, month + 1, 1);
    const graceDays = activeLease.grace_period_days || 5;
    const overdueDate = new Date(year, month + 1, graceDays + 1);
    
    return {
      period: `${year}-${String(month + 1).padStart(2, '0')}`,
      year,
      month,
      monthName: monthNames[month],
      dueAmount,
      paidAmount: 0,
      unpaidAmount: dueAmount,
      status: 'overdue' as const, // Will be updated based on current date
      daysOccupied,
      dueDate,
      overdueDate,
      isPartialMonth
    };
  });
  
  // Apply FIFO payment allocation
  const breakdownsWithPayments = applyFIFOPayments(monthlyBreakdowns, payments, historicalLeases);
  
  // Update status based on current date
  const updatedBreakdowns = breakdownsWithPayments.map(breakdown => {
    if (breakdown.unpaidAmount === 0) {
      return { ...breakdown, status: 'paid' as const };
    }
    
    // Check if overdue based on current date
    if (currentDate >= breakdown.overdueDate) {
      return { ...breakdown, status: 'overdue' as const };
    } else if (currentDate >= breakdown.dueDate) {
      return { ...breakdown, status: 'pending' as const };
    } else {
      // Future month - not yet due
      return { ...breakdown, status: 'paid' as const, unpaidAmount: 0 };
    }
  });
  
  // Calculate totals
  const totalDue = updatedBreakdowns.reduce((sum, m) => sum + m.dueAmount, 0);
  const totalPaid = updatedBreakdowns.reduce((sum, m) => sum + m.paidAmount, 0);
  const accumulatedAmount = updatedBreakdowns.reduce((sum, m) => sum + m.unpaidAmount, 0);
  
  // Calculate pending and overdue amounts
  const pendingAmount = updatedBreakdowns
    .filter(m => m.status === 'pending')
    .reduce((sum, m) => sum + m.unpaidAmount, 0);
  
  const overdueAmount = updatedBreakdowns
    .filter(m => m.status === 'overdue')
    .reduce((sum, m) => sum + m.unpaidAmount, 0);
  
  // Get current month details
  const selectedYear = selectedPeriod.getFullYear();
  const selectedMonth = selectedPeriod.getMonth();
  const currentMonthBreakdown = updatedBreakdowns.find(
    m => m.year === selectedYear && m.month === selectedMonth
  );
  
  const currentMonthAmount = currentMonthBreakdown?.unpaidAmount || 0;
  const daysOccupied = currentMonthBreakdown?.daysOccupied || 0;
  const effectiveStartDate = currentMonthBreakdown?.dueDate || selectedPeriod;
  const dueDate = currentMonthBreakdown?.dueDate || new Date(selectedYear, selectedMonth + 1, 1);
  const overdueDate = currentMonthBreakdown?.overdueDate || new Date(selectedYear, selectedMonth + 1, 6);
  
  // Determine overall status
  let status: 'paid' | 'pending' | 'overdue' = 'paid';
  if (overdueAmount > 0) {
    status = 'overdue';
  } else if (pendingAmount > 0) {
    status = 'pending';
  }
  
  return {
    status,
    currentMonthAmount,
    accumulatedAmount,
    pendingAmount,
    overdueAmount,
    daysOccupied,
    effectiveStartDate,
    dueDate,
    overdueDate,
    monthlyBreakdown: updatedBreakdowns,
    totalPaid,
    totalDue
  };
};

/**
 * Calculate summary for multiple properties with accumulation
 */
export interface AccumulatedRentSummary {
  /** Total accumulated unpaid across all properties */
  totalAccumulated: number;
  /** Total pending amount across all properties */
  totalPending: number;
  /** Total overdue amount across all properties */
  totalOverdue: number;
  /** Current month's unpaid amount across all properties */
  currentMonthTotal: number;
  /** Total amount collected (all time) */
  totalCollected: number;
  /** Total amount due (all time) */
  totalDue: number;
  /** Number of properties */
  totalProperties: number;
  /** Number of properties with paid status */
  paidProperties: number;
  /** Number of properties with pending status */
  pendingProperties: number;
  /** Number of properties with overdue status */
  overdueProperties: number;
}

export const calculateAccumulatedRentSummary = (
  properties: Array<PropertyWithLease & { property_id: string }>,
  allLeases: Array<PropertyWithLease & { property_id: string }>,
  payments: Payment[],
  selectedPeriod: Date = new Date(),
  currentDate: Date = new Date()
): AccumulatedRentSummary => {
  const statuses = properties.map(property => 
    calculateAccumulatedRentStatus(property, allLeases, payments, selectedPeriod, currentDate)
  );
  
  const totalAccumulated = statuses.reduce((sum, s) => sum + s.accumulatedAmount, 0);
  const totalPending = statuses.reduce((sum, s) => sum + s.pendingAmount, 0);
  const totalOverdue = statuses.reduce((sum, s) => sum + s.overdueAmount, 0);
  const currentMonthTotal = statuses.reduce((sum, s) => sum + s.currentMonthAmount, 0);
  const totalCollected = statuses.reduce((sum, s) => sum + s.totalPaid, 0);
  const totalDue = statuses.reduce((sum, s) => sum + s.totalDue, 0);
  
  return {
    totalAccumulated,
    totalPending,
    totalOverdue,
    currentMonthTotal,
    totalCollected,
    totalDue,
    totalProperties: properties.length,
    paidProperties: statuses.filter(s => s.status === 'paid').length,
    pendingProperties: statuses.filter(s => s.status === 'pending').length,
    overdueProperties: statuses.filter(s => s.status === 'overdue').length
  };
};

/**
 * Format period as "MMM YYYY" (e.g., "Jan 2024")
 */
export const formatPeriod = (year: number, month: number): string => {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${monthNames[month]} ${year}`;
};

/**
 * Get financial year for a given date (Apr to Mar)
 */
export const getFinancialYear = (date: Date): string => {
  const year = date.getFullYear();
  const month = date.getMonth();
  
  // If month is Jan-Mar, FY started in previous year
  if (month < 3) {
    return `FY ${year - 1}-${String(year).slice(2)}`;
  }
  return `FY ${year}-${String(year + 1).slice(2)}`;
};

/**
 * Get all periods for a financial year
 */
export const getPeriodsForFY = (fyString: string): Array<{ year: number; month: number; label: string }> => {
  // Parse FY string (e.g., "FY 2024-25")
  const match = fyString.match(/FY (\d{4})-(\d{2})/);
  if (!match) return [];
  
  const startYear = parseInt(match[1]);
  const periods: Array<{ year: number; month: number; label: string }> = [];
  
  // Apr to Dec of start year
  for (let month = 3; month <= 11; month++) {
    periods.push({
      year: startYear,
      month,
      label: formatPeriod(startYear, month)
    });
  }
  
  // Jan to Mar of next year
  for (let month = 0; month <= 2; month++) {
    periods.push({
      year: startYear + 1,
      month,
      label: formatPeriod(startYear + 1, month)
    });
  }
  
  return periods;
};

/**
 * Get available financial years (last 6 years + current)
 */
export const getAvailableFinancialYears = (currentDate: Date = new Date()): string[] => {
  const currentFY = getFinancialYear(currentDate);
  const currentYear = parseInt(currentFY.split(' ')[1].split('-')[0]);
  
  const fys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const year = currentYear - i;
    fys.push(`FY ${year}-${String(year + 1).slice(2)}`);
  }
  
  return fys;
};

