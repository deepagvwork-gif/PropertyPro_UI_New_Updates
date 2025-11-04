import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
   
  LogOut, 
  HelpCircle, 
  User, 
  CreditCard, 
  IndianRupee, 
  Calendar, 
  FileText, 
  AlertTriangle,
  CheckCircle,
  Home,
  Mail,
  ExternalLink,
  X
} from 'lucide-react';
import { Button } from '../webapp-ui/Button';
import { Input } from '../webapp-ui/Input';
import { NotificationBell } from '../ui/NotificationBell';
import { Logo } from '../ui/Logo';
import { useAuth } from '../../hooks/useAuth';
import { CompactPeriodSelector } from '../common/CompactPeriodSelector';
import { getUserProfile } from '../../utils/settingsUtils';
import { supabase } from '../../lib/supabase';
import { formatDateDDMMYYYY, fromDateInput, getCurrentISTDateInput, parseDateColumn } from '../../utils/timezoneUtils';
import { sanitizeText } from '../../utils/security';
import { usePeriod } from '../../context/PeriodContext';

interface PaymentForm {
  propertyId: string;
  amount: number;
  date: string;
  method: 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'card' | 'migrated' | '';
  reference: string;
  notes: string;
  paymentType: 'Rent' | 'Maintenance' | 'Security Deposit' | 'Other';
  paymentTypeDetails: string;
  paymentPeriod: string; // Auto-allocated period for the payment (YYYY-MM format)
  overridePeriod: boolean; // Whether to allow manual period selection
}

interface Property {
  id: string;
  name: string;
  tenant: string;
  monthlyRent: number;
  leaseId: string;
}

export const RecordPayment: React.FC = () => {
  const [form, setForm] = useState<PaymentForm>({
    propertyId: '',
    amount: 0,
    date: getCurrentISTDateInput(), // Current date in IST for input
    method: '',
    reference: '',
    notes: '',
    paymentType: 'Rent',
    paymentTypeDetails: '',
    paymentPeriod: '', // Will be auto-calculated
    overridePeriod: false
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [showDuplicateWarning, setShowDuplicateWarning] = useState(false);
  const [success, setSuccess] = useState(false);
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [availablePeriods, setAvailablePeriods] = useState<Array<{ value: string; label: string }>>([]);
  const [showHelp, setShowHelp] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { refresh: refreshPeriodData } = usePeriod();

  // Calculate oldest unpaid period for a property
  const calculateOldestUnpaidPeriod = async (propertyId: string): Promise<string> => {
    try {
      const property = properties.find(p => p.id === propertyId);
      if (!property?.leaseId) {
        // Fallback to current month if no lease
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      }

      // Get lease details
      const { data: lease, error: leaseError } = await supabase
        .from('leases')
        .select('start_date, monthly_rent')
        .eq('id', property.leaseId)
        .single();

      if (leaseError || !lease) {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      }

      // Get all payments for this lease
      const { data: payments, error: paymentsError } = await supabase
        .from('payments')
        .select('payment_amount, payment_type')
        .eq('lease_id', property.leaseId)
        .eq('status', 'completed')
        .neq('payment_type', 'Security Deposit')
        .neq('payment_type', 'Maintenance');

      if (paymentsError) {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      }

      // Calculate total rent paid
      const totalPaid = (payments || []).reduce((sum, p) => sum + p.payment_amount, 0);
      const monthlyRent = lease.monthly_rent;
      const monthsPaid = Math.floor(totalPaid / monthlyRent);

      // Calculate the oldest unpaid month
      // Use timezone-safe parsing to avoid day shifts in different timezones
      const leaseStart = parseDateColumn(lease.start_date);
      const oldestUnpaidDate = new Date(leaseStart);
      oldestUnpaidDate.setMonth(oldestUnpaidDate.getMonth() + monthsPaid);

      // Don't go beyond current month
      const now = new Date();
      if (oldestUnpaidDate > now) {
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      }

      return `${oldestUnpaidDate.getFullYear()}-${String(oldestUnpaidDate.getMonth() + 1).padStart(2, '0')}`;
    } catch (error) {
      console.error('Error calculating oldest unpaid period:', error);
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }
  };

  // Fetch properties from Supabase
  useEffect(() => {
    if (!user?.id) {
      setPropertiesLoading(false);
      return;
    }

    const fetchProperties = async () => {
      try {
        setPropertiesLoading(true);
        
        const { data, error } = await supabase
          .from('properties')
          .select(`
            *,
            leases!inner(
              id,
              monthly_rent,
              is_active,
              tenants(
                name
              )
            )
          `)
          .eq('owner_id', user.id)
          .eq('active', 'Y')
          .eq('leases.is_active', true);

        if (error) {
          throw error;
        }

        const formattedProperties: Property[] = (data || []).map(prop => {
          // Since we're using inner join and filtering for active leases, 
          // all leases returned should be active
          const activeLease = prop.leases?.[0]; // Take the first (and should be only) lease
          const tenant = activeLease?.tenants;
          
          
          return {
            id: prop.id,
            name: prop.name || 'Unnamed Property',
            tenant: tenant?.name || 'Vacant',
            monthlyRent: activeLease?.monthly_rent || 0,
            leaseId: activeLease?.id || ''
          };
        });

        setProperties(formattedProperties);
      } catch (err: any) {
        console.error('Error fetching properties:', err);
        alert('Failed to load properties: ' + err.message);
      } finally {
        setPropertiesLoading(false);
      }
    };

    fetchProperties();
  }, [user?.id]);

  // Auto-calculate payment period when property or date changes
  useEffect(() => {
    const autoCalculatePeriod = async () => {
      if (!form.overridePeriod && form.propertyId && form.paymentType === 'Rent') {
        // Calculate oldest unpaid period for rent payments
        const oldestPeriod = await calculateOldestUnpaidPeriod(form.propertyId);
        setForm(prev => ({ ...prev, paymentPeriod: oldestPeriod }));
      } else if (!form.overridePeriod && form.date) {
        // For non-rent payments, use payment date
        const paymentDate = new Date(form.date);
        const year = paymentDate.getFullYear();
        const month = String(paymentDate.getMonth() + 1).padStart(2, '0');
        const calculatedPeriod = `${year}-${month}`;
        setForm(prev => ({ ...prev, paymentPeriod: calculatedPeriod }));
      }
    };

    autoCalculatePeriod();
  }, [form.propertyId, form.date, form.overridePeriod, form.paymentType, properties]);

  // Generate available periods (last 12 months + current month)
  useEffect(() => {
    const periods: Array<{ value: string; label: string }> = [];
    const now = new Date();
    
    for (let i = 0; i <= 12; i++) {
      const periodDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = periodDate.getFullYear();
      const month = periodDate.getMonth();
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      
      periods.push({
        value: `${year}-${String(month + 1).padStart(2, '0')}`,
        label: `${monthNames[month]} ${year}`
      });
    }
    
    setAvailablePeriods(periods);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/auth/login');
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

  const selectedProperty = properties.find(p => p.id === form.propertyId);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!form.propertyId) {
      newErrors.propertyId = 'Please select a property';
    }

    if (!form.amount || form.amount <= 0) {
      newErrors.amount = 'Amount must be greater than 0';
    }

    if (!form.date) {
      newErrors.date = 'Payment date is required';
    }

    if (!form.method) {
      newErrors.method = 'Payment method is required';
    }

    if (form.method === 'cheque' && !form.reference.trim()) {
      newErrors.reference = 'Cheque number is required';
    }

    if (form.method === 'bank_transfer' && !form.reference.trim()) {
      newErrors.reference = 'Transaction reference is required';
    }

    if (form.paymentType === 'Other' && !form.paymentTypeDetails.trim()) {
      newErrors.paymentTypeDetails = 'Payment details are required when "Other" is selected';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const checkForDuplicates = async (): Promise<boolean> => {
    if (!form.propertyId || !form.amount) return false;
    
    try {
      const paymentDate = new Date(form.date);
      const startOfMonth = new Date(paymentDate.getFullYear(), paymentDate.getMonth(), 1);
      const endOfMonth = new Date(paymentDate.getFullYear(), paymentDate.getMonth() + 1, 0);
      
      const selectedProperty = properties.find(p => p.id === form.propertyId);
      if (!selectedProperty?.leaseId) return false;

      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('lease_id', selectedProperty.leaseId)
        .eq('payment_amount', form.amount)
        .gte('payment_date', startOfMonth.toISOString().split('T')[0])
        .lte('payment_date', endOfMonth.toISOString().split('T')[0]);

      if (error) {
        console.warn('Error checking duplicates:', error);
        return false;
      }

      if (data && data.length > 0) {
        setShowDuplicateWarning(true);
        return true;
      }
    } catch (err) {
      console.warn('Error checking duplicates:', err);
    }
    
    return false;
  };

  const submitPayment = async () => {
    setLoading(true);
    
    try {
      const selectedProperty = properties.find(p => p.id === form.propertyId);
      if (!selectedProperty?.leaseId) {
        throw new Error('No active lease found for this property');
      }

      // Calculate payment_period: first day of the month based on payment_period selection
      // If not set (for non-rent payments), use payment date
      let paymentPeriodDate: Date;
      if (form.paymentPeriod && form.paymentType === 'Rent') {
        const [periodYear, periodMonth] = form.paymentPeriod.split('-').map(Number);
        paymentPeriodDate = new Date(periodYear, periodMonth - 1, 1);
      } else {
        // For non-rent payments or if period not set, use payment date month
        const paymentDate = new Date(form.date);
        paymentPeriodDate = new Date(paymentDate.getFullYear(), paymentDate.getMonth(), 1);
      }
      
      // Insert payment into Supabase
      const { error } = await supabase
        .from('payments')
        .insert({
          lease_id: selectedProperty.leaseId,
          payment_amount: form.amount,
          payment_date: fromDateInput(form.date), // Convert to UTC for storage
          payment_method: form.method,
          reference: form.reference || null,
          notes: form.notes || null,
          payment_type: form.paymentType,
          payment_type_details: form.paymentType === 'Other' ? form.paymentTypeDetails : null,
          status: 'completed',
          payment_period: paymentPeriodDate.toISOString().split('T')[0] // Store as YYYY-MM-01
        });

      if (error) {
        throw error;
      }

      setLoading(false);
      setSuccess(true);
      
      // Refresh period data to update all rent calculations
      refreshPeriodData();
      
      setTimeout(() => {
        navigate('/payments');
      }, 2000);
    } catch (err: any) {
      console.error('Error recording payment:', err);
      alert('Failed to record payment: ' + err.message);
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Sanitize form data before validation and submission
    const sanitizedForm = {
      ...form,
      reference: sanitizeText(form.reference),
      notes: sanitizeText(form.notes),
      paymentTypeDetails: sanitizeText(form.paymentTypeDetails),
      amount: form.amount // Numbers don't need sanitization
    };
    
    // Update form with sanitized data
    setForm(sanitizedForm);
    
    if (!validate()) return;

    const hasDuplicates = await checkForDuplicates();
    if (hasDuplicates && !showDuplicateWarning) {
      return;
    }

    // Submit the payment
    await submitPayment();
  };

  const handleContinueAnyway = async () => {
    setShowDuplicateWarning(false);
    await submitPayment();
  };

  const handleChange = (field: keyof PaymentForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    let value = e.target.value;
    
    // Don't sanitize during typing - only sanitize on form submission
    // This allows users to type freely without interruption
    
    const finalValue = field === 'amount' ? parseFloat(value) || 0 : value;
    setForm(prev => ({ ...prev, [field]: finalValue }));
    
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
    
    if (showDuplicateWarning) {
      setShowDuplicateWarning(false);
    }
  };

  const handlePropertyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const propertyId = e.target.value;
    const property = properties.find(p => p.id === propertyId);
    
    setForm(prev => ({ 
      ...prev, 
      propertyId,
      amount: property ? property.monthlyRent : 0
    }));
    
    if (errors.propertyId) {
      setErrors(prev => ({ ...prev, propertyId: '' }));
    }
  };

  if (success) {
    return (
      <div className="min-h-screen relative overflow-hidden floating-orbs flex items-center justify-center">
        <div className="glass-card rounded-xl p-8 max-w-md w-full mx-4 text-center">
          <div className="w-16 h-16 glass rounded-full flex items-center justify-center mx-auto mb-4 glow">
            <CheckCircle className="w-8 h-8 text-green-800" />
          </div>
          <h2 className="text-2xl font-bold text-glass mb-2">Payment Recorded!</h2>
          <p className="text-glass-muted mb-4">
            Payment of ₹{form.amount.toLocaleString()} has been successfully recorded.
          </p>
          <p className="text-sm text-glass-muted">Redirecting to payment history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden floating-orbs">
      {/* Top Navigation */}
      <header className="glass-card border-b border-white border-opacity-20 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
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
                      item.path === '/payments'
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
              {/* Notification Bell */}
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
          
          {/* Second Row: Compact Period Selector */}
          <div className="border-t border-white border-opacity-10 py-3">
            <CompactPeriodSelector />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 mb-6">
          <Link to="/payments" className="text-glass-muted hover:text-glass flex items-center gap-1">
            <ArrowLeft size={16} />
            Payments
          </Link>
          <span className="text-glass-muted">/</span>
          <span className="text-glass">Record Payment</span>
        </div>

        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-glass mb-2">Record Payment</h1>
          <p className="text-glass-muted">Record a new rent payment from your tenant</p>
        </div>

        {/* Duplicate Warning */}
        {showDuplicateWarning && (
          <div className="glass-card rounded-xl p-4 mb-6 border-l-4 border-orange-500">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-orange-600 mt-0.5" />
              <div>
                <h3 className="font-medium text-glass mb-1">Possible Duplicate Payment</h3>
                <p className="text-sm text-glass-muted mb-3">
                  A payment for this property and amount may have already been recorded this month. 
                  Please verify before proceeding.
                </p>
                <div className="flex gap-2">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={handleContinueAnyway}
                    disabled={loading}
                  >
                    {loading ? 'Processing...' : 'Continue Anyway'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => navigate('/payments')}>
                    Check Payment History
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Form */}
        <div className="glass-card rounded-xl p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Property Selection */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-glass">Property</label>
              <div className="relative">
                <Home size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-glass-muted" />
                <select
                  value={form.propertyId}
                  onChange={handlePropertyChange}
                  disabled={propertiesLoading}
                  className={`w-full h-11 pl-10 pr-3 rounded-lg glass-input text-glass transition-all duration-200 ${
                    errors.propertyId ? 'border-red-400' : 'focus:border-white'
                  }`}
                >
                  <option value="">
                    {propertiesLoading ? 'Loading properties...' : 'Select a property'}
                  </option>
                  {properties.map((property) => (
                    <option key={property.id} value={property.id}>
                      {property.name} - {property.tenant}
                    </option>
                  ))}
                </select>
              </div>
              {errors.propertyId && (
                <p className="text-sm text-red-600">{errors.propertyId}</p>
              )}
            </div>

            {/* Property Details */}
            {selectedProperty && (
              <div className="glass rounded-lg p-4">
                <h3 className="font-medium text-glass mb-2">Property Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-glass-muted">Tenant:</p>
                    <p className="text-glass font-medium">{selectedProperty.tenant}</p>
                  </div>
                  <div>
                    <p className="text-glass-muted">Monthly Rent:</p>
                    <p className="text-glass font-medium">₹{selectedProperty.monthlyRent.toLocaleString()}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Amount */}
              <Input
                label="Payment Amount (₹)"
                type="number"
                value={form.amount || ''}
                onChange={handleChange('amount')}
                error={errors.amount}
                icon={<IndianRupee size={18} />}
                placeholder="15000"
                numericType="monetary"
                min={0}
                max={100000000}
                required
              />

              {/* Date */}
              <Input
                label="Payment Date"
                type="date"
                value={form.date}
                onChange={handleChange('date')}
                error={errors.date}
                icon={<Calendar size={18} />}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Payment Method */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-glass">Payment Method</label>
                <div className="relative">
                  <CreditCard size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-glass-muted" />
                  <select
                    value={form.method}
                    onChange={handleChange('method')}
                    className={`w-full h-11 pl-10 pr-3 rounded-lg glass-input text-glass transition-all duration-200 ${
                      errors.method ? 'border-red-400' : 'focus:border-white'
                    }`}
                  >
                    <option value="">Select payment method</option>
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cheque">Cheque</option>
                    <option value="card">Card</option>
                    <option value="migrated">Migrated (Historical)</option>
                  </select>
                </div>
                {errors.method && (
                  <p className="text-sm text-red-600">{errors.method}</p>
                )}
              </div>

              {/* Payment Type */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-glass">Payment Type</label>
                <div className="relative">
                  <FileText size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-glass-muted" />
                  <select
                    value={form.paymentType}
                    onChange={handleChange('paymentType')}
                    className={`w-full h-11 pl-10 pr-3 rounded-lg glass-input text-glass transition-all duration-200 ${
                      errors.paymentType ? 'border-red-400' : 'focus:border-white'
                    }`}
                  >
                    <option value="Rent">Rent</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Security Deposit">Security Deposit</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                {errors.paymentType && (
                  <p className="text-sm text-red-600">{errors.paymentType}</p>
                )}
              </div>
            </div>

            {/* Payment Type Details - Only show when "Other" is selected */}
            {form.paymentType === 'Other' && (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-glass">Payment Details</label>
                <div className="relative">
                  <FileText size={18} className="absolute left-3 top-3 text-glass-muted" />
                  <textarea
                    value={form.paymentTypeDetails}
                    onChange={handleChange('paymentTypeDetails')}
                    placeholder="Please specify the payment type details..."
                    className={`w-full pl-10 pr-3 py-3 rounded-lg glass-input text-glass transition-all duration-200 resize-none ${
                      errors.paymentTypeDetails ? 'border-red-400' : 'focus:border-white'
                    }`}
                    rows={3}
                  />
                </div>
                {errors.paymentTypeDetails && (
                  <p className="text-sm text-red-600">{errors.paymentTypeDetails}</p>
                )}
              </div>
            )}

            {/* Payment Period Allocation (Rent payments only) */}
            {form.paymentType === 'Rent' && (
              <div className="glass rounded-lg p-4 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-medium text-glass mb-1">Payment Period</h3>
                    <p className="text-sm text-glass-muted">
                      {form.overridePeriod 
                        ? 'Select the rent period this payment should be allocated to'
                        : 'Payment will be auto-allocated based on payment date'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm(prev => ({ ...prev, overridePeriod: !prev.overridePeriod }))}
                    className="text-sm text-green-800 hover:text-green-900 font-medium px-3 py-1 rounded-lg hover:bg-white hover:bg-opacity-20 transition-colors"
                  >
                    {form.overridePeriod ? 'Auto-Allocate' : 'Manual Override'}
                  </button>
                </div>

                {form.overridePeriod ? (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-glass">Select Period</label>
                    <div className="relative">
                      <Calendar size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-glass-muted" />
                      <select
                        value={form.paymentPeriod}
                        onChange={(e) => setForm(prev => ({ ...prev, paymentPeriod: e.target.value }))}
                        className="w-full h-11 pl-10 pr-3 rounded-lg glass-input text-glass transition-all duration-200 focus:border-white"
                      >
                        <option value="">Select a period</option>
                        {availablePeriods.map(period => (
                          <option key={period.value} value={period.value}>
                            {period.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar size={16} className="text-green-800" />
                    <span className="text-glass">
                      Will be allocated to: <span className="font-medium text-green-800">
                        {form.paymentPeriod 
                          ? availablePeriods.find(p => p.value === form.paymentPeriod)?.label 
                          : 'Select payment date first'}
                      </span>
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Reference Number */}
              <Input
                label={`Reference ${form.method === 'cheque' ? '(Cheque Number)' : form.method === 'bank_transfer' ? '(Transaction ID)' : '(Optional)'}`}
                type="text"
                value={form.reference}
                onChange={handleChange('reference')}
                error={errors.reference}
                icon={<FileText size={18} />}
                placeholder={
                  form.method === 'cheque' ? 'Cheque number' :
                  form.method === 'bank_transfer' ? 'Transaction ID' :
                  form.method === 'upi' ? 'UPI Reference' :
                  'Reference number'
                }
              />
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-glass">Notes (Optional)</label>
              <textarea
                value={form.notes}
                onChange={handleChange('notes')}
                rows={3}
                className="w-full px-3 py-2 rounded-lg glass-input text-glass placeholder-glass-muted transition-all duration-200 focus:border-white"
                placeholder="Add any additional notes about this payment..."
              />
            </div>

            {/* Payment Summary */}
            {form.propertyId && form.amount > 0 && (
              <div className="glass rounded-lg p-4">
                <h3 className="font-medium text-glass mb-3">Payment Summary</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-glass-muted">Property:</span>
                    <span className="text-glass">{selectedProperty?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-glass-muted">Tenant:</span>
                    <span className="text-glass">{selectedProperty?.tenant}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-glass-muted">Amount:</span>
                    <span className="text-glass font-medium">₹{form.amount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-glass-muted">Date:</span>
                    <span className="text-glass">{formatDateDDMMYYYY(form.date)}</span>
                  </div>
                  {form.method && (
                    <div className="flex justify-between">
                      <span className="text-glass-muted">Method:</span>
                      <span className="text-glass capitalize">{form.method.replace('_', ' ')}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-4 pt-6 border-t border-white border-opacity-20">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/payments')}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={loading}
                disabled={loading}
                className="flex-1"
              >
                Record Payment
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};