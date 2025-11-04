/**
 * AddressAutocomplete Component
 * Google Places Autocomplete integration for property addresses
 */

import React, { useState, useRef, useEffect } from 'react';
import { Autocomplete, useJsApiLoader } from '@react-google-maps/api';
import { MapPin, Loader2 } from 'lucide-react';
import { Input } from '../webapp-ui/Input';
import { extractAddressComponents, StructuredAddress } from '../../utils/addressUtils';

// Google Maps API configuration
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const GOOGLE_MAPS_LIBRARIES: ('places')[] = ['places'];

// Debug: Log API key status (remove in production)
if (!GOOGLE_MAPS_API_KEY) {
  console.error('❌ Google Maps API key is not set! Check your .env file.');
} else {
  console.log('✅ Google Maps API key loaded:', GOOGLE_MAPS_API_KEY.substring(0, 20) + '...');
}

interface AddressAutocompleteProps {
  onAddressSelect: (address: Partial<StructuredAddress>) => void;
  defaultValue?: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
}

export const AddressAutocomplete: React.FC<AddressAutocompleteProps> = ({
  onAddressSelect,
  defaultValue = '',
  placeholder = 'Search property address...',
  error,
  disabled = false
}) => {
  const [autocomplete, setAutocomplete] = useState<google.maps.places.Autocomplete | null>(null);
  const [inputValue, setInputValue] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load Google Maps API
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES
  });

  useEffect(() => {
    setInputValue(defaultValue);
  }, [defaultValue]);

  const onLoad = (autocompleteInstance: google.maps.places.Autocomplete) => {
    setAutocomplete(autocompleteInstance);
  };

  const onPlaceChanged = () => {
    if (autocomplete) {
      const place = autocomplete.getPlace();

      if (!place || !place.address_components) {
        console.warn('No valid place selected');
        return;
      }

      // Extract structured address from Google Places result
      const extractedAddress = extractAddressComponents(place);

      // Update input value with formatted address
      if (place.formatted_address) {
        setInputValue(place.formatted_address);
      }

      // Notify parent component
      onAddressSelect(extractedAddress);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  };

  // Show loading state while Google Maps API is loading
  if (!isLoaded) {
    return (
      <div className="relative">
        <Input
          label="Property Address"
          type="text"
          value=""
          disabled
          placeholder="Loading Google Maps..."
          icon={<Loader2 size={18} className="animate-spin text-glass-muted" />}
        />
      </div>
    );
  }

  // Show error if Google Maps API failed to load
  if (loadError) {
    return (
      <div className="relative">
        <Input
          label="Property Address"
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          placeholder={placeholder}
          icon={<MapPin size={18} />}
          error="Google Maps failed to load. Please try manual entry."
        />
      </div>
    );
  }

  return (
    <div className="relative">
      <Autocomplete
        onLoad={onLoad}
        onPlaceChanged={onPlaceChanged}
        options={{
          componentRestrictions: { country: 'in' }, // Restrict to India
          fields: ['address_components', 'geometry', 'formatted_address', 'place_id'],
          types: ['address'] // Only show full addresses, not cities/regions
        }}
      >
        <Input
          ref={inputRef}
          label="Property Address"
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          placeholder={placeholder}
          icon={<MapPin size={18} />}
          error={error}
          disabled={disabled}
        />
      </Autocomplete>

      {!error && (
        <p className="mt-1 text-xs text-glass-muted">
          Start typing to search for your property address
        </p>
      )}
    </div>
  );
};

