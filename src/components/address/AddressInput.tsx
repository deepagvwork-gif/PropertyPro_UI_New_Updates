/**
 * AddressInput Component
 * Provides Google Autocomplete search bar and manual entry fields
 * Search bar is always visible and makes API calls only when user types in it
 * Manual fields work independently without triggering API calls
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { X } from 'lucide-react';
import { AddressAutocompleteNew } from './AddressAutocompleteNew';
import { StructuredAddress, formatAddressForDisplay } from '../../utils/addressUtils';

interface AddressInputProps {
  value: Partial<StructuredAddress>;
  onChange: (address: Partial<StructuredAddress>) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
}

export const AddressInput: React.FC<AddressInputProps> = ({
  value,
  onChange,
  errors = {},
  disabled = false
}) => {
  const [searchKey, setSearchKey] = useState(0); // Key to force re-render and clear input
  // Track the last address that came from Google search (has place_id)
  // This is the ONLY value that should be displayed in the search bar
  const lastGoogleAddressRef = useRef<string | null>(null);

  // Memoize handleAddressSelect to prevent re-initialization
  const handleAddressSelect = useCallback((address: Partial<StructuredAddress>) => {
    // Mark that this address came from Google search bar (has place_id)
    if (address.place_id) {
      lastGoogleAddressRef.current = address.formatted_address || address.place_id;
    }
    onChange(address);
  }, [onChange]);

  const handleClear = () => {
    // Clear all address fields
    onChange({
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
      establishment_name: ''
    });
    
    // Reset search bar tracking
    lastGoogleAddressRef.current = null;
    
    // Force re-render of search input to clear it
    setSearchKey(prev => prev + 1);
  };

  // Check if there's any address data to clear
  const hasAddressData = !!(
    value.address_line1 ||
    value.address_line2 ||
    value.city ||
    value.state ||
    value.postal_code ||
    value.formatted_address
  );

  // Only show Google address in search bar if:
  // 1. Current value has a place_id (came from Google)
  // 2. OR it matches the last Google address we stored
  // This prevents search bar from updating when manual fields change
  const searchBarValue = (value.place_id && value.formatted_address) 
    ? value.formatted_address 
    : (lastGoogleAddressRef.current && value.place_id)
      ? lastGoogleAddressRef.current
      : '';

  // If manual fields have been modified (no place_id but has address data),
  // reset the Google address tracking so search bar doesn't show old Google address
  useEffect(() => {
    if (!value.place_id && hasAddressData && lastGoogleAddressRef.current) {
      // Manual entry detected - clear the Google address from search bar
      lastGoogleAddressRef.current = null;
    }
  }, [value.place_id, hasAddressData]);

  return (
    <div className="space-y-2">
      {/* Search bar - always visible */}
      {/* API calls only happen when user types in this search bar */}
      <AddressAutocompleteNew
        key={searchKey} // Force re-render when cleared
        onAddressSelect={handleAddressSelect}
        defaultValue={searchBarValue}
        error={errors.address_line1}
        disabled={disabled}
        placeholder="🔍 Search property address (e.g., Paragon Venkatadri Apartment, Hyderabad)"
        onClear={handleClear}
      />

      {/* Clear button */}
      {hasAddressData && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 hover:text-red-300 border border-red-500/30 hover:border-red-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <X size={16} />
            Clear
          </button>
        </div>
      )}
    </div>
  );
};

