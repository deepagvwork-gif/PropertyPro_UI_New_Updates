import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar, RefreshCw, CheckSquare, Square } from 'lucide-react';
import { usePeriod } from '../../context/PeriodContext';
import { getAvailableFinancialYears, getPeriodsForFY, formatPeriod } from '../../utils/accumulatedRentCalculations';

interface PeriodSelectorProps {
  /** Whether to show range selection option (for Reports page) */
  showRangeOption?: boolean;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Period Selector Component
 * 
 * Provides UI for selecting:
 * - Single period (FY + Month dropdown)
 * - Period range (From/To with checkbox toggle)
 * 
 * Integrates with PeriodContext for global state management.
 */
export const PeriodSelector: React.FC<PeriodSelectorProps> = ({
  showRangeOption = false,
  className = ''
}) => {
  const {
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
    lastUpdated,
    refresh
  } = usePeriod();
  
  const [availableFYs] = useState(getAvailableFinancialYears());
  const [availablePeriods, setAvailablePeriods] = useState(getPeriodsForFY(selectedPeriod.financialYear));
  
  // Range mode state
  const [fromFY, setFromFY] = useState(selectedPeriod.financialYear);
  const [toFY, setToFY] = useState(selectedPeriod.financialYear);
  const [fromYear, setFromYear] = useState(selectedPeriod.year);
  const [fromMonth, setFromMonth] = useState(selectedPeriod.month);
  const [toYear, setToYear] = useState(selectedPeriod.year);
  const [toMonth, setToMonth] = useState(selectedPeriod.month);
  
  // Update available periods when FY changes
  useEffect(() => {
    setAvailablePeriods(getPeriodsForFY(selectedPeriod.financialYear));
  }, [selectedPeriod.financialYear]);
  
  // Initialize range when entering range mode
  useEffect(() => {
    if (isRangeMode && !periodRange) {
      const from = selectedPeriod;
      const to = selectedPeriod;
      setFromFY(from.financialYear);
      setToFY(to.financialYear);
      setFromYear(from.year);
      setFromMonth(from.month);
      setToYear(to.year);
      setToMonth(to.month);
      setPeriodRange(from, to);
    }
  }, [isRangeMode, periodRange, selectedPeriod, setPeriodRange]);
  
  const handleFYChange = (fy: string) => {
    setFinancialYear(fy);
  };
  
  const handlePeriodChange = (periodLabel: string) => {
    const period = availablePeriods.find(p => p.label === periodLabel);
    if (period) {
      setPeriod(period.year, period.month);
    }
  };
  
  const handleRangeModeToggle = () => {
    setRangeMode(!isRangeMode);
  };
  
  const handleFromFYChange = (fy: string) => {
    setFromFY(fy);
    const periods = getPeriodsForFY(fy);
    if (periods.length > 0) {
      setFromYear(periods[0].year);
      setFromMonth(periods[0].month);
      updateRange(periods[0].year, periods[0].month, toYear, toMonth);
    }
  };
  
  const handleToFYChange = (fy: string) => {
    setToFY(fy);
    const periods = getPeriodsForFY(fy);
    if (periods.length > 0) {
      setToYear(periods[0].year);
      setToMonth(periods[0].month);
      updateRange(fromYear, fromMonth, periods[0].year, periods[0].month);
    }
  };
  
  const handleFromPeriodChange = (periodLabel: string) => {
    const periods = getPeriodsForFY(fromFY);
    const period = periods.find(p => p.label === periodLabel);
    if (period) {
      setFromYear(period.year);
      setFromMonth(period.month);
      updateRange(period.year, period.month, toYear, toMonth);
    }
  };
  
  const handleToPeriodChange = (periodLabel: string) => {
    const periods = getPeriodsForFY(toFY);
    const period = periods.find(p => p.label === periodLabel);
    if (period) {
      setToYear(period.year);
      setToMonth(period.month);
      updateRange(fromYear, fromMonth, period.year, period.month);
    }
  };
  
  const updateRange = (fYear: number, fMonth: number, tYear: number, tMonth: number) => {
    const from = {
      financialYear: fromFY,
      year: fYear,
      month: fMonth,
      label: formatPeriod(fYear, fMonth)
    };
    const to = {
      financialYear: toFY,
      year: tYear,
      month: tMonth,
      label: formatPeriod(tYear, tMonth)
    };
    setPeriodRange(from, to);
  };
  
  const isCurrentMonth = () => {
    const now = new Date();
    return selectedPeriod.year === now.getFullYear() && 
           selectedPeriod.month === now.getMonth();
  };
  
  const canGoNext = () => {
    const now = new Date();
    return !(selectedPeriod.year === now.getFullYear() && 
             selectedPeriod.month === now.getMonth());
  };
  
  const formatLastUpdated = () => {
    const now = new Date();
    const diffMs = now.getTime() - lastUpdated.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins === 1) return '1 min ago';
    if (diffMins < 60) return `${diffMins} mins ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours === 1) return '1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;
    
    return lastUpdated.toLocaleTimeString();
  };
  
  if (isRangeMode && showRangeOption) {
    // Range mode UI
    const fromPeriods = getPeriodsForFY(fromFY);
    const toPeriods = getPeriodsForFY(toFY);
    
    return (
      <div className={`bg-white rounded-lg shadow-sm border border-gray-200 p-4 ${className}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600" />
            <h3 className="text-sm font-medium text-gray-900">Period Range</h3>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleRangeModeToggle}
              className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
            >
              <CheckSquare className="w-4 h-4" />
              Range Mode
            </button>
            <button
              onClick={refresh}
              className="p-1.5 hover:bg-gray-100 rounded transition-colors"
              title="Refresh data"
            >
              <RefreshCw className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          {/* From Period */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-2">From Period</label>
            <div className="space-y-2">
              <input
                type="text"
                list="from-fy-list"
                value={fromFY}
                onChange={(e) => handleFromFYChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Type or select FY"
              />
              <datalist id="from-fy-list">
                {availableFYs.map(fy => (
                  <option key={fy} value={fy} />
                ))}
              </datalist>
              
              <select
                value={formatPeriod(fromYear, fromMonth)}
                onChange={(e) => handleFromPeriodChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                {fromPeriods.map(period => (
                  <option key={period.label} value={period.label}>
                    {period.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          
          {/* To Period */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-2">To Period</label>
            <div className="space-y-2">
              <input
                type="text"
                list="to-fy-list"
                value={toFY}
                onChange={(e) => handleToFYChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Type or select FY"
              />
              <datalist id="to-fy-list">
                {availableFYs.map(fy => (
                  <option key={fy} value={fy} />
                ))}
              </datalist>
              
              <select
                value={formatPeriod(toYear, toMonth)}
                onChange={(e) => handleToPeriodChange(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                {toPeriods.map(period => (
                  <option key={period.label} value={period.label}>
                    {period.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        
        <div className="mt-3 text-xs text-gray-500 flex items-center justify-between">
          <span>Last updated: {formatLastUpdated()}</span>
          {periodRange && (
            <span className="font-medium text-gray-700">
              {periodRange.from.label} to {periodRange.to.label}
            </span>
          )}
        </div>
      </div>
    );
  }
  
  // Single period mode UI
  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 p-4 ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-indigo-600" />
          <h3 className="text-sm font-medium text-gray-900">Selected Period</h3>
        </div>
        <div className="flex items-center gap-3">
          {showRangeOption && (
            <button
              onClick={handleRangeModeToggle}
              className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-700 font-medium"
            >
              <Square className="w-4 h-4" />
              Range Mode
            </button>
          )}
          <button
            onClick={refresh}
            className="p-1.5 hover:bg-gray-100 rounded transition-colors"
            title="Refresh data"
          >
            <RefreshCw className="w-4 h-4 text-gray-600" />
          </button>
        </div>
      </div>
      
      <div className="space-y-3">
        {/* Financial Year Selector */}
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Financial Year</label>
          <select
            value={selectedPeriod.financialYear}
            onChange={(e) => handleFYChange(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            {availableFYs.map(fy => (
              <option key={fy} value={fy}>{fy}</option>
            ))}
          </select>
        </div>
        
        {/* Period Navigation */}
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Period</label>
          <div className="flex items-center gap-2">
            <button
              onClick={goToPreviousPeriod}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="Previous period"
            >
              <ChevronLeft className="w-4 h-4 text-gray-600" />
            </button>
            
            <select
              value={selectedPeriod.label}
              onChange={(e) => handlePeriodChange(e.target.value)}
              className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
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
              className={`p-2 rounded-lg transition-colors ${
                canGoNext() 
                  ? 'hover:bg-gray-100' 
                  : 'opacity-50 cursor-not-allowed'
              }`}
              title="Next period"
            >
              <ChevronRight className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        </div>
        
        {/* Quick Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <button
            onClick={resetToCurrentMonth}
            disabled={isCurrentMonth()}
            className={`text-xs font-medium transition-colors ${
              isCurrentMonth()
                ? 'text-gray-400 cursor-not-allowed'
                : 'text-indigo-600 hover:text-indigo-700'
            }`}
          >
            Current Month
          </button>
          <span className="text-xs text-gray-500">
            Last updated: {formatLastUpdated()}
          </span>
        </div>
      </div>
    </div>
  );
};

