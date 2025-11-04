import React, { useState, useEffect, useRef } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, IndianRupee, User, Phone, Mail, Calendar, FileText, Upload, CreditCard, LogOut, HelpCircle, CreditCard as Edit, Trash2, Download, Eye, CheckCircle, AlertTriangle, Clock, X, Send, MessageCircle, Save, AlertCircle, Image as ImageIcon, TrendingUp, ExternalLink } from 'lucide-react';
import { Button } from '../webapp-ui/Button';
import { Input } from '../webapp-ui/Input';
import { Logo } from '../ui/Logo';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { Payment as RentPayment } from '../../utils/rentCalculations';
import { getRelativeTime, formatDateDDMMYYYY, fromDateInput, getCurrentISTDateInput, parseDateColumn } from '../../utils/timezoneUtils';
import { calculateLeaseStatus, getLeaseStatusColor, getLeaseStatusIcon } from '../../utils/leaseStatus';
import { uploadDocument, fetchPropertyDocuments, softDeleteDocument } from '../../utils/documentUpload';
import { enhanceDocumentsWithLeaseStatus, DocumentWithLeaseStatus } from '../../utils/documentLeaseStatus';
import { updatePropertyCountInSettings } from '../../utils/settingsUtils';
import { ImageWithFallback } from '../ui/ImageWithFallback';
import { PropertyGallery } from './PropertyGallery';
import { PropertyImage } from '../../utils/propertyImages';
import { PaymentService } from '../../services/paymentService';
import { MessageComposer } from '../ui/MessageComposer';
import { 
  calculateEndDate, 
  validateLeaseDates, 
  LeaseDuration, 
  formatDuration,
  getDurationFromMonths,
  calculateDurationMonths
} from '../../utils/leaseDuration';
import { usePeriod } from '../../context/PeriodContext';
import { useAccumulatedRentStatus } from '../../hooks/useAccumulatedRentStatus';
import { useRentLedger } from '../../hooks/useRentLedger';
import { getPeriodUnderConsideration, getLeasesForPeriod } from '../../utils/periodLeaseUtils';
import { HistoricalPaymentsWizard } from './HistoricalPaymentsWizard';
import { getCurrentUTC } from '../../utils/timezoneUtils';
import { generateLedgerEntriesForLease, allocatePaymentToLedger } from '../../utils/rentLedger';
import { ManualAddressInput } from '../address/ManualAddressInput';
import { CompactPeriodSelector } from '../common/CompactPeriodSelector';
import { getUserProfile } from '../../utils/settingsUtils';
import { CountryCodeSelector } from '../webapp-ui/CountryCodeSelector';
import { validatePhoneWithCountryCode } from '../../utils/validation';
import { formatPhoneNumber } from '../../utils/countryCodes';

interface Property {
  id: string;
  name: string;
  address: string;
  rent: number;
  tenant: string;
  tenantPhone: string; // Legacy field
  tenantPhoneCountryCode?: number | null;
  tenantPhoneNumber?: number | null;
  tenantEmail: string;
  status: 'occupied' | 'vacant' | 'maintenance';
  paymentStatus: 'paid' | 'pending' | 'overdue';
  leaseStatus?: any;
  image: string;
  dueDate: string;
  propertyType: 'apartment' | 'co-working-space' | 'duplex' | 'independent-house' | 'office' | 'penthouse' | 'retail-space' | 'serviced-apartment' | 'shop' | 'studio-apartment' | 'villa';
  bedrooms?: number;
  area: number;
  description: string;
  amenities: string[];
  leaseStart: string;
  leaseEnd: string;
  securityDeposit: number;
  maintenanceCharges: number;
}

interface PaymentHistory {
  id: string;
  date: string;
  amount: number;
  status: 'paid' | 'pending' | 'overdue';
  method: string;
  reference: string;
  tenant?: string;
  payment_period?: string | null;
  paymentType?: string;
}

interface PaymentForm {
  amount: number;
  date: string;
  method: 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'card' | 'migrated' | '';
  reference: string;
  notes: string;
  paymentType: 'Rent' | 'Maintenance' | 'Security Deposit' | 'Other';
  paymentTypeDetails: string;
  paymentPeriod: string; // YYYY-MM format
  overridePeriod: boolean;
}

interface ContactForm {
  subject: string;
  message: string;
  method: 'email' | 'sms' | 'whatsapp';
}

interface EditPropertyForm {
  name: string;
  address: string; // Legacy field
  // New structured address fields
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  country: string;
  postal_code: string;
  latitude: number | null;
  longitude: number | null;
  formatted_address: string;
  place_id: string;
  rent: number;
  securityDeposit: number;
  maintenanceCharges: number;
  description: string;
  amenities: string[];
  tenantName: string;
  tenantPhone: string; // Legacy field
  tenantPhoneCountryCode: number | null;
  tenantPhoneNumber: number | null;
  tenantEmail: string;
  leaseStart: string;
  leaseEnd: string;
  leaseDuration: LeaseDuration;
}


const docTypes = [
  { id: 'lease', name: 'Lease Agreement' },
  { id: 'legal', name: 'Legal Document' },
  { id: 'financial', name: 'Financial Record' },
  { id: 'maintenance', name: 'Maintenance Record' },
  { id: 'insurance', name: 'Insurance Document' },
  { id: 'id_proof', name: 'ID Proof' },
  { id: 'other', name: 'Other' }
];

const availableAmenities = [
  'Parking', 'Security', 'Gym', 'Swimming Pool', 'Garden', 'Power Backup',
  'Elevator', 'Balcony', 'Air Conditioning', 'Furnished', 'Internet', 'Clubhouse'
];


export const PropertyDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { selectedPeriod } = usePeriod();
  const [activeTab, setActiveTab] = useState('overview');
  const [showRecordPayment, setShowRecordPayment] = useState(false);
  const [showContactTenant, setShowContactTenant] = useState(false);
  const [showUploadDocument, setShowUploadDocument] = useState(false);
  const [galleryModalData, setGalleryModalData] = useState<any>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteTenantConfirm, setShowDeleteTenantConfirm] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [showHistoricalPaymentsWizard, setShowHistoricalPaymentsWizard] = useState(false);
  const [showEndLeaseConfirm, setShowEndLeaseConfirm] = useState(false);
  const [showDeleteLeaseConfirm, setShowDeleteLeaseConfirm] = useState(false);
  const [showAddLeaseForm, setShowAddLeaseForm] = useState(false);
  const [useExistingTenant, setUseExistingTenant] = useState(false);
  const [pastTenants, setPastTenants] = useState<Array<{id: string; name: string; phone: string; phone_country_code?: number | null; phone_number?: number | null; email: string}>>([]);
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [newLeaseForm, setNewLeaseForm] = useState({
    tenantName: '',
    tenantPhone: '', // Legacy field
    tenantPhoneCountryCode: null as number | null,
    tenantPhoneNumber: null as number | null,
    tenantEmail: '',
    leaseStart: '',
    leaseEnd: '',
    rent: 0,
    securityDeposit: 0,
    maintenanceCharges: 0,
    leaseDuration: { value: 1, unit: 'years' as 'months' | 'years' | 'custom' }
  });
  
  // Supabase data states
  const [property, setProperty] = useState<Property | null>(null);
  const [rawPropertyData, setRawPropertyData] = useState<any>(null);
  const [payments, setPayments] = useState<PaymentHistory[]>([]);
  const [rentPayments, setRentPayments] = useState<RentPayment[]>([]);
  const [leaseId, setLeaseId] = useState<string>('');
  const [dueAmount, setDueAmount] = useState<number>(0);
  const [documents, setDocuments] = useState<DocumentWithLeaseStatus[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [filteredMessages, setFilteredMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [leaseStatus, setLeaseStatus] = useState<any>(null);
  
  // Help dropdown state
  const [showHelp, setShowHelp] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  
  // Prepare data for accumulated rent hook
  const propertiesForRent = property && rawPropertyData?.leases?.find((l: any) => l.is_active) ? [{
    id: property.id,
    name: property.name,
    address: property.address,
    lease_id: leaseId,
    monthly_rent: property.rent,
    start_date: property.leaseStart,
    end_date: property.leaseEnd,
    is_active: true
  }] : [];
  
  // Use accumulated rent status hook
  // Use rent ledger for accurate status
  // Convert selectedPeriod to Date (first day of the selected month)
  // Memoize to prevent infinite re-renders
  const periodDate = React.useMemo(
    () => new Date(selectedPeriod.year, selectedPeriod.month, 1),
    [selectedPeriod.year, selectedPeriod.month]
  );
  const { status: ledgerStatus } = useRentLedger(id || null, periodDate);
  
  // Fallback to calculated status for properties without ledger
  const { getPropertyStatus } = useAccumulatedRentStatus(
    propertiesForRent,
    id ? [id] : []
  );
  const [paymentForm, setPaymentForm] = useState<PaymentForm>({
    amount: 0,
    date: getCurrentISTDateInput(), // Current date in IST for input
    method: '',
    reference: '',
    notes: '',
    paymentType: 'Rent',
    paymentTypeDetails: '',
    paymentPeriod: '',
    overridePeriod: false
  });
  const [contactForm, setContactForm] = useState<ContactForm>({
    subject: '',
    message: '',
    method: 'email'
  });
  const [editForm, setEditForm] = useState<EditPropertyForm>({
    name: '',
    address: '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    country: 'India',
    postal_code: '',
    latitude: null,
    longitude: null,
    formatted_address: '',
    place_id: '',
    rent: 0,
    securityDeposit: 0,
    maintenanceCharges: 0,
    description: '',
    amenities: [],
    tenantName: '',
        tenantPhone: '', // Legacy field
        tenantPhoneCountryCode: null,
        tenantPhoneNumber: null,
        tenantEmail: '',
        leaseStart: '',
        leaseEnd: '',
        leaseDuration: { value: 1, unit: 'years' }
  });
  const [originalProperty, setOriginalProperty] = useState<Property | null>(null);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [uploading, setUploading] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState<string>('other');
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Property images state for synchronization
  const [propertyImages, setPropertyImages] = useState<PropertyImage[]>([]);
  
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Helper function to format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Helper function to convert HTML to plain text
  const htmlToText = (html: string): string => {
    if (!html) return '';
    // Create a temporary div element to parse HTML
    const temp = document.createElement('div');
    temp.innerHTML = html;
    return temp.textContent || temp.innerText || '';
  };


  // Export to CSV
  const exportToCSV = () => {
    const csvContent = [
      ['Date', 'Subject', 'Body'].join(','),
      ...filteredMessages.map(message => [
        formatDateDDMMYYYY(message.sent_at),
        `"${(message.Subject || '').replace(/"/g, '""')}"`,
        `"${htmlToText(message.message_body || '').replace(/"/g, '""')}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `communication-log-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  // Fetch property images
  const fetchPropertyImages = async () => {
    if (!property?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('property_images')
        .select('*')
        .eq('property_id', property.id)
        .order('is_primary', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Error fetching property images:', error);
      } else {
        setPropertyImages(data || []);
      }
    } catch (err) {
      console.warn('Error fetching property images:', err);
    }
  };

  // Fetch messages from messages table
  const fetchMessages = async () => {
    if (!property?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('Subject, message_body, sent_at')
        .eq('property_id', property.id)
        .eq('N8N', 'Pass')
        .order('sent_at', { ascending: false });

      if (error) {
        console.error('Error fetching messages:', error);
        return;
      }

      setMessages(data || []);
      setFilteredMessages(data || []);
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  // Update property image based on primary image from gallery
  const updatePropertyImageFromGallery = () => {
    if (propertyImages.length > 0) {
      const primaryImage = propertyImages.find(img => img.is_primary);
      if (primaryImage && property?.image !== primaryImage.image_url) {
        setProperty(prev => prev ? {
          ...prev,
          image: primaryImage.image_url
        } : null);
      }
    } else if (property?.image !== '/placeholder-currentProperty.jpg') {
      // No images in gallery, set to placeholder
      setProperty(prev => prev ? {
        ...prev,
        image: '/placeholder-currentProperty.jpg'
      } : null);
    }
  };

  // Function to fetch payment data using centralized service
  const fetchPaymentData = async () => {
    if (!id) return;
    
    try {
      const validPayments = await PaymentService.getPaymentsForProperty(id);

      const formattedPayments: PaymentHistory[] = validPayments.map(payment => ({
        id: payment.id,
        date: payment.payment_date,
        amount: payment.payment_amount,
        status: payment.status === 'completed' ? 'paid' : payment.status as 'pending' | 'overdue',
        method: payment.payment_method,
        reference: payment.reference || '',
        tenant: payment.leases?.tenants?.name || 'Unknown Tenant',
        payment_period: payment.payment_period || null,
        paymentType: payment.payment_type || 'Rent'
      }));
      setPayments(formattedPayments);

      // Also store rent payments for status calculation
      const rentPaymentsData: RentPayment[] = validPayments.map(payment => ({
        id: payment.id,
        lease_id: (payment.leases as any)?.id || '',
        payment_date: payment.payment_date,
        payment_amount: payment.payment_amount,
        status: payment.status as 'completed' | 'pending' | 'failed',
        payment_type: payment.payment_type
      }));
      
      setRentPayments(rentPaymentsData);
    } catch (err) {
      console.warn('Error fetching payment data:', err);
    }
  };

  // Fetch property data from Supabase
  useEffect(() => {
    if (!id || !user?.id) {
      setLoading(false);
      return;
    }

    const fetchProperty = async () => {
      try {
        setLoading(true);
        setError(null);

        const { data, error: fetchError } = await supabase
          .from('properties')
          .select(`
            *,
            leases(
              id,
              tenant_id,
              monthly_rent,
              security_deposit,
              maintenance_charges,
              start_date,
              end_date,
              is_active,
              tenants(
                name,
                phone,
                phone_country_code,
                phone_number,
                email
              )
            ),
            property_images!left(
              id,
              image_url,
              is_primary
            )
          `)
          .eq('id', id)
          .eq('owner_id', user.id)
          .single();

        if (fetchError) {
          throw fetchError;
        }

        if (data) {
          // Store raw data for later use
          setRawPropertyData(data);
          
          const activeLease = data.leases && data.leases.length > 0 ? 
            data.leases.find((lease: any) => lease.is_active) : null;
          const tenant = activeLease?.tenants || null;

          // Store the lease ID for payment status calculation
          if (activeLease) {
            setLeaseId(activeLease.id);
          } else {
            setLeaseId('');
          }

          // Calculate lease status
          const calculatedLeaseStatus = activeLease?.end_date ? 
            calculateLeaseStatus(activeLease.end_date) : 
            { status: 'active', message: 'No Lease', daysRemaining: 0, priority: 1 };
          
          // Store lease status for document alerts
          setLeaseStatus(calculatedLeaseStatus);

          const propertyData: Property = {
            id: data.id,
            name: data.name || 'Unnamed Property',
            address: data.address || 'Address not available',
            rent: activeLease?.monthly_rent || 0,
            tenant: activeLease && tenant?.name ? tenant.name : 'Vacant',
            tenantPhone: activeLease && tenant ? (formatPhoneNumber(tenant.phone_country_code, tenant.phone_number) || tenant.phone || '') : '', // Legacy field
            tenantPhoneCountryCode: activeLease && tenant?.phone_country_code ? tenant.phone_country_code : null,
            tenantPhoneNumber: activeLease && tenant?.phone_number ? tenant.phone_number : null,
            tenantEmail: activeLease && tenant?.email ? tenant.email : '',
            status: (data.status as 'occupied' | 'vacant' | 'maintenance') || 'vacant',
            paymentStatus: 'pending' as const, // Will be calculated after payments are loaded
            leaseStatus: calculatedLeaseStatus,  // Use calculated value directly, not state variable
            image: data.property_images && data.property_images.length > 0 ? 
              data.property_images.find((img: any) => img.is_primary)?.image_url || 
              data.property_images[0]?.image_url || 
              '/placeholder-currentProperty.jpg' : '/placeholder-currentProperty.jpg',
            dueDate: activeLease?.end_date || 'No lease',
            propertyType: (data.property_type as 'apartment' | 'co-working-space' | 'duplex' | 'independent-house' | 'office' | 'penthouse' | 'retail-space' | 'serviced-apartment' | 'shop' | 'studio-apartment' | 'villa') || 'apartment',
            bedrooms: data.bedrooms || 1,
            area: data.area || 0,
            description: data.description || '',
            amenities: data.amenities ? data.amenities.split(',') : [],
            leaseStart: activeLease?.start_date || '',
            leaseEnd: activeLease?.end_date || '',
            securityDeposit: activeLease?.security_deposit || 0,
            maintenanceCharges: activeLease?.maintenance_charges || 0
          };

          setProperty(propertyData);
        }

        // Fetch payment history using centralized service
        const validPayments = await PaymentService.getPaymentsForProperty(id);

        const formattedPayments: PaymentHistory[] = validPayments.map(payment => ({
          id: payment.id,
          date: payment.payment_date,
          amount: payment.payment_amount,
          status: payment.status === 'completed' ? 'paid' : payment.status as 'pending' | 'overdue',
          method: payment.payment_method,
          reference: payment.reference || '',
          tenant: payment.leases?.tenants?.name || 'Unknown Tenant',
          payment_period: payment.payment_period || null,
          paymentType: payment.payment_type || 'Rent'
        }));
        setPayments(formattedPayments);

        // Also store rent payments for status calculation
        const rentPaymentsData: RentPayment[] = validPayments.map(payment => ({
          id: payment.id,
          lease_id: (payment.leases as any)?.id || '',
          payment_date: payment.payment_date,
          payment_amount: payment.payment_amount,
          status: payment.status as 'completed' | 'pending' | 'failed',
          payment_type: payment.payment_type
        }));
        
        setRentPayments(rentPaymentsData);

        // Fetch documents using the new utility
        try {
          const documentsData = await fetchPropertyDocuments(id);
          const formattedDocuments = documentsData.map(doc => ({
            id: doc.id,
            name: doc.name,
            type: doc.doc_type || 'Unknown',
            size: doc.file_size ? `${(doc.file_size / 1024).toFixed(1)} KB` : 'Unknown',
            url: doc.url,
            doc_type: doc.doc_type,
            uploadDate: doc.uploaded_at || '',
            property_id: doc.property_id,
            lease_id: doc.lease_id,
            propertyName: data.name || 'Unknown Property',
            thumbnail: 'https://images.pexels.com/photos/4386321/pexels-photo-4386321.jpeg?auto=compress&cs=tinysrgb&w=400'
          }));
          // Enhance documents with lease status
          const enhancedDocuments = await enhanceDocumentsWithLeaseStatus(formattedDocuments, id);
          setDocuments(enhancedDocuments);
        } catch (docError) {
          console.warn('Error fetching documents:', docError);
          setDocuments([]);
        }

      } catch (err: any) {
        console.error('Error fetching property:', err);
        setError(err.message || 'Failed to load property details');
      } finally {
        setLoading(false);
      }
    };

    fetchProperty();
  }, [id, user?.id]);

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

  // Fetch property images when property is loaded and sync with property image
  useEffect(() => {
    if (property?.id) {
      fetchPropertyImages();
      fetchMessages();
    }
  }, [property?.id]);

  // Update filtered messages when messages change
  useEffect(() => {
    setFilteredMessages(messages);
  }, [messages]);

  // Sync property image with gallery primary image when images change
  useEffect(() => {
    updatePropertyImageFromGallery();
  }, [propertyImages]);


  // Calculate payment status using ledger or accumulated rent status
  useEffect(() => {
    if (property && id) {
      // Prefer ledger status over calculated status
      const statusToUse = ledgerStatus || getPropertyStatus(id);
      
      if (statusToUse) {
        // Update due amount to accumulated amount
        setDueAmount(statusToUse.accumulatedAmount);
        
        // Determine payment status from ledger or accumulated data
        let newPaymentStatus: 'paid' | 'pending' | 'overdue' = 'paid';
        if (statusToUse.overdueAmount > 0) {
          newPaymentStatus = 'overdue';
        } else if (statusToUse.pendingAmount > 0 || statusToUse.accumulatedAmount > 0) {
          newPaymentStatus = 'pending';
        }
        
        // Only update if the payment status has actually changed
        if (property.paymentStatus !== newPaymentStatus) {
          setProperty(prev => prev ? {
            ...prev,
            paymentStatus: newPaymentStatus
          } : null);
        }
      } else if (property.status !== 'occupied') {
        // Reset due amount if property is vacant
        setDueAmount(0);
      }
    }
  }, [id, property?.id, property?.status, ledgerStatus, getPropertyStatus]);

  // Handle leaseId when property status changes
  useEffect(() => {
    if (property) {
      if (property.status === 'vacant' || property.tenant === 'Vacant') {
        setLeaseId('');
      }
    }
  }, [property?.status, property?.tenant]);

  // Auto-calculate payment period when date or property changes (for Rent payments)
  useEffect(() => {
    const autoCalculatePeriod = async () => {
      if (!paymentForm.overridePeriod && id && paymentForm.paymentType === 'Rent') {
        // Prefer ledger data for finding unpaid months
        const statusToUse = ledgerStatus || getPropertyStatus(id);
        
        if (statusToUse && statusToUse.monthlyBreakdown && statusToUse.monthlyBreakdown.length > 0) {
          // Find the first unpaid month
          const firstUnpaidMonth = statusToUse.monthlyBreakdown.find((m: any) => 
            ledgerStatus ? m.balance > 0 : m.unpaidAmount > 0
          );
          
          if (firstUnpaidMonth) {
            // Format period correctly
            let periodStr: string;
            if (ledgerStatus) {
              // Ledger returns {month: "Jan", year: 2025}
              const monthNum = new Date(`${firstUnpaidMonth.month} 1, ${firstUnpaidMonth.year}`).getMonth() + 1;
              periodStr = `${firstUnpaidMonth.year}-${String(monthNum).padStart(2, '0')}`;
            } else {
              // Accumulated status returns {period: "2025-01"}
              periodStr = (firstUnpaidMonth as any).period;
            }
            
            setPaymentForm(prev => ({
              ...prev,
              paymentPeriod: periodStr
            }));
            return;
          }
        }
        
        // Fallback: use payment date's month if no unpaid months found
        const paymentDate = new Date(paymentForm.date);
        const year = paymentDate.getFullYear();
        const month = String(paymentDate.getMonth() + 1).padStart(2, '0');
        const calculatedPeriod = `${year}-${month}`;
        setPaymentForm(prev => ({
          ...prev,
          paymentPeriod: calculatedPeriod
        }));
      } else if (paymentForm.paymentType !== 'Rent' && !paymentForm.overridePeriod) {
        // For non-rent payments, use payment date's month
        const paymentDate = new Date(paymentForm.date);
        const year = paymentDate.getFullYear();
        const month = String(paymentDate.getMonth() + 1).padStart(2, '0');
        const calculatedPeriod = `${year}-${month}`;
        setPaymentForm(prev => ({
          ...prev,
          paymentPeriod: calculatedPeriod
        }));
      }
    };

    autoCalculatePeriod();
  }, [paymentForm.date, paymentForm.overridePeriod, paymentForm.paymentType, id, ledgerStatus, getPropertyStatus]);

  const handleLogout = async () => {
    await logout();
    navigate('/auth/login');
  };

  // Use real property data or fallback to mock
  // Calculate period under consideration (selectedPeriod - 1 month)
  const periodUnderConsideration = React.useMemo(() => {
    return getPeriodUnderConsideration(selectedPeriod);
  }, [selectedPeriod]);

  // Compute currentProperty with period-based lease data
  const currentProperty = React.useMemo(() => {
    if (!property || !rawPropertyData) return property;

    // Get all leases active during period under consideration
    const leasesForPeriod = rawPropertyData.leases && rawPropertyData.leases.length > 0 
      ? getLeasesForPeriod(rawPropertyData.leases, periodUnderConsideration.year, periodUnderConsideration.month)
      : [];
    
    // Get latest lease for rent/security/maintenance (if multiple leases, use latest)
    const latestLease = leasesForPeriod.length > 0 
      ? leasesForPeriod[0] // Already sorted with newest first
      : null;
    
    // Fallback to active lease if no leases found for period
    const activeLease = rawPropertyData.leases?.find((l: any) => l.is_active);

    // Use latest lease data, fallback to active lease, then fallback to property data
    const displayLease = latestLease || activeLease;

    // Calculate lease status based on display lease (same logic as Dashboard/PropertyList)
    const calculatedLeaseStatus = displayLease?.end_date ? 
      calculateLeaseStatus(displayLease.end_date) : 
      { status: 'active' as const, message: 'No Lease', daysRemaining: 0, priority: 1 };
    
    // If lease is inactive, override status (same logic as Dashboard/PropertyList)
    let leaseStatus = calculatedLeaseStatus;
    if (latestLease && !latestLease.is_active) {
      leaseStatus = {
        status: 'inactive' as const,
        message: 'Lease Inactive: Ended',
        daysRemaining: 0,
        priority: 2
      };
    }

    return {
      ...property,
      rent: displayLease?.monthly_rent || property.rent,
      securityDeposit: displayLease?.security_deposit || property.securityDeposit,
      maintenanceCharges: displayLease?.maintenance_charges || property.maintenanceCharges,
      leaseStatus: leaseStatus, // Update lease status based on period
    };
  }, [property, rawPropertyData, periodUnderConsideration]);

  // Show loading state while property data is being fetched
  if (loading) {
    return (
      <div className="min-h-screen relative overflow-hidden floating-orbs">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
            <p className="text-lg text-glass-muted">Loading property details...</p>
          </div>
        </div>
      </div>
    );
  }

  // Show error state if property not found
  if (!currentProperty) {
    return (
      <div className="min-h-screen relative overflow-hidden floating-orbs">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-20">
            <h1 className="text-2xl font-bold text-glass mb-4">Property Not Found</h1>
            <p className="text-lg text-glass-muted mb-6">The property you're looking for doesn't exist or has been removed.</p>
            <Link to="/properties" className="inline-flex items-center gap-2 px-6 py-3 bg-white bg-opacity-10 rounded-lg text-white hover:bg-opacity-20 transition-all">
              <ArrowLeft size={16} />
              Back to Properties
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'occupied': return 'text-green-700 bg-green-100';
      case 'vacant': return 'text-orange-600 bg-orange-100';
      case 'maintenance': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getPaymentStatusColor = (status: string) => {
    switch (status) {
      case 'paid': return 'text-green-700 bg-green-100';
      case 'pending': return 'text-orange-600 bg-orange-100';
      case 'overdue': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getPaymentIcon = (status: string) => {
    switch (status) {
      case 'paid': return <CheckCircle size={16} />;
      case 'pending': return <Clock size={16} />;
      case 'overdue': return <AlertTriangle size={16} />;
      default: return <Clock size={16} />;
    }
  };

  const handleRecordPayment = async () => {
    if (!paymentForm.amount || !paymentForm.date || !paymentForm.method) {
      alert('Please fill in all required fields');
      return;
    }

    if (paymentForm.paymentType === 'Other' && !paymentForm.paymentTypeDetails.trim()) {
      alert('Please provide payment details when "Other" is selected');
      return;
    }

    setLoading(true);
    
    try {
      if (!leaseId) {
        throw new Error('No active lease found for this property');
      }

      // Determine payment period - always set it for rent payments
      let paymentPeriodDate: string;
      if (paymentForm.paymentPeriod && paymentForm.paymentType === 'Rent') {
        // Use the calculated or overridden period
        const [year, month] = paymentForm.paymentPeriod.split('-');
        paymentPeriodDate = `${year}-${month}-01`;
      } else {
        // Fallback: use payment date's month
        const paymentDate = new Date(paymentForm.date);
        const year = paymentDate.getFullYear();
        const month = String(paymentDate.getMonth() + 1).padStart(2, '0');
        paymentPeriodDate = `${year}-${month}-01`;
      }

      // Validation: payment_period should always be set for Rent payments
      if (paymentForm.paymentType === 'Rent' && !paymentForm.paymentPeriod) {
        console.warn('Payment period was not set, using fallback');
      }

      // Insert payment into Supabase
      const { data: payment, error } = await supabase
        .from('payments')
        .insert({
          lease_id: leaseId,
          payment_amount: paymentForm.amount,
          payment_date: fromDateInput(paymentForm.date), // Convert to UTC for storage
          payment_method: paymentForm.method,
          reference: paymentForm.reference || null,
          notes: paymentForm.notes || null,
          payment_type: paymentForm.paymentType,
          payment_type_details: paymentForm.paymentType === 'Other' ? paymentForm.paymentTypeDetails : null,
          payment_period: paymentPeriodDate,
          status: 'completed'
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      // Allocate payment to ledger (only for rent payments)
      if (paymentForm.paymentType === 'Rent' && payment) {
        try {
          await allocatePaymentToLedger(
            payment.id,
            leaseId,
            paymentForm.amount,
            new Date(paymentForm.date),
            paymentForm.paymentPeriod ? new Date(paymentPeriodDate) : undefined
          );
        } catch (ledgerError) {
          console.error('Failed to allocate payment to ledger:', ledgerError);
          // Non-fatal error - payment is already recorded
        }
      }

      // Reset form
      setPaymentForm({
        amount: 0,
        date: getCurrentISTDateInput(), // Current date in IST for input
        method: '',
        reference: '',
        notes: '',
        paymentType: 'Rent',
        paymentTypeDetails: '',
        paymentPeriod: '',
        overridePeriod: false
      });

      setLoading(false);
      setShowRecordPayment(false);
      
      // Refresh payment data
      await fetchPaymentData();
      
      alert('Payment recorded successfully!');
    } catch (err: any) {
      console.error('Error recording payment:', err);
      alert('Failed to record payment: ' + err.message);
      setLoading(false);
    }
  };

  const handleSubmitHistoricalPayments = async (payments: Array<{ period: string; amount: number }>) => {
    if (!leaseId || payments.length === 0) {
      setShowHistoricalPaymentsWizard(false);
      return;
    }
    
    setLoading(true);
    try {
      // Insert all historical payments with 'migrated' method and allocate to ledger
      for (const p of payments) {
        const paymentPeriod = new Date(`${p.period}-01`);
        
        const { data: payment, error: paymentError } = await supabase
          .from('payments')
          .insert({
            lease_id: leaseId,
            payment_amount: Number(p.amount), // Ensure it's a number
            payment_date: getCurrentUTC(), // Today's date
            payment_method: 'migrated',
            payment_type: 'Rent',
            payment_period: `${p.period}-01`, // Convert YYYY-MM to YYYY-MM-01
            status: 'completed',
            notes: 'Historical payment recorded via wizard'
          })
          .select()
          .single();
        
        if (paymentError) {
          throw paymentError;
        }
        
        // Allocate payment to ledger
        await allocatePaymentToLedger(
          payment.id,
          leaseId,
          Number(p.amount),
          new Date(),
          paymentPeriod
        );
      }
      
      setLoading(false);
      setShowHistoricalPaymentsWizard(false);
      
      // Refresh payment data
      await fetchPaymentData();
      
      alert(`Successfully recorded ${payments.length} historical payment(s)!`);
    } catch (err: any) {
      console.error('Error submitting historical payments:', err);
      setLoading(false);
      alert(`Failed to record historical payments: ${err.message}\n\nPlease try again or contact support if the issue persists.`);
    }
  };

  const handleEndLease = async () => {
    if (!leaseId) return;
    
    setLoading(true);
    try {
      // Get the tenant_id from the lease
      const { data: leaseData, error: leaseQueryError } = await supabase
        .from('leases')
        .select('tenant_id')
        .eq('id', leaseId)
        .single();

      if (leaseQueryError) throw leaseQueryError;
      const tenantId = leaseData?.tenant_id;

      // Set lease as inactive WITHOUT changing the end_date
      // End dating a lease just marks it inactive, doesn't change the contract end date
      const { error } = await supabase
        .from('leases')
        .update({
          is_active: false,
          updated_at: getCurrentUTC()
        })
        .eq('id', leaseId);

      if (error) throw error;

      // Update property status to vacant
      await supabase
        .from('properties')
        .update({ status: 'vacant' })
        .eq('id', property?.id);

      // Mark tenant as inactive if they don't have any other active leases
      if (tenantId) {
        const { data: otherActiveLeases } = await supabase
          .from('leases')
          .select('id')
          .eq('tenant_id', tenantId)
          .eq('is_active', true)
          .limit(1);

        if (!otherActiveLeases || otherActiveLeases.length === 0) {
          await supabase
            .from('tenants')
            .update({ 
              is_active: false,
              current_property_id: null
            })
            .eq('id', tenantId);
        }
      }

      setShowEndLeaseConfirm(false);
      alert('Lease marked as inactive successfully. Property is now vacant.');
      
      // Refresh the page to reload all data
      window.location.reload();
    } catch (err: any) {
      console.error('Error ending lease:', err);
      setLoading(false);
      alert(`Failed to end lease: ${err.message}`);
    }
  };

  const handleDeleteLease = async () => {
    if (!leaseId) return;
    
    setLoading(true);
    try {
      // Get the tenant_id from the lease before deletion
      const { data: leaseData, error: leaseQueryError } = await supabase
        .from('leases')
        .select('tenant_id')
        .eq('id', leaseId)
        .single();

      if (leaseQueryError) throw leaseQueryError;
      const tenantId = leaseData?.tenant_id;

      // Delete the lease (CASCADE will handle rent_ledger and payments)
      const { error: deleteError } = await supabase
        .from('leases')
        .delete()
        .eq('id', leaseId);

      if (deleteError) throw deleteError;

      // Check if property has any other active leases
      const { data: remainingLeases, error: leasesError } = await supabase
        .from('leases')
        .select('id')
        .eq('property_id', property?.id)
        .eq('is_active', true)
        .limit(1);

      if (leasesError) throw leasesError;

      // If no active leases remain, set property to vacant
      if (!remainingLeases || remainingLeases.length === 0) {
        await supabase
          .from('properties')
          .update({ status: 'vacant' })
          .eq('id', property?.id);
      }

      // Check if tenant has any other active leases
      if (tenantId) {
        const { data: tenantLeases, error: tenantLeasesError } = await supabase
          .from('leases')
          .select('id')
          .eq('tenant_id', tenantId)
          .eq('is_active', true)
          .limit(1);

        if (tenantLeasesError) throw tenantLeasesError;

        // If tenant has no other active leases, mark as inactive
        if (!tenantLeases || tenantLeases.length === 0) {
          await supabase
            .from('tenants')
            .update({ 
              is_active: false,
              current_property_id: null
            })
            .eq('id', tenantId);
        }
      }

      setShowDeleteLeaseConfirm(false);
      alert('Lease and all related data deleted successfully.');
      
      // Refresh the page to reload all data
      window.location.reload();
    } catch (err: any) {
      console.error('Error deleting lease:', err);
      setLoading(false);
      alert(`Failed to delete lease: ${err.message}`);
    }
  };

  const fetchPastTenants = async () => {
    if (!user?.id || !property?.id) return;
    
    try {
      // Fetch past tenants for THIS specific property only
      const { data, error } = await supabase
        .from('tenants')
        .select(`
          id, 
          name, 
          phone, 
          phone_country_code,
          phone_number,
          email,
          leases!inner(
            property_id
          )
        `)
        .eq('leases.property_id', property.id)
        .order('name');
      
      if (error) throw error;
      
      // Remove duplicates (tenant may have multiple leases on same property)
      const uniqueTenants = Array.from(
        new Map((data || []).map(t => [t.id, { 
          id: t.id, 
          name: t.name, 
          phone: t.phone, 
          phone_country_code: t.phone_country_code,
          phone_number: t.phone_number,
          email: t.email 
        }])).values()
      );
      
      setPastTenants(uniqueTenants);
    } catch (err) {
      console.error('Error fetching past tenants:', err);
    }
  };

  const handleAddNewLease = async () => {
    if (!property) return;

    // Validation for new tenant
    if (!useExistingTenant) {
      const phoneValidation = validatePhoneWithCountryCode(newLeaseForm.tenantPhoneCountryCode, newLeaseForm.tenantPhoneNumber);
      if (!newLeaseForm.tenantName.trim() || !phoneValidation.isValid || 
          !newLeaseForm.leaseStart || !newLeaseForm.leaseEnd) {
        alert('Please fill in all required fields');
        return;
      }
    } else {
      // Validation for existing tenant
      if (!selectedTenantId || !newLeaseForm.leaseStart || !newLeaseForm.leaseEnd) {
        alert('Please select a tenant and fill in all lease details');
        return;
      }
    }

    const dateValidationError = validateLeaseDates(newLeaseForm.leaseStart, newLeaseForm.leaseEnd);
    if (dateValidationError) {
      alert(`Lease date validation error: ${dateValidationError}`);
      return;
    }

    setLoading(true);
    try {
      let tenantId: string;
      const newLeaseId = crypto.randomUUID();

      if (useExistingTenant) {
        // Use existing tenant
        tenantId = selectedTenantId;
        
        // Update tenant's current property and mark as active
        const { error: tenantUpdateError } = await supabase
          .from('tenants')
          .update({ 
            current_property_id: property.id,
            is_active: true
          })
          .eq('id', tenantId);
        
        if (tenantUpdateError) throw tenantUpdateError;
      } else {
        // Create new tenant
        tenantId = crypto.randomUUID();
        
        const { error: tenantError } = await supabase
          .from('tenants')
          .insert({
            id: tenantId,
            name: newLeaseForm.tenantName,
            phone: formatPhoneNumber(newLeaseForm.tenantPhoneCountryCode, newLeaseForm.tenantPhoneNumber) || newLeaseForm.tenantPhone || '', // Legacy field
            phone_country_code: newLeaseForm.tenantPhoneCountryCode,
            phone_number: newLeaseForm.tenantPhoneNumber,
            email: newLeaseForm.tenantEmail,
            current_property_id: property.id,
            is_active: true
          });

        if (tenantError) throw tenantError;
      }

      // Create lease
      const { error: leaseError } = await supabase
        .from('leases')
        .insert({
          id: newLeaseId,
          property_id: property.id,
          tenant_id: tenantId,
          start_date: newLeaseForm.leaseStart,
          end_date: newLeaseForm.leaseEnd,
          monthly_rent: newLeaseForm.rent,
          security_deposit: newLeaseForm.securityDeposit,
          maintenance_charges: newLeaseForm.maintenanceCharges,
          is_active: true,
          created_at: getCurrentUTC(),
          updated_at: getCurrentUTC()
        });

      if (leaseError) throw leaseError;

      // Generate ledger entries for the new lease
      try {
        await generateLedgerEntriesForLease(
          newLeaseId,
          property.id,
          tenantId,
          user?.id || '',
          parseDateColumn(newLeaseForm.leaseStart),
          newLeaseForm.leaseEnd ? parseDateColumn(newLeaseForm.leaseEnd) : null,
          newLeaseForm.rent
        );
        console.log('Ledger entries generated for new lease');
      } catch (ledgerError) {
        console.error('Failed to generate ledger entries:', ledgerError);
        // Non-fatal error - continue with lease creation
      }

      // Update property status to occupied
      await supabase
        .from('properties')
        .update({ status: 'occupied' })
        .eq('id', property.id);

      setShowAddLeaseForm(false);
      
      // Reset form
      setNewLeaseForm({
        tenantName: '',
        tenantPhone: '', // Legacy field
        tenantPhoneCountryCode: null,
        tenantPhoneNumber: null,
        tenantEmail: '',
        leaseStart: '',
        leaseEnd: '',
        rent: 0,
        securityDeposit: 0,
        maintenanceCharges: 0,
        leaseDuration: { value: 1, unit: 'years' }
      });
      
      alert('New lease added successfully!');
      
      // Refresh the page to reload all data
      window.location.reload();
    } catch (err: any) {
      console.error('Error adding lease:', err);
      setLoading(false);
      alert(`Failed to add lease: ${err.message}`);
    }
  };

  const handleContactTenant = async () => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setLoading(false);
    setShowContactTenant(false);
    alert(`${contactForm.method === 'email' ? 'Email' : contactForm.method === 'sms' ? 'SMS' : 'WhatsApp message'} sent successfully!`);
  };

  const handleOpenMessageModal = () => {
    setMessageModalOpen(true);
  };

  const handleCloseMessageModal = () => {
    setMessageModalOpen(false);
  };

  const handleUploadDocument = async () => {
    console.log('PropertyDetails: handleUploadDocument called, files:', uploadFiles.length, 'property:', property?.id);
    if (uploadFiles.length === 0 || !property) {
      console.log('No files or property, returning');
      return;
    }
    
    console.log('Starting upload process...');
    setUploading(true);
    setUploadProgress({});
    
    try {
      const uploadPromises = uploadFiles.map(async (file, index) => {
        const fileId = `${Date.now()}-${index}`;
        
        // Update progress to show uploading
        setUploadProgress(prev => ({ ...prev, [fileId]: 0 }));
        
        try {
                const uploadedDoc = await uploadDocument(
                  file,
                  property.id,
                  undefined, // leaseId
                  undefined, // tenantId
                  selectedDocType, // docType
                  (progress) => {
                    setUploadProgress(prev => ({ ...prev, [fileId]: progress.progress }));
                  }
                );
          
          // Update progress to show completed
          setUploadProgress(prev => ({ ...prev, [fileId]: 100 }));
          
          return uploadedDoc;
        } catch (error) {
          console.error(`Error uploading file ${file.name}:`, error);
          throw error;
        }
      });
      
      await Promise.all(uploadPromises);
      
      // Refresh documents list
      const documentsData = await fetchPropertyDocuments(property.id);
      const formattedDocuments = documentsData.map(doc => ({
        id: doc.id,
        name: doc.name,
        type: doc.doc_type || 'Unknown',
        size: doc.file_size ? `${(doc.file_size / 1024).toFixed(1)} KB` : 'Unknown',
        url: doc.url,
        doc_type: doc.doc_type,
        uploadDate: doc.uploaded_at || '',
        property_id: doc.property_id,
        lease_id: doc.lease_id,
        propertyName: property.name || 'Unknown Property',
        thumbnail: 'https://images.pexels.com/photos/4386321/pexels-photo-4386321.jpeg?auto=compress&cs=tinysrgb&w=400'
      }));
      // Enhance documents with lease status
      const enhancedDocuments = await enhanceDocumentsWithLeaseStatus(formattedDocuments, property.id);
      setDocuments(enhancedDocuments);
      
      setShowUploadDocument(false);
      setUploadFiles([]);
      setUploadProgress({});
      setSelectedDocType('other');
      alert(`${uploadFiles.length} document(s) uploaded successfully!`);
      
    } catch (error) {
      console.error('Error uploading documents:', error);
      alert('Failed to upload documents. Please try again.');
    } finally {
      setUploading(false);
    }
  };


  const handleEnterEditMode = async () => {
    if (!property) return;
    
    // Store original property data for cancel functionality
    setOriginalProperty({ ...property });
    
    // Calculate lease duration from existing dates
    let leaseDuration: LeaseDuration = { value: 1, unit: 'years' };
    if (property.leaseStart && property.leaseEnd) {
      const months = calculateDurationMonths(property.leaseStart, property.leaseEnd);
      leaseDuration = getDurationFromMonths(months);
    }
    
    // Fetch full property data including structured address fields
    const { data: fullPropertyData } = await supabase
      .from('properties')
      .select('*')
      .eq('id', property.id)
      .single();
    
    // Populate edit form with current property data
    setEditForm({
      name: property.name,
      address: property.address,
      address_line1: fullPropertyData?.address_line1 || '',
      address_line2: fullPropertyData?.address_line2 || '',
      city: fullPropertyData?.city || '',
      state: fullPropertyData?.state || '',
      country: fullPropertyData?.country || 'India',
      postal_code: fullPropertyData?.postal_code || '',
      latitude: fullPropertyData?.latitude || null,
      longitude: fullPropertyData?.longitude || null,
      formatted_address: fullPropertyData?.formatted_address || '',
      place_id: fullPropertyData?.place_id || '',
      rent: property.rent,
      securityDeposit: property.securityDeposit,
      maintenanceCharges: property.maintenanceCharges || 0,
      description: property.description,
      amenities: property.amenities || [],
      tenantName: property.tenant || '',
      tenantPhone: property.tenantPhone || '', // Legacy field
      tenantPhoneCountryCode: property.tenantPhoneCountryCode || null,
      tenantPhoneNumber: property.tenantPhoneNumber || null,
      tenantEmail: property.tenantEmail || '',
      leaseStart: property.leaseStart || '',
      leaseEnd: property.leaseEnd || '',
      leaseDuration
    });
    
    setIsEditMode(true);
  };

  // Handle lease start date change and auto-calculate end date
  const handleEditLeaseStartChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const startDate = e.target.value;
    setEditForm(prev => {
      const newForm = { ...prev, leaseStart: startDate };
      
      // Auto-calculate end date if duration is not custom
      if (startDate && prev.leaseDuration.unit !== 'custom') {
        newForm.leaseEnd = calculateEndDate(startDate, prev.leaseDuration);
      }
      
      return newForm;
    });
  };

  // Handle lease duration change and auto-calculate end date
  const handleEditLeaseDurationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const [value, unit] = e.target.value.split('-');
    const duration: LeaseDuration = {
      value: parseInt(value),
      unit: unit as 'months' | 'years' | 'custom'
    };
    
    setEditForm(prev => {
      const newForm = { ...prev, leaseDuration: duration };
      
      // Auto-calculate end date if duration is not custom and start date is set
      if (prev.leaseStart && duration.unit !== 'custom') {
        newForm.leaseEnd = calculateEndDate(prev.leaseStart, duration);
      }
      
      return newForm;
    });
  };

  // Handle manual lease end date change - set duration to custom
  const handleEditLeaseEndChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const endDate = e.target.value;
    setEditForm(prev => {
      const newForm = { ...prev, leaseEnd: endDate };
      
      // When user manually changes end date, always set to custom
      // Use value: 0 to match the dropdown option "0-custom"
      newForm.leaseDuration = { value: 0, unit: 'custom' };
      
      return newForm;
    });
  };

  const handleSaveChanges = async () => {
    if (!property) return;
    
    setLoading(true);
    try {
      // Update property details including structured address
      const { error: propError } = await supabase
        .from('properties')
        .update({
          name: editForm.name,
          address: editForm.formatted_address || editForm.address,
          address_line1: editForm.address_line1,
          address_line2: editForm.address_line2,
          city: editForm.city,
          state: editForm.state,
          country: editForm.country,
          postal_code: editForm.postal_code,
          latitude: editForm.latitude,
          longitude: editForm.longitude,
          formatted_address: editForm.formatted_address,
          place_id: editForm.place_id,
          description: editForm.description,
          amenities: editForm.amenities.join(',')
        })
        .eq('id', property.id);

      if (propError) {
        throw propError;
      }

      // Update tenant contact info (phone & email only, NOT name)
      if (leaseId && editForm.tenantName.trim()) {
        const { data: leaseData, error: leaseFetchError } = await supabase
          .from('leases')
          .select('tenant_id')
          .eq('id', leaseId)
          .eq('is_active', true)
          .single();

        if (!leaseFetchError && leaseData?.tenant_id) {
          const { error: tenantError } = await supabase
            .from('tenants')
            .update({
              phone: formatPhoneNumber(editForm.tenantPhoneCountryCode, editForm.tenantPhoneNumber) || editForm.tenantPhone || '', // Legacy field
              phone_country_code: editForm.tenantPhoneCountryCode,
              phone_number: editForm.tenantPhoneNumber,
              email: editForm.tenantEmail
            })
            .eq('id', leaseData.tenant_id);

          if (tenantError) {
            console.warn('Error updating tenant contact info:', tenantError);
          }
        }
      }

      // REMOVED: lease editing (use End Lease / Add New Lease buttons instead)
      if (false && leaseId) {
        // Create timestamp in local timezone format for updated_at
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');
        const milliseconds = String(now.getMilliseconds()).padStart(3, '0');
        
        const currentTime = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${milliseconds}`;

        const { error: leaseError } = await supabase
          .from('leases')
          .update({
            monthly_rent: editForm.rent,
            security_deposit: editForm.securityDeposit,
            maintenance_charges: editForm.maintenanceCharges,
            start_date: editForm.leaseStart,
            end_date: editForm.leaseEnd,
            updated_at: currentTime
          })
          .eq('id', leaseId)
          .eq('is_active', true);

        if (leaseError) {
          console.warn('Error updating lease:', leaseError);
        }
      }

      // Handle tenant management
      if (editForm.tenantName.trim()) {
        // Check if there's already an active lease
        if (leaseId) {
          // Update existing tenant
          const { data: leaseData, error: leaseFetchError } = await supabase
            .from('leases')
            .select('tenant_id')
            .eq('id', leaseId)
            .eq('is_active', true)
            .single();

          if (!leaseFetchError && leaseData?.tenant_id) {
            const { error: tenantError } = await supabase
              .from('tenants')
              .update({
                name: editForm.tenantName,
                phone: formatPhoneNumber(editForm.tenantPhoneCountryCode, editForm.tenantPhoneNumber) || editForm.tenantPhone || '', // Legacy field
                phone_country_code: editForm.tenantPhoneCountryCode,
                phone_number: editForm.tenantPhoneNumber,
                email: editForm.tenantEmail
              })
              .eq('id', leaseData.tenant_id);

            if (tenantError) {
              console.warn('Error updating tenant:', tenantError);
            }
          }
        } else {
          // Create new tenant and lease
          const tenantId = crypto.randomUUID();
          const newLeaseId = crypto.randomUUID();
          
          // Create timestamp in local timezone format
          const now = new Date();
          const year = now.getFullYear();
          const month = String(now.getMonth() + 1).padStart(2, '0');
          const day = String(now.getDate()).padStart(2, '0');
          const hours = String(now.getHours()).padStart(2, '0');
          const minutes = String(now.getMinutes()).padStart(2, '0');
          const seconds = String(now.getSeconds()).padStart(2, '0');
          const milliseconds = String(now.getMilliseconds()).padStart(3, '0');
          
          const currentTime = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${milliseconds}`;

          // Create tenant
          const { error: tenantError } = await supabase
            .from('tenants')
            .insert({
              id: tenantId,
              name: editForm.tenantName,
              phone: formatPhoneNumber(editForm.tenantPhoneCountryCode, editForm.tenantPhoneNumber) || editForm.tenantPhone || '', // Legacy field
              phone_country_code: editForm.tenantPhoneCountryCode,
              phone_number: editForm.tenantPhoneNumber,
              email: editForm.tenantEmail,
              current_property_id: property.id,
            });

          if (tenantError) {
            console.warn('Error creating tenant:', tenantError);
          } else {
            // Create lease
            const { error: leaseError } = await supabase
              .from('leases')
              .insert({
                id: newLeaseId,
                property_id: property.id,
                tenant_id: tenantId,
                start_date: editForm.leaseStart,
                end_date: editForm.leaseEnd,
                monthly_rent: editForm.rent,
                security_deposit: editForm.securityDeposit,
                maintenance_charges: editForm.maintenanceCharges,
                is_active: true,
                created_at: currentTime,
                updated_at: currentTime
              });

            if (leaseError) {
              console.warn('Error creating lease:', leaseError);
            } else {
              // Update property status to occupied
              await supabase
                .from('properties')
                .update({ status: 'occupied' })
                .eq('id', property.id);
            }
          }
        }
      } else if (leaseId) {
        // If tenant name is empty but there's a lease, deactivate the lease
        const { error: leaseError } = await supabase
          .from('leases')
          .update({ 
            is_active: false,
            end_date: fromDateInput(getCurrentISTDateInput()) // Convert to UTC for storage
          })
          .eq('id', leaseId)
          .eq('is_active', true);

        if (leaseError) {
          console.warn('Error deactivating lease:', leaseError);
        } else {
          // Update property status to vacant
          await supabase
            .from('properties')
            .update({ status: 'vacant' })
            .eq('id', property.id);
          
          // Reset leaseId since the lease is now inactive
          setLeaseId('');
        }
      }

      // Update the property state
      setProperty(prev => prev ? {
        ...prev,
        name: editForm.name,
        address: editForm.address,
        description: editForm.description,
        rent: editForm.rent,
        securityDeposit: editForm.securityDeposit,
        maintenanceCharges: editForm.maintenanceCharges,
        amenities: editForm.amenities,
        tenant: editForm.tenantName.trim() ? editForm.tenantName : 'Vacant',
        tenantPhone: editForm.tenantName.trim() ? (formatPhoneNumber(editForm.tenantPhoneCountryCode, editForm.tenantPhoneNumber) || editForm.tenantPhone || '') : '', // Legacy field
        tenantPhoneCountryCode: editForm.tenantName.trim() ? editForm.tenantPhoneCountryCode : null,
        tenantPhoneNumber: editForm.tenantName.trim() ? editForm.tenantPhoneNumber : null,
        tenantEmail: editForm.tenantName.trim() ? editForm.tenantEmail : '',
        leaseStart: editForm.tenantName.trim() ? editForm.leaseStart : '',
        leaseEnd: editForm.tenantName.trim() ? editForm.leaseEnd : '',
        status: editForm.tenantName.trim() ? 'occupied' : 'vacant'
      } : null);

      setIsEditMode(false);
      setOriginalProperty(null);
      alert('Property updated successfully!');
    } catch (err: any) {
      console.error('Error updating property:', err);
      alert('Failed to update property: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelEdit = () => {
    if (originalProperty) {
      setProperty(originalProperty);
      // Reset leaseId to match the original property state
      if (originalProperty.tenant && originalProperty.tenant !== 'Vacant') {
        // If there was a tenant, we need to fetch the lease ID again
        // This will be handled by the useEffect that watches for property changes
      } else {
        setLeaseId('');
      }
    }
    setIsEditMode(false);
    setOriginalProperty(null);
    setEditForm({
      name: '',
      address: '',
      address_line1: '',
      address_line2: '',
      city: '',
      state: '',
      country: 'India',
      postal_code: '',
      latitude: null,
      longitude: null,
      formatted_address: '',
      place_id: '',
      rent: 0,
      securityDeposit: 0,
      maintenanceCharges: 0,
      description: '',
      amenities: [],
      tenantName: '',
      tenantPhone: '', // Legacy field
      tenantPhoneCountryCode: null,
      tenantPhoneNumber: null,
      tenantEmail: '',
      leaseStart: '',
      leaseEnd: '',
      leaseDuration: { value: 1, unit: 'years' }
    });
  };

  const handleAmenityToggle = (amenity: string) => {
    setEditForm(prev => ({
      ...prev,
      amenities: prev.amenities.includes(amenity)
        ? prev.amenities.filter(a => a !== amenity)
        : [...prev.amenities, amenity]
    }));
  };

  const handleDeleteProperty = async () => {
    if (!property) return;
    
    setLoading(true);
    try {
      // Store timestamp in UTC format (timestamptz) for consistent timezone handling
      const now = new Date();
      const currentTime = now.toISOString(); // UTC timestamp with timezone
      
      // Extract date in YYYY-MM-DD format for end_date
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const currentDate = `${year}-${month}-${day}`;
      
      // Soft delete: set active = 'N' and status = 'vacant' with updated_at timestamp
      const { error: propError } = await supabase
        .from('properties')
        .update({ 
          active: 'N',
          status: 'vacant',
          updated_at: currentTime  // UTC timestamp with timezone
        })
        .eq('id', property.id);

      if (propError) {
        throw propError;
      }

      // End any active leases for this property with updated_at timestamp
      const { error: leaseError } = await supabase
        .from('leases')
        .update({ 
          is_active: false, 
          end_date: currentDate,
          updated_at: currentTime  // UTC timestamp with timezone
        })
        .eq('property_id', property.id)
        .eq('is_active', true);

      if (leaseError) {
        console.warn('Error ending leases:', leaseError);
      }

      // Update property count in user settings
      if (user?.id) {
        await updatePropertyCountInSettings(user.id);
      }

      setShowDeleteConfirm(false);
      alert('Property deactivated successfully!');
      navigate('/properties');
    } catch (err: any) {
      console.error('Error deactivating property:', err);
      alert('Failed to deactivate property: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTenant = async () => {
    if (!property || !leaseId) return;
    
    setLoading(true);
    try {
      // Get the tenant_id from the lease first
      const { data: leaseData, error: leaseQueryError } = await supabase
        .from('leases')
        .select('tenant_id')
        .eq('id', leaseId)
        .single();

      if (leaseQueryError) throw leaseQueryError;
      const tenantId = leaseData?.tenant_id;

      // Store timestamp in local timezone format to match existing data
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');
      const milliseconds = String(now.getMilliseconds()).padStart(3, '0');
      
      const currentTime = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${milliseconds}`;
      const currentDate = `${year}-${month}-${day}`;
      
      // Deactivate the lease
      const { error: leaseError } = await supabase
        .from('leases')
        .update({ 
          is_active: false, 
          end_date: currentDate,
          updated_at: currentTime
        })
        .eq('id', leaseId)
        .eq('is_active', true);

      if (leaseError) {
        throw leaseError;
      }

      // Update property status to vacant
      const { error: propError } = await supabase
        .from('properties')
        .update({ 
          status: 'vacant',
          updated_at: currentTime
        })
        .eq('id', property.id);

      if (propError) {
        console.warn('Error updating property status:', propError);
      }

      // Mark tenant as inactive if they don't have any other active leases
      if (tenantId) {
        const { data: otherActiveLeases } = await supabase
          .from('leases')
          .select('id')
          .eq('tenant_id', tenantId)
          .eq('is_active', true)
          .limit(1);

        if (!otherActiveLeases || otherActiveLeases.length === 0) {
          await supabase
            .from('tenants')
            .update({ 
              is_active: false,
              current_property_id: null
            })
            .eq('id', tenantId);
        }
      }

      // Update the property state
      setProperty(prev => prev ? {
        ...prev,
        tenant: 'Vacant',
        tenantPhone: '', // Legacy field
        tenantPhoneCountryCode: null,
        tenantPhoneNumber: null,
        tenantEmail: '',
        leaseStart: '',
        leaseEnd: '',
        status: 'vacant'
      } : null);

      // Reset leaseId since the lease is now inactive
      setLeaseId('');

      setShowDeleteTenantConfirm(false);
      alert('Tenant removed successfully! Property is now vacant.');
    } catch (err: any) {
      console.error('Error removing tenant:', err);
      alert('Failed to remove tenant: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setUploadFiles(prev => [...prev, ...files]);
  };

  const removeFile = (index: number) => {
    setUploadFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleDeleteDocument = async (documentId: string) => {
    if (!confirm('Are you sure you want to delete this document? This action cannot be undone.')) {
      return;
    }

    try {
      await softDeleteDocument(documentId);
      
      // Refresh documents list
      if (property) {
        const documentsData = await fetchPropertyDocuments(property.id);
        const formattedDocuments = documentsData.map(doc => ({
          id: doc.id,
          name: doc.name,
          type: doc.doc_type || 'Unknown',
          size: doc.file_size ? `${(doc.file_size / 1024).toFixed(1)} KB` : 'Unknown',
          url: doc.url,
          doc_type: doc.doc_type,
          uploadDate: doc.uploaded_at || '',
          property_id: doc.property_id,
          lease_id: doc.lease_id,
          propertyName: property.name || 'Unknown Property',
          thumbnail: 'https://images.pexels.com/photos/4386321/pexels-photo-4386321.jpeg?auto=compress&cs=tinysrgb&w=400'
        }));
        // Enhance documents with lease status
        const enhancedDocuments = await enhanceDocumentsWithLeaseStatus(formattedDocuments, property.id);
        setDocuments(enhancedDocuments);
      }
      
      alert('Document deleted successfully!');
    } catch (error) {
      console.error('Error deleting document:', error);
      alert('Failed to delete document. Please try again.');
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const files = Array.from(e.dataTransfer.files);
    setUploadFiles(prev => [...prev, ...files]);
  };

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'gallery', label: 'Gallery' },
    { id: 'payments', label: 'Payment History' },
    { id: 'documents', label: 'Documents' },
    { id: 'tenant', label: 'Tenant Details' },
    { id: 'communication', label: 'Communication Log' }
  ];

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen relative overflow-hidden floating-orbs flex items-center justify-center">
        <div className="text-glass">Loading property details...</div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="min-h-screen relative overflow-hidden floating-orbs flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 mb-4">Error: {error}</div>
          <Button onClick={() => window.location.reload()}>Retry</Button>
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
                      item.path === '/properties'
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
              {/* User Menu */}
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 mb-6">
          <Link to="/properties" className="text-glass-muted hover:text-glass flex items-center gap-1">
            <ArrowLeft size={16} />
            Properties
          </Link>
          <span className="text-glass-muted">/</span>
          <span className="text-glass">{currentProperty.name}</span>
        </div>

        {/* Edit Mode Controls */}
        {isEditMode && (
          <div className="glass-card rounded-xl p-4 mb-6 border-2 border-green-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
                  <Edit className="w-5 h-5 text-green-800" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-glass">Edit Mode</h2>
                  <p className="text-sm text-glass-muted">Make changes to the property details below</p>
                </div>
              </div>
              <div className="flex gap-3">
                <Button
                  onClick={handleCancelEdit}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <X size={16} />
                  Cancel
                </Button>
                <Button
                  onClick={handleSaveChanges}
                  loading={loading}
                  className="flex items-center gap-2"
                >
                  <Save size={16} />
                  Save Changes
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Property Header */}
        <div className="glass-card rounded-xl p-6 mb-8">
          <div className="flex flex-col lg:flex-row gap-6">
            <div className="w-full lg:w-80 space-y-4">
              <div className="h-60 relative">
                <ImageWithFallback
                  src={currentProperty.image}
                  alt={currentProperty.name}
                  className="w-full h-full rounded-lg object-cover"
                  fallbackText="No Image"
                />
                
                {/* Gallery management hint in edit mode */}
                {isEditMode && (
                  <div className="absolute bottom-2 right-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveTab('gallery')}
                      className="bg-white bg-opacity-20 border-white text-white hover:bg-opacity-30"
                    >
                      <Eye size={14} className="mr-1" />
                      Manage Images
                    </Button>
                  </div>
                )}
              </div>
              
              {/* Action Buttons */}
              <div className="flex flex-col gap-2">
                <Button className="flex items-center gap-2 justify-start" onClick={() => setShowRecordPayment(true)}>
                  <CreditCard size={16} />
                  Record Payment
                </Button>
                
                {/* Historical Payments Button - Only show if property has a lease with past months */}
                {leaseId && property?.leaseStart && parseDateColumn(property.leaseStart) < new Date() && (
                  <Button 
                    variant="outline"
                    className="flex items-center gap-2 justify-start"
                    onClick={() => setShowHistoricalPaymentsWizard(true)}
                    title="Mark past rent payments as paid"
                  >
                    <Calendar size={16} />
                    Historical Payments
                  </Button>
                )}
                
                <Button 
                  variant="outline" 
                  className="flex items-center gap-2 justify-start" 
                  onClick={handleOpenMessageModal}
                  disabled={currentProperty.status === 'vacant'}
                  title={currentProperty.status === 'vacant' ? 'No tenant to message' : 'Send message to tenant'}
                >
                  <Mail size={16} />
                  Message Tenant
                </Button>
                
                {/* End Lease Button - Only show if property has active lease */}
                {currentProperty.status === 'occupied' && leaseId && (
                  <Button 
                    variant="outline"
                    className="flex items-center gap-2 justify-start border-orange-300 text-orange-700 hover:bg-orange-50"
                    onClick={() => setShowEndLeaseConfirm(true)}
                    title="End the current lease and mark property as vacant"
                  >
                    <X size={16} />
                    End Lease
                  </Button>
                )}
                
                {/* Delete Lease Button - Only show if property has active lease */}
                {currentProperty.status === 'occupied' && leaseId && (
                  <Button 
                    variant="outline"
                    className="flex items-center gap-2 justify-start border-red-300 text-red-700 hover:bg-red-50"
                    onClick={() => setShowDeleteLeaseConfirm(true)}
                    title="Permanently delete this lease and all related data"
                  >
                    <Trash2 size={16} />
                    Delete Lease
                  </Button>
                )}
                
                {/* Add New Lease Button - Only show if property is vacant */}
                {currentProperty.status === 'vacant' && (
                  <Button 
                    className="flex items-center gap-2 justify-start"
                    onClick={() => setShowAddLeaseForm(true)}
                    title="Add a new lease and tenant"
                  >
                    <User size={16} />
                    Add New Lease
                  </Button>
                )}
              </div>
            </div>
            
            <div className="flex-1">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  {isEditMode ? (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-glass mb-2">Property Name</label>
                        <Input
                          label=""
                          type="text"
                          value={editForm.name}
                          onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                          icon={<Logo size="sm" className="text-green-800" />}
                          placeholder="Enter property name"
                        />
                      </div>
                      <div>
                        <ManualAddressInput
                          value={{
                            address_line1: editForm.address_line1,
                            address_line2: editForm.address_line2,
                            city: editForm.city,
                            state: editForm.state,
                            country: editForm.country,
                            postal_code: editForm.postal_code
                          }}
                          onChange={(address) => {
                            setEditForm(prev => ({
                              ...prev,
                              address_line1: address.address_line1 || '',
                              address_line2: address.address_line2 || '',
                              city: address.city || '',
                              state: address.state || '',
                              country: address.country || 'India',
                              postal_code: address.postal_code || ''
                              // Note: Not updating lat/lng/formatted_address/place_id in edit mode
                              // to avoid unnecessary API calls
                            }));
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h1 className="text-3xl font-bold text-glass mb-2">{currentProperty.name}</h1>
                      <p className="text-glass-muted flex items-center gap-1 mb-2">
                        <MapPin size={16} />
                        {currentProperty.address}
                      </p>
                    </div>
                  )}
                  <div className="flex flex-col gap-2 mb-4">
                    <div className="flex gap-2">
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(currentProperty.status)}`}>
                        {currentProperty.status}
                      </span>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${getPaymentStatusColor(currentProperty.paymentStatus)}`}>
                        {currentProperty.paymentStatus}
                      </span>
                    </div>
                    {(currentProperty.paymentStatus === 'pending' || currentProperty.paymentStatus === 'overdue') && dueAmount > 0 && (
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${getPaymentStatusColor(currentProperty.paymentStatus)}`}>
                        ₹{dueAmount.toLocaleString()}
                      </span>
                    )}
                    {currentProperty.leaseStatus && (
                      <span className={`px-3 py-1 rounded-full text-sm font-medium border ${getLeaseStatusColor(currentProperty.leaseStatus.status)}`}>
                        {getLeaseStatusIcon(currentProperty.leaseStatus.status)} {currentProperty.leaseStatus.message}
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="flex gap-2">
                  {!isEditMode && (
                    <Button variant="outline" size="sm" onClick={handleEnterEditMode}>
                      <Edit size={16} className="mr-1" />
                      Edit
                    </Button>
                  )}
                  <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700" onClick={() => setShowDeleteConfirm(true)}>
                    <Trash2 size={16} className="mr-1" />
                    Delete
                  </Button>
                </div>
              </div>

              {isEditMode ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  <div className="glass rounded-lg p-3">
                    <p className="text-2xl font-bold text-glass">{currentProperty.area || 0}</p>
                    <p className="text-sm text-glass-muted">sq ft</p>
                  </div>
                  {currentProperty.bedrooms && (
                    <div className="glass rounded-lg p-3">
                      <p className="text-2xl font-bold text-glass">{currentProperty.bedrooms}</p>
                      <p className="text-sm text-glass-muted">Bedrooms</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                  <div className="glass rounded-lg p-3">
                    <p className="text-2xl font-bold text-glass">₹{(currentProperty.rent || 0).toLocaleString()}</p>
                    <p className="text-sm text-glass-muted">Monthly Rent</p>
                  </div>
                  <div className="glass rounded-lg p-3">
                    <p className="text-2xl font-bold text-glass">{currentProperty.area || 0}</p>
                    <p className="text-sm text-glass-muted">sq ft</p>
                  </div>
                  {currentProperty.bedrooms && (
                    <div className="glass rounded-lg p-3">
                      <p className="text-2xl font-bold text-glass">{currentProperty.bedrooms}</p>
                      <p className="text-sm text-glass-muted">Bedrooms</p>
                    </div>
                  )}
                  <div className="glass rounded-lg p-3">
                    <p className="text-2xl font-bold text-glass">₹{(currentProperty.securityDeposit || 0).toLocaleString()}</p>
                    <p className="text-sm text-glass-muted">Security Deposit</p>
                  </div>
                  <div className="glass rounded-lg p-3">
                    <p className="text-2xl font-bold text-glass">₹{(currentProperty.maintenanceCharges || 0).toLocaleString()}</p>
                    <p className="text-sm text-glass-muted">Maintenance</p>
                  </div>
                </div>
              )}

              {/* Accumulated Rent Status Card */}
              {id && currentProperty.status === 'occupied' && (() => {
                const rentStatus = ledgerStatus || getPropertyStatus(id);
                if (!rentStatus) return null;
                
                // Determine status from amounts (computed from ledger data)
                const status = rentStatus.overdueAmount > 0 ? 'overdue' :
                              (rentStatus.pendingAmount > 0 || rentStatus.accumulatedAmount > 0) ? 'pending' :
                              'paid';
                
                return (
                  <div className="glass-card rounded-xl p-6 mb-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-glass flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-green-800" />
                        Rent Status for {selectedPeriod.label}
                      </h3>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        status === 'paid' ? 'bg-green-100 text-green-800' :
                        status === 'pending' ? 'bg-orange-100 text-orange-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {status.toUpperCase()}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                      <div className="glass rounded-lg p-4">
                        <p className="text-2xl font-bold text-orange-600">₹{rentStatus.accumulatedAmount.toLocaleString()}</p>
                        <p className="text-sm text-glass-muted">Total Balance</p>
                      </div>
                      <div className="glass rounded-lg p-4">
                        <p className="text-2xl font-bold text-orange-600">₹{rentStatus.pendingAmount.toLocaleString()}</p>
                        <p className="text-sm text-glass-muted">Pending</p>
                      </div>
                      <div className="glass rounded-lg p-4">
                        <p className="text-2xl font-bold text-red-600">₹{rentStatus.overdueAmount.toLocaleString()}</p>
                        <p className="text-sm text-glass-muted">Overdue</p>
                      </div>
                    </div>

                    {/* Monthly Breakdown Table */}
                    {rentStatus.monthlyBreakdown.length > 0 && (
                      <div className="mt-6">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-md font-semibold text-glass">Monthly Breakdown</h4>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-200">
                                <th className="text-left py-2 px-3 text-glass-muted font-medium">Month</th>
                                <th className="text-left py-2 px-3 text-glass-muted font-medium">Tenant</th>
                                <th className="text-right py-2 px-3 text-glass-muted font-medium">Due</th>
                                <th className="text-right py-2 px-3 text-glass-muted font-medium">Paid</th>
                                <th className="text-right py-2 px-3 text-glass-muted font-medium">Unpaid</th>
                                <th className="text-center py-2 px-3 text-glass-muted font-medium">Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rentStatus.monthlyBreakdown.slice(-6).map((month) => {
                                // Handle both ledger format and calculated format
                                const displayMonth = (month as any).monthName || month.month;
                                const dueAmount = (month as any).dueAmount || (month as any).rentDue || 0;
                                const paidAmount = (month as any).paidAmount || (month as any).rentPaid || 0;
                                const unpaidAmount = (month as any).unpaidAmount || (month as any).balance || 0;
                                const key = (month as any).period || `${month.month}-${month.year}`;
                                
                                // Find tenant name for this month's period
                                // Parse month/year to get period
                                let tenantName = 'N/A';
                                if (rawPropertyData?.leases) {
                                  const monthNum = typeof displayMonth === 'string' 
                                    ? new Date(`${displayMonth} 1, ${month.year}`).getMonth()
                                    : parseInt(displayMonth) - 1;
                                  const leasesForMonth = getLeasesForPeriod(
                                    rawPropertyData.leases as any[],
                                    month.year,
                                    monthNum
                                  );
                                  if (leasesForMonth.length > 0) {
                                    // Use latest lease (first in sorted array)
                                    const leaseForMonth = leasesForMonth[0] as any;
                                    tenantName = leaseForMonth.tenants?.name || 'N/A';
                                    if (!leaseForMonth.is_active) {
                                      tenantName += ' (inactive)';
                                    }
                                  }
                                }
                                
                                return (
                                  <tr key={key} className={`border-b border-gray-100`}>
                                    <td className="py-2 px-3 text-glass">
                                      <div className="flex flex-col">
                                        <span className="font-medium">{displayMonth} {month.year}</span>
                                      </div>
                                    </td>
                                    <td className="py-2 px-3 text-glass text-sm">{tenantName}</td>
                                    <td className="text-right py-2 px-3 text-glass">₹{dueAmount.toLocaleString()}</td>
                                    <td className="text-right py-2 px-3 text-green-600 font-medium">₹{paidAmount.toLocaleString()}</td>
                                    <td className="text-right py-2 px-3 text-red-600 font-medium">₹{unpaidAmount.toLocaleString()}</td>
                                    <td className="text-center py-2 px-3">
                                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                        month.status === 'paid' ? 'bg-green-100 text-green-700' :
                                        month.status === 'pending' ? 'bg-orange-100 text-orange-600' :
                                        'bg-red-100 text-red-600'
                                      }`}>
                                        {month.status}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        {rentStatus.monthlyBreakdown.length > 6 && (
                          <p className="text-xs text-glass-muted mt-2 text-center">
                            Showing last 6 months. Total: {rentStatus.monthlyBreakdown.length} months
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="border-b border-white border-opacity-20">
            <nav className="flex">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-6 py-4 text-sm font-medium transition-all duration-200 ${
                    activeTab === tab.id
                      ? 'text-glass border-b-2 border-green-800 bg-white bg-opacity-10'
                      : 'text-glass-muted hover:text-glass hover:bg-white hover:bg-opacity-5'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="p-6">
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-glass mb-3">Description</h3>
                  {isEditMode ? (
                    <div>
                      <label className="block text-sm font-medium text-glass mb-2">Property Description</label>
                      <textarea
                        value={editForm.description}
                        onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                        rows={4}
                        className="w-full px-3 py-2 rounded-lg glass-input text-glass placeholder-glass-muted"
                        placeholder="Enter property description..."
                      />
                    </div>
                  ) : (
                    <p className="text-glass-muted">{currentProperty.description}</p>
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-glass mb-3">Amenities</h3>
                  {isEditMode ? (
                    <div className="space-y-3">
                      <label className="block text-sm font-medium text-glass">Select Amenities</label>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {availableAmenities.map((amenity) => (
                          <label key={amenity} className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editForm.amenities.includes(amenity)}
                              onChange={() => handleAmenityToggle(amenity)}
                              className="rounded border-white border-opacity-30 bg-white bg-opacity-10 text-green-800 focus:ring-green-800"
                            />
                            <span className="text-sm text-glass">{amenity}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      {currentProperty.amenities.map((amenity, index) => (
                        <div key={index} className="glass rounded-lg p-2 text-center">
                          <span className="text-sm text-glass">{amenity}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-lg font-semibold text-glass mb-3">Property Details</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-glass-muted">Type:</span>
                        <span className="text-glass capitalize">{currentProperty.propertyType}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-glass-muted">Area:</span>
                        <span className="text-glass">{currentProperty.area} sq ft</span>
                      </div>
                      {currentProperty.bedrooms && (
                        <div className="flex justify-between">
                          <span className="text-glass-muted">Bedrooms:</span>
                          <span className="text-glass">{currentProperty.bedrooms}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-glass-muted">Status:</span>
                        <span className={`capitalize ${getStatusColor(currentProperty.status).split(' ')[0]}`}>
                          {currentProperty.status}
                        </span>
                      </div>
                    </div>
                  </div>

                  {(() => {
                    // Get all leases active during period under consideration
                    const leasesForPeriod = rawPropertyData?.leases && rawPropertyData.leases.length > 0 
                      ? getLeasesForPeriod(rawPropertyData.leases, periodUnderConsideration.year, periodUnderConsideration.month)
                      : [];
                    
                    if (leasesForPeriod.length === 0) {
                      return null;
                    }
                    
                    return (
                      <div>
                        <h3 className="text-lg font-semibold text-glass mb-3">Lease Information</h3>
                        <div className="space-y-4">
                          {leasesForPeriod.map((lease: any, index: number) => {
                            const leaseStatus = lease.end_date 
                              ? calculateLeaseStatus(lease.end_date) 
                              : { status: 'active' as const, message: 'Active', daysRemaining: 0, priority: 1 };
                            
                            // Override status if lease is inactive
                            if (!lease.is_active) {
                              leaseStatus.status = 'inactive';
                              leaseStatus.message = 'Lease Inactive: Ended';
                              leaseStatus.priority = 2;
                            }
                            
                            return (
                              <div key={lease.id || index} className="glass rounded-lg p-4 space-y-2">
                                {leasesForPeriod.length > 1 && (
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-medium text-glass">
                                      Lease {index + 1} {!lease.is_active && '(Inactive)'}
                                    </span>
                                    <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getLeaseStatusColor(leaseStatus.status)}`}>
                                      {getLeaseStatusIcon(leaseStatus.status)} {leaseStatus.message}
                                    </span>
                                  </div>
                                )}
                                <div className="flex justify-between">
                                  <span className="text-glass-muted">Tenant:</span>
                                  <span className="text-glass">{lease.tenants?.name || 'N/A'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-glass-muted">Start Date:</span>
                                  <span className="text-glass">{lease.start_date ? formatDateDDMMYYYY(lease.start_date) : 'Not set'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-glass-muted">End Date:</span>
                                  <span className="text-glass">{lease.end_date ? formatDateDDMMYYYY(lease.end_date) : 'Not set'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-glass-muted">Monthly Rent:</span>
                                  <span className="text-glass">₹{(lease.monthly_rent || 0).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-glass-muted">Security Deposit:</span>
                                  <span className="text-glass">₹{(lease.security_deposit || 0).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-glass-muted">Maintenance Charges:</span>
                                  <span className="text-glass">₹{(lease.maintenance_charges || 0).toLocaleString()}</span>
                                </div>
                                {!lease.is_active && (
                                  <div className="pt-2 border-t border-gray-200 mt-2">
                                    <p className="text-xs text-glass-muted">
                                      This lease is inactive and cannot be edited. Use "Add New Lease" to create a new lease.
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Gallery Tab */}
            {activeTab === 'gallery' && (
              <PropertyGallery 
                propertyId={currentProperty.id} 
                onPrimaryImageChange={(imageUrl: string) => {
                  setProperty(prev => prev ? {
                    ...prev,
                    image: imageUrl
                  } : null);
                }}
                renderModalExternally={true}
                onModalDataChange={setGalleryModalData}
              />
            )}

            {/* Payment History Tab */}
            {activeTab === 'payments' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-glass">Payment History</h3>
                  <Button 
                    className="flex items-center gap-2"
                    onClick={() => setShowRecordPayment(true)}
                  >
                    <CreditCard size={16} />
                    Record Payment
                  </Button>
                </div>

                {/* Payment History Table */}
                <div className="glass-card rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="border-b border-white border-opacity-20">
                        <tr>
                          <th className="text-left p-4 text-sm font-medium text-glass">Date</th>
                          <th className="text-left p-4 text-sm font-medium text-glass">Amount</th>
                          <th className="text-left p-4 text-sm font-medium text-glass">Type</th>
                          <th className="text-left p-4 text-sm font-medium text-glass">Paid For</th>
                          <th className="text-left p-4 text-sm font-medium text-glass">Tenant</th>
                          <th className="text-left p-4 text-sm font-medium text-glass">Method</th>
                          <th className="text-left p-4 text-sm font-medium text-glass">Reference</th>
                          <th className="text-left p-4 text-sm font-medium text-glass">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="p-8 text-center text-glass-muted">
                              No payment history found
                            </td>
                          </tr>
                        ) : (
                          payments.map((payment) => (
                            <tr key={payment.id} className="border-b border-white border-opacity-10 hover:bg-white hover:bg-opacity-5">
                              <td className="p-4 text-sm text-glass">
                                {formatDateDDMMYYYY(payment.date)}
                              </td>
                              <td className="p-4 text-sm text-glass font-medium">
                                ₹{payment.amount.toLocaleString()}
                              </td>
                              <td className="p-4 text-sm text-glass">
                                {payment.paymentType || 'Rent'}
                              </td>
                              <td className="p-4 text-sm text-glass">
                                {payment.payment_period ? (() => {
                                  // Format payment_period (YYYY-MM-DD or YYYY-MM) to readable format
                                  const period = payment.payment_period;
                                  try {
                                    const date = new Date(period);
                                    if (!isNaN(date.getTime())) {
                                      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
                                    }
                                    // Try parsing as YYYY-MM format
                                    if (period.match(/^\d{4}-\d{2}$/)) {
                                      const [year, month] = period.split('-');
                                      const monthDate = new Date(parseInt(year), parseInt(month) - 1, 1);
                                      return monthDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
                                    }
                                    return period;
                                  } catch {
                                    return period;
                                  }
                                })() : 'N/A'}
                              </td>
                              <td className="p-4 text-sm text-glass">
                                {payment.tenant || 'Unknown Tenant'}
                              </td>
                              <td className="p-4 text-sm text-glass">
                                {payment.method}
                              </td>
                              <td className="p-4 text-sm text-glass-muted">
                                {payment.reference}
                              </td>
                              <td className="p-4">
                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getPaymentStatusColor(payment.status)}`}>
                                  {getPaymentIcon(payment.status)}
                                  {payment.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Documents Tab */}
            {activeTab === 'documents' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-glass">Documents</h3>
                  <Button 
                    className="flex items-center gap-2"
                    onClick={() => {
                      setShowUploadDocument(true);
                    }}
                  >
                    <Upload size={16} />
                    Upload Document
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {documents.length === 0 ? (
                    <div className="col-span-full text-center py-8 text-glass-muted">
                      <p>No documents found</p>
                    </div>
                  ) : (
                    documents.map((document) => (
                    <div key={document.id} className="glass rounded-lg p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
                          <FileText size={20} className="text-glass" />
                        </div>
                        <div className="flex gap-1">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="p-1"
                            onClick={() => window.open(document.url, '_blank')}
                            title="View document"
                          >
                            <Eye size={14} />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="p-1"
                            onClick={() => {
                              const link = window.document.createElement('a');
                              link.href = document.url;
                              link.download = document.name;
                              link.click();
                            }}
                            title="Download document"
                          >
                            <Download size={14} />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="p-1 text-red-600 hover:text-red-700 hover:bg-red-100"
                            onClick={() => handleDeleteDocument(document.id)}
                            title="Delete document"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>
                      
                      <h4 className="font-medium text-glass mb-1">{document.name}</h4>
                      <p className="text-sm text-glass-muted mb-1">
                        {document.type} • {document.size}
                      </p>
                      {/* Lease Status Alert for Lease Agreements */}
                      {document.doc_type === 'lease' && document.leaseStatus && (
                        <div className="mb-2">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getLeaseStatusColor(document.leaseStatus.status)}`}>
                            {getLeaseStatusIcon(document.leaseStatus.status)} {document.leaseStatus.message}
                          </span>
                        </div>
                      )}
                      <p className="text-xs text-glass-muted">
                        Uploaded {getRelativeTime(document.uploadDate)}
                      </p>
                    </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Communication Log Tab */}
            {activeTab === 'communication' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-glass">Communication Log</h3>
                  <Button 
                    onClick={exportToCSV}
                    className="flex items-center gap-2"
                    disabled={filteredMessages.length === 0}
                  >
                    <Download size={16} />
                    Export CSV
                  </Button>
                </div>

                {/* Table */}
                <div className="glass-card rounded-xl overflow-hidden">
                  {filteredMessages.length === 0 ? (
                    <div className="text-center py-8 text-glass-muted">
                      <p>No communication messages found</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-glass-input">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-glass-muted uppercase tracking-wider w-32">
                              Date
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-glass-muted uppercase tracking-wider w-48">
                              Subject
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-glass-muted uppercase tracking-wider">
                              Body
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-glass-border">
                          {filteredMessages.map((message, index) => (
                            <tr key={index} className="hover:bg-glass-input/50">
                              <td className="px-4 py-3 text-sm text-glass whitespace-nowrap">
                                {formatDateDDMMYYYY(message.sent_at)}
                              </td>
                              <td className="px-4 py-3 text-sm text-glass">
                                <div className="max-w-xs truncate" title={message.Subject || 'No Subject'}>
                                  {message.Subject || 'No Subject'}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-sm text-glass-muted">
                                <div className="max-w-2xl">
                                  <div className="line-clamp-3" title={htmlToText(message.message_body)}>
                                    {htmlToText(message.message_body)}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tenant Details Tab */}
            {activeTab === 'tenant' && (
              <div className="space-y-6">
                {isEditMode ? (
                  <div className="glass rounded-xl p-6 border-2 border-orange-200">
                    <div className="flex items-start gap-3 mb-4">
                      <AlertTriangle className="w-6 h-6 text-orange-600 flex-shrink-0 mt-1" />
                      <div>
                        <h3 className="text-lg font-semibold text-glass mb-2">Tenant & Lease Information Cannot Be Edited</h3>
                        <p className="text-glass-muted mb-4">
                          To maintain accurate rental history, tenant information and lease details are locked once created. 
                          One lease represents one tenant's tenure.
                        </p>
                        <div className="space-y-3 text-sm text-glass-muted">
                          <p><strong>To change tenant or rent amount:</strong></p>
                          <ol className="list-decimal list-inside space-y-1 ml-2">
                            <li>Use the "End Current Lease" button in the Overview tab</li>
                            <li>Then use "Add New Lease" to create a new lease with the updated details</li>
                          </ol>
                          <p className="mt-3">
                            💡 <strong>Tip:</strong> This ensures your payment history and rent calculations remain accurate across tenant changes.
                          </p>
                        </div>
                      </div>
                    </div>
                    <h3 className="text-lg font-semibold text-glass mb-3 mt-6">Current Tenant Information (Read-Only)</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <Input
                        label="Tenant Name (Read-Only)"
                        type="text"
                        value={editForm.tenantName}
                        onChange={(e) => setEditForm(prev => ({ ...prev, tenantName: e.target.value }))}
                        icon={<User size={18} />}
                        placeholder="Enter tenant name"
                        disabled={true}
                      />

                      <div className="space-y-2">
                        <label className="block text-sm font-medium text-glass">Tenant Phone</label>
                        <div className="grid grid-cols-[140px_1fr] gap-3 items-start">
                          <CountryCodeSelector
                            value={editForm.tenantPhoneCountryCode}
                            onChange={(code) => {
                              setEditForm(prev => ({ 
                                ...prev, 
                                tenantPhoneCountryCode: code,
                                tenantPhone: formatPhoneNumber(code, prev.tenantPhoneNumber) || '' // Legacy field
                              }));
                            }}
                          />
                          <Input
                            label=""
                            type="tel"
                            value={editForm.tenantPhoneNumber?.toString() || ''}
                            onChange={(e) => {
                              const value = e.target.value.replace(/\D/g, ''); // Only digits
                              setEditForm(prev => ({ 
                                ...prev, 
                                tenantPhoneNumber: value ? parseInt(value, 10) : null,
                                tenantPhone: formatPhoneNumber(prev.tenantPhoneCountryCode, value ? parseInt(value, 10) : null) || '' // Legacy field
                              }));
                            }}
                            icon={<Phone size={18} />}
                            placeholder="9876543210"
                          />
                        </div>
                      </div>
                    </div>

                    <Input
                      label="Tenant Email"
                      type="email"
                      value={editForm.tenantEmail}
                      onChange={(e) => setEditForm(prev => ({ ...prev, tenantEmail: e.target.value }))}
                      icon={<Mail size={18} />}
                      placeholder="Enter email address"
                    />

                    {editForm.tenantName.trim() && (
                      <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <Input
                            label="Monthly Rent (₹)"
                            type="number"
                            value={editForm.rent || ''}
                            onChange={(e) => setEditForm(prev => ({ ...prev, rent: parseFloat(e.target.value) || 0 }))}
                            icon={<IndianRupee size={18} />}
                            placeholder="Enter monthly rent"
                            numericType="monetary"
                            min={0}
                            max={10000000}
                            required
                            disabled={true}
                          />

                          <Input
                            label="Security Deposit (₹)"
                            type="number"
                            value={editForm.securityDeposit || ''}
                            onChange={(e) => setEditForm(prev => ({ ...prev, securityDeposit: parseFloat(e.target.value) || 0 }))}
                            icon={<IndianRupee size={18} />}
                            placeholder="Enter security deposit"
                            numericType="monetary"
                            min={0}
                            max={100000000}
                            disabled={true}
                          />

                          <Input
                            label="Maintenance Charges (₹)"
                            type="number"
                            value={editForm.maintenanceCharges || ''}
                            onChange={(e) => setEditForm(prev => ({ ...prev, maintenanceCharges: parseFloat(e.target.value) || 0 }))}
                            icon={<IndianRupee size={18} />}
                            placeholder="Enter maintenance charges"
                            numericType="monetary"
                            min={0}
                            max={100000000}
                            disabled={true}
                          />
                        </div>

                        <div className="space-y-6">
                          <h4 className="font-medium text-glass">Lease Details</h4>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Input
                              label="Lease Start Date"
                              type="date"
                              value={editForm.leaseStart}
                              onChange={handleEditLeaseStartChange}
                              icon={<Calendar size={18} />}
                              disabled={true}
                            />

                            <div className="space-y-2">
                              <label className="block text-sm font-medium text-glass">Lease Duration</label>
                              <select
                                value={`${editForm.leaseDuration.value}-${editForm.leaseDuration.unit}`}
                                onChange={handleEditLeaseDurationChange}
                                className="w-full h-11 px-3 rounded-lg glass-input text-glass transition-all duration-200 opacity-60 cursor-not-allowed"
                                disabled={true}
                              >
                                <option value="6-months">6 Months</option>
                                <option value="11-months">11 Months</option>
                                <option value="1-years">1 Year</option>
                                <option value="2-years">2 Years</option>
                                <option value="3-years">3 Years</option>
                                <option value="5-years">5 Years</option>
                                <option value="0-custom">Custom</option>
                              </select>
                              <p className="text-xs text-glass-muted">
                                {editForm.leaseDuration.unit === 'custom' 
                                  ? 'Manually adjust end date below' 
                                  : 'End date will be calculated automatically'}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Input
                              label="Lease End Date"
                              type="date"
                              value={editForm.leaseEnd}
                              onChange={handleEditLeaseEndChange}
                              icon={<Calendar size={18} />}
                              disabled={true}
                            />

                            {editForm.leaseStart && editForm.leaseEnd && (
                              <div className="flex items-end">
                                <div className="glass rounded-lg p-3 w-full">
                                  <p className="text-sm text-glass-muted mb-1">Calculated Duration</p>
                                  <p className="text-lg font-semibold text-glass">
                                    {editForm.leaseDuration.unit === 'custom' 
                                      ? (() => {
                                          const months = calculateDurationMonths(editForm.leaseStart, editForm.leaseEnd);
                                          return `Custom (${months} ${months === 1 ? 'month' : 'months'})`;
                                        })()
                                      : formatDuration(editForm.leaseDuration)
                                    }
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>

                          {editForm.leaseStart && editForm.leaseEnd && (
                            <>
                              {validateLeaseDates(editForm.leaseStart, editForm.leaseEnd) ? (
                                <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
                                  <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                                  <p className="text-sm text-red-600">
                                    {validateLeaseDates(editForm.leaseStart, editForm.leaseEnd)}
                                  </p>
                                </div>
                              ) : (
                                <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-start gap-2">
                                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                                  <p className="text-sm text-green-600">
                                    Lease period: {parseDateColumn(editForm.leaseStart).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} to {parseDateColumn(editForm.leaseEnd).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                  </p>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="glass rounded-lg p-4">
                      <h4 className="font-medium text-glass mb-2">Instructions</h4>
                      <div className="text-sm text-glass-muted space-y-2">
                        <p><strong>To add a new tenant:</strong> Fill in all tenant details and lease dates, then save.</p>
                        <p><strong>To update existing tenant:</strong> Modify the tenant information and save.</p>
                        <p><strong>To deactivate tenant:</strong> Clear the tenant name field and save to mark property as vacant.</p>
                      </div>
                    </div>
                  </div>
                ) : (() => {
                  // Get all leases active during period under consideration
                  const leasesForPeriod = rawPropertyData?.leases && rawPropertyData.leases.length > 0 
                    ? getLeasesForPeriod(rawPropertyData.leases, periodUnderConsideration.year, periodUnderConsideration.month)
                    : [];
                  
                  if (leasesForPeriod.length === 0) {
                    return (
                      <div className="text-center py-12">
                        <div className="w-16 h-16 glass rounded-full flex items-center justify-center mx-auto mb-4">
                          <User size={24} className="text-glass-muted" />
                        </div>
                        <h3 className="text-lg font-semibold text-glass mb-2">No Tenant Assigned</h3>
                        <p className="text-glass-muted mb-4">This property is currently vacant</p>
                        <Button>Find Tenant</Button>
                      </div>
                    );
                  }
                  
                  return (
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold text-glass">Tenant Information</h3>
                      {leasesForPeriod.map((lease: any, index: number) => {
                        const tenant = lease.tenants;
                        if (!tenant) return null;
                        
                        const isActive = lease.is_active;
                        
                        return (
                          <div key={lease.id || index} className="glass rounded-lg p-6">
                            <div className="flex items-center justify-between mb-4">
                              <div className="flex items-center gap-4">
                                <div className="w-16 h-16 glass rounded-full flex items-center justify-center">
                                  <User size={24} className="text-glass" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h4 className="text-xl font-semibold text-glass">{tenant.name}</h4>
                                    {!isActive && (
                                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-200 text-gray-700">
                                        Inactive
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-glass-muted">{isActive ? 'Active Tenant' : 'Inactive Tenant'}</p>
                                </div>
                              </div>
                              {isActive && (
                                <div className="flex gap-2">
                                  <Button variant="outline" className="flex items-center gap-2" onClick={handleOpenMessageModal}>
                                    <Mail size={16} />
                                    Message
                                  </Button>
                                  <Button 
                                    variant="outline" 
                                    className="flex items-center gap-2 text-red-600 hover:text-red-700 hover:bg-red-100" 
                                    onClick={() => setShowDeleteTenantConfirm(true)}
                                  >
                                    <Trash2 size={16} />
                                    Remove Tenant
                                  </Button>
                                </div>
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div>
                                <h5 className="font-medium text-glass mb-3">Contact Information</h5>
                                <div className="space-y-2">
                                  <div className="flex items-center gap-2">
                                    <Phone size={16} className="text-glass-muted" />
                                    <span className="text-glass">{formatPhoneNumber(tenant.phone_country_code, tenant.phone_number) || tenant.phone || 'N/A'}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Mail size={16} className="text-glass-muted" />
                                    <span className="text-glass">{tenant.email || 'N/A'}</span>
                                  </div>
                                </div>
                              </div>

                              <div>
                                <h5 className="font-medium text-glass mb-3">Lease Details</h5>
                                <div className="space-y-2">
                                  <div className="flex items-center gap-2">
                                    <Calendar size={16} className="text-glass-muted" />
                                    <span className="text-glass">
                                      {lease.start_date ? formatDateDDMMYYYY(lease.start_date) : 'Not set'} - {lease.end_date ? formatDateDDMMYYYY(lease.end_date) : 'Not set'}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <IndianRupee size={16} className="text-glass-muted" />
                                    <span className="text-glass">₹{(lease.monthly_rent || 0).toLocaleString()}/month</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Historical Payments Wizard Modal */}
      {showHistoricalPaymentsWizard && leaseId && property?.leaseStart && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="glass-card rounded-2xl p-8 max-w-4xl w-full my-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-glass">Historical Payments</h2>
              <button
                onClick={() => setShowHistoricalPaymentsWizard(false)}
                className="p-2 hover:bg-white hover:bg-opacity-10 rounded-lg transition-colors"
                title="Close"
              >
                <X className="w-5 h-5 text-glass" />
              </button>
            </div>
            
            <HistoricalPaymentsWizard
              leaseStartDate={property.leaseStart}
              leaseEndDate={property.leaseEnd}
              monthlyRent={property.rent || 0}
              onComplete={(payments) => {
                handleSubmitHistoricalPayments(payments);
              }}
              onSkip={() => {
                setShowHistoricalPaymentsWizard(false);
              }}
            />
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {showRecordPayment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="glass-card rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-green-800" />
                  </div>
                  <h2 className="text-2xl font-bold text-glass">Record Payment</h2>
                </div>
                <button
                  onClick={() => setShowRecordPayment(false)}
                  className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
                >
                  <X size={20} className="text-glass-muted" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="glass rounded-lg p-4">
                  <h3 className="font-medium text-glass mb-2">Property Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-glass-muted">Property:</p>
                      <p className="text-glass font-medium">{currentProperty.name}</p>
                    </div>
                    <div>
                      <p className="text-glass-muted">Tenant:</p>
                      <p className="text-glass font-medium">{currentProperty.tenant}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Input
                    label="Payment Amount (₹)"
                    type="number"
                    value={paymentForm.amount || ''}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                    icon={<IndianRupee size={18} />}
                    placeholder="Enter amount"
                    numericType="monetary"
                    min={0}
                    max={100000000}
                    required
                  />

                  <Input
                    label="Payment Date"
                    type="date"
                    value={paymentForm.date}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, date: e.target.value }))}
                    icon={<Calendar size={18} />}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-glass">Payment Method</label>
                    <select
                      value={paymentForm.method}
                      onChange={(e) => setPaymentForm(prev => ({ ...prev, method: e.target.value as any }))}
                      className="w-full h-11 px-3 rounded-lg glass-input text-glass"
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

                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-glass">Payment Type</label>
                    <select
                      value={paymentForm.paymentType}
                      onChange={(e) => setPaymentForm(prev => ({ ...prev, paymentType: e.target.value as any }))}
                      className="w-full h-11 px-3 rounded-lg glass-input text-glass"
                    >
                      <option value="Rent">Rent</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Security Deposit">Security Deposit</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                {/* Payment Period Section - Only for Rent payments */}
                {paymentForm.paymentType === 'Rent' && (
                  <div className="glass rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium text-glass">Payment Period</h3>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={paymentForm.overridePeriod}
                          onChange={(e) => setPaymentForm(prev => ({ ...prev, overridePeriod: e.target.checked }))}
                          className="w-4 h-4 rounded border-glass-border bg-glass-light"
                        />
                        <span className="text-sm text-glass">Manual Override</span>
                      </label>
                    </div>
                    
                    {!paymentForm.overridePeriod && (
                      <p className="text-sm text-glass-muted">
                        Payment will be auto-allocated based on oldest unpaid period
                      </p>
                    )}
                    
                    {paymentForm.overridePeriod && (
                      <Input
                        label="Payment Period"
                        type="month"
                        value={paymentForm.paymentPeriod}
                        onChange={(e) => setPaymentForm(prev => ({ ...prev, paymentPeriod: e.target.value }))}
                        placeholder="YYYY-MM"
                      />
                    )}
                    
                    {paymentForm.paymentPeriod && (
                      <div className="p-3 glass rounded-lg">
                        <p className="text-sm text-glass-muted">Will be allocated to:</p>
                        <p className="text-base font-semibold text-glass">
                          {new Date(paymentForm.paymentPeriod + '-01').toLocaleDateString('en-US', { 
                            year: 'numeric', 
                            month: 'short' 
                          })}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Payment Type Details - Only show when "Other" is selected */}
                {paymentForm.paymentType === 'Other' && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-glass">Payment Details</label>
                    <textarea
                      value={paymentForm.paymentTypeDetails}
                      onChange={(e) => setPaymentForm(prev => ({ ...prev, paymentTypeDetails: e.target.value }))}
                      placeholder="Please specify the payment type details..."
                      className="w-full px-3 py-2 rounded-lg glass-input text-glass placeholder-glass-muted resize-none"
                      rows={3}
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Input
                    label="Reference Number"
                    type="text"
                    value={paymentForm.reference}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, reference: e.target.value }))}
                    icon={<FileText size={18} />}
                    placeholder="Transaction ID / Cheque Number"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-glass">Notes (Optional)</label>
                  <textarea
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm(prev => ({ ...prev, notes: e.target.value }))}
                    rows={3}
                    className="w-full px-3 py-2 rounded-lg glass-input text-glass placeholder-glass-muted"
                    placeholder="Add any additional notes..."
                  />
                </div>

                <div className="flex gap-4">
                  <Button
                    onClick={() => setShowRecordPayment(false)}
                    variant="outline"
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleRecordPayment}
                    loading={loading}
                    className="flex-1"
                  >
                    Record Payment
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Contact Tenant Modal */}
      {showContactTenant && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="glass-card rounded-xl max-w-2xl w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
                    <MessageCircle className="w-5 h-5 text-green-800" />
                  </div>
                  <h2 className="text-2xl font-bold text-glass">Contact Tenant</h2>
                </div>
                <button
                  onClick={() => setShowContactTenant(false)}
                  className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
                >
                  <X size={20} className="text-glass-muted" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="glass rounded-lg p-4">
                  <h3 className="font-medium text-glass mb-2">Tenant Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-glass-muted">Name:</p>
                      <p className="text-glass font-medium">{currentProperty.tenant}</p>
                    </div>
                    <div>
                      <p className="text-glass-muted">Phone:</p>
                      <p className="text-glass font-medium">{formatPhoneNumber(currentProperty.tenantPhoneCountryCode ?? null, currentProperty.tenantPhoneNumber ?? null) || currentProperty.tenantPhone || 'N/A'}</p>
                    </div>
                    <div className="md:col-span-2">
                      <p className="text-glass-muted">Email:</p>
                      <p className="text-glass font-medium">{currentProperty.tenantEmail}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-glass">Contact Method</label>
                  <div className="flex gap-4">
                    {[
                      { value: 'email', label: 'Email', icon: Mail },
                      { value: 'sms', label: 'SMS', icon: Phone },
                      { value: 'whatsapp', label: 'WhatsApp', icon: MessageCircle }
                    ].map((method) => (
                      <label key={method.value} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="contactMethod"
                          value={method.value}
                          checked={contactForm.method === method.value}
                          onChange={(e) => setContactForm(prev => ({ ...prev, method: e.target.value as any }))}
                          className="text-green-800"
                        />
                        <method.icon size={16} className="text-glass-muted" />
                        <span className="text-glass">{method.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <Input
                  label="Subject"
                  type="text"
                  value={contactForm.subject}
                  onChange={(e) => setContactForm(prev => ({ ...prev, subject: e.target.value }))}
                  placeholder="Payment reminder, maintenance request, etc."
                />

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-glass">Message</label>
                  <textarea
                    value={contactForm.message}
                    onChange={(e) => setContactForm(prev => ({ ...prev, message: e.target.value }))}
                    rows={5}
                    className="w-full px-3 py-2 rounded-lg glass-input text-glass placeholder-glass-muted"
                    placeholder="Type your message here..."
                  />
                </div>

                <div className="flex gap-4">
                  <Button
                    onClick={() => setShowContactTenant(false)}
                    variant="outline"
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleContactTenant}
                    loading={loading}
                    className="flex-1 flex items-center gap-2"
                  >
                    <Send size={16} />
                    Send Message
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload Document Modal */}
      {showUploadDocument && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4">
          <div className="glass-card rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
                    <Upload className="w-5 h-5 text-green-800" />
                  </div>
                  <h2 className="text-2xl font-bold text-glass">Upload Document</h2>
                </div>
                <button
                  onClick={() => {
                    setShowUploadDocument(false);
                    setSelectedDocType('other');
                    setUploadFiles([]);
                    setUploadProgress({});
                  }}
                  className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
                >
                  <X size={20} className="text-glass-muted" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="glass rounded-lg p-4">
                  <h3 className="font-medium text-glass mb-2">Property</h3>
                  <p className="text-glass">{currentProperty.name}</p>
                </div>

                {/* Document Type Selection */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-glass">Document Type</label>
                  <select
                    value={selectedDocType}
                    onChange={(e) => {
                      setSelectedDocType(e.target.value);
                    }}
                    className="w-full p-3 glass rounded-lg border border-white border-opacity-20 focus:border-green-800 focus:outline-none text-glass"
                  >
                    {docTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div 
                  className="border-2 border-dashed border-white border-opacity-30 rounded-lg p-6 text-center hover:border-green-800 transition-colors cursor-pointer"
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={(e) => {
                    // Only trigger if the click is directly on the drag area, not on the button
                    if (e.target === e.currentTarget) {
                      e.preventDefault();
                      e.stopPropagation();
                      if (fileInputRef.current) {
                        fileInputRef.current.click();
                      }
                    }
                  }}
                >
                  <Upload size={32} className="mx-auto text-glass-muted mb-4" />
                  <p className="text-glass-muted mb-4">
                    Drag and drop files here, or click to browse
                  </p>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xlsx,.xls"
                    onChange={handleFileUpload}
                    style={{ display: 'none' }}
                    id="document-upload"
                    ref={fileInputRef}
                  />
                  <Button 
                    variant="outline" 
                    className="cursor-pointer" 
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (fileInputRef.current) {
                        fileInputRef.current.click();
                      }
                    }}
                  >
                    Choose Files
                  </Button>
                </div>

                {uploadFiles.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-medium text-glass">Selected Files ({uploadFiles.length})</h3>
                    {uploadFiles.map((file, index) => {
                      const fileId = `${Date.now()}-${index}`;
                      const progress = uploadProgress[fileId] || 0;
                      const isUploading = uploading && progress < 100;
                      
                      return (
                        <div key={index} className="flex items-center justify-between p-3 glass rounded-lg">
                          <div className="flex items-center gap-3 flex-1">
                            <FileText size={20} className="text-glass-muted" />
                            <div className="flex-1">
                              <p className="font-medium text-glass">{file.name}</p>
                              <p className="text-sm text-glass-muted">
                                {formatFileSize(file.size)}
                              </p>
                              {isUploading && (
                                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                                  <div 
                                    className="bg-green-600 h-2 rounded-full transition-all duration-300"
                                    style={{ width: `${progress}%` }}
                                  ></div>
                                </div>
                              )}
                            </div>
                          </div>
                          {!isUploading && (
                            <button
                              onClick={() => removeFile(index)}
                              className="p-1 hover:bg-red-100 hover:bg-opacity-20 rounded transition-colors"
                            >
                              <X size={16} className="text-red-600" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex gap-4">
                  <Button
                    onClick={() => {
                      setShowUploadDocument(false);
                      setSelectedDocType('other');
                      setUploadFiles([]);
                      setUploadProgress({});
                    }}
                    variant="outline"
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleUploadDocument}
                    loading={uploading}
                    disabled={uploadFiles.length === 0 || uploading}
                    className="flex-1"
                  >
                    {uploading ? 'Uploading...' : 'Upload Documents'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* End Lease Confirmation Modal */}
      {showEndLeaseConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="glass-card rounded-xl max-w-md w-full p-6">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 glass rounded-lg flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-glass">End Current Lease</h3>
                <p className="text-glass-muted">Are you sure you want to end this lease?</p>
              </div>
            </div>
            
            {dueAmount > 0 && (
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-orange-800">
                  ⚠️ This property has ₹{dueAmount.toLocaleString()} in unpaid rent.
                </p>
              </div>
            )}
            
            <p className="text-glass-muted mb-6">
              This will mark the lease as inactive and set the property to vacant. The original lease end date will be preserved. This action cannot be undone.
            </p>
            
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setShowEndLeaseConfirm(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleEndLease}
                loading={loading}
                className="flex-1 bg-orange-600 hover:bg-orange-700"
              >
                End Lease
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Lease Confirmation Modal */}
      {showDeleteLeaseConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="glass-card rounded-xl max-w-md w-full p-6">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 glass rounded-lg flex items-center justify-center flex-shrink-0 bg-red-100">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-glass">Delete Lease Permanently</h3>
                <p className="text-glass-muted">This action cannot be undone!</p>
              </div>
            </div>
            
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
              <p className="text-sm text-red-800 font-medium mb-2">
                ⚠️ This will permanently delete:
              </p>
              <ul className="text-sm text-red-700 list-disc list-inside space-y-1">
                <li>This lease record</li>
                <li>All payment records for this lease</li>
                <li>All rent ledger entries for this lease</li>
              </ul>
            </div>
            
            <p className="text-glass-muted mb-6">
              The property will be set to vacant. If the tenant has no other active leases, they will be marked as inactive.
            </p>
            
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setShowDeleteLeaseConfirm(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleDeleteLease}
                loading={loading}
                className="flex-1 bg-red-600 hover:bg-red-700"
              >
                Delete Permanently
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Lease Modal */}
      {showAddLeaseForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="glass-card rounded-xl max-w-2xl w-full p-6 my-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-glass">Add New Lease</h2>
              <button
                onClick={() => {
                  setShowAddLeaseForm(false);
                  setUseExistingTenant(false);
                  setSelectedTenantId('');
                }}
                className="p-2 hover:bg-white hover:bg-opacity-10 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-glass" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Tenant Selection Toggle */}
              <div className="glass rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={!useExistingTenant}
                      onChange={() => {
                        setUseExistingTenant(false);
                        setSelectedTenantId('');
                      }}
                      className="w-4 h-4 text-green-800 border-gray-300 focus:ring-green-800"
                    />
                    <span className="text-glass font-medium">Create New Tenant</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={useExistingTenant}
                      onChange={() => {
                        setUseExistingTenant(true);
                        fetchPastTenants();
                      }}
                      className="w-4 h-4 text-green-800 border-gray-300 focus:ring-green-800"
                    />
                    <span className="text-glass font-medium">Use Existing Tenant</span>
                  </label>
                </div>
              </div>

              {/* Existing Tenant Selector */}
              {useExistingTenant ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-glass mb-2">Select Tenant *</label>
                    <select
                      value={selectedTenantId}
                      onChange={(e) => {
                        setSelectedTenantId(e.target.value);
                        const selected = pastTenants.find(t => t.id === e.target.value);
                        if (selected) {
                          setNewLeaseForm(prev => ({
                            ...prev,
                            tenantName: selected.name,
                            tenantPhone: formatPhoneNumber(selected.phone_country_code ?? null, selected.phone_number ?? null) || selected.phone || '', // Legacy field
                            tenantPhoneCountryCode: selected.phone_country_code ?? null,
                            tenantPhoneNumber: selected.phone_number ?? null,
                            tenantEmail: selected.email
                          }));
                        }
                      }}
                      className="w-full h-11 px-3 rounded-lg glass-input text-glass transition-all duration-200"
                    >
                      <option value="">-- Select a past tenant --</option>
                      {pastTenants.map(tenant => (
                        <option key={tenant.id} value={tenant.id}>
                          {tenant.name} - {formatPhoneNumber(tenant.phone_country_code ?? null, tenant.phone_number ?? null) || tenant.phone || 'N/A'}
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedTenantId && (
                    <div className="glass rounded-lg p-3 text-sm text-glass-muted">
                      <p><strong>Name:</strong> {newLeaseForm.tenantName}</p>
                      <p><strong>Phone:</strong> {formatPhoneNumber(newLeaseForm.tenantPhoneCountryCode, newLeaseForm.tenantPhoneNumber) || newLeaseForm.tenantPhone || 'N/A'}</p>
                      <p><strong>Email:</strong> {newLeaseForm.tenantEmail || 'Not provided'}</p>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <Input
                    label="Tenant Name *"
                    value={newLeaseForm.tenantName}
                    onChange={(e) => setNewLeaseForm(prev => ({ ...prev, tenantName: e.target.value }))}
                    icon={<User size={18} />}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-glass">Tenant Phone *</label>
                      <div className="grid grid-cols-[140px_1fr] gap-3 items-start">
                        <CountryCodeSelector
                          value={newLeaseForm.tenantPhoneCountryCode}
                          onChange={(code) => {
                            setNewLeaseForm(prev => ({ 
                              ...prev, 
                              tenantPhoneCountryCode: code,
                              tenantPhone: formatPhoneNumber(code, prev.tenantPhoneNumber) || '' // Legacy field
                            }));
                          }}
                        />
                        <Input
                          label=""
                          type="tel"
                          value={newLeaseForm.tenantPhoneNumber?.toString() || ''}
                          onChange={(e) => {
                            const value = e.target.value.replace(/\D/g, ''); // Only digits
                            setNewLeaseForm(prev => ({ 
                              ...prev, 
                              tenantPhoneNumber: value ? parseInt(value, 10) : null,
                              tenantPhone: formatPhoneNumber(prev.tenantPhoneCountryCode, value ? parseInt(value, 10) : null) || '' // Legacy field
                            }));
                          }}
                          icon={<Phone size={18} />}
                          placeholder="9876543210"
                        />
                      </div>
                    </div>
                    <Input
                      label="Tenant Email"
                      value={newLeaseForm.tenantEmail}
                      onChange={(e) => setNewLeaseForm(prev => ({ ...prev, tenantEmail: e.target.value }))}
                      icon={<Mail size={18} />}
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Lease Start Date *"
                  type="date"
                  value={newLeaseForm.leaseStart}
                  onChange={(e) => {
                    const start = e.target.value;
                    setNewLeaseForm(prev => ({
                      ...prev,
                      leaseStart: start,
                      leaseEnd: prev.leaseDuration.unit !== 'custom' ? calculateEndDate(start, prev.leaseDuration) : prev.leaseEnd
                    }));
                  }}
                  icon={<Calendar size={18} />}
                />
                <Input
                  label="Lease End Date *"
                  type="date"
                  value={newLeaseForm.leaseEnd}
                  onChange={(e) => setNewLeaseForm(prev => ({ ...prev, leaseEnd: e.target.value }))}
                  icon={<Calendar size={18} />}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <Input
                  label="Monthly Rent *"
                  type="number"
                  value={newLeaseForm.rent || ''}
                  onChange={(e) => setNewLeaseForm(prev => ({ ...prev, rent: parseFloat(e.target.value) || 0 }))}
                  icon={<IndianRupee size={18} />}
                />
                <Input
                  label="Security Deposit"
                  type="number"
                  value={newLeaseForm.securityDeposit || ''}
                  onChange={(e) => setNewLeaseForm(prev => ({ ...prev, securityDeposit: parseFloat(e.target.value) || 0 }))}
                  icon={<IndianRupee size={18} />}
                />
                <Input
                  label="Maintenance"
                  type="number"
                  value={newLeaseForm.maintenanceCharges || ''}
                  onChange={(e) => setNewLeaseForm(prev => ({ ...prev, maintenanceCharges: parseFloat(e.target.value) || 0 }))}
                  icon={<IndianRupee size={18} />}
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <Button
                variant="outline"
                onClick={() => setShowAddLeaseForm(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleAddNewLease}
                loading={loading}
                className="flex-1"
              >
                Add Lease
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="glass-card rounded-xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-glass">Delete Property</h3>
                  <p className="text-glass-muted">This action cannot be undone</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <p className="text-glass-muted">
                  Are you sure you want to delete "{currentProperty.name}"? This will permanently remove 
                  the property and all associated data including payment history and documents.
                </p>
                
                <div className="flex gap-3">
                  <Button
                    onClick={() => setShowDeleteConfirm(false)}
                    variant="outline"
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleDeleteProperty}
                    loading={loading}
                    className="flex-1 bg-red-600 hover:bg-red-700"
                  >
                    Delete Property
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Tenant Confirmation Modal */}
      {showDeleteTenantConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="glass-card rounded-xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-glass">Remove Tenant</h3>
                  <p className="text-glass-muted">This will end the lease agreement</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <p className="text-glass-muted">
                  Are you sure you want to remove "{currentProperty.tenant}" from this property? 
                  This will end the lease agreement and mark the property as vacant.
                </p>
                
                <div className="flex gap-3">
                  <Button
                    onClick={() => setShowDeleteTenantConfirm(false)}
                    variant="outline"
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleDeleteTenant}
                    loading={loading}
                    className="flex-1 bg-red-600 hover:bg-red-700"
                  >
                    Remove Tenant
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Message Composer Modal */}
      {currentProperty && (
        <MessageComposer
          isOpen={messageModalOpen}
          onClose={handleCloseMessageModal}
          propertyId={currentProperty.id}
          propertyName={currentProperty.name}
          tenantId={rawPropertyData?.leases?.[0]?.tenant_id}
          tenantName={currentProperty.tenant}
          tenantEmail={currentProperty.tenantEmail}
        />
      )}

      {/* Gallery Upload Modal - Rendered at root level */}
      {galleryModalData?.show && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4">
          <div className="glass-card rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 glass rounded-lg flex items-center justify-center">
                    <Upload className="w-5 h-5 text-green-800" />
                  </div>
                  <h2 className="text-2xl font-bold text-glass">Upload Images</h2>
                </div>
                <button
                  onClick={() => {
                    galleryModalData.setShowUploadModal(false);
                    galleryModalData.setSelectedFiles([]);
                    galleryModalData.setUploadProgress({});
                  }}
                  className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
                >
                  <X size={20} className="text-glass-muted" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="glass rounded-lg p-4">
                  <h3 className="font-medium text-glass mb-2">Property</h3>
                  <p className="text-glass">{currentProperty.name}</p>
                </div>

                {/* Drag and Drop Area */}
                <div 
                  className="border-2 border-dashed border-white border-opacity-30 rounded-lg p-6 text-center hover:border-green-800 transition-colors cursor-pointer"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.multiple = true;
                    input.accept = 'image/*';
                    input.onchange = galleryModalData.handleFileSelect;
                    input.click();
                  }}
                >
                  <Upload size={32} className="mx-auto text-glass-muted mb-4" />
                  <p className="text-glass-muted mb-4">
                    Drag and drop images here, or click to browse
                  </p>
                  <Button variant="outline">
                    Choose Images
                  </Button>
                </div>

                {/* Selected Files */}
                {galleryModalData.selectedFiles.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-medium text-glass">Selected Images ({galleryModalData.selectedFiles.length})</h3>
                    {galleryModalData.selectedFiles.map((file: File, index: number) => {
                      const fileId = `${Date.now()}-${index}`;
                      const progress = galleryModalData.uploadProgress[fileId] || 0;
                      const isUploading = galleryModalData.uploading && progress < 100;
                      
                      return (
                        <div key={index} className="flex items-center justify-between p-3 glass rounded-lg">
                          <div className="flex items-center gap-3 flex-1">
                            <ImageIcon size={20} className="text-glass-muted" />
                            <div className="flex-1">
                              <p className="font-medium text-glass">{file.name}</p>
                              <p className="text-sm text-glass-muted">
                                {(file.size / 1024 / 1024).toFixed(2)} MB
                              </p>
                              {isUploading && (
                                <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                                  <div 
                                    className="bg-green-600 h-2 rounded-full transition-all duration-300"
                                    style={{ width: `${progress}%` }}
                                  ></div>
                                </div>
                              )}
                            </div>
                          </div>
                          {!isUploading && (
                            <button
                              onClick={() => galleryModalData.removeFile(index)}
                              className="p-1 hover:bg-red-100 hover:bg-opacity-20 rounded transition-colors"
                            >
                              <X size={16} className="text-red-600" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex gap-4">
                  <Button
                    onClick={() => {
                      galleryModalData.setShowUploadModal(false);
                      galleryModalData.setSelectedFiles([]);
                      galleryModalData.setUploadProgress({});
                    }}
                    variant="outline"
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={galleryModalData.handleUpload}
                    loading={galleryModalData.uploading}
                    disabled={galleryModalData.selectedFiles.length === 0 || galleryModalData.uploading}
                    className="flex-1"
                  >
                    {galleryModalData.uploading ? 'Uploading...' : 'Upload Images'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};