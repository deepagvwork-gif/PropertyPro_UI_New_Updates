import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  LogOut, 
  HelpCircle, 
  Download,
  IndianRupee, 
  FileText,
  Calendar,
  Building,
  TrendingUp,
  Eye,
  Filter,
  Mail,
  ExternalLink,
  X
} from 'lucide-react';
import { Button } from '../webapp-ui/Button';
import { NotificationBell } from '../ui/NotificationBell';
import { Logo } from '../ui/Logo';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { usePeriod } from '../../context/PeriodContext';
import { usePropertiesRentLedger } from '../../hooks/usePropertiesRentLedger';
import { CompactPeriodSelector } from '../common/CompactPeriodSelector';
import { getUserProfile } from '../../utils/settingsUtils';
import { formatDateDDMMYYYY } from '../../utils/timezoneUtils';

interface Property {
  id: string;
  name: string;
  address: string;
  monthlyRent: number;
  tenantName: string;
  status: string;
}

interface Payment {
  id: string;
  propertyName: string;
  tenantName: string;
  amount: number;
  date: string;
  method: string;
  reference: string;
  period: string;
}

interface MonthlyBreakdown {
  period: string;
  rentDue: number;
  rentPaid: number;
  balance: number;
  status: string;
}

export const Reports: React.FC = () => {
  const [properties, setProperties] = useState<Property[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [monthlyBreakdown, setMonthlyBreakdown] = useState<MonthlyBreakdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<'rent-summary' | 'monthly-breakdown' | 'payment-history'>('rent-summary');
  const [selectedProperty, setSelectedProperty] = useState<string>('all');
  const [showHelp, setShowHelp] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  
  const { user, logout } = useAuth();
  const { selectedPeriod } = usePeriod();
  
  // Convert selectedPeriod to Date for the hook
  const selectedPeriodDate = useMemo(
    () => new Date(selectedPeriod.year, selectedPeriod.month, 1),
    [selectedPeriod.year, selectedPeriod.month]
  );
  
  const { propertiesStatus: ledgerStatuses, loading: ledgerLoading } = usePropertiesRentLedger(
    user?.id,
    selectedPeriodDate
  );

  const handleLogout = async () => {
    await logout();
  };

  // Fetch user profile
  useEffect(() => {
    const fetchUserProfile = async () => {
      if (user?.id) {
        try {
          const profile = await getUserProfile(user.id);
          setUserProfile(profile);
        } catch (error) {
          console.warn('Error fetching user profile:', error);
        }
      }
    };
    fetchUserProfile();
  }, [user?.id]);

  // Close help dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showHelp && !target.closest('.help-dropdown')) {
        setShowHelp(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showHelp]);

  // Fetch properties
  useEffect(() => {
    const fetchProperties = async () => {
      if (!user?.id) return;

      try {
        const { data: propertiesData, error } = await supabase
          .from('properties')
          .select(`
            id,
            name,
            address,
            status,
            leases!inner (
              id,
              monthly_rent,
              is_active,
              tenants (
                name
              )
            )
          `)
          .eq('owner_id', user.id)
          .eq('leases.is_active', true);

        if (error) throw error;

        const formattedProperties: Property[] = propertiesData.map((prop: any) => ({
          id: prop.id,
          name: prop.name,
          address: prop.address,
          status: prop.status,
          monthlyRent: prop.leases?.[0]?.monthly_rent || 0,
          tenantName: prop.leases?.[0]?.tenants?.name || 'N/A'
        }));

        setProperties(formattedProperties);
      } catch (error) {
        console.error('Error fetching properties:', error);
      }
    };

    fetchProperties();
  }, [user?.id]);

  // Fetch payments and monthly breakdown
  useEffect(() => {
    const fetchData = async () => {
      if (!user?.id) return;
      setLoading(true);

      try {
        // Fetch payments
        const { data: paymentsData, error: paymentsError } = await supabase
          .from('payments')
          .select(`
            id,
            payment_amount,
            payment_date,
            payment_method,
            reference_number,
            payment_period,
            leases (
              properties (
                name
              ),
              tenants (
                name
              )
            )
          `)
          .eq('owner_id', user.id)
          .order('payment_date', { ascending: false });

        if (paymentsError) throw paymentsError;

        const formattedPayments: Payment[] = paymentsData.map((p: any) => ({
          id: p.id,
          propertyName: p.leases?.properties?.name || 'N/A',
          tenantName: p.leases?.tenants?.name || 'N/A',
          amount: p.payment_amount,
          date: p.payment_date,
          method: p.payment_method || 'N/A',
          reference: p.reference_number || 'N/A',
          period: p.payment_period ? formatDateDDMMYYYY(new Date(p.payment_period)) : 'N/A'
        }));

        setPayments(formattedPayments);

        // Fetch rent ledger for monthly breakdown
        const { data: ledgerData, error: ledgerError } = await supabase
          .from('rent_ledger')
          .select('*')
          .eq('owner_id', user.id)
          .order('period_start', { ascending: false });

        if (ledgerError) throw ledgerError;

        const formattedBreakdown: MonthlyBreakdown[] = ledgerData.map((entry: any) => {
          const periodDate = new Date(entry.period_start);
          const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          const periodStr = `${monthNames[periodDate.getMonth()]} ${periodDate.getFullYear()}`;
          
          const rentDue = Number(entry.rent_due);
          const rentPaid = Number(entry.rent_paid);
          const balance = Number(entry.balance);
          
          let status = 'paid';
          if (balance > 0) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const periodEnd = new Date(entry.period_end);
            periodEnd.setHours(0, 0, 0, 0);
            const gracePeriodDays = 5;
            const overdueDate = new Date(periodEnd);
            overdueDate.setDate(overdueDate.getDate() + gracePeriodDays);
            
            status = today > overdueDate ? 'overdue' : 'pending';
          }
          
          return {
            period: periodStr,
            rentDue,
            rentPaid,
            balance,
            status
          };
        });

        setMonthlyBreakdown(formattedBreakdown);
      } catch (error) {
        console.error('Error fetching report data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user?.id, selectedPeriod]);

  // Calculate summary totals from ledger
  const summary = useMemo(() => {
    const ledgerStatusMap = new Map(ledgerStatuses.map(ls => [ls.propertyId, ls]));
    
    let totalDue = 0;
    let totalPaid = 0;
    let totalPending = 0;
    let totalOverdue = 0;
    
    properties.forEach(prop => {
      const ledgerStatus = ledgerStatusMap.get(prop.id);
      if (ledgerStatus) {
        totalDue += ledgerStatus.totalDue;
        totalPaid += ledgerStatus.totalPaid;
        totalPending += ledgerStatus.pendingAmount;
        totalOverdue += ledgerStatus.overdueAmount;
      }
    });
    
    return {
      totalDue,
      totalPaid,
      totalPending,
      totalOverdue,
      totalBalance: totalDue - totalPaid
    };
  }, [properties, ledgerStatuses]);

  // Filter data based on selected property
  const filteredPayments = useMemo(() => {
    if (selectedProperty === 'all') return payments;
    return payments.filter(p => {
      const property = properties.find(prop => prop.name === p.propertyName);
      return property?.id === selectedProperty;
    });
  }, [payments, selectedProperty, properties]);

  const filteredBreakdown = useMemo(() => {
    if (selectedProperty === 'all') {
      // Group by period and sum
      const periodMap = new Map<string, MonthlyBreakdown>();
      monthlyBreakdown.forEach(entry => {
        if (periodMap.has(entry.period)) {
          const existing = periodMap.get(entry.period)!;
          existing.rentDue += entry.rentDue;
          existing.rentPaid += entry.rentPaid;
          existing.balance += entry.balance;
          // Status priority: overdue > pending > paid
          if (entry.status === 'overdue' || existing.status === 'overdue') {
            existing.status = 'overdue';
          } else if (entry.status === 'pending' || existing.status === 'pending') {
            existing.status = 'pending';
          }
        } else {
          periodMap.set(entry.period, { ...entry });
        }
      });
      return Array.from(periodMap.values()).sort((a, b) => b.period.localeCompare(a.period));
    }
    
    // Filter by property - would need property_id in ledger data
    return monthlyBreakdown;
  }, [monthlyBreakdown, selectedProperty]);

  // Export functions
  const exportToCSV = (reportType: typeof selectedReport) => {
    let csvContent = '';
    let filename = '';

    if (reportType === 'rent-summary') {
      csvContent = 'Property,Address,Monthly Rent,Tenant,Status\n';
      properties.forEach(prop => {
        csvContent += `"${prop.name}","${prop.address}",${prop.monthlyRent},"${prop.tenantName}","${prop.status}"\n`;
      });
      csvContent += `\nTotal Rent Due,${summary.totalDue}\n`;
      csvContent += `Total Rent Paid,${summary.totalPaid}\n`;
      csvContent += `Total Pending,${summary.totalPending}\n`;
      csvContent += `Total Overdue,${summary.totalOverdue}\n`;
      csvContent += `Total Balance,${summary.totalBalance}\n`;
      filename = `rent-summary-${new Date().toISOString().split('T')[0]}.csv`;
    } else if (reportType === 'monthly-breakdown') {
      csvContent = 'Period,Rent Due,Rent Paid,Balance,Status\n';
      filteredBreakdown.forEach(entry => {
        csvContent += `"${entry.period}",${entry.rentDue},${entry.rentPaid},${entry.balance},"${entry.status}"\n`;
      });
      filename = `monthly-breakdown-${new Date().toISOString().split('T')[0]}.csv`;
    } else if (reportType === 'payment-history') {
      csvContent = 'Date,Property,Tenant,Amount,Method,Reference,Period\n';
      filteredPayments.forEach(payment => {
        csvContent += `"${formatDateDDMMYYYY(new Date(payment.date))}","${payment.propertyName}","${payment.tenantName}",${payment.amount},"${payment.method}","${payment.reference}","${payment.period}"\n`;
      });
      filename = `payment-history-${new Date().toISOString().split('T')[0]}.csv`;
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  };

  const exportToPDF = (reportType: typeof selectedReport) => {
    // For now, alert user that PDF export will be implemented
    alert('PDF export coming soon! For now, use CSV export.');
  };

  return (
    <div className="min-h-screen relative overflow-hidden floating-orbs">
      {/* Header */}
      <header className="glass-card border-b border-white border-opacity-20 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-4">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-8">
                <Link to="/dashboard" className="flex items-center gap-3">
                  <div className="w-8 h-8 glass rounded-lg flex items-center justify-center glow">
                    <Logo size="sm" className="text-green-800" />
                  </div>
                  <h1 className="text-xl font-bold text-glass">PropertyPro</h1>
                </Link>
                
                <nav className="hidden md:flex items-center gap-6">
                  {[
                    { name: 'Dashboard', path: '/dashboard' },
                    { name: 'Properties', path: '/properties' },
                    { name: 'Payments', path: '/payments' },
                    { name: 'Documents', path: '/documents' },
                    { name: 'Reports', path: '/reports' },
                    { name: 'Gallery', path: '/gallery' },
                    { name: 'Settings', path: '/settings' }
                  ].map((item) => (
                    <Link
                      key={item.name}
                      to={item.path}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                        item.path === '/reports'
                          ? 'glass text-glass'
                          : 'text-glass-muted hover:text-glass hover:bg-white hover:bg-opacity-10'
                      }`}
                    >
                      {item.name}
                    </Link>
                  ))}
                </nav>
              </div>

              <div className="flex items-center gap-4">
                <NotificationBell />
                <div className="flex items-center gap-2">
                  <span className="text-glass hidden sm:block whitespace-nowrap">{userProfile?.name || user?.name}</span>
                  <div className="flex items-center gap-2">
                    <div className="relative help-dropdown">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="p-2"
                        onClick={() => setShowHelp(!showHelp)}
                      >
                        <HelpCircle size={16} />
                      </Button>
                      
                      {showHelp && (
                        <div className="absolute right-0 top-12 w-64 glass-card rounded-xl p-4 z-50 shadow-lg">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="font-semibold text-glass">Help & Support</h3>
                            <button
                              onClick={() => setShowHelp(false)}
                              className="p-1 hover:bg-white hover:bg-opacity-20 rounded transition-colors"
                            >
                              <X size={16} className="text-glass-muted" />
                            </button>
                          </div>
                          <div className="space-y-1">
                            <button 
                              onClick={() => {
                                setShowHelp(false);
                                alert('User Guide coming soon!');
                              }}
                              className="w-full text-left p-3 glass rounded-lg hover:bg-white hover:bg-opacity-10 transition-colors flex items-center gap-3"
                            >
                              <div className="flex items-center gap-2">
                                <FileText size={16} className="text-glass-muted" />
                                <span className="text-sm font-medium text-glass">User Guide</span>
                              </div>
                            </button>
                            <button 
                              onClick={() => {
                                setShowHelp(false);
                                alert('Contact Support: support@propertypro.com');
                              }}
                              className="w-full text-left p-3 glass rounded-lg hover:bg-white hover:bg-opacity-10 transition-colors flex items-center gap-3"
                            >
                              <div className="flex items-center gap-2">
                                <Mail size={16} className="text-glass-muted" />
                                <span className="text-sm font-medium text-glass">Contact Support</span>
                              </div>
                            </button>
                            <button 
                              onClick={() => {
                                setShowHelp(false);
                                alert('FAQ coming soon!');
                              }}
                              className="w-full text-left p-3 glass rounded-lg hover:bg-white hover:bg-opacity-10 transition-colors flex items-center gap-3"
                            >
                              <div className="flex items-center gap-2">
                                <HelpCircle size={16} className="text-glass-muted" />
                                <span className="text-sm font-medium text-glass">FAQ</span>
                              </div>
                            </button>
                            <button 
                              onClick={() => {
                                setShowHelp(false);
                                alert('Video Tutorials coming soon!');
                              }}
                              className="w-full text-left p-3 glass rounded-lg hover:bg-white hover:bg-opacity-10 transition-colors flex items-center gap-3"
                            >
                              <div className="flex items-center gap-2">
                                <ExternalLink size={16} className="text-glass-muted" />
                                <span className="text-sm font-medium text-glass">Video Tutorials</span>
                              </div>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleLogout}
                      className="p-2"
                    >
                      <LogOut size={16} />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Second Row: Compact Period Selector */}
          <div className="border-t border-white border-opacity-10 py-3">
            <CompactPeriodSelector />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-glass mb-2">Reports</h1>
            <p className="text-glass-muted">Generate and download comprehensive rental reports</p>
          </div>
        </div>

        {/* Report Type Selector */}
        <div className="glass-card rounded-xl p-6 mb-8">
          <h2 className="text-lg font-semibold text-glass mb-4">Select Report Type</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              onClick={() => setSelectedReport('rent-summary')}
              className={`p-4 rounded-lg border-2 transition-all ${
                selectedReport === 'rent-summary'
                  ? 'border-green-800 bg-green-50 bg-opacity-20'
                  : 'border-white border-opacity-20 hover:border-opacity-40'
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
                  <IndianRupee size={20} className="text-green-800" />
                </div>
                <h3 className="font-semibold text-glass">Rent Summary</h3>
              </div>
              <p className="text-sm text-glass-muted text-left">
                Overview of all properties, rent status, and totals
              </p>
            </button>

            <button
              onClick={() => setSelectedReport('monthly-breakdown')}
              className={`p-4 rounded-lg border-2 transition-all ${
                selectedReport === 'monthly-breakdown'
                  ? 'border-green-800 bg-green-50 bg-opacity-20'
                  : 'border-white border-opacity-20 hover:border-opacity-40'
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
                  <Calendar size={20} className="text-green-800" />
                </div>
                <h3 className="font-semibold text-glass">Monthly Breakdown</h3>
              </div>
              <p className="text-sm text-glass-muted text-left">
                Month-by-month rent due, paid, and balance
              </p>
            </button>

            <button
              onClick={() => setSelectedReport('payment-history')}
              className={`p-4 rounded-lg border-2 transition-all ${
                selectedReport === 'payment-history'
                  ? 'border-green-800 bg-green-50 bg-opacity-20'
                  : 'border-white border-opacity-20 hover:border-opacity-40'
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
                  <FileText size={20} className="text-green-800" />
                </div>
                <h3 className="font-semibold text-glass">Payment History</h3>
              </div>
              <p className="text-sm text-glass-muted text-left">
                Detailed list of all payment transactions
              </p>
            </button>
          </div>
        </div>

        {/* Filter Section */}
        {(selectedReport === 'payment-history' || selectedReport === 'monthly-breakdown') && (
          <div className="glass-card rounded-xl p-6 mb-8">
            <div className="flex items-center gap-4">
              <Filter size={18} className="text-glass-muted" />
              <div className="flex-1">
                <label className="block text-sm font-medium text-glass mb-2">Filter by Property</label>
                <select
                  value={selectedProperty}
                  onChange={(e) => setSelectedProperty(e.target.value)}
                  className="w-full max-w-xs px-3 py-2 rounded-lg glass-input text-glass"
                >
                  <option value="all">All Properties</option>
                  {properties.map(prop => (
                    <option key={prop.id} value={prop.id}>{prop.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Report Preview and Actions */}
        <div className="glass-card rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-glass flex items-center gap-2">
              <Eye size={20} />
              Report Preview
            </h2>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => exportToCSV(selectedReport)}
                className="flex items-center gap-2"
              >
                <Download size={16} />
                Export CSV
              </Button>
              <Button
                onClick={() => exportToPDF(selectedReport)}
                className="flex items-center gap-2"
              >
                <Download size={16} />
                Export PDF
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-glass-muted">Loading report data...</div>
            </div>
          ) : (
            <>
              {/* Rent Summary Report */}
              {selectedReport === 'rent-summary' && (
                <div className="space-y-6">
                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                    <div className="glass rounded-lg p-4">
                      <p className="text-sm text-glass-muted mb-1">Total Rent Due</p>
                      <p className="text-2xl font-bold text-glass">₹{summary.totalDue.toLocaleString()}</p>
                    </div>
                    <div className="glass rounded-lg p-4">
                      <p className="text-sm text-glass-muted mb-1">Total Paid</p>
                      <p className="text-2xl font-bold text-green-600">₹{summary.totalPaid.toLocaleString()}</p>
                    </div>
                    <div className="glass rounded-lg p-4">
                      <p className="text-sm text-glass-muted mb-1">Pending</p>
                      <p className="text-2xl font-bold text-orange-600">₹{summary.totalPending.toLocaleString()}</p>
                    </div>
                    <div className="glass rounded-lg p-4">
                      <p className="text-sm text-glass-muted mb-1">Overdue</p>
                      <p className="text-2xl font-bold text-red-600">₹{summary.totalOverdue.toLocaleString()}</p>
                    </div>
                  </div>

                  {/* Properties Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-white border-opacity-20">
                          <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Property</th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Address</th>
                          <th className="text-right py-3 px-4 text-sm font-semibold text-glass">Monthly Rent</th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Tenant</th>
                          <th className="text-center py-3 px-4 text-sm font-semibold text-glass">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {properties.map((prop, idx) => (
                          <tr key={prop.id} className="border-b border-white border-opacity-10">
                            <td className="py-3 px-4 text-glass">{prop.name}</td>
                            <td className="py-3 px-4 text-glass-muted">{prop.address}</td>
                            <td className="py-3 px-4 text-glass text-right">₹{prop.monthlyRent.toLocaleString()}</td>
                            <td className="py-3 px-4 text-glass">{prop.tenantName}</td>
                            <td className="py-3 px-4 text-center">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                prop.status === 'occupied' 
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-gray-100 text-gray-700'
                              }`}>
                                {prop.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Monthly Breakdown Report */}
              {selectedReport === 'monthly-breakdown' && (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-white border-opacity-20">
                        <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Period</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold text-glass">Rent Due</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold text-glass">Rent Paid</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold text-glass">Balance</th>
                        <th className="text-center py-3 px-4 text-sm font-semibold text-glass">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBreakdown.map((entry, idx) => (
                        <tr key={idx} className="border-b border-white border-opacity-10">
                          <td className="py-3 px-4 text-glass">{entry.period}</td>
                          <td className="py-3 px-4 text-glass text-right">₹{entry.rentDue.toLocaleString()}</td>
                          <td className="py-3 px-4 text-green-600 text-right">₹{entry.rentPaid.toLocaleString()}</td>
                          <td className="py-3 px-4 text-red-600 text-right">₹{entry.balance.toLocaleString()}</td>
                          <td className="py-3 px-4 text-center">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              entry.status === 'paid' 
                                ? 'bg-green-100 text-green-700'
                                : entry.status === 'pending'
                                ? 'bg-orange-100 text-orange-600'
                                : 'bg-red-100 text-red-600'
                            }`}>
                              {entry.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Payment History Report */}
              {selectedReport === 'payment-history' && (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-white border-opacity-20">
                        <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Date</th>
                        <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Property</th>
                        <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Tenant</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold text-glass">Amount</th>
                        <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Method</th>
                        <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Reference</th>
                        <th className="text-left py-3 px-4 text-sm font-semibold text-glass">Period</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPayments.map((payment) => (
                        <tr key={payment.id} className="border-b border-white border-opacity-10">
                          <td className="py-3 px-4 text-glass">{formatDateDDMMYYYY(new Date(payment.date))}</td>
                          <td className="py-3 px-4 text-glass">{payment.propertyName}</td>
                          <td className="py-3 px-4 text-glass">{payment.tenantName}</td>
                          <td className="py-3 px-4 text-glass text-right">₹{payment.amount.toLocaleString()}</td>
                          <td className="py-3 px-4 text-glass-muted">{payment.method}</td>
                          <td className="py-3 px-4 text-glass-muted">{payment.reference}</td>
                          <td className="py-3 px-4 text-glass-muted">{payment.period}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredPayments.length === 0 && (
                    <div className="py-8 text-center text-glass-muted">
                      No payments found for the selected criteria
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};

