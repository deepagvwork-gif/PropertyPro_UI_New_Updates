import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getFinancialYear, getPeriodsForFY } from '../utils/accumulatedRentCalculations';

export interface PeriodSelection {
  /** Financial Year (e.g., "FY 2024-25") */
  financialYear: string;
  /** Selected year */
  year: number;
  /** Selected month (0-11) */
  month: number;
  /** Display label (e.g., "Jan 2024") */
  label: string;
}

export interface PeriodRange {
  /** Start period */
  from: PeriodSelection;
  /** End period */
  to: PeriodSelection;
}

export interface PeriodContextValue {
  /** Current selected period */
  selectedPeriod: PeriodSelection;
  /** Period range (for reports) */
  periodRange: PeriodRange | null;
  /** Whether range mode is enabled */
  isRangeMode: boolean;
  /** Set single period */
  setPeriod: (year: number, month: number) => void;
  /** Set period range */
  setPeriodRange: (from: PeriodSelection, to: PeriodSelection) => void;
  /** Toggle range mode */
  setRangeMode: (enabled: boolean) => void;
  /** Set financial year (updates to first period of that FY) */
  setFinancialYear: (fy: string) => void;
  /** Navigate to previous period */
  goToPreviousPeriod: () => void;
  /** Navigate to next period */
  goToNextPeriod: () => void;
  /** Reset to current month */
  resetToCurrentMonth: () => void;
  /** Loading state */
  isLoading: boolean;
  /** Set loading state */
  setLoading: (loading: boolean) => void;
  /** Last updated timestamp */
  lastUpdated: Date;
  /** Refresh data */
  refresh: () => void;
}

const PeriodContext = createContext<PeriodContextValue | undefined>(undefined);

interface PeriodProviderProps {
  children: ReactNode;
}

export const PeriodProvider: React.FC<PeriodProviderProps> = ({ children }) => {
  // Initialize with current month
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentFY = getFinancialYear(now);
  
  const getMonthLabel = (year: number, month: number): string => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${monthNames[month]} ${year}`;
  };
  
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodSelection>({
    financialYear: currentFY,
    year: currentYear,
    month: currentMonth,
    label: getMonthLabel(currentYear, currentMonth)
  });
  
  const [periodRange, setPeriodRangeState] = useState<PeriodRange | null>(null);
  const [isRangeMode, setIsRangeMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  
  const setPeriod = (year: number, month: number) => {
    const fy = getFinancialYear(new Date(year, month, 1));
    setSelectedPeriod({
      financialYear: fy,
      year,
      month,
      label: getMonthLabel(year, month)
    });
    setLastUpdated(new Date());
  };
  
  const setPeriodRange = (from: PeriodSelection, to: PeriodSelection) => {
    setPeriodRangeState({ from, to });
    setLastUpdated(new Date());
  };
  
  const setRangeMode = (enabled: boolean) => {
    setIsRangeMode(enabled);
    if (!enabled) {
      setPeriodRangeState(null);
    }
  };
  
  const setFinancialYear = (fy: string) => {
    const periods = getPeriodsForFY(fy);
    if (periods.length > 0) {
      const firstPeriod = periods[0];
      setSelectedPeriod({
        financialYear: fy,
        year: firstPeriod.year,
        month: firstPeriod.month,
        label: firstPeriod.label
      });
      setLastUpdated(new Date());
    }
  };
  
  const goToPreviousPeriod = () => {
    const newMonth = selectedPeriod.month === 0 ? 11 : selectedPeriod.month - 1;
    const newYear = selectedPeriod.month === 0 ? selectedPeriod.year - 1 : selectedPeriod.year;
    setPeriod(newYear, newMonth);
  };
  
  const goToNextPeriod = () => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    
    // Don't allow going beyond current month
    if (selectedPeriod.year === currentYear && selectedPeriod.month === currentMonth) {
      return;
    }
    
    const newMonth = selectedPeriod.month === 11 ? 0 : selectedPeriod.month + 1;
    const newYear = selectedPeriod.month === 11 ? selectedPeriod.year + 1 : selectedPeriod.year;
    
    // Ensure we don't go beyond current month
    const newDate = new Date(newYear, newMonth, 1);
    const currentDate = new Date(currentYear, currentMonth, 1);
    if (newDate <= currentDate) {
      setPeriod(newYear, newMonth);
    }
  };
  
  const resetToCurrentMonth = () => {
    const now = new Date();
    setPeriod(now.getFullYear(), now.getMonth());
  };
  
  const refresh = () => {
    setLastUpdated(new Date());
  };
  
  const setLoading = (loading: boolean) => {
    setIsLoading(loading);
  };
  
  const value: PeriodContextValue = {
    selectedPeriod,
    periodRange,
    isRangeMode,
    setPeriod,
    setPeriodRange,
    setRangeMode,
    setFinancialYear,
    goToPreviousPeriod,
    goToNextPeriod,
    resetToCurrentMonth,
    isLoading,
    setLoading,
    lastUpdated,
    refresh
  };
  
  return (
    <PeriodContext.Provider value={value}>
      {children}
    </PeriodContext.Provider>
  );
};

export const usePeriod = (): PeriodContextValue => {
  const context = useContext(PeriodContext);
  if (!context) {
    throw new Error('usePeriod must be used within a PeriodProvider');
  }
  return context;
};

