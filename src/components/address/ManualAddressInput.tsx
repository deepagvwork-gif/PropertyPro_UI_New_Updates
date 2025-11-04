/**
 * ManualAddressInput Component
 * Manual address entry with postal code auto-fill helper
 */

import React, { useState, useEffect } from 'react';
import { MapPin, Search, Loader2 } from 'lucide-react';
import { Input } from '../webapp-ui/Input';
import {
  StructuredAddress,
  fetchAddressFromPostalCode,
  validateIndianPostalCode,
  INDIAN_CITIES,
  INDIAN_STATES,
  COUNTRIES
} from '../../utils/addressUtils';

interface ManualAddressInputProps {
  value: Partial<StructuredAddress>;
  onChange: (address: Partial<StructuredAddress>) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
}

export const ManualAddressInput: React.FC<ManualAddressInputProps> = ({
  value,
  onChange,
  errors = {},
  disabled = false
}) => {
  const [isLoadingPostalCode, setIsLoadingPostalCode] = useState(false);
  const [postalCodeError, setPostalCodeError] = useState<string>('');

  const handleChange = (field: keyof StructuredAddress) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    onChange({
      ...value,
      [field]: e.target.value
    });
  };

  // Auto-fill city, state, country from postal code
  const handlePostalCodeLookup = async () => {
    const postalCode = value.postal_code?.trim() || '';

    if (!postalCode) {
      setPostalCodeError('Please enter a postal code');
      return;
    }

    if (!validateIndianPostalCode(postalCode)) {
      setPostalCodeError('Invalid postal code format (should be 6 digits)');
      return;
    }

    setIsLoadingPostalCode(true);
    setPostalCodeError('');

    const result = await fetchAddressFromPostalCode(postalCode);

    setIsLoadingPostalCode(false);

    if (result) {
      onChange({
        ...value,
        city: result.city,
        state: result.state,
        country: result.country
      });
    } else {
      setPostalCodeError('Postal code not found. Please enter manually.');
    }
  };

  // Auto-lookup when postal code is 6 digits
  useEffect(() => {
    const postalCode = value.postal_code?.trim() || '';
    if (validateIndianPostalCode(postalCode) && !value.city && !value.state) {
      handlePostalCodeLookup();
    }
  }, [value.postal_code]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4">
        {/* Address Line 1 */}
        <Input
          label="Address Line 1"
          type="text"
          value={value.address_line1 || ''}
          onChange={handleChange('address_line1')}
          placeholder="House/Flat No., Street Name"
          icon={<MapPin size={18} />}
          error={errors.address_line1}
          disabled={disabled}
          required
        />

        {/* Address Line 2 */}
        <Input
          label="Address Line 2 (Optional)"
          type="text"
          value={value.address_line2 || ''}
          onChange={handleChange('address_line2')}
          placeholder="Apartment, Suite, Floor, Building"
          disabled={disabled}
        />

        {/* Postal Code with Auto-fill */}
        <div className="relative">
          <Input
            label="Postal Code"
            type="text"
            value={value.postal_code || ''}
            onChange={handleChange('postal_code')}
            placeholder="e.g., 560001"
            error={errors.postal_code || postalCodeError}
            disabled={disabled}
            required
            maxLength={6}
          />
          {isLoadingPostalCode && (
            <div className="absolute right-3 top-9">
              <Loader2 size={16} className="animate-spin text-glass-muted" />
            </div>
          )}
          {!isLoadingPostalCode && value.postal_code && validateIndianPostalCode(value.postal_code) && !value.city && (
            <button
              type="button"
              onClick={handlePostalCodeLookup}
              className="absolute right-3 top-9 text-glass-muted hover:text-glass"
            >
              <Search size={16} />
            </button>
          )}
          <p className="mt-1 text-xs text-glass-muted">
            Enter postal code to auto-fill city and state
          </p>
        </div>

        {/* City - Dropdown with common cities or text input */}
        <div>
          <label className="block text-sm font-medium text-glass mb-1">
            City <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <select
              value={value.city || ''}
              onChange={handleChange('city')}
              disabled={disabled}
              className={`w-full px-4 py-2 pr-8 bg-white/5 border ${
                errors.city ? 'border-red-500' : 'border-white/10'
              } rounded-xl text-glass focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-transparent transition-all appearance-none`}
            >
              <option value="">Select or type city</option>
              {INDIAN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg
                className="w-4 h-4 text-glass-muted"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
          {errors.city && <p className="mt-1 text-sm text-red-500">{errors.city}</p>}
        </div>

        {/* State */}
        <div>
          <label className="block text-sm font-medium text-glass mb-1">
            State <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <select
              value={value.state || ''}
              onChange={handleChange('state')}
              disabled={disabled}
              className={`w-full px-4 py-2 pr-8 bg-white/5 border ${
                errors.state ? 'border-red-500' : 'border-white/10'
              } rounded-xl text-glass focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-transparent transition-all appearance-none`}
            >
              <option value="">Select state</option>
              {INDIAN_STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg
                className="w-4 h-4 text-glass-muted"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
          {errors.state && <p className="mt-1 text-sm text-red-500">{errors.state}</p>}
        </div>

        {/* Country */}
        <div>
          <label className="block text-sm font-medium text-glass mb-1">
            Country <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <select
              value={value.country || 'India'}
              onChange={handleChange('country')}
              disabled={disabled}
              className={`w-full px-4 py-2 pr-8 bg-white/5 border ${
                errors.country ? 'border-red-500' : 'border-white/10'
              } rounded-xl text-glass focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-transparent transition-all appearance-none`}
            >
              {COUNTRIES.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg
                className="w-4 h-4 text-glass-muted"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
          {errors.country && <p className="mt-1 text-sm text-red-500">{errors.country}</p>}
        </div>
      </div>

      <div className="text-xs text-glass-muted bg-white/5 p-3 rounded-lg">
        <p className="font-medium mb-1">💡 Tip:</p>
        <p>Enter your postal code first to automatically fill city and state</p>
      </div>
    </div>
  );
};

