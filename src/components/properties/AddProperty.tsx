import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  getCityStateFromPincode,
  validateCityStateWithPincode,
  getSuggestedCityFromPincode,
  getSuggestedStateFromPincode,
  validatePincodeFormat
} from '../../utils/indianPincodeDatabase';
import { fetchAddressFromPostalCode } from '../../utils/addressUtils';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  ArrowRight, 
  LogOut, 
  HelpCircle, 
  User, 
  Upload, 
  X, 
  MapPin, 
  IndianRupee, 
  Home, 
  Phone, 
  Mail, 
  Calendar,
  Check,
  AlertTriangle,
  Star,
  FileText,
  ExternalLink
} from 'lucide-react';
import { Button } from '../webapp-ui/Button';
import { Input } from '../webapp-ui/Input';
import { NotificationBell } from '../ui/NotificationBell';
import { Logo } from '../ui/Logo';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { getCurrentUTC, parseDateColumn } from '../../utils/timezoneUtils';
import { sanitizeText } from '../../utils/security';
import { updatePropertyCountInSettings } from '../../utils/settingsUtils';
import { checkPropertyLimit } from '../../utils/usageLimits';
import { UpgradePrompt } from '../ui/UpgradePrompt';
import { 
  calculateEndDate, 
  validateLeaseDates, 
  LeaseDuration, 
  formatDuration,
  calculateDurationMonths
} from '../../utils/leaseDuration';
import { 
  uploadPropertyImage, 
  validateImageFile, 
  formatFileSize 
} from '../../utils/propertyImages';
import { HistoricalPaymentsWizard } from './HistoricalPaymentsWizard';
import { generateLedgerEntriesForLease, allocatePaymentToLedger } from '../../utils/rentLedger';
import { AddressInput } from '../address/AddressInput';
import { StructuredAddress, validateStructuredAddress } from '../../utils/addressUtils';
import { CompactPeriodSelector } from '../common/CompactPeriodSelector';
import { CountryCodeSelector } from '../webapp-ui/CountryCodeSelector';
import { validatePhoneWithCountryCode } from '../../utils/validation';
import { formatPhoneNumber } from '../../utils/countryCodes';
import { getUserProfile } from '../../utils/settingsUtils';

interface PropertyForm {
  // Basic Details
  name: string;
  address: string; // Legacy field - kept for backward compatibility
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
  
  propertyType: 'apartment' | 'co-working-space' | 'duplex' | 'independent-house' | 'office' | 'penthouse' | 'retail-space' | 'serviced-apartment' | 'shop' | 'studio-apartment' | 'villa' | '';
  bedrooms: number;
  bathrooms: number;
  area: number;
  description: string;
  amenities: string[];
  images: Array<{ file: File; isPrimary: boolean }>;
  
  // Financial Details
  rent: number;
  securityDeposit: number;
  maintenanceCharges: number;
  
  // Tenant Details (optional)
  tenantName: string;
  tenantPhone: string; // Legacy field
  tenantPhoneCountryCode: number | null;
  tenantPhoneNumber: number | null;
  tenantEmail: string;
  leaseStart: string;
  leaseEnd: string;
  leaseDuration: LeaseDuration;
}

const initialForm: PropertyForm = {
  name: '',
  address: '', // Legacy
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
  propertyType: '',
  bedrooms: 1,
  bathrooms: 1,
  area: 0,
  description: '',
  amenities: [],
  images: [],
  rent: 0,
  securityDeposit: 0,
  maintenanceCharges: 0,
  tenantName: '',
  tenantPhone: '', // Legacy field
  tenantPhoneCountryCode: null,
  tenantPhoneNumber: null,
  tenantEmail: '',
  leaseStart: '',
  leaseEnd: '',
  leaseDuration: { value: 1, unit: 'years' }
};

const availableAmenities = [
  'Parking', 'Security', 'Gym', 'Swimming Pool', 'Garden', 'Power Backup',
  'Elevator', 'Balcony', 'Air Conditioning', 'Furnished', 'Internet', 'Clubhouse'
];

export const AddProperty: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [form, setForm] = useState<PropertyForm>(initialForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [upgradePromptData, setUpgradePromptData] = useState<{
    currentPlan: string;
    suggestedPlan?: string;
    reason: string;
  } | null>(null);
  const [historicalPayments, setHistoricalPayments] = useState<Array<{ period: string; amount: number }>>([]);
  const [createdLeaseId, setCreatedLeaseId] = useState<string | null>(null);
  const [showHistoricalPaymentPrompt, setShowHistoricalPaymentPrompt] = useState(false);
  const [showHistoricalPaymentWizard, setShowHistoricalPaymentWizard] = useState(false);
  
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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

  const steps = [
    { id: 1, title: 'Basic Details', description: 'Property information and amenities' },
    { id: 2, title: 'Financial Details', description: 'Rent and deposit information' },
    { id: 3, title: 'Tenant Details', description: 'Current tenant information (optional)' }
  ];

  const validateStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};

    if (step === 1) {
      if (!form.name.trim()) newErrors.name = 'Property name is required';
      
      // Validate structured address
      const addressValidation = validateStructuredAddress({
        address_line1: form.address_line1,
        address_line2: form.address_line2,
        city: form.city,
        state: form.state,
        country: form.country,
        postal_code: form.postal_code,
        latitude: form.latitude,
        longitude: form.longitude
      });
      
      if (!addressValidation.isValid) {
        Object.assign(newErrors, addressValidation.errors);
      }
      
      if (!form.propertyType) newErrors.propertyType = 'Property type is required';
      if (!form.area || form.area <= 0) newErrors.area = 'Area must be greater than 0';
      if (form.area > 100000) newErrors.area = 'Area cannot exceed 100,000 sq ft';
      if (!form.description.trim()) newErrors.description = 'Description is required';
      if (form.bedrooms < 0 || form.bedrooms > 50) newErrors.bedrooms = 'Bedrooms must be between 0 and 50';
      if (form.bathrooms < 0 || form.bathrooms > 50) newErrors.bathrooms = 'Bathrooms must be between 0 and 50';
    }

    if (step === 2) {
      if (!form.rent || form.rent <= 0) newErrors.rent = 'Rent must be greater than 0';
      if (form.rent > 10000000) newErrors.rent = 'Rent cannot exceed ₹10,000,000';
      if (form.securityDeposit < 0) newErrors.securityDeposit = 'Security deposit cannot be negative';
      if (form.securityDeposit > 100000000) newErrors.securityDeposit = 'Security deposit cannot exceed ₹100,000,000';
      if (form.maintenanceCharges < 0) newErrors.maintenanceCharges = 'Maintenance charges cannot be negative';
      if (form.maintenanceCharges > 100000000) newErrors.maintenanceCharges = 'Maintenance charges cannot exceed ₹100,000,000';
    }

    if (step === 3 && form.tenantName.trim()) {
      if (form.tenantName.trim()) {
        const phoneValidation = validatePhoneWithCountryCode(form.tenantPhoneCountryCode, form.tenantPhoneNumber);
        if (!phoneValidation.isValid) {
          newErrors.tenantPhoneNumber = phoneValidation.error || 'Tenant phone is required when tenant name is provided';
          if (!form.tenantPhoneCountryCode) {
            newErrors.tenantPhoneCountryCode = 'Country code is required';
          }
        }
      }
      if (!form.tenantEmail.trim()) newErrors.tenantEmail = 'Tenant email is required when tenant name is provided';
      if (!form.leaseStart) newErrors.leaseStart = 'Lease start date is required when tenant name is provided';
      if (!form.leaseEnd) newErrors.leaseEnd = 'Lease end date is required when tenant name is provided';
      
      // Validate lease dates
      const dateValidationError = validateLeaseDates(form.leaseStart, form.leaseEnd);
      if (dateValidationError) {
        newErrors.leaseEnd = dateValidationError;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    setCurrentStep(currentStep - 1);
  };

  const handleSubmit = async () => {
    if (!validateStep(3)) return;
    await createPropertyAndLease();
  };

  const createPropertyAndLease = async () => {
    // Check property limits before proceeding
    if (user?.id) {
      const limitCheck = await checkPropertyLimit(user.id);
      if (!limitCheck.allowed) {
        setUpgradePromptData({
          currentPlan: limitCheck.currentPlan || 'Unknown',
          suggestedPlan: limitCheck.suggestedPlan,
          reason: limitCheck.reason || 'Property limit reached'
        });
        setShowUpgradePrompt(true);
        return;
      }
    }

    // Sanitize form data before validation and submission
    const sanitizedForm = {
      ...form,
      name: sanitizeText(form.name),
      address: sanitizeText(form.address), // Legacy field
      address_line1: sanitizeText(form.address_line1),
      address_line2: sanitizeText(form.address_line2),
      city: sanitizeText(form.city),
      state: sanitizeText(form.state),
      description: sanitizeText(form.description),
      tenantName: sanitizeText(form.tenantName),
      tenantPhone: sanitizeText(form.tenantPhone),
      tenantEmail: sanitizeText(form.tenantEmail),
      // Numbers and select fields don't need sanitization
      area: form.area,
      bedrooms: form.bedrooms,
      bathrooms: form.bathrooms,
      rent: form.rent,
      securityDeposit: form.securityDeposit,
      maintenanceCharges: form.maintenanceCharges,
      propertyType: form.propertyType
    };
    
    // Update form with sanitized data
    setForm(sanitizedForm);
    
    if (!validateStep(3)) return;

    setLoading(true);
    setErrors({});

    try {
      // Create timestamp in UTC format for consistent storage
      const currentTime = getCurrentUTC();

      // 1. Generate a UUID for the property (client-side, to use for image path)
      const propertyId = crypto.randomUUID();

      // 2. Insert property (without rent - rent goes in leases table)
      console.log('Inserting property...');
      const { data: property, error: propError } = await supabase
        .from('properties')
        .insert({
          id: propertyId,
          owner_id: user?.id,
          name: sanitizedForm.name,
          // Legacy address field for backward compatibility
          address: sanitizedForm.formatted_address || `${sanitizedForm.address_line1}, ${sanitizedForm.city}, ${sanitizedForm.state} ${sanitizedForm.postal_code}`,
          // New structured address fields
          address_line1: sanitizedForm.address_line1,
          address_line2: sanitizedForm.address_line2,
          city: sanitizedForm.city,
          state: sanitizedForm.state,
          country: sanitizedForm.country,
          postal_code: sanitizedForm.postal_code,
          latitude: sanitizedForm.latitude,
          longitude: sanitizedForm.longitude,
          formatted_address: sanitizedForm.formatted_address,
          place_id: sanitizedForm.place_id,
          property_type: sanitizedForm.propertyType,
          bedrooms: sanitizedForm.bedrooms,
          bathrooms: sanitizedForm.bathrooms,
          area: sanitizedForm.area,
          description: sanitizedForm.description,
          amenities: sanitizedForm.amenities.join(','),
          status: sanitizedForm.tenantName.trim() ? 'occupied' : 'vacant',
          created_at: currentTime, // Local timezone timestamp
          updated_at: currentTime  // Local timezone timestamp
        })
        .select()
        .single();

      if (propError) {
        console.error('Property insert failed:', propError);
        setErrors({ submit: propError.message || 'Failed to create property' });
        setLoading(false);
        return;
      }
      console.log('Property insert success:', property);
      console.log('Property creation debug - stored timestamp:', currentTime);

      // Update property count in user settings
      if (user?.id) {
        await updatePropertyCountInSettings(user.id);
      }

      // 3. Upload images to property_images table
      if (form.images.length > 0) {
        try {
          console.log('Uploading property images to property_images table...');
          
          // Find which file should be primary before uploading
          const primaryFile = form.images.find(img => img.isPrimary);
          const primaryFileName = primaryFile?.file.name;
          
          console.log(`Primary image selected: ${primaryFileName}`);
          
          // Upload all images in parallel (faster performance)
          const uploadPromises = form.images.map(async (imageItem, index) => {
            try {
              await uploadPropertyImage(imageItem.file, propertyId, undefined, index);
            } catch (error) {
              console.error(`Error uploading image ${imageItem.file.name}:`, error);
              throw error;
            }
          });

          await Promise.all(uploadPromises);
          console.log('All images uploaded successfully');
          
          // After all uploads complete, set the correct primary image
          // Match by image_name (which stores the original file.name)
          if (primaryFileName) {
            console.log(`Setting primary image: ${primaryFileName}`);
            
            // First, unset all primary flags for this property
            await supabase
              .from('property_images')
              .update({ is_primary: false })
              .eq('property_id', propertyId);
            
            // Then set the selected image as primary by matching the file name
            const { error: setPrimaryError } = await supabase
              .from('property_images')
              .update({ is_primary: true })
              .eq('property_id', propertyId)
              .eq('image_name', primaryFileName);
            
            if (setPrimaryError) {
              console.error('Error setting primary image:', setPrimaryError);
            } else {
              console.log(`Primary image set successfully: ${primaryFileName}`);
            }
          }
          
          console.log('Image upload and primary selection complete');
        } catch (imgErr: any) {
          console.error('Image upload failed:', imgErr);
          setErrors({ submit: 'Property created but image upload failed: ' + (imgErr.message || 'Unknown error') });
          setLoading(false);
          return;
        }
      }

      // 4. Optionally insert tenant and lease
      if (form.tenantName.trim()) {
        const tenantId = crypto.randomUUID();
        console.log('Inserting tenant...');
        const { data: tenant, error: tenantError } = await supabase
          .from('tenants')
          .insert({
            id: tenantId,
            name: form.tenantName,
            phone: formatPhoneNumber(form.tenantPhoneCountryCode, form.tenantPhoneNumber) || form.tenantPhone || '', // Legacy field
            phone_country_code: form.tenantPhoneCountryCode,
            phone_number: form.tenantPhoneNumber,
            email: form.tenantEmail,
            current_property_id: propertyId,
          })
          .select()
          .single();

        if (tenantError) {
          console.error('Tenant insert failed:', tenantError);
          setErrors({ submit: tenantError.message || 'Failed to create tenant' });
          setLoading(false);
          return;
        }
        console.log('Tenant insert success:', tenant);

        const leaseId = crypto.randomUUID();
        console.log('Inserting lease...');
        const { data: lease, error: leaseError } = await supabase
          .from('leases')
          .insert({
            id: leaseId,
            property_id: propertyId,
            tenant_id: tenantId,
            start_date: form.leaseStart,
            end_date: form.leaseEnd,
            monthly_rent: form.rent,
            security_deposit: form.securityDeposit,
            maintenance_charges: form.maintenanceCharges,
            is_active: true,
            created_at: currentTime, // Local timezone timestamp
            updated_at: currentTime  // Local timezone timestamp
          })
          .select()
          .single();

        if (leaseError) {
          console.error('Lease insert failed:', leaseError);
          setErrors({ submit: leaseError.message || 'Failed to create lease' });
          setLoading(false);
          return;
        }
        console.log('Lease insert success:', lease);
        console.log('Lease creation debug - stored timestamp:', currentTime);
        
        // Generate ledger entries for the new lease
        try {
          console.log('Generating ledger entries...', {
            leaseId,
            propertyId,
            tenantId,
            ownerId: user?.id,
            leaseStart: form.leaseStart,
            leaseEnd: form.leaseEnd,
            rent: form.rent
          });
          
          await generateLedgerEntriesForLease(
            leaseId,
            propertyId,
            tenantId,
            user?.id || '',
            parseDateColumn(form.leaseStart),
            form.leaseEnd ? parseDateColumn(form.leaseEnd) : null,
            form.rent
          );
          console.log('✅ Ledger entries generated successfully');
        } catch (ledgerError: any) {
          console.error('❌ Failed to generate ledger entries:', ledgerError);
          console.error('Error details:', ledgerError.message, ledgerError.details, ledgerError.hint);
          // Non-fatal error - continue with property creation
        }
        
        // Store lease ID for historical payments wizard
        setCreatedLeaseId(leaseId);
      }

      setLoading(false);
      
      // Show historical payment prompt if property has a lease
      if (form.tenantName.trim()) {
        setShowHistoricalPaymentPrompt(true);
      } else {
        // Vacant property - navigate immediately
        navigate('/properties');
      }
    } catch (err: any) {
      console.error('Property creation failed:', err);
      setErrors({ submit: err.message || 'Failed to create property' });
      setLoading(false);
    }
  };
  
  const handleSubmitHistoricalPayments = async (payments: Array<{ period: string; amount: number }>) => {
    if (!createdLeaseId || payments.length === 0) {
      // No payments to record, just navigate
      navigate('/properties');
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
            lease_id: createdLeaseId,
            payment_amount: Number(p.amount), // Ensure it's a number
            payment_date: getCurrentUTC(), // Today's date
            payment_method: 'migrated',
            payment_type: 'Rent',
            payment_period: `${p.period}-01`, // Convert YYYY-MM to YYYY-MM-01
            status: 'completed',
            notes: 'Historical payment recorded during property onboarding'
          })
          .select()
          .single();
        
        if (paymentError) {
          console.error('Failed to insert historical payment:', paymentError);
          throw paymentError;
        }
        
        // Allocate payment to ledger
        await allocatePaymentToLedger(
          payment.id,
          createdLeaseId,
          Number(p.amount),
          new Date(),
          paymentPeriod
        );
      }
      
      setLoading(false);
      navigate('/properties');
    } catch (err: any) {
      console.error('Error submitting historical payments:', err);
      alert('Property created but failed to record historical payments: ' + err.message);
      setLoading(false);
      navigate('/properties');
    }
  };

  const handleChange = (field: keyof PropertyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    let value = e.target.value;
    
    // For numeric fields, use the enhanced validation from the Input component
    // The Input component now handles sanitization and validation internally
    const finalValue = e.target.type === 'number' ? parseFloat(value) || 0 : value;
    
    // Handle postal code with auto-suggestion for city/state
    if (field === 'postal_code') {
      const postalCode = value.trim();
      
      // Update postal code (ensure it's a string)
      setForm(prev => ({ ...prev, [field]: String(finalValue) }));
      
      // Clear previous postal code errors
      if (errors.postal_code) {
        setErrors(prev => ({ ...prev, postal_code: '' }));
      }
      
      // Validate format and auto-suggest city/state if valid
      if (postalCode.length === 6 && validatePincodeFormat(postalCode)) {
        // Try API first, then local DB, then allow manual entry
        (async () => {
          let cityData: string | null = null;
          let stateData: string | null = null;
          
          // Step 1: Try PostalPinCode API
          try {
            const apiResult = await fetchAddressFromPostalCode(postalCode);
            if (apiResult && apiResult.city && apiResult.state) {
              cityData = apiResult.city;
              stateData = apiResult.state;
              console.log('✅ PIN code found via API:', cityData, stateData);
            }
          } catch (error) {
            console.log('⚠️ API lookup failed, trying local database...', error);
          }
          
          // Step 2: Fallback to local database
          if (!cityData || !stateData) {
            const localData = getCityStateFromPincode(postalCode);
            if (localData) {
              cityData = localData.city;
              stateData = localData.state;
              console.log('✅ PIN code found in local database:', cityData, stateData);
            }
          }
          
          // Step 3: Update form with results
          setForm(prev => ({
            ...prev,
            city: prev.city || cityData || '',
            state: prev.state || stateData || ''
          }));
          
          // Step 4: Clear any errors (silent fallback - allow manual entry)
          setErrors(prev => {
            const newErrors = { ...prev };
            delete newErrors.postal_code;
            return newErrors;
          });
        })();
      } else if (postalCode.length === 6) {
        // Invalid format
        setErrors(prev => ({
          ...prev,
          postal_code: 'Invalid PIN code format. Must be 6 digits, first digit cannot be 0.'
        }));
      }
    } else if (field === 'city' || field === 'state') {
      // Validate city/state against postal code if postal code is present
      setForm(prev => {
        const updated = { ...prev, [field]: finalValue };
        
        // Validate against postal code if postal code exists
        if (updated.postal_code && updated.postal_code.trim().length === 6 && validatePincodeFormat(updated.postal_code)) {
          const isValid = validateCityStateWithPincode(
            updated.postal_code,
            updated.city || '',
            updated.state || ''
          );
          
          // Only show validation error if both city and state are entered
          if (updated.city && updated.state && !isValid) {
            setErrors(prevErrors => ({
              ...prevErrors,
              [field]: `The ${field} doesn't match the postal code. Please verify.`
            }));
          } else {
            // Clear error if validation passes
            setErrors(prevErrors => {
              const newErrors = { ...prevErrors };
              delete newErrors[field];
              return newErrors;
            });
          }
        }
        
        return updated;
      });
    } else {
      // For all other fields, just update normally
      // If it's an address field (address_line1, address_line2), clear place_id to indicate manual entry
      if (field === 'address_line1' || field === 'address_line2') {
        setForm(prev => ({ 
          ...prev, 
          [field]: finalValue,
          place_id: '', // Clear place_id to indicate manual entry (not from Google)
          formatted_address: '' // Clear formatted_address so search bar doesn't update
        }));
      } else {
        setForm(prev => ({ ...prev, [field]: finalValue }));
      }
    }
    
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Memoize address onChange to prevent re-initialization of Google Maps autocomplete
  // This is ONLY called when address is selected from Google search bar
  // Manual field changes go through handleChange, not this callback
  const handleAddressChange = useCallback((address: Partial<StructuredAddress>) => {
    console.log('Address onChange received from Google search:', address);
    
    // Check if this is a clear action (all fields empty)
    const isClear = !address.address_line1 && 
                   !address.address_line2 && 
                   !address.city && 
                   !address.formatted_address;
    
    // Auto-fill property name from address (only if not clearing)
    setForm(prev => {
      let autoPropertyName = prev.name;
      
      if (isClear) {
        // Clear property name if it was auto-filled from address
        // Only clear if it matches the last address establishment name
        autoPropertyName = '';
      } else if (!prev.name || prev.name.trim() === '') {
        if (address.establishment_name && address.establishment_name.trim()) {
          // Use the establishment name (from place.name)
          autoPropertyName = address.establishment_name;
          console.log('Setting property name from establishment_name:', autoPropertyName);
        }
      }
      
      return {
        ...prev,
        name: autoPropertyName,
        address_line1: address.address_line1 || '',
        address_line2: address.address_line2 || '',
        city: address.city || '',
        state: address.state || '',
        country: address.country || 'India',
        postal_code: address.postal_code || '',
        latitude: address.latitude || null,
        longitude: address.longitude || null,
        formatted_address: address.formatted_address || '',
        place_id: address.place_id || '' // This marks it as coming from Google
      };
    });
  }, []);

  // Handle lease start date change and auto-calculate end date
  const handleLeaseStartChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const startDate = e.target.value;
    setForm(prev => {
      const newForm = { ...prev, leaseStart: startDate };
      
      // Auto-calculate end date if duration is not custom
      if (startDate && prev.leaseDuration.unit !== 'custom') {
        newForm.leaseEnd = calculateEndDate(startDate, prev.leaseDuration);
      }
      
      return newForm;
    });
    
    // Clear any existing errors
    if (errors.leaseStart) {
      setErrors(prev => ({ ...prev, leaseStart: '', leaseEnd: '' }));
    }
  };

  // Handle lease duration change and auto-calculate end date
  const handleLeaseDurationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const [value, unit] = e.target.value.split('-');
    const duration: LeaseDuration = {
      value: parseInt(value),
      unit: unit as 'months' | 'years' | 'custom'
    };
    
    setForm(prev => {
      const newForm = { ...prev, leaseDuration: duration };
      
      // Auto-calculate end date if duration is not custom and start date is set
      if (prev.leaseStart && duration.unit !== 'custom') {
        newForm.leaseEnd = calculateEndDate(prev.leaseStart, duration);
      }
      
      return newForm;
    });
    
    // Clear any existing errors
    if (errors.leaseEnd) {
      setErrors(prev => ({ ...prev, leaseEnd: '' }));
    }
  };

  // Handle manual lease end date change - set duration to custom
  const handleLeaseEndChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const endDate = e.target.value;
    setForm(prev => {
      const newForm = { ...prev, leaseEnd: endDate };
      
      // When user manually changes end date, always set to custom
      // Use value: 0 to match the dropdown option "0-custom"
      newForm.leaseDuration = { value: 0, unit: 'custom' };
      
      return newForm;
    });
    
    // Clear any existing errors
    if (errors.leaseEnd) {
      setErrors(prev => ({ ...prev, leaseEnd: '' }));
    }
  };

  const handleAmenityToggle = (amenity: string) => {
    setForm(prev => ({
      ...prev,
      amenities: prev.amenities.includes(amenity)
        ? prev.amenities.filter(a => a !== amenity)
        : [...prev.amenities, amenity]
    }));
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleChooseFilesClick = () => {
    fileInputRef.current?.click();
  };

  // Handle file selection from input
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles: Array<{ file: File; isPrimary: boolean }> = [];
    const errorMessages: string[] = [];
    
    files.forEach(file => {
      const validation = validateImageFile(file);
      if (!validation.valid) {
        errorMessages.push(`${file.name}: ${validation.error}`);
        return;
      }
      
      validFiles.push({ file, isPrimary: false });
    });
    
    if (errorMessages.length > 0) {
      alert(errorMessages.join('\n'));
    }
    
    if (validFiles.length > 0) {
      setForm(prev => {
        const newImages = [...prev.images, ...validFiles];
        // If this is the first image, set it as primary
        if (prev.images.length === 0 && newImages.length > 0) {
          newImages[0].isPrimary = true;
        }
        return { ...prev, images: newImages };
      });
    }
    
    // Clear the input
    e.target.value = '';
  };

  // Handle drag and drop
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const files = Array.from(e.dataTransfer.files);
    const validFiles: Array<{ file: File; isPrimary: boolean }> = [];
    const errorMessages: string[] = [];
    
    files.forEach(file => {
      const validation = validateImageFile(file);
      if (!validation.valid) {
        errorMessages.push(`${file.name}: ${validation.error}`);
        return;
      }
      
      validFiles.push({ file, isPrimary: false });
    });
    
    if (errorMessages.length > 0) {
      alert(errorMessages.join('\n'));
    }
    
    if (validFiles.length > 0) {
      setForm(prev => {
        const newImages = [...prev.images, ...validFiles];
        // If this is the first image, set it as primary
        if (prev.images.length === 0 && newImages.length > 0) {
          newImages[0].isPrimary = true;
        }
        return { ...prev, images: newImages };
      });
    }
  };

  // Remove image from selection
  const removeImage = (index: number) => {
    setForm(prev => {
      const newImages = prev.images.filter((_, i) => i !== index);
      // If we removed the primary image and there are still images left,
      // make the first one primary
      if (prev.images[index].isPrimary && newImages.length > 0) {
        newImages[0].isPrimary = true;
      }
      return { ...prev, images: newImages };
    });
  };

  // Set an image as primary
  const handleSetPrimaryImage = (index: number) => {
    setForm(prev => ({
      ...prev,
      images: prev.images.map((img, i) => ({
        ...img,
        isPrimary: i === index
      }))
    }));
  };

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
          <Link to="/properties" className="text-glass-muted hover:text-glass flex items-center gap-1">
            <ArrowLeft size={16} />
            Properties
          </Link>
          <span className="text-glass-muted">/</span>
          <span className="text-glass">Add Property</span>
        </div>

        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-glass mb-2">Add New Property</h1>
          <p className="text-glass-muted">Fill in the details to add a new property to your portfolio</p>
        </div>

        {/* Progress Steps */}
        <div className="glass-card rounded-xl p-6 mb-8">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <div className="flex items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 ${
                    currentStep >= step.id
                      ? 'bg-green-800 text-white'
                      : 'glass text-glass-muted'
                  }`}>
                    {currentStep > step.id ? <Check size={16} /> : step.id}
                  </div>
                  <div className="ml-3">
                    <p className={`text-sm font-medium ${
                      currentStep >= step.id ? 'text-glass' : 'text-glass-muted'
                    }`}>
                      {step.title}
                    </p>
                    <p className="text-xs text-glass-muted">{step.description}</p>
                  </div>
                </div>
                {index < steps.length - 1 && (
                  <div className={`w-16 h-0.5 mx-4 ${
                    currentStep > step.id ? 'bg-green-800' : 'bg-white bg-opacity-20'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Form */}
        <div className="glass-card rounded-xl p-6">
          {errors.submit && (
            <div className="text-red-600 text-center mb-4">{errors.submit}</div>
          )}
          {/* Step 1: Basic Details */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-glass mb-4">Basic Property Details</h2>
              
              {/* Address Search - Simple single-line search bar */}
              <AddressInput
                value={{
                  address_line1: form.address_line1,
                  address_line2: form.address_line2,
                  city: form.city,
                  state: form.state,
                  country: form.country,
                  postal_code: form.postal_code,
                  latitude: form.latitude,
                  longitude: form.longitude,
                  formatted_address: form.formatted_address,
                  place_id: form.place_id
                }}
                onChange={handleAddressChange}
                errors={errors}
              />

              {/* Property Name and Type */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input
                  label="Property Name"
                  type="text"
                  value={form.name}
                  onChange={handleChange('name')}
                  error={errors.name}
                  icon={<Home size={18} />}
                  placeholder="e.g., Paragon Venkatadri Apartments"
                />

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-glass">Property Type</label>
                  <select
                    value={form.propertyType}
                    onChange={handleChange('propertyType')}
                    className={`w-full h-11 px-3 rounded-lg glass-input text-glass transition-all duration-200 ${
                      errors.propertyType ? 'border-red-400' : 'focus:border-white'
                    }`}
                  >
                    <option value="">Select property type</option>
                    <option value="apartment">Apartment</option>
                    <option value="co-working-space">Co-working Space</option>
                    <option value="duplex">Duplex</option>
                    <option value="independent-house">Independent House</option>
                    <option value="office">Office</option>
                    <option value="penthouse">Penthouse</option>
                    <option value="retail-space">Retail Space</option>
                    <option value="serviced-apartment">Serviced Apartment</option>
                    <option value="shop">Shop</option>
                    <option value="studio-apartment">Studio Apartment</option>
                    <option value="villa">Villa</option>
                  </select>
                  {errors.propertyType && (
                    <p className="text-sm text-red-600">{errors.propertyType}</p>
                  )}
                </div>
              </div>

              {/* Address Fields - All editable */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input
                  label="Address Line 1"
                  type="text"
                  value={form.address_line1}
                  onChange={handleChange('address_line1')}
                  error={errors.address_line1}
                  icon={<MapPin size={18} />}
                  placeholder="e.g., Block B, Street No. 1, Rajendra Colony"
                />

                <Input
                  label="Address Line 2"
                  type="text"
                  value={form.address_line2}
                  onChange={handleChange('address_line2')}
                  error={errors.address_line2}
                  placeholder="e.g., Barkatpura, Kachiguda"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Input
                  label="Postal Code"
                  type="text"
                  value={form.postal_code}
                  onChange={handleChange('postal_code')}
                  error={errors.postal_code}
                  placeholder="e.g., 500027"
                  maxLength={6}
                />

                <Input
                  label="City"
                  type="text"
                  value={form.city}
                  onChange={handleChange('city')}
                  error={errors.city}
                  placeholder={form.postal_code && getSuggestedCityFromPincode(form.postal_code) 
                    ? `Suggested: ${getSuggestedCityFromPincode(form.postal_code)}` 
                    : "e.g., Hyderabad"}
                />

                <Input
                  label="State"
                  type="text"
                  value={form.state}
                  onChange={handleChange('state')}
                  error={errors.state}
                  placeholder={form.postal_code && getSuggestedStateFromPincode(form.postal_code) 
                    ? `Suggested: ${getSuggestedStateFromPincode(form.postal_code)}` 
                    : "e.g., Telangana"}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input
                  label="Country"
                  type="text"
                  value={form.country}
                  onChange={handleChange('country')}
                  error={errors.country}
                  placeholder="e.g., India"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Input
                  label="Area (sq ft)"
                  type="number"
                  value={form.area || ''}
                  onChange={handleChange('area')}
                  error={errors.area}
                  placeholder="1200"
                  numericType="integer"
                  min={1}
                  max={100000}
                  required
                />

                <Input
                  label="Bedrooms"
                  type="number"
                  value={form.bedrooms}
                  onChange={handleChange('bedrooms')}
                  placeholder="2"
                  numericType="integer"
                  min={0}
                  max={50}
                />

                <Input
                  label="Bathrooms"
                  type="number"
                  value={form.bathrooms}
                  onChange={handleChange('bathrooms')}
                  placeholder="2"
                  numericType="integer"
                  min={0}
                  max={50}
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-glass">Description</label>
                <textarea
                  value={form.description}
                  onChange={handleChange('description')}
                  rows={4}
                  className={`w-full px-3 py-2 rounded-lg glass-input text-glass placeholder-glass-muted transition-all duration-200 ${
                    errors.description ? 'border-red-400' : 'focus:border-white'
                  }`}
                  placeholder="Describe the property, its features, and location benefits..."
                />
                {errors.description && (
                  <p className="text-sm text-red-600">{errors.description}</p>
                )}
              </div>

              <div className="space-y-3">
                <label className="block text-sm font-medium text-glass">Amenities</label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {availableAmenities.map((amenity) => (
                    <label key={amenity} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.amenities.includes(amenity)}
                        onChange={() => handleAmenityToggle(amenity)}
                        className="rounded border-white border-opacity-30 bg-white bg-opacity-10 text-green-800 focus:ring-green-800"
                      />
                      <span className="text-sm text-glass">{amenity}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-sm font-medium text-glass">Property Images</label>
                <div 
                  className="border-2 border-dashed border-white border-opacity-30 rounded-lg p-6 text-center hover:border-green-800 transition-colors cursor-pointer"
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={handleChooseFilesClick}
                >
                  <Upload size={32} className="mx-auto text-glass-muted mb-4" />
                  <p className="text-glass-muted mb-4">
                    Drag and drop images here, or click to browse
                  </p>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleImageUpload}
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                  />
                  <Button 
                    variant="outline" 
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleChooseFilesClick();
                    }}
                  >
                    Choose Images
                  </Button>
                  <p className="text-xs text-glass-muted mt-2">
                    Supported formats: JPEG, PNG, WebP, GIF (Max 10MB each)
                  </p>
                </div>
                
                {form.images.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-medium text-glass">Selected Images ({form.images.length})</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {form.images.map((imageItem, index) => (
                        <div key={index} className="relative group">
                          <div className="aspect-square relative rounded-lg overflow-hidden">
                            <img
                              src={URL.createObjectURL(imageItem.file)}
                              alt={`Property ${index + 1}`}
                              className="w-full h-full object-cover"
                            />
                            
                            {/* Primary badge */}
                            {imageItem.isPrimary && (
                              <div className="absolute top-2 left-2">
                                <div className="bg-green-600 text-white px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1">
                                  <Star size={12} fill="currentColor" />
                                  Primary
                                </div>
                              </div>
                            )}
                            
                            {/* Action buttons overlay */}
                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100">
                              <div className="flex gap-2">
                                {!imageItem.isPrimary && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleSetPrimaryImage(index);
                                    }}
                                    className="p-2 bg-white bg-opacity-20 hover:bg-opacity-30 rounded-full transition-colors"
                                    title="Set as primary"
                                  >
                                    <Star size={16} className="text-white" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    removeImage(index);
                                  }}
                                  className="p-2 bg-red-600 bg-opacity-80 hover:bg-opacity-100 rounded-full transition-colors"
                                  title="Remove image"
                                >
                                  <X size={16} className="text-white" />
                                </button>
                              </div>
                            </div>
                          </div>
                          
                          {/* Image info */}
                          <div className="mt-2">
                            <p className="text-xs text-glass truncate" title={imageItem.file.name}>
                              {imageItem.file.name}
                            </p>
                            <p className="text-xs text-glass-muted">
                              {formatFileSize(imageItem.file.size)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Financial Details */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-glass mb-4">Financial Details</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input
                  label="Monthly Rent (₹)"
                  type="number"
                  value={form.rent || ''}
                  onChange={handleChange('rent')}
                  error={errors.rent}
                  icon={<IndianRupee size={18} />}
                  placeholder="15000"
                  numericType="monetary"
                  min={0}
                  max={10000000}
                  required
                />

                <Input
                  label="Security Deposit (₹)"
                  type="number"
                  value={form.securityDeposit || ''}
                  onChange={handleChange('securityDeposit')}
                  error={errors.securityDeposit}
                  icon={<IndianRupee size={18} />}
                  placeholder="30000"
                  numericType="monetary"
                  min={0}
                  max={100000000}
                />
              </div>

              <Input
                label="Maintenance Charges (₹)"
                type="number"
                value={form.maintenanceCharges || ''}
                onChange={handleChange('maintenanceCharges')}
                error={errors.maintenanceCharges}
                icon={<IndianRupee size={18} />}
                placeholder="2000"
                numericType="monetary"
                min={0}
                max={100000000}
              />

              <div className="glass rounded-lg p-4">
                <h3 className="font-medium text-glass mb-2">Financial Summary</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-glass-muted">Monthly Rent:</span>
                    <span className="text-glass">₹{form.rent.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-glass-muted">Security Deposit:</span>
                    <span className="text-glass">₹{form.securityDeposit.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-glass-muted">Maintenance Charges:</span>
                    <span className="text-glass">₹{form.maintenanceCharges.toLocaleString()}</span>
                  </div>
                  <div className="border-t border-white border-opacity-20 pt-2 mt-2">
                    <div className="flex justify-between font-medium">
                      <span className="text-glass">Total Monthly Collection:</span>
                      <span className="text-glass">₹{(Number(form.rent) + Number(form.maintenanceCharges)).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Tenant Details */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-glass mb-2">Tenant Details</h2>
                <p className="text-glass-muted">Optional: Add current tenant information if the property is occupied</p>
              </div>
              
              <Input
                label="Tenant Name (Optional)"
                type="text"
                value={form.tenantName}
                onChange={handleChange('tenantName')}
                error={errors.tenantName}
                icon={<User size={18} />}
                placeholder="e.g., Amit Sharma"
              />

              {form.tenantName.trim() && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-glass">Tenant Phone</label>
                      <div className="grid grid-cols-[140px_1fr] gap-3 items-start">
                        <CountryCodeSelector
                          value={form.tenantPhoneCountryCode}
                          onChange={(code) => {
                            setForm(prev => ({ 
                              ...prev, 
                              tenantPhoneCountryCode: code,
                              tenantPhone: formatPhoneNumber(code, prev.tenantPhoneNumber) || '' // Legacy field
                            }));
                            if (errors.tenantPhoneCountryCode) {
                              setErrors(prev => ({ ...prev, tenantPhoneCountryCode: '' }));
                            }
                          }}
                          error={errors.tenantPhoneCountryCode}
                        />
                        <Input
                          label=""
                          type="tel"
                          value={form.tenantPhoneNumber?.toString() || ''}
                          onChange={(e) => {
                            const value = e.target.value.replace(/\D/g, ''); // Only digits
                            setForm(prev => ({
                              ...prev,
                              tenantPhoneNumber: value ? parseInt(value, 10) : null,
                              tenantPhone: formatPhoneNumber(prev.tenantPhoneCountryCode, value ? parseInt(value, 10) : null) || '' // Legacy field
                            }));
                            if (errors.tenantPhoneNumber) {
                              setErrors(prev => ({ ...prev, tenantPhoneNumber: '' }));
                            }
                          }}
                          error={errors.tenantPhoneNumber}
                          icon={<Phone size={18} />}
                          placeholder="9876543210"
                        />
                      </div>
                    </div>

                    <Input
                      label="Tenant Email"
                      type="email"
                      value={form.tenantEmail}
                      onChange={handleChange('tenantEmail')}
                      error={errors.tenantEmail}
                      icon={<Mail size={18} />}
                      placeholder="tenant@email.com"
                    />
                  </div>

                  <div className="space-y-6">
                    <h3 className="text-lg font-semibold text-glass">Lease Details</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <Input
                        label="Lease Start Date"
                        type="date"
                        value={form.leaseStart}
                        onChange={handleLeaseStartChange}
                        error={errors.leaseStart}
                        icon={<Calendar size={18} />}
                      />

                      <div className="space-y-2">
                        <label className="block text-sm font-medium text-glass">Lease Duration</label>
                        <select
                          value={`${form.leaseDuration.value}-${form.leaseDuration.unit}`}
                          onChange={handleLeaseDurationChange}
                          className="w-full h-11 px-3 rounded-lg glass-input text-glass transition-all duration-200"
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
                          {form.leaseDuration.unit === 'custom' 
                            ? 'Manually adjust end date below' 
                            : 'End date will be calculated automatically'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <Input
                        label="Lease End Date"
                        type="date"
                        value={form.leaseEnd}
                        onChange={handleLeaseEndChange}
                        error={errors.leaseEnd}
                        icon={<Calendar size={18} />}
                      />

                      {form.leaseStart && form.leaseEnd && (
                        <div className="flex items-end">
                          <div className="glass rounded-lg p-3 w-full">
                            <p className="text-sm text-glass-muted mb-1">Calculated Duration</p>
                            <p className="text-lg font-semibold text-glass">
                              {form.leaseDuration.unit === 'custom' 
                                ? (() => {
                                    const months = calculateDurationMonths(form.leaseStart, form.leaseEnd);
                                    return `Custom (${months} ${months === 1 ? 'month' : 'months'})`;
                                  })()
                                : formatDuration(form.leaseDuration)
                              }
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {errors.leaseEnd && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
                        <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-red-600">{errors.leaseEnd}</p>
                      </div>
                    )}

                    {form.leaseStart && form.leaseEnd && !errors.leaseEnd && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-start gap-2">
                        <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-green-600">
                          Lease period: {parseDateColumn(form.leaseStart).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} to {parseDateColumn(form.leaseEnd).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}

              {!form.tenantName.trim() && (
                <div className="glass rounded-lg p-6 text-center">
                  <User size={24} className="mx-auto text-glass-muted mb-2" />
                  <p className="text-glass-muted">Property will be marked as vacant</p>
                </div>
              )}
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-6 border-t border-white border-opacity-20">
            <Button
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 1 || loading}
              className="flex items-center gap-2"
            >
              <ArrowLeft size={16} />
              Previous
            </Button>

            {currentStep < 3 ? (
              <Button
                onClick={handleNext}
                disabled={loading}
                className="flex items-center gap-2"
              >
                Next
                <ArrowRight size={16} />
              </Button>
            ) : (
              <Button
                onClick={handleSubmit}
                loading={loading}
                disabled={loading}
                className="flex items-center gap-2"
              >
                Add Property
                <Check size={16} />
              </Button>
            )}
          </div>
        </div>
      </main>

      {/* Upgrade Prompt */}
      {upgradePromptData && (
        <UpgradePrompt
          isOpen={showUpgradePrompt}
          onClose={() => {
            setShowUpgradePrompt(false);
            setUpgradePromptData(null);
          }}
          currentPlan={upgradePromptData.currentPlan}
          suggestedPlan={upgradePromptData.suggestedPlan}
          reason={upgradePromptData.reason}
          userId={user?.id || ''}
          onUpgradeSuccess={() => {
            // After successful upgrade, retry property creation
            handleSubmit();
          }}
        />
      )}

      {/* Historical Payment Prompt Modal */}
      {showHistoricalPaymentPrompt && !showHistoricalPaymentWizard && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="glass-card rounded-2xl p-8 max-w-md w-full space-y-6 animate-scale-in">
            <div className="text-center">
              <div className="w-16 h-16 glass rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8 text-green-700" />
              </div>
              <h2 className="text-2xl font-bold text-glass mb-2">Property Created Successfully!</h2>
              <p className="text-glass-muted">
                Your property has been added to your portfolio.
              </p>
            </div>

            <div className="glass rounded-lg p-4 border-l-4 border-blue-500">
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                  <p className="font-medium text-glass mb-1">Record Historical Payments?</p>
                  <p className="text-glass-muted">
                    Would you like to mark past rent payments that were already received before adding this property to the system?
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowHistoricalPaymentPrompt(false);
                  navigate('/properties');
                }}
                className="flex-1"
              >
                Skip for Now
              </Button>
              <Button
                onClick={() => {
                  setShowHistoricalPaymentPrompt(false);
                  setShowHistoricalPaymentWizard(true);
                }}
                className="flex-1"
              >
                Yes, Add Payments
              </Button>
            </div>

            <p className="text-xs text-glass-muted text-center">
              You can always add historical payments later from the property details page.
            </p>
          </div>
        </div>
      )}

      {/* Historical Payment Wizard Modal */}
      {showHistoricalPaymentWizard && createdLeaseId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="glass-card rounded-2xl p-8 max-w-4xl w-full my-8 max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto pr-2">
              <HistoricalPaymentsWizard
                leaseStartDate={form.leaseStart}
                leaseEndDate={form.leaseEnd}
                monthlyRent={form.rent}
                onComplete={(payments) => {
                  handleSubmitHistoricalPayments(payments);
                }}
                onSkip={() => {
                  setShowHistoricalPaymentWizard(false);
                  navigate('/properties');
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
