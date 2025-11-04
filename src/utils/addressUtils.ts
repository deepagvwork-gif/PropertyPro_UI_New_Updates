/**
 * Address Utilities
 * Handles address validation, formatting, and postal code lookups
 */

export interface StructuredAddress {
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  country: string;
  postal_code: string;
  latitude?: number | null;
  longitude?: number | null;
  formatted_address?: string;
  place_id?: string;
  establishment_name?: string; // For auto-filling property name
}

export interface PostalCodeData {
  city: string;
  state: string;
  country: string;
}

/**
 * Indian postal code validation
 * Format: 6 digits (e.g., 560001)
 */
export const validateIndianPostalCode = (postalCode: string): boolean => {
  const indianPostalCodeRegex = /^[1-9][0-9]{5}$/;
  return indianPostalCodeRegex.test(postalCode.trim());
};

/**
 * Fetch city, state, country from Indian postal code
 * Uses free PostalPinCode API (api.postalpincode.in)
 */
export const fetchAddressFromPostalCode = async (
  postalCode: string
): Promise<PostalCodeData | null> => {
  try {
    // Validate postal code format first
    if (!validateIndianPostalCode(postalCode)) {
      throw new Error('Invalid postal code format');
    }

    // Call PostalPinCode API (recommended for Indian PIN codes)
    const response = await fetch(`https://api.postalpincode.in/pincode/${postalCode}`);
    
    if (!response.ok) {
      // Only log unexpected errors
      console.error('API error fetching postal code:', response.status, response.statusText);
      return null;
    }

    const data = await response.json();

    // PostalPinCode API returns array with status and PostOffice array
    // Format: [{ Status: "Success", Message: "Number of pincode(s) found:1", PostOffice: [...] }]
    if (!data || !Array.isArray(data) || data.length === 0) {
      return null;
    }

    const result = data[0];
    
    // Check if API call was successful
    if (result.Status !== 'Success' || !result.PostOffice || result.PostOffice.length === 0) {
      // No data found - will fallback to local DB
      return null;
    }

    // Get the first post office (most common)
    const postOffice = result.PostOffice[0];

    // PostalPinCode API returns: District (city), State, Name (post office name)
    return {
      city: postOffice.District || postOffice.Name || '',
      state: postOffice.State || '',
      country: 'India'
    };
  } catch (error) {
    // Only log unexpected errors (network errors, etc.)
    console.error('Error fetching postal code data:', error);
    return null;
  }
};

/**
 * Format address for display
 */
export const formatAddressForDisplay = (address: Partial<StructuredAddress>): string => {
  const parts: string[] = [];

  if (address.address_line1) parts.push(address.address_line1);
  if (address.address_line2) parts.push(address.address_line2);
  if (address.city) parts.push(address.city);
  if (address.state) parts.push(address.state);
  if (address.postal_code) parts.push(address.postal_code);
  if (address.country && address.country !== 'India') parts.push(address.country);

  return parts.join(', ');
};

/**
 * Extract address components from Google Places result
 */
export const extractAddressComponents = (
  place: google.maps.places.PlaceResult
): Partial<StructuredAddress> => {
  const addressComponents = place.address_components || [];

  const getComponent = (type: string, useShortName = false): string => {
    const component = addressComponents.find((comp) =>
      comp.types.includes(type)
    );
    return component
      ? useShortName
        ? component.short_name
        : component.long_name
      : '';
  };

  // Extract address components
  const streetNumber = getComponent('street_number'); // Usually empty for Indian addresses
  const route = getComponent('route'); // e.g., "Street No. 1"
  const sublocality1 = getComponent('sublocality_level_1'); // e.g., "Kachiguda"
  const sublocality2 = getComponent('sublocality_level_2'); // e.g., "Barkatpura"
  const subpremise = getComponent('subpremise'); // Block, apartment, suite, floor number (usually empty)
  const neighborhood = getComponent('neighborhood'); // e.g., "Rajendra Colony"
  const premise = getComponent('premise'); // e.g., "BLOCK-B" (building/block identifier)
  
  // Property name comes from place.name (e.g., "Paragon Venkatadri Apartment")
  const establishmentName = place.name || '';

  // Address Line 1: Build from premise + route + neighborhood
  // Example: "BLOCK-B, Street No. 1, Rajendra Colony"
  const addressLine1Parts: string[] = [];
  
  // Add premise first (e.g., "BLOCK-B")
  if (premise) {
    addressLine1Parts.push(premise);
  }
  
  // Add route (e.g., "Street No. 1")
  if (route) {
    addressLine1Parts.push(route);
  }
  
  // Add neighborhood (e.g., "Rajendra Colony")
  if (neighborhood) {
    addressLine1Parts.push(neighborhood);
  }
  
  let addressLine1 = addressLine1Parts.join(', ').trim();
  
  // Fallback: if no premise, try route + neighborhood
  if (!addressLine1 && route) {
    addressLine1 = neighborhood ? `${route}, ${neighborhood}` : route;
  }

  // Address Line 2: Combine sublocality levels (note: level_2 comes before level_1 in display)
  // Example: "Barkatpura, Kachiguda"
  const addressLine2Parts: string[] = [];
  
  // Add sublocality_level_2 first (e.g., "Barkatpura")
  if (sublocality2) {
    addressLine2Parts.push(sublocality2);
  }
  
  // Add sublocality_level_1 second (e.g., "Kachiguda")
  if (sublocality1) {
    addressLine2Parts.push(sublocality1);
  }
  
  let addressLine2 = addressLine2Parts.join(', ').trim();

  // Get city - prioritize locality, then administrative_area_level_2
  const city = getComponent('locality') || 
               getComponent('administrative_area_level_2') || 
               '';

  // Get state
  const state = getComponent('administrative_area_level_1') || '';

  // Get country
  const country = getComponent('country') || 'India';

  // Get postal code
  const postalCode = getComponent('postal_code') || '';

  console.log('Final parsed address:', {
    address_line1: addressLine1,
    address_line2: addressLine2,
    city,
    state,
    postalCode,
    establishment_name: establishmentName
  });

  return {
    address_line1: addressLine1,
    address_line2: addressLine2,
    city,
    state,
    country,
    postal_code: postalCode,
    latitude: place.geometry?.location?.lat() || null,
    longitude: place.geometry?.location?.lng() || null,
    formatted_address: place.formatted_address || '',
    place_id: place.place_id || '',
    // Property name comes from place.name (e.g., "Paragon Venkatadri Apartment")
    establishment_name: establishmentName
  };
};

/**
 * Validate structured address
 */
export const validateStructuredAddress = (
  address: Partial<StructuredAddress>
): { isValid: boolean; errors: Record<string, string> } => {
  const errors: Record<string, string> = {};

  if (!address.address_line1?.trim()) {
    errors.address_line1 = 'Address Line 1 is required';
  }

  if (!address.city?.trim()) {
    errors.city = 'City is required';
  }

  if (!address.state?.trim()) {
    errors.state = 'State is required';
  }

  if (!address.country?.trim()) {
    errors.country = 'Country is required';
  }

  if (!address.postal_code?.trim()) {
    errors.postal_code = 'Postal code is required';
  } else if (address.country === 'India' && !validateIndianPostalCode(address.postal_code)) {
    errors.postal_code = 'Invalid postal code format (should be 6 digits)';
  }

  if (address.latitude !== null && address.latitude !== undefined) {
    if (address.latitude < -90 || address.latitude > 90) {
      errors.latitude = 'Invalid latitude';
    }
  }

  if (address.longitude !== null && address.longitude !== undefined) {
    if (address.longitude < -180 || address.longitude > 180) {
      errors.longitude = 'Invalid longitude';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
};

/**
 * Convert legacy address string to structured format
 * For backward compatibility with existing data
 */
export const parseLegacyAddress = (legacyAddress: string): Partial<StructuredAddress> => {
  // This is a simple parser - won't be perfect but better than nothing
  // For existing data, encourage users to re-enter with Google Autocomplete
  return {
    address_line1: legacyAddress,
    formatted_address: legacyAddress
  };
};

/**
 * Major Indian cities for dropdown/autocomplete
 * Top 50 cities by population
 */
export const INDIAN_CITIES = [
  'Mumbai',
  'Delhi',
  'Bangalore',
  'Hyderabad',
  'Ahmedabad',
  'Chennai',
  'Kolkata',
  'Surat',
  'Pune',
  'Jaipur',
  'Lucknow',
  'Kanpur',
  'Nagpur',
  'Indore',
  'Thane',
  'Bhopal',
  'Visakhapatnam',
  'Pimpri-Chinchwad',
  'Patna',
  'Vadodara',
  'Ghaziabad',
  'Ludhiana',
  'Agra',
  'Nashik',
  'Faridabad',
  'Meerut',
  'Rajkot',
  'Kalyan-Dombivali',
  'Vasai-Virar',
  'Varanasi',
  'Srinagar',
  'Aurangabad',
  'Dhanbad',
  'Amritsar',
  'Navi Mumbai',
  'Allahabad',
  'Ranchi',
  'Howrah',
  'Coimbatore',
  'Jabalpur',
  'Gwalior',
  'Vijayawada',
  'Jodhpur',
  'Madurai',
  'Raipur',
  'Kota',
  'Guwahati',
  'Chandigarh',
  'Solapur',
  'Hubballi-Dharwad'
].sort();

/**
 * Indian states and union territories
 */
export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry'
].sort();

/**
 * Countries for future global expansion
 */
export const COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Singapore',
  'United Arab Emirates',
  'Saudi Arabia',
  'Qatar',
  'Kuwait'
].sort();

