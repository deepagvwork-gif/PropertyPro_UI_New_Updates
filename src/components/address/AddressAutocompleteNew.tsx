/**
 * AddressAutocomplete Component - NEW PLACES API
 * Uses Google's modern PlaceAutocompleteElement (Web Component)
 * Future-proof implementation recommended by Google
 */

import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';
import { extractAddressComponents, StructuredAddress } from '../../utils/addressUtils';

// Google Maps API configuration
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

// Debug: Log API key status
if (!GOOGLE_MAPS_API_KEY) {
  console.error('❌ Google Maps API key is not set! Check your .env file.');
} else {
  console.log('✅ Google Maps API key loaded (NEW API):', GOOGLE_MAPS_API_KEY.substring(0, 20) + '...');
}

interface AddressAutocompleteProps {
  onAddressSelect: (address: Partial<StructuredAddress>) => void;
  defaultValue?: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  onClear?: () => void; // Callback when input is cleared
}

// Ensure defaultValue is always a string (never undefined)
const normalizeDefaultValue = (value?: string): string => {
  return value ?? '';
};

// Declare the custom element type for TypeScript
declare global {
  namespace JSX {
    interface IntrinsicElements {
      'gmp-place-autocomplete': any;
    }
  }
}

export const AddressAutocompleteNew: React.FC<AddressAutocompleteProps> = ({
  onAddressSelect,
  defaultValue,
  placeholder = 'Search property address...',
  error,
  disabled = false,
  onClear
}) => {
  const autocompleteRef = useRef<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [scriptError, setScriptError] = useState(false);
  const isInitializedRef = useRef(false); // Track if autocomplete is already initialized
  const onAddressSelectRef = useRef(onAddressSelect); // Store callback in ref to avoid re-initialization
  
  // Update ref when callback changes (but don't trigger re-initialization)
  useEffect(() => {
    onAddressSelectRef.current = onAddressSelect;
  }, [onAddressSelect]);
  
  // CRITICAL: Always initialize with a string to prevent controlled/uncontrolled warning
  // Normalize defaultValue BEFORE useState to ensure it's never undefined
  const [inputValue, setInputValue] = useState<string>(() => {
    return normalizeDefaultValue(defaultValue);
  });

  // Update inputValue when defaultValue changes (but ensure it's always a string)
  // Only update if it's different to prevent unnecessary updates
  // IMPORTANT: Only update if defaultValue is not empty (empty means manual entry, don't overwrite search bar)
  useEffect(() => {
    const newValue = normalizeDefaultValue(defaultValue);
    // Only update if defaultValue is provided (not empty string)
    // This prevents clearing the search bar when manual fields are updated
    if (newValue && newValue !== inputValue) {
      setInputValue(newValue);
    } else if (!newValue && inputValue) {
      // If defaultValue becomes empty and we have a value, don't clear it
      // This allows user to keep typing in search bar even if manual fields are cleared
      // Only clear if explicitly cleared via key change
    }
  }, [defaultValue]); // Removed inputValue from dependencies to prevent infinite loop

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const input = document.getElementById('address-autocomplete-input');
      const pacContainer = document.querySelector('.pac-container');
      
      if (pacContainer && input && !input.contains(event.target as Node) && !pacContainer.contains(event.target as Node)) {
        (pacContainer as HTMLElement).style.display = 'none';
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    // Load Google Maps JavaScript API dynamically
    const loadGoogleMapsScript = () => {
      // Check if already loaded and fully initialized
      if (window.google?.maps?.places?.Autocomplete) {
        setIsLoading(false);
        console.log('✅ Google Maps already loaded');
        return;
      }

      // Check if script is already being loaded
      const existingScript = document.querySelector('script[src*="maps.googleapis.com"]');
      if (existingScript) {
        // Script exists but not loaded yet - wait for it
        const checkIfLoaded = setInterval(() => {
          if (window.google?.maps?.places?.Autocomplete) {
            clearInterval(checkIfLoaded);
            setIsLoading(false);
            console.log('✅ Google Maps script loaded (was already loading)');
          }
        }, 100);

        // Cleanup after 10 seconds
        setTimeout(() => {
          clearInterval(checkIfLoaded);
          if (!window.google?.maps?.places?.Autocomplete) {
            setScriptError(true);
            console.error('❌ Google Maps script took too long to load');
          }
        }, 10000);

        existingScript.addEventListener('error', () => {
          clearInterval(checkIfLoaded);
          setScriptError(true);
        });
        return;
      }

      // Create and load script
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places&loading=async`;
      script.async = true;
      script.defer = true;
      
      let loadTimeout: NodeJS.Timeout;
      
      script.onload = () => {
        // Wait for places library to be fully initialized with timeout
        let attempts = 0;
        const maxAttempts = 50; // 5 seconds max (50 * 100ms)
        
        const checkPlacesReady = () => {
          attempts++;
          if (window.google?.maps?.places?.Autocomplete) {
            clearTimeout(loadTimeout);
            setIsLoading(false);
            console.log('✅ Google Maps script loaded successfully');
          } else if (attempts < maxAttempts) {
            // Retry after a short delay
            setTimeout(checkPlacesReady, 100);
          } else {
            clearTimeout(loadTimeout);
            setScriptError(true);
            console.error('❌ Google Maps Places library failed to initialize');
          }
        };
        
        // Start checking immediately
        checkPlacesReady();
        
        // Safety timeout
        loadTimeout = setTimeout(() => {
          if (!window.google?.maps?.places?.Autocomplete) {
            setScriptError(true);
            console.error('❌ Google Maps initialization timeout');
          }
        }, 5000);
      };
      
      script.onerror = () => {
        clearTimeout(loadTimeout);
        setScriptError(true);
        console.error('❌ Failed to load Google Maps script');
      };

      document.head.appendChild(script);
    };

    loadGoogleMapsScript();
  }, []);

  useEffect(() => {
    // Don't initialize if still loading, has error, or Google Maps not ready
    if (isLoading || scriptError || !window.google?.maps?.places?.Autocomplete) {
      return;
    }

    // Prevent re-initialization if already initialized
    if (isInitializedRef.current && autocompleteRef.current?.autocomplete) {
      return;
    }

    // Small delay to ensure DOM is ready
    const initTimer = setTimeout(() => {
      const input = document.getElementById('address-autocomplete-input') as HTMLInputElement;
      if (!input) {
        console.warn('Address input element not found');
        return;
      }

      // Double-check that places library is loaded
      if (!window.google?.maps?.places?.Autocomplete) {
        console.error('Google Maps Places library not available');
        return;
      }

      // Clean up existing autocomplete if any
      if (autocompleteRef.current?.autocomplete) {
        if (autocompleteRef.current.listener) {
          google.maps.event.removeListener(autocompleteRef.current.listener);
        }
        google.maps.event.clearInstanceListeners(autocompleteRef.current.autocomplete);
      }

      try {
        // Using Autocomplete with Places API (New) enabled
        // Note: Despite the deprecation warning, this continues to work with Places API (New)
        // The warning is for NEW customers - existing implementations continue to function
        const autocomplete = new google.maps.places.Autocomplete(input, {
          componentRestrictions: { country: 'in' }, // Restrict to India
          fields: ['address_components', 'geometry', 'formatted_address', 'place_id', 'name'],
          // Don't specify types - searches all place types (addresses, establishments, etc.)
          // This allows finding both street addresses and apartment complexes
        });

        // Listen for place selection
        const placeChangedListener = autocomplete.addListener('place_changed', () => {
          try {
            const place = autocomplete.getPlace();

            console.log('Place selected:', place);

            if (!place || !place.address_components) {
              console.warn('No valid place selected or place data incomplete', place);
              return;
            }

            // Extract structured address
            const extractedAddress = extractAddressComponents(place);
            console.log('Extracted address:', extractedAddress);
            console.log('Full place object:', JSON.stringify(place, null, 2));

            // Update input value
            if (place.formatted_address) {
              setInputValue(place.formatted_address);
            }

            // Close the autocomplete dropdown manually
            const inputElement = document.getElementById('address-autocomplete-input') as HTMLInputElement;
            if (inputElement) {
              // Blur the input to close dropdown
              inputElement.blur();
              
              // Also close any open Google Maps autocomplete panels
              const pacContainer = document.querySelector('.pac-container');
              if (pacContainer) {
                (pacContainer as HTMLElement).style.display = 'none';
              }
            }

            // Notify parent component using ref to avoid dependency issues
            onAddressSelectRef.current(extractedAddress);
          } catch (error) {
            console.error('Error handling place selection:', error);
          }
        });

        // Store listener reference for cleanup
        autocompleteRef.current = {
          autocomplete,
          listener: placeChangedListener
        };

        // Mark as initialized
        isInitializedRef.current = true;

        console.log('✅ Address autocomplete initialized');
      } catch (error) {
        console.error('Error initializing autocomplete:', error);
        setScriptError(true);
      }
    }, 100);

    // Cleanup
    return () => {
      clearTimeout(initTimer);
      // Note: We don't clean up on unmount to prevent re-initialization issues
      // Only cleanup on actual component unmount
    };
  }, [isLoading, scriptError]); // Removed onAddressSelect from dependencies

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Always ensure we set a string, never undefined
    const newValue = e.target.value || '';
    setInputValue(newValue);
    
    // If input is cleared, trigger onClear callback
    if (!newValue && onClear) {
      onClear();
    }
  };

  // Show loading state
  if (isLoading) {
    return (
      <div className="space-y-2">
        <label className="block text-sm font-medium text-glass">Property Address</label>
        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2">
            <Loader2 size={18} className="animate-spin text-glass-muted" />
          </div>
          <input
            type="text"
            value=""
            disabled
            placeholder="Loading Google Maps..."
            className="w-full h-11 pl-10 pr-3 rounded-lg bg-white/5 border border-white/10 text-glass placeholder-glass-muted"
          />
        </div>
      </div>
    );
  }

  // Show error if script failed to load
  if (scriptError) {
    return (
      <div className="space-y-2">
        <label className="block text-sm font-medium text-glass">Property Address</label>
        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2">
            <MapPin size={18} className="text-glass-muted" />
          </div>
          <input
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            placeholder={placeholder}
            disabled={disabled}
            className="w-full h-11 pl-10 pr-3 rounded-lg bg-white/5 border border-red-500/50 text-glass placeholder-glass-muted"
          />
        </div>
        <p className="text-sm text-red-500">
          Google Maps failed to load. Please check your API key and try manual entry.
        </p>
      </div>
    );
  }

  // Render autocomplete input - simple single line
  return (
    <div className="space-y-1">
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
          <MapPin size={18} className="text-glass-muted" />
        </div>
        <input
          id="address-autocomplete-input"
          type="text"
          value={inputValue || ''}
          onChange={handleInputChange}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={false}
          className={`w-full h-11 pl-10 pr-3 rounded-lg bg-white/5 border ${
            error ? 'border-red-500' : 'border-green-600'
          } text-glass placeholder-glass-muted focus:outline-none focus:ring-2 focus:ring-green-500/50 focus:border-green-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed`}
        />
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  );
};

