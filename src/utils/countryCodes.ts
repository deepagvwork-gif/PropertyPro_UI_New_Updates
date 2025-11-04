/**
 * Country codes utility
 * Provides a comprehensive list of country codes with search functionality
 */

export interface CountryCode {
  code: number;
  name: string;
  flag: string; // Emoji flag
  dialCode: string; // For display (e.g., "+91")
}

/**
 * Comprehensive list of country codes
 * Ordered by popularity (India first, then major countries, then alphabetical)
 */
export const COUNTRY_CODES: CountryCode[] = [
  // Most popular countries first
  { code: 91, name: 'India', flag: '🇮🇳', dialCode: '+91' },
  { code: 1, name: 'United States / Canada', flag: '🇺🇸', dialCode: '+1' },
  { code: 44, name: 'United Kingdom', flag: '🇬🇧', dialCode: '+44' },
  { code: 86, name: 'China', flag: '🇨🇳', dialCode: '+86' },
  { code: 81, name: 'Japan', flag: '🇯🇵', dialCode: '+81' },
  { code: 49, name: 'Germany', flag: '🇩🇪', dialCode: '+49' },
  { code: 33, name: 'France', flag: '🇫🇷', dialCode: '+33' },
  { code: 39, name: 'Italy', flag: '🇮🇹', dialCode: '+39' },
  { code: 7, name: 'Russia / Kazakhstan', flag: '🇷🇺', dialCode: '+7' },
  { code: 82, name: 'South Korea', flag: '🇰🇷', dialCode: '+82' },
  { code: 61, name: 'Australia', flag: '🇦🇺', dialCode: '+61' },
  { code: 55, name: 'Brazil', flag: '🇧🇷', dialCode: '+55' },
  { code: 52, name: 'Mexico', flag: '🇲🇽', dialCode: '+52' },
  { code: 31, name: 'Netherlands', flag: '🇳🇱', dialCode: '+31' },
  { code: 34, name: 'Spain', flag: '🇪🇸', dialCode: '+34' },
  { code: 971, name: 'United Arab Emirates', flag: '🇦🇪', dialCode: '+971' },
  { code: 65, name: 'Singapore', flag: '🇸🇬', dialCode: '+65' },
  { code: 60, name: 'Malaysia', flag: '🇲🇾', dialCode: '+60' },
  { code: 66, name: 'Thailand', flag: '🇹🇭', dialCode: '+66' },
  { code: 62, name: 'Indonesia', flag: '🇮🇩', dialCode: '+62' },
  { code: 84, name: 'Vietnam', flag: '🇻🇳', dialCode: '+84' },
  { code: 63, name: 'Philippines', flag: '🇵🇭', dialCode: '+63' },
  { code: 92, name: 'Pakistan', flag: '🇵🇰', dialCode: '+92' },
  { code: 880, name: 'Bangladesh', flag: '🇧🇩', dialCode: '+880' },
  { code: 94, name: 'Sri Lanka', flag: '🇱🇰', dialCode: '+94' },
  { code: 977, name: 'Nepal', flag: '🇳🇵', dialCode: '+977' },
  { code: 971, name: 'United Arab Emirates', flag: '🇦🇪', dialCode: '+971' },
  
  // Rest of the world (alphabetical by country name)
  { code: 355, name: 'Albania', flag: '🇦🇱', dialCode: '+355' },
  { code: 213, name: 'Algeria', flag: '🇩🇿', dialCode: '+213' },
  { code: 376, name: 'Andorra', flag: '🇦🇩', dialCode: '+376' },
  { code: 244, name: 'Angola', flag: '🇦🇴', dialCode: '+244' },
  { code: 1264, name: 'Anguilla', flag: '🇦🇮', dialCode: '+1264' },
  { code: 1268, name: 'Antigua and Barbuda', flag: '🇦🇬', dialCode: '+1268' },
  { code: 54, name: 'Argentina', flag: '🇦🇷', dialCode: '+54' },
  { code: 374, name: 'Armenia', flag: '🇦🇲', dialCode: '+374' },
  { code: 297, name: 'Aruba', flag: '🇦🇼', dialCode: '+297' },
  { code: 43, name: 'Austria', flag: '🇦🇹', dialCode: '+43' },
  { code: 994, name: 'Azerbaijan', flag: '🇦🇿', dialCode: '+994' },
  { code: 1242, name: 'Bahamas', flag: '🇧🇸', dialCode: '+1242' },
  { code: 973, name: 'Bahrain', flag: '🇧🇭', dialCode: '+973' },
  { code: 1246, name: 'Barbados', flag: '🇧🇧', dialCode: '+1246' },
  { code: 375, name: 'Belarus', flag: '🇧🇾', dialCode: '+375' },
  { code: 32, name: 'Belgium', flag: '🇧🇪', dialCode: '+32' },
  { code: 501, name: 'Belize', flag: '🇧🇿', dialCode: '+501' },
  { code: 229, name: 'Benin', flag: '🇧🇯', dialCode: '+229' },
  { code: 1441, name: 'Bermuda', flag: '🇧🇲', dialCode: '+1441' },
  { code: 975, name: 'Bhutan', flag: '🇧🇹', dialCode: '+975' },
  { code: 591, name: 'Bolivia', flag: '🇧🇴', dialCode: '+591' },
  { code: 387, name: 'Bosnia and Herzegovina', flag: '🇧🇦', dialCode: '+387' },
  { code: 267, name: 'Botswana', flag: '🇧🇼', dialCode: '+267' },
  { code: 359, name: 'Bulgaria', flag: '🇧🇬', dialCode: '+359' },
  { code: 226, name: 'Burkina Faso', flag: '🇧🇫', dialCode: '+226' },
  { code: 257, name: 'Burundi', flag: '🇧🇮', dialCode: '+257' },
  { code: 855, name: 'Cambodia', flag: '🇰🇭', dialCode: '+855' },
  { code: 237, name: 'Cameroon', flag: '🇨🇲', dialCode: '+237' },
  { code: 1, name: 'Canada', flag: '🇨🇦', dialCode: '+1' },
  { code: 238, name: 'Cape Verde', flag: '🇨🇻', dialCode: '+238' },
  { code: 1345, name: 'Cayman Islands', flag: '🇰🇾', dialCode: '+1345' },
  { code: 236, name: 'Central African Republic', flag: '🇨🇫', dialCode: '+236' },
  { code: 235, name: 'Chad', flag: '🇹🇩', dialCode: '+235' },
  { code: 56, name: 'Chile', flag: '🇨🇱', dialCode: '+56' },
  { code: 57, name: 'Colombia', flag: '🇨🇴', dialCode: '+57' },
  { code: 269, name: 'Comoros', flag: '🇰🇲', dialCode: '+269' },
  { code: 242, name: 'Congo', flag: '🇨🇬', dialCode: '+242' },
  { code: 243, name: 'Congo (DRC)', flag: '🇨🇩', dialCode: '+243' },
  { code: 506, name: 'Costa Rica', flag: '🇨🇷', dialCode: '+506' },
  { code: 385, name: 'Croatia', flag: '🇭🇷', dialCode: '+385' },
  { code: 53, name: 'Cuba', flag: '🇨🇺', dialCode: '+53' },
  { code: 357, name: 'Cyprus', flag: '🇨🇾', dialCode: '+357' },
  { code: 420, name: 'Czech Republic', flag: '🇨🇿', dialCode: '+420' },
  { code: 45, name: 'Denmark', flag: '🇩🇰', dialCode: '+45' },
  { code: 253, name: 'Djibouti', flag: '🇩🇯', dialCode: '+253' },
  { code: 1767, name: 'Dominica', flag: '🇩🇲', dialCode: '+1767' },
  { code: 1809, name: 'Dominican Republic', flag: '🇩🇴', dialCode: '+1809' },
  { code: 593, name: 'Ecuador', flag: '🇪🇨', dialCode: '+593' },
  { code: 20, name: 'Egypt', flag: '🇪🇬', dialCode: '+20' },
  { code: 503, name: 'El Salvador', flag: '🇸🇻', dialCode: '+503' },
  { code: 240, name: 'Equatorial Guinea', flag: '🇬🇶', dialCode: '+240' },
  { code: 291, name: 'Eritrea', flag: '🇪🇷', dialCode: '+291' },
  { code: 372, name: 'Estonia', flag: '🇪🇪', dialCode: '+372' },
  { code: 251, name: 'Ethiopia', flag: '🇪🇹', dialCode: '+251' },
  { code: 500, name: 'Falkland Islands', flag: '🇫🇰', dialCode: '+500' },
  { code: 298, name: 'Faroe Islands', flag: '🇫🇴', dialCode: '+298' },
  { code: 679, name: 'Fiji', flag: '🇫🇯', dialCode: '+679' },
  { code: 358, name: 'Finland', flag: '🇫🇮', dialCode: '+358' },
  { code: 241, name: 'Gabon', flag: '🇬🇦', dialCode: '+241' },
  { code: 220, name: 'Gambia', flag: '🇬🇲', dialCode: '+220' },
  { code: 995, name: 'Georgia', flag: '🇬🇪', dialCode: '+995' },
  { code: 233, name: 'Ghana', flag: '🇬🇭', dialCode: '+233' },
  { code: 350, name: 'Gibraltar', flag: '🇬🇮', dialCode: '+350' },
  { code: 30, name: 'Greece', flag: '🇬🇷', dialCode: '+30' },
  { code: 299, name: 'Greenland', flag: '🇬🇱', dialCode: '+299' },
  { code: 1473, name: 'Grenada', flag: '🇬🇩', dialCode: '+1473' },
  { code: 590, name: 'Guadeloupe', flag: '🇬🇵', dialCode: '+590' },
  { code: 1671, name: 'Guam', flag: '🇬🇺', dialCode: '+1671' },
  { code: 502, name: 'Guatemala', flag: '🇬🇹', dialCode: '+502' },
  { code: 224, name: 'Guinea', flag: '🇬🇳', dialCode: '+224' },
  { code: 245, name: 'Guinea-Bissau', flag: '🇬🇼', dialCode: '+245' },
  { code: 592, name: 'Guyana', flag: '🇬🇾', dialCode: '+592' },
  { code: 509, name: 'Haiti', flag: '🇭🇹', dialCode: '+509' },
  { code: 504, name: 'Honduras', flag: '🇭🇳', dialCode: '+504' },
  { code: 852, name: 'Hong Kong', flag: '🇭🇰', dialCode: '+852' },
  { code: 36, name: 'Hungary', flag: '🇭🇺', dialCode: '+36' },
  { code: 354, name: 'Iceland', flag: '🇮🇸', dialCode: '+354' },
  { code: 353, name: 'Ireland', flag: '🇮🇪', dialCode: '+353' },
  { code: 972, name: 'Israel', flag: '🇮🇱', dialCode: '+972' },
  { code: 225, name: 'Ivory Coast', flag: '🇨🇮', dialCode: '+225' },
  { code: 1876, name: 'Jamaica', flag: '🇯🇲', dialCode: '+1876' },
  { code: 962, name: 'Jordan', flag: '🇯🇴', dialCode: '+962' },
  { code: 7, name: 'Kazakhstan', flag: '🇰🇿', dialCode: '+7' },
  { code: 254, name: 'Kenya', flag: '🇰🇪', dialCode: '+254' },
  { code: 686, name: 'Kiribati', flag: '🇰🇮', dialCode: '+686' },
  { code: 965, name: 'Kuwait', flag: '🇰🇼', dialCode: '+965' },
  { code: 996, name: 'Kyrgyzstan', flag: '🇰🇬', dialCode: '+996' },
  { code: 856, name: 'Laos', flag: '🇱🇦', dialCode: '+856' },
  { code: 371, name: 'Latvia', flag: '🇱🇻', dialCode: '+371' },
  { code: 961, name: 'Lebanon', flag: '🇱🇧', dialCode: '+961' },
  { code: 266, name: 'Lesotho', flag: '🇱🇸', dialCode: '+266' },
  { code: 231, name: 'Liberia', flag: '🇱🇷', dialCode: '+231' },
  { code: 218, name: 'Libya', flag: '🇱🇾', dialCode: '+218' },
  { code: 423, name: 'Liechtenstein', flag: '🇱🇮', dialCode: '+423' },
  { code: 370, name: 'Lithuania', flag: '🇱🇹', dialCode: '+370' },
  { code: 352, name: 'Luxembourg', flag: '🇱🇺', dialCode: '+352' },
  { code: 853, name: 'Macau', flag: '🇲🇴', dialCode: '+853' },
  { code: 389, name: 'Macedonia', flag: '🇲🇰', dialCode: '+389' },
  { code: 261, name: 'Madagascar', flag: '🇲🇬', dialCode: '+261' },
  { code: 265, name: 'Malawi', flag: '🇲🇼', dialCode: '+265' },
  { code: 960, name: 'Maldives', flag: '🇲🇻', dialCode: '+960' },
  { code: 223, name: 'Mali', flag: '🇲🇱', dialCode: '+223' },
  { code: 356, name: 'Malta', flag: '🇲🇹', dialCode: '+356' },
  { code: 596, name: 'Martinique', flag: '🇲🇶', dialCode: '+596' },
  { code: 222, name: 'Mauritania', flag: '🇲🇷', dialCode: '+222' },
  { code: 230, name: 'Mauritius', flag: '🇲🇺', dialCode: '+230' },
  { code: 262, name: 'Mayotte', flag: '🇾🇹', dialCode: '+262' },
  { code: 52, name: 'Mexico', flag: '🇲🇽', dialCode: '+52' },
  { code: 691, name: 'Micronesia', flag: '🇫🇲', dialCode: '+691' },
  { code: 373, name: 'Moldova', flag: '🇲🇩', dialCode: '+373' },
  { code: 377, name: 'Monaco', flag: '🇲🇨', dialCode: '+377' },
  { code: 976, name: 'Mongolia', flag: '🇲🇳', dialCode: '+976' },
  { code: 382, name: 'Montenegro', flag: '🇲🇪', dialCode: '+382' },
  { code: 1664, name: 'Montserrat', flag: '🇲🇸', dialCode: '+1664' },
  { code: 212, name: 'Morocco', flag: '🇲🇦', dialCode: '+212' },
  { code: 258, name: 'Mozambique', flag: '🇲🇿', dialCode: '+258' },
  { code: 95, name: 'Myanmar', flag: '🇲🇲', dialCode: '+95' },
  { code: 264, name: 'Namibia', flag: '🇳🇦', dialCode: '+264' },
  { code: 674, name: 'Nauru', flag: '🇳🇷', dialCode: '+674' },
  { code: 977, name: 'Nepal', flag: '🇳🇵', dialCode: '+977' },
  { code: 687, name: 'New Caledonia', flag: '🇳🇨', dialCode: '+687' },
  { code: 64, name: 'New Zealand', flag: '🇳🇿', dialCode: '+64' },
  { code: 505, name: 'Nicaragua', flag: '🇳🇮', dialCode: '+505' },
  { code: 227, name: 'Niger', flag: '🇳🇪', dialCode: '+227' },
  { code: 234, name: 'Nigeria', flag: '🇳🇬', dialCode: '+234' },
  { code: 683, name: 'Niue', flag: '🇳🇺', dialCode: '+683' },
  { code: 850, name: 'North Korea', flag: '🇰🇵', dialCode: '+850' },
  { code: 47, name: 'Norway', flag: '🇳🇴', dialCode: '+47' },
  { code: 968, name: 'Oman', flag: '🇴🇲', dialCode: '+968' },
  { code: 92, name: 'Pakistan', flag: '🇵🇰', dialCode: '+92' },
  { code: 680, name: 'Palau', flag: '🇵🇼', dialCode: '+680' },
  { code: 970, name: 'Palestine', flag: '🇵🇸', dialCode: '+970' },
  { code: 507, name: 'Panama', flag: '🇵🇦', dialCode: '+507' },
  { code: 675, name: 'Papua New Guinea', flag: '🇵🇬', dialCode: '+675' },
  { code: 595, name: 'Paraguay', flag: '🇵🇾', dialCode: '+595' },
  { code: 51, name: 'Peru', flag: '🇵🇪', dialCode: '+51' },
  { code: 48, name: 'Poland', flag: '🇵🇱', dialCode: '+48' },
  { code: 351, name: 'Portugal', flag: '🇵🇹', dialCode: '+351' },
  { code: 1787, name: 'Puerto Rico', flag: '🇵🇷', dialCode: '+1787' },
  { code: 974, name: 'Qatar', flag: '🇶🇦', dialCode: '+974' },
  { code: 262, name: 'Réunion', flag: '🇷🇪', dialCode: '+262' },
  { code: 40, name: 'Romania', flag: '🇷🇴', dialCode: '+40' },
  { code: 250, name: 'Rwanda', flag: '🇷🇼', dialCode: '+250' },
  { code: 290, name: 'Saint Helena', flag: '🇸🇭', dialCode: '+290' },
  { code: 1869, name: 'Saint Kitts and Nevis', flag: '🇰🇳', dialCode: '+1869' },
  { code: 1758, name: 'Saint Lucia', flag: '🇱🇨', dialCode: '+1758' },
  { code: 508, name: 'Saint Pierre and Miquelon', flag: '🇵🇲', dialCode: '+508' },
  { code: 1784, name: 'Saint Vincent and the Grenadines', flag: '🇻🇨', dialCode: '+1784' },
  { code: 685, name: 'Samoa', flag: '🇼🇸', dialCode: '+685' },
  { code: 378, name: 'San Marino', flag: '🇸🇲', dialCode: '+378' },
  { code: 239, name: 'São Tomé and Príncipe', flag: '🇸🇹', dialCode: '+239' },
  { code: 966, name: 'Saudi Arabia', flag: '🇸🇦', dialCode: '+966' },
  { code: 221, name: 'Senegal', flag: '🇸🇳', dialCode: '+221' },
  { code: 381, name: 'Serbia', flag: '🇷🇸', dialCode: '+381' },
  { code: 248, name: 'Seychelles', flag: '🇸🇨', dialCode: '+248' },
  { code: 232, name: 'Sierra Leone', flag: '🇸🇱', dialCode: '+232' },
  { code: 421, name: 'Slovakia', flag: '🇸🇰', dialCode: '+421' },
  { code: 386, name: 'Slovenia', flag: '🇸🇮', dialCode: '+386' },
  { code: 677, name: 'Solomon Islands', flag: '🇸🇧', dialCode: '+677' },
  { code: 252, name: 'Somalia', flag: '🇸🇴', dialCode: '+252' },
  { code: 27, name: 'South Africa', flag: '🇿🇦', dialCode: '+27' },
  { code: 82, name: 'South Korea', flag: '🇰🇷', dialCode: '+82' },
  { code: 211, name: 'South Sudan', flag: '🇸🇸', dialCode: '+211' },
  { code: 34, name: 'Spain', flag: '🇪🇸', dialCode: '+34' },
  { code: 94, name: 'Sri Lanka', flag: '🇱🇰', dialCode: '+94' },
  { code: 249, name: 'Sudan', flag: '🇸🇩', dialCode: '+249' },
  { code: 597, name: 'Suriname', flag: '🇸🇷', dialCode: '+597' },
  { code: 268, name: 'Swaziland', flag: '🇸🇿', dialCode: '+268' },
  { code: 46, name: 'Sweden', flag: '🇸🇪', dialCode: '+46' },
  { code: 41, name: 'Switzerland', flag: '🇨🇭', dialCode: '+41' },
  { code: 963, name: 'Syria', flag: '🇸🇾', dialCode: '+963' },
  { code: 886, name: 'Taiwan', flag: '🇹🇼', dialCode: '+886' },
  { code: 992, name: 'Tajikistan', flag: '🇹🇯', dialCode: '+992' },
  { code: 255, name: 'Tanzania', flag: '🇹🇿', dialCode: '+255' },
  { code: 66, name: 'Thailand', flag: '🇹🇭', dialCode: '+66' },
  { code: 228, name: 'Togo', flag: '🇹🇬', dialCode: '+228' },
  { code: 690, name: 'Tokelau', flag: '🇹🇰', dialCode: '+690' },
  { code: 676, name: 'Tonga', flag: '🇹🇴', dialCode: '+676' },
  { code: 1868, name: 'Trinidad and Tobago', flag: '🇹🇹', dialCode: '+1868' },
  { code: 216, name: 'Tunisia', flag: '🇹🇳', dialCode: '+216' },
  { code: 90, name: 'Turkey', flag: '🇹🇷', dialCode: '+90' },
  { code: 993, name: 'Turkmenistan', flag: '🇹🇲', dialCode: '+993' },
  { code: 1649, name: 'Turks and Caicos Islands', flag: '🇹🇨', dialCode: '+1649' },
  { code: 688, name: 'Tuvalu', flag: '🇹🇻', dialCode: '+688' },
  { code: 256, name: 'Uganda', flag: '🇺🇬', dialCode: '+256' },
  { code: 380, name: 'Ukraine', flag: '🇺🇦', dialCode: '+380' },
  { code: 971, name: 'United Arab Emirates', flag: '🇦🇪', dialCode: '+971' },
  { code: 44, name: 'United Kingdom', flag: '🇬🇧', dialCode: '+44' },
  { code: 1, name: 'United States', flag: '🇺🇸', dialCode: '+1' },
  { code: 598, name: 'Uruguay', flag: '🇺🇾', dialCode: '+598' },
  { code: 998, name: 'Uzbekistan', flag: '🇺🇿', dialCode: '+998' },
  { code: 678, name: 'Vanuatu', flag: '🇻🇺', dialCode: '+678' },
  { code: 379, name: 'Vatican City', flag: '🇻🇦', dialCode: '+379' },
  { code: 58, name: 'Venezuela', flag: '🇻🇪', dialCode: '+58' },
  { code: 84, name: 'Vietnam', flag: '🇻🇳', dialCode: '+84' },
  { code: 1284, name: 'Virgin Islands (British)', flag: '🇻🇬', dialCode: '+1284' },
  { code: 1340, name: 'Virgin Islands (US)', flag: '🇻🇮', dialCode: '+1340' },
  { code: 681, name: 'Wallis and Futuna', flag: '🇼🇫', dialCode: '+681' },
  { code: 967, name: 'Yemen', flag: '🇾🇪', dialCode: '+967' },
  { code: 260, name: 'Zambia', flag: '🇿🇲', dialCode: '+260' },
  { code: 263, name: 'Zimbabwe', flag: '🇿🇼', dialCode: '+263' },
];

/**
 * Search country codes by name or code
 */
export const searchCountryCodes = (query: string): CountryCode[] => {
  if (!query.trim()) {
    return COUNTRY_CODES;
  }
  
  const lowerQuery = query.toLowerCase();
  return COUNTRY_CODES.filter(country => 
    country.name.toLowerCase().includes(lowerQuery) ||
    country.code.toString().includes(query) ||
    country.dialCode.includes(query)
  );
};

/**
 * Get country code by code number
 */
export const getCountryByCode = (code: number): CountryCode | undefined => {
  return COUNTRY_CODES.find(country => country.code === code);
};

/**
 * Format phone number for display
 */
export const formatPhoneNumber = (countryCode: number | null, phoneNumber: number | null): string => {
  if (!countryCode || !phoneNumber) {
    return '';
  }
  const country = getCountryByCode(countryCode);
  const dialCode = country?.dialCode || `+${countryCode}`;
  return `${dialCode} ${phoneNumber}`;
};

