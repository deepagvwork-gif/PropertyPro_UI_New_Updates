import React, { useState, useEffect } from 'react';
import { Calendar, IndianRupee, Plus, Trash2, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '../webapp-ui/Button';

interface HistoricalPayment {
  period: string; // YYYY-MM format
  periodLabel: string; // Display label
  amount: number;
  isPaid: boolean;
}

interface HistoricalPaymentsWizardProps {
  leaseStartDate: string;
  leaseEndDate?: string | null;
  monthlyRent: number;
  onComplete: (payments: Array<{ period: string; amount: number }>) => void;
  onSkip: () => void;
}

export const HistoricalPaymentsWizard: React.FC<HistoricalPaymentsWizardProps> = ({
  leaseStartDate,
  leaseEndDate,
  monthlyRent,
  onComplete,
  onSkip
}) => {
  const [periods, setPeriods] = useState<HistoricalPayment[]>([]);
  const [selectedAll, setSelectedAll] = useState(false);

  // Helper function to calculate prorated rent - MATCHES rentLedger.ts logic
  const calculateProratedRent = (
    monthlyRent: number,
    periodStart: Date,
    periodEnd: Date,
    leaseStart: Date,
    leaseEnd: Date | null
  ): number => {
    // effectiveStart = later of period start or lease start
    const effectiveStart = new Date(Math.max(periodStart.getTime(), leaseStart.getTime()));
    // effectiveEnd = earlier of period end or lease end (or period end if no lease end)
    const effectiveEnd = leaseEnd 
      ? new Date(Math.min(periodEnd.getTime(), leaseEnd.getTime()))
      : periodEnd;

    if (effectiveStart > effectiveEnd) {
      return 0;
    }

    // If full month, return monthly rent
    const isFullMonth = 
      effectiveStart.getTime() === periodStart.getTime() &&
      effectiveEnd.getTime() === periodEnd.getTime();
    
    if (isFullMonth) {
      return monthlyRent;
    }

    // Calculate prorated amount
    // daysInMonth = total days in calendar month
    const daysInMonth = Math.floor((periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    // daysOccupied = (effectiveEnd - effectiveStart) + 1
    const daysOccupied = Math.floor((effectiveEnd.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    
    // proratedRent = (monthlyRent / daysInMonth) * daysOccupied
    const proratedRent = (monthlyRent / daysInMonth) * daysOccupied;
    
    return proratedRent;
  };

  useEffect(() => {
    if (!leaseStartDate || !monthlyRent) return;

    // Generate periods from lease start to current month (exclusive - rent in arrears)
    const startDate = new Date(leaseStartDate);
    const currentDate = new Date();
    const endDate = leaseEndDate ? new Date(leaseEndDate) : null;
    const generatedPeriods: HistoricalPayment[] = [];

    // Normalize dates to start of month for proper comparison
    const tempDate = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    const currentMonthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    
    // Determine the effective end date (earlier of lease end or current month)
    const effectiveEndDate = endDate && endDate < currentMonthStart ? endDate : currentMonthStart;

    // Ensure monthlyRent is a number (defensive typing)
    const rentAmount = Number(monthlyRent);

    while (tempDate < effectiveEndDate) {
      const year = tempDate.getFullYear();
      const month = tempDate.getMonth();
      const period = `${year}-${String(month + 1).padStart(2, '0')}`;
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const periodLabel = `${monthNames[month]} ${year}`;

      // Calculate period boundaries
      const periodStart = new Date(year, month, 1);
      const periodEnd = new Date(year, month + 1, 0); // Last day of month
      periodEnd.setHours(23, 59, 59, 999);
      
      // Calculate prorated rent for this period using same logic as rentLedger.ts
      const proratedAmount = calculateProratedRent(
        rentAmount,      // monthlyRent
        periodStart,     // periodStart
        periodEnd,       // periodEnd
        startDate,       // leaseStart
        endDate          // leaseEnd
      );

      generatedPeriods.push({
        period,
        periodLabel,
        amount: Math.round(proratedAmount * 100) / 100, // Round to 2 decimal places
        isPaid: false
      });

      tempDate.setMonth(tempDate.getMonth() + 1);
    }

    setPeriods(generatedPeriods);
  }, [leaseStartDate, leaseEndDate, monthlyRent]);

  const togglePeriod = (period: string) => {
    setPeriods(periods.map(p =>
      p.period === period ? { ...p, isPaid: !p.isPaid } : p
    ));
  };

  const toggleAll = () => {
    const newState = !selectedAll;
    setPeriods(periods.map(p => ({ ...p, isPaid: newState })));
    setSelectedAll(newState);
  };

  const updateAmount = (period: string, amount: number) => {
    setPeriods(periods.map(p =>
      p.period === period ? { ...p, amount } : p
    ));
  };

  const handleComplete = () => {
    const paidPayments = periods
      .filter(p => p.isPaid)
      .map(p => ({ period: p.period, amount: p.amount }));
    onComplete(paidPayments);
  };

  const totalPaid = periods.filter(p => p.isPaid).reduce((sum, p) => sum + Number(p.amount), 0);
  const paidCount = periods.filter(p => p.isPaid).length;

  return (
    <div className="space-y-6 flex flex-col h-full">
      {/* Header */}
      <div className="glass-card rounded-xl p-6 flex-shrink-0">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
            <Calendar className="w-5 h-5 text-green-800" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-glass mb-1">Mark Historical Payments</h3>
            <p className="text-sm text-glass-muted">
              Select the months for which rent has already been received. These will be recorded as 
              'migrated' payments for historical tracking.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 p-4 glass rounded-lg">
          <div>
            <p className="text-sm text-glass-muted">Total Periods</p>
            <p className="text-2xl font-bold text-glass">{periods.length}</p>
          </div>
          <div className="h-10 w-px bg-white bg-opacity-20" />
          <div>
            <p className="text-sm text-glass-muted">Marked as Paid</p>
            <p className="text-2xl font-bold text-green-700">{paidCount}</p>
          </div>
          <div className="h-10 w-px bg-white bg-opacity-20" />
          <div>
            <p className="text-sm text-glass-muted">Total Amount</p>
            <p className="text-2xl font-bold text-glass">₹{totalPaid.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Bulk Actions */}
      <div className="flex justify-between items-center flex-shrink-0">
        <button
          onClick={toggleAll}
          className="flex items-center gap-2 px-4 py-2 glass-card hover:bg-white hover:bg-opacity-10 rounded-lg transition-colors"
        >
          {selectedAll ? (
            <CheckCircle className="w-5 h-5 text-green-700" />
          ) : (
            <div className="w-5 h-5 border-2 border-glass-muted rounded" />
          )}
          <span className="text-sm font-medium text-glass">
            {selectedAll ? 'Unselect All' : 'Select All'}
          </span>
        </button>

        <div className="flex gap-2">
          <Button variant="ghost" onClick={onSkip} size="sm">
            Skip for Now
          </Button>
        </div>
      </div>

      {/* Periods List */}
      <div className="glass-card rounded-xl p-6 flex-1 min-h-0 flex flex-col">
        <div className="space-y-2 flex-1 overflow-y-auto pr-2" style={{ maxHeight: '500px' }}>
          {periods.map((period) => (
            <div
              key={period.period}
              className={`flex items-center gap-4 p-3 rounded-lg transition-colors ${
                period.isPaid
                  ? 'glass border-2 border-green-700'
                  : 'glass-card border border-white border-opacity-10'
              }`}
            >
              <button
                onClick={() => togglePeriod(period.period)}
                className="flex-shrink-0"
              >
                {period.isPaid ? (
                  <CheckCircle className="w-5 h-5 text-green-700" />
                ) : (
                  <div className="w-5 h-5 border-2 border-glass-muted rounded hover:border-green-700 transition-colors" />
                )}
              </button>

              <div className="flex-1 flex items-center gap-4">
                <div className="flex-1">
                  <p className="font-medium text-glass">{period.periodLabel}</p>
                  <p className="text-xs text-glass-muted">{period.period}</p>
                </div>

                <div className="flex items-center gap-2">
                  <IndianRupee className="w-4 h-4 text-glass-muted" />
                  <input
                    type="number"
                    value={period.amount}
                    onChange={(e) => updateAmount(period.period, parseFloat(e.target.value) || 0)}
                    className="w-32 px-3 py-1.5 text-sm glass-input text-glass rounded-lg focus:ring-2 focus:ring-green-800 transition-all"
                    disabled={!period.isPaid}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Info Box */}
      <div className="glass rounded-lg p-4 border-l-4 border-blue-500 flex-shrink-0">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div className="text-sm text-glass">
            <p className="font-medium mb-1">About Historical Payments</p>
            <p className="text-glass-muted">
              These payments will be recorded with the 'migrated' payment method and dated today.
              They will be allocated to their respective periods for accurate rent tracking.
              You can skip this step and add payments manually later if needed.
            </p>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between pt-4 flex-shrink-0">
        <Button variant="outline" onClick={onSkip}>
          Skip for Now
        </Button>
        <Button onClick={handleComplete} disabled={paidCount === 0}>
          Record {paidCount} Payment{paidCount !== 1 ? 's' : ''}
        </Button>
      </div>
    </div>
  );
};

