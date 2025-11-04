import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { usePeriod } from '../../context/PeriodContext';
import { getAvailableFinancialYears, getPeriodsForFY } from '../../utils/accumulatedRentCalculations';

/**
 * Compact Period Selector - Inline horizontal layout
 * Fits in header navigation below logo
 */
export const CompactPeriodSelector: React.FC = () => {
  const {
    selectedPeriod,
    setPeriod,
    setFinancialYear,
    goToPreviousPeriod,
    goToNextPeriod,
    resetToCurrentMonth
  } = usePeriod();
  
  
  const [availableFYs] = useState(getAvailableFinancialYears());
  const allPeriodsForFY = useMemo(() => getPeriodsForFY(selectedPeriod.financialYear), [selectedPeriod.financialYear]);
  
  // Filter out future periods - only show periods up to current month
  const availablePeriods = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    
    return allPeriodsForFY.filter(period => {
      // If period year is before current year, include it
      if (period.year < currentYear) return true;
      // If period year is after current year, exclude it
      if (period.year > currentYear) return false;
      // If same year, only include if month is <= current month
      return period.month <= currentMonth;
    });
  }, [allPeriodsForFY]);
  
  const handleFYChange = (fy: string) => {
    setFinancialYear(fy);
  };
  
  const handlePeriodChange = (periodLabel: string) => {
    const period = availablePeriods.find(p => p.label === periodLabel);
    if (period) {
      setPeriod(period.year, period.month);
    }
  };
  
  const canGoNext = () => {
    const now = new Date();
    return !(selectedPeriod.year === now.getFullYear() && 
             selectedPeriod.month === now.getMonth());
  };
  
  return (
    <div className="flex items-center gap-3 px-4 py-2 glass-card rounded-lg">
      {/* Financial Year Dropdown */}
      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-glass whitespace-nowrap">Financial Year</label>
        <select
          value={selectedPeriod.financialYear}
          onChange={(e) => handleFYChange(e.target.value)}
          className="px-3 py-1.5 text-sm glass-input text-glass rounded-lg focus:ring-2 focus:ring-green-800 focus:border-transparent transition-all"
        >
          {availableFYs.map(fy => (
            <option key={fy} value={fy}>{fy}</option>
          ))}
        </select>
      </div>
      
      {/* Period Navigation */}
      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-glass whitespace-nowrap">Period</label>
        <div className="flex items-center gap-1">
          <button
            onClick={goToPreviousPeriod}
            className="p-1.5 glass hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
            title="Previous period"
          >
            <ChevronLeft className="w-4 h-4 text-glass" />
          </button>
          
          <select
            value={selectedPeriod.label}
            onChange={(e) => handlePeriodChange(e.target.value)}
            className="px-3 py-1.5 text-sm glass-input text-glass rounded-lg focus:ring-2 focus:ring-green-800 focus:border-transparent min-w-[120px] transition-all"
          >
            {availablePeriods.map(period => (
              <option key={period.label} value={period.label}>
                {period.label}
              </option>
            ))}
          </select>
          
          <button
            onClick={goToNextPeriod}
            disabled={!canGoNext()}
            className={`p-1.5 glass rounded-lg transition-colors ${
              canGoNext() 
                ? 'hover:bg-white hover:bg-opacity-20' 
                : 'opacity-40 cursor-not-allowed'
            }`}
            title="Next period"
          >
            <ChevronRight className="w-4 h-4 text-glass" />
          </button>
        </div>
      </div>
      
      {/* Current Month Button */}
      <button
        onClick={resetToCurrentMonth}
        className="flex items-center gap-2 px-3 py-1.5 glass hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
        title="Jump to current month"
      >
        <Calendar className="w-4 h-4 text-glass" />
        <span className="text-xs font-medium text-glass whitespace-nowrap">Current Month</span>
      </button>
    </div>
  );
};

