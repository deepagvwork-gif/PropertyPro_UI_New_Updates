import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, History } from 'lucide-react';
import { usePeriod } from '../../context/PeriodContext';
import { useHistoricalLeases } from '../../context/HistoricalLeasesContext';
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
    refresh
  } = usePeriod();
  
  const { showHistoricalLeases, toggleHistoricalLeases } = useHistoricalLeases();
  
  const [availableFYs] = useState(getAvailableFinancialYears());
  const [availablePeriods, setAvailablePeriods] = useState(getPeriodsForFY(selectedPeriod.financialYear));
  
  // Update available periods when FY changes
  useEffect(() => {
    setAvailablePeriods(getPeriodsForFY(selectedPeriod.financialYear));
  }, [selectedPeriod.financialYear]);
  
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
      
      {/* Historical Leases Toggle with Slider */}
      <div className="flex items-center gap-2 px-3 py-1.5 glass-card rounded-lg">
        <History className="w-4 h-4 text-glass" />
        <span className="text-xs font-medium text-glass whitespace-nowrap">Historical</span>
        <button
          onClick={toggleHistoricalLeases}
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-green-800 focus:ring-offset-2 ${
            showHistoricalLeases ? 'bg-green-600' : 'bg-gray-400'
          }`}
          title={showHistoricalLeases ? "Hide historical leases" : "Show historical leases"}
          role="switch"
          aria-checked={showHistoricalLeases}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
              showHistoricalLeases ? 'translate-x-4' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
      
      {/* Refresh Button */}
      <button
        onClick={refresh}
        className="p-1.5 glass hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
        title="Refresh data"
      >
        <RefreshCw className="w-4 h-4 text-glass" />
      </button>
    </div>
  );
};

