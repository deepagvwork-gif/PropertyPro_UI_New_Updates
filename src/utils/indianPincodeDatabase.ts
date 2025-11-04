/**
 * Indian PIN Code Database
 * Maps PIN codes to cities and states for validation
 * This is a curated subset of Indian PIN codes - can be expanded as needed
 */

export interface PincodeData {
  pincode: string;
  city: string;
  state: string;
  district?: string;
}

/**
 * Indian PIN Code Database
 * Key: PIN code (string), Value: City and State data
 * This is a subset - can be expanded with full database from data.gov.in
 */
const PINCODE_DATABASE: Record<string, PincodeData> = {
  // Major cities - Sample entries
  '500001': { pincode: '500001', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500002': { pincode: '500002', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500003': { pincode: '500003', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500004': { pincode: '500004', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500027': { pincode: '500027', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500028': { pincode: '500028', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500029': { pincode: '500029', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500030': { pincode: '500030', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500032': { pincode: '500032', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500033': { pincode: '500033', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500034': { pincode: '500034', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500035': { pincode: '500035', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500036': { pincode: '500036', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500037': { pincode: '500037', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500038': { pincode: '500038', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500039': { pincode: '500039', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500040': { pincode: '500040', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500041': { pincode: '500041', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500042': { pincode: '500042', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500043': { pincode: '500043', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500044': { pincode: '500044', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500045': { pincode: '500045', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500046': { pincode: '500046', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500047': { pincode: '500047', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500048': { pincode: '500048', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500049': { pincode: '500049', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  '500050': { pincode: '500050', city: 'Hyderabad', state: 'Telangana', district: 'Hyderabad' },
  
  // Mumbai
  '400001': { pincode: '400001', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400002': { pincode: '400002', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400003': { pincode: '400003', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400004': { pincode: '400004', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400005': { pincode: '400005', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400006': { pincode: '400006', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400007': { pincode: '400007', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400008': { pincode: '400008', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400009': { pincode: '400009', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  '400010': { pincode: '400010', city: 'Mumbai', state: 'Maharashtra', district: 'Mumbai' },
  
  // Delhi
  '110001': { pincode: '110001', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110002': { pincode: '110002', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110003': { pincode: '110003', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110004': { pincode: '110004', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110005': { pincode: '110005', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110006': { pincode: '110006', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110007': { pincode: '110007', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110008': { pincode: '110008', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110009': { pincode: '110009', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  '110010': { pincode: '110010', city: 'New Delhi', state: 'Delhi', district: 'New Delhi' },
  
  // Bangalore
  '560001': { pincode: '560001', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  '560002': { pincode: '560002', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  '560003': { pincode: '560003', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  '560004': { pincode: '560004', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  '560005': { pincode: '560005', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  '560006': { pincode: '560006', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  '560007': { pincode: '560007', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  '560008': { pincode: '560008', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  '560009': { pincode: '560009', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  '560010': { pincode: '560010', city: 'Bangalore', state: 'Karnataka', district: 'Bangalore' },
  
  // Chennai
  '600001': { pincode: '600001', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '600002': { pincode: '600002', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '600003': { pincode: '600003', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '600004': { pincode: '600004', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '600005': { pincode: '600005', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '600006': { pincode: '600006', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '600007': { pincode: '600007', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '600008': { pincode: '600008', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '600009': { pincode: '600009', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  '600010': { pincode: '600010', city: 'Chennai', state: 'Tamil Nadu', district: 'Chennai' },
  
  // Kolkata
  '700001': { pincode: '700001', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '700002': { pincode: '700002', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '700003': { pincode: '700003', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '700004': { pincode: '700004', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '700005': { pincode: '700005', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '700006': { pincode: '700006', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '700007': { pincode: '700007', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '700008': { pincode: '700008', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '700009': { pincode: '700009', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  '700010': { pincode: '700010', city: 'Kolkata', state: 'West Bengal', district: 'Kolkata' },
  
  // Pune
  '411001': { pincode: '411001', city: 'Pune', state: 'Maharashtra', district: 'Pune' },
  '411002': { pincode: '411002', city: 'Pune', state: 'Maharashtra', district: 'Pune' },
  '411003': { pincode: '411003', city: 'Pune', state: 'Maharashtra', district: 'Pune' },
  '411004': { pincode: '411004', city: 'Pune', state: 'Maharashtra', district: 'Pune' },
  '411005': { pincode: '411005', city: 'Pune', state: 'Maharashtra', district: 'Pune' },
  
  // Ahmedabad
  '380001': { pincode: '380001', city: 'Ahmedabad', state: 'Gujarat', district: 'Ahmedabad' },
  '380002': { pincode: '380002', city: 'Ahmedabad', state: 'Gujarat', district: 'Ahmedabad' },
  '380003': { pincode: '380003', city: 'Ahmedabad', state: 'Gujarat', district: 'Ahmedabad' },
  '380004': { pincode: '380004', city: 'Ahmedabad', state: 'Gujarat', district: 'Ahmedabad' },
  '380005': { pincode: '380005', city: 'Ahmedabad', state: 'Gujarat', district: 'Ahmedabad' },
  
  // Jaipur
  '302001': { pincode: '302001', city: 'Jaipur', state: 'Rajasthan', district: 'Jaipur' },
  '302002': { pincode: '302002', city: 'Jaipur', state: 'Rajasthan', district: 'Jaipur' },
  '302003': { pincode: '302003', city: 'Jaipur', state: 'Rajasthan', district: 'Jaipur' },
  '302004': { pincode: '302004', city: 'Jaipur', state: 'Rajasthan', district: 'Jaipur' },
  '302005': { pincode: '302005', city: 'Jaipur', state: 'Rajasthan', district: 'Jaipur' },
  
  // Surat
  '395001': { pincode: '395001', city: 'Surat', state: 'Gujarat', district: 'Surat' },
  '395002': { pincode: '395002', city: 'Surat', state: 'Gujarat', district: 'Surat' },
  '395003': { pincode: '395003', city: 'Surat', state: 'Gujarat', district: 'Surat' },
  
  // Lucknow
  '226001': { pincode: '226001', city: 'Lucknow', state: 'Uttar Pradesh', district: 'Lucknow' },
  '226002': { pincode: '226002', city: 'Lucknow', state: 'Uttar Pradesh', district: 'Lucknow' },
  '226003': { pincode: '226003', city: 'Lucknow', state: 'Uttar Pradesh', district: 'Lucknow' },
  
  // Kanpur
  '208001': { pincode: '208001', city: 'Kanpur', state: 'Uttar Pradesh', district: 'Kanpur' },
  '208002': { pincode: '208002', city: 'Kanpur', state: 'Uttar Pradesh', district: 'Kanpur' },
  
  // Nagpur
  '440001': { pincode: '440001', city: 'Nagpur', state: 'Maharashtra', district: 'Nagpur' },
  '440002': { pincode: '440002', city: 'Nagpur', state: 'Maharashtra', district: 'Nagpur' },
  
  // Indore
  '452001': { pincode: '452001', city: 'Indore', state: 'Madhya Pradesh', district: 'Indore' },
  '452002': { pincode: '452002', city: 'Indore', state: 'Madhya Pradesh', district: 'Indore' },
  
  // Thane
  '400601': { pincode: '400601', city: 'Thane', state: 'Maharashtra', district: 'Thane' },
  '400602': { pincode: '400602', city: 'Thane', state: 'Maharashtra', district: 'Thane' },
  
  // Bhopal
  '462001': { pincode: '462001', city: 'Bhopal', state: 'Madhya Pradesh', district: 'Bhopal' },
  '462002': { pincode: '462002', city: 'Bhopal', state: 'Madhya Pradesh', district: 'Bhopal' },
  
  // Visakhapatnam
  '530001': { pincode: '530001', city: 'Visakhapatnam', state: 'Andhra Pradesh', district: 'Visakhapatnam' },
  '530002': { pincode: '530002', city: 'Visakhapatnam', state: 'Andhra Pradesh', district: 'Visakhapatnam' },
  
  // Patna
  '800001': { pincode: '800001', city: 'Patna', state: 'Bihar', district: 'Patna' },
  '800002': { pincode: '800002', city: 'Patna', state: 'Bihar', district: 'Patna' },
  
  // Vadodara
  '390001': { pincode: '390001', city: 'Vadodara', state: 'Gujarat', district: 'Vadodara' },
  '390002': { pincode: '390002', city: 'Vadodara', state: 'Gujarat', district: 'Vadodara' },
  
  // Ghaziabad
  '201001': { pincode: '201001', city: 'Ghaziabad', state: 'Uttar Pradesh', district: 'Ghaziabad' },
  '201002': { pincode: '201002', city: 'Ghaziabad', state: 'Uttar Pradesh', district: 'Ghaziabad' },
  
  // Ludhiana
  '141001': { pincode: '141001', city: 'Ludhiana', state: 'Punjab', district: 'Ludhiana' },
  '141002': { pincode: '141002', city: 'Ludhiana', state: 'Punjab', district: 'Ludhiana' },
  
  // Agra
  '282001': { pincode: '282001', city: 'Agra', state: 'Uttar Pradesh', district: 'Agra' },
  '282002': { pincode: '282002', city: 'Agra', state: 'Uttar Pradesh', district: 'Agra' },
  
  // Nashik
  '422001': { pincode: '422001', city: 'Nashik', state: 'Maharashtra', district: 'Nashik' },
  '422002': { pincode: '422002', city: 'Nashik', state: 'Maharashtra', district: 'Nashik' },
  
  // Faridabad
  '121001': { pincode: '121001', city: 'Faridabad', state: 'Haryana', district: 'Faridabad' },
  '121002': { pincode: '121002', city: 'Faridabad', state: 'Haryana', district: 'Faridabad' },
  
  // Meerut
  '250001': { pincode: '250001', city: 'Meerut', state: 'Uttar Pradesh', district: 'Meerut' },
  '250002': { pincode: '250002', city: 'Meerut', state: 'Uttar Pradesh', district: 'Meerut' },
  
  // Rajkot
  '360001': { pincode: '360001', city: 'Rajkot', state: 'Gujarat', district: 'Rajkot' },
  '360002': { pincode: '360002', city: 'Rajkot', state: 'Gujarat', district: 'Rajkot' },
  
  // Varanasi
  '221001': { pincode: '221001', city: 'Varanasi', state: 'Uttar Pradesh', district: 'Varanasi' },
  '221002': { pincode: '221002', city: 'Varanasi', state: 'Uttar Pradesh', district: 'Varanasi' },
  
  // Srinagar
  '190001': { pincode: '190001', city: 'Srinagar', state: 'Jammu and Kashmir', district: 'Srinagar' },
  '190002': { pincode: '190002', city: 'Srinagar', state: 'Jammu and Kashmir', district: 'Srinagar' },
  
  // Amritsar
  '143001': { pincode: '143001', city: 'Amritsar', state: 'Punjab', district: 'Amritsar' },
  '143002': { pincode: '143002', city: 'Amritsar', state: 'Punjab', district: 'Amritsar' },
  
  // Chandigarh
  '160001': { pincode: '160001', city: 'Chandigarh', state: 'Chandigarh', district: 'Chandigarh' },
  '160002': { pincode: '160002', city: 'Chandigarh', state: 'Chandigarh', district: 'Chandigarh' },
  
  // Coimbatore
  '641001': { pincode: '641001', city: 'Coimbatore', state: 'Tamil Nadu', district: 'Coimbatore' },
  '641002': { pincode: '641002', city: 'Coimbatore', state: 'Tamil Nadu', district: 'Coimbatore' },
  
  // Jodhpur
  '342001': { pincode: '342001', city: 'Jodhpur', state: 'Rajasthan', district: 'Jodhpur' },
  '342002': { pincode: '342002', city: 'Jodhpur', state: 'Rajasthan', district: 'Jodhpur' },
  
  // Madurai
  '625001': { pincode: '625001', city: 'Madurai', state: 'Tamil Nadu', district: 'Madurai' },
  '625002': { pincode: '625002', city: 'Madurai', state: 'Tamil Nadu', district: 'Madurai' },
  
  // Raipur
  '492001': { pincode: '492001', city: 'Raipur', state: 'Chhattisgarh', district: 'Raipur' },
  '492002': { pincode: '492002', city: 'Raipur', state: 'Chhattisgarh', district: 'Raipur' },
  
  // Allahabad
  '211001': { pincode: '211001', city: 'Allahabad', state: 'Uttar Pradesh', district: 'Allahabad' },
  '211002': { pincode: '211002', city: 'Allahabad', state: 'Uttar Pradesh', district: 'Allahabad' },
};

/**
 * Get city and state data from PIN code
 * @param pincode - 6-digit Indian PIN code
 * @returns PincodeData if found, null otherwise
 */
export const getCityStateFromPincode = (pincode: string): PincodeData | null => {
  const normalizedPincode = pincode.trim();
  return PINCODE_DATABASE[normalizedPincode] || null;
};

/**
 * Validate if city and state match the PIN code
 * @param pincode - 6-digit Indian PIN code
 * @param city - City name to validate
 * @param state - State name to validate
 * @returns true if matches, false otherwise
 */
export const validateCityStateWithPincode = (
  pincode: string,
  city: string,
  state: string
): boolean => {
  const pincodeData = getCityStateFromPincode(pincode);
  if (!pincodeData) {
    // If PIN code not in database, allow manual entry (graceful degradation)
    return true;
  }
  
  // Normalize for comparison (case-insensitive, trim whitespace)
  const normalizedCity = city.trim().toLowerCase();
  const normalizedState = state.trim().toLowerCase();
  const dbCity = pincodeData.city.toLowerCase();
  const dbState = pincodeData.state.toLowerCase();
  
  // Check if city and state match (allowing partial matches for flexibility)
  const cityMatches = normalizedCity === dbCity || dbCity.includes(normalizedCity) || normalizedCity.includes(dbCity);
  const stateMatches = normalizedState === dbState || dbState.includes(normalizedState) || normalizedState.includes(dbState);
  
  return cityMatches && stateMatches;
};

/**
 * Get suggestions for city based on PIN code
 * @param pincode - 6-digit Indian PIN code
 * @returns Suggested city name, or null if not found
 */
export const getSuggestedCityFromPincode = (pincode: string): string | null => {
  const pincodeData = getCityStateFromPincode(pincode);
  return pincodeData?.city || null;
};

/**
 * Get suggestions for state based on PIN code
 * @param pincode - 6-digit Indian PIN code
 * @returns Suggested state name, or null if not found
 */
export const getSuggestedStateFromPincode = (pincode: string): string | null => {
  const pincodeData = getCityStateFromPincode(pincode);
  return pincodeData?.state || null;
};

/**
 * Search for cities matching a partial city name
 * Useful for autocomplete suggestions
 * @param partialCity - Partial city name to search
 * @param limit - Maximum number of results (default: 10)
 * @returns Array of matching cities with their states and PIN codes
 */
export const searchCities = (partialCity: string, limit: number = 10): PincodeData[] => {
  if (!partialCity || partialCity.trim().length < 2) {
    return [];
  }
  
  const normalizedSearch = partialCity.trim().toLowerCase();
  const matches: PincodeData[] = [];
  
  // Create a Set to avoid duplicates (same city can have multiple PIN codes)
  const seenCities = new Set<string>();
  
  for (const data of Object.values(PINCODE_DATABASE)) {
    const cityName = data.city.toLowerCase();
    if (cityName.includes(normalizedSearch) && !seenCities.has(data.city)) {
      matches.push(data);
      seenCities.add(data.city);
      if (matches.length >= limit) {
        break;
      }
    }
  }
  
  return matches;
};

/**
 * Search for states matching a partial state name
 * Useful for autocomplete suggestions
 * @param partialState - Partial state name to search
 * @param limit - Maximum number of results (default: 10)
 * @returns Array of unique states
 */
export const searchStates = (partialState: string, limit: number = 10): string[] => {
  if (!partialState || partialState.trim().length < 2) {
    return [];
  }
  
  const normalizedSearch = partialState.trim().toLowerCase();
  const states = new Set<string>();
  
  for (const data of Object.values(PINCODE_DATABASE)) {
    const stateName = data.state.toLowerCase();
    if (stateName.includes(normalizedSearch)) {
      states.add(data.state);
      if (states.size >= limit) {
        break;
      }
    }
  }
  
  return Array.from(states);
};

/**
 * Validate Indian PIN code format
 * Format: 6 digits, first digit cannot be 0
 */
export const validatePincodeFormat = (pincode: string): boolean => {
  const indianPostalCodeRegex = /^[1-9][0-9]{5}$/;
  return indianPostalCodeRegex.test(pincode.trim());
};

