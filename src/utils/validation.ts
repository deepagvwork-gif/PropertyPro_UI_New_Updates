import { ValidationError, PasswordStrength } from '../types/auth';

export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePhone = (phone: string): boolean => {
  const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
  return phoneRegex.test(phone.replace(/\s/g, ''));
};

/**
 * Validate country code (1-999)
 */
export const validateCountryCode = (code: number | null): boolean => {
  if (code === null || code === undefined) {
    return false;
  }
  return code >= 1 && code <= 999;
};

/**
 * Country-specific phone number validation rules
 */
interface PhoneValidationRule {
  minLength: number;
  maxLength: number;
  pattern?: RegExp;
  description?: string;
}

const COUNTRY_PHONE_RULES: Record<number, PhoneValidationRule> = {
  // India (91): 10 digits for mobile
  91: { minLength: 10, maxLength: 10, pattern: /^\d{10}$/, description: '10 digits (mobile)' },
  
  // United States / Canada (1): 10 digits
  1: { minLength: 10, maxLength: 10, pattern: /^\d{10}$/, description: '10 digits' },
  
  // United Kingdom (44): 10-11 digits
  44: { minLength: 10, maxLength: 11, pattern: /^\d{10,11}$/, description: '10-11 digits' },
  
  // Australia (61): 9 digits
  61: { minLength: 9, maxLength: 9, pattern: /^\d{9}$/, description: '9 digits' },
  
  // Germany (49): 10-11 digits
  49: { minLength: 10, maxLength: 11, pattern: /^\d{10,11}$/, description: '10-11 digits' },
  
  // China (86): 11 digits
  86: { minLength: 11, maxLength: 11, pattern: /^\d{11}$/, description: '11 digits' },
  
  // Japan (81): 10-11 digits
  81: { minLength: 10, maxLength: 11, pattern: /^\d{10,11}$/, description: '10-11 digits' },
  
  // Brazil (55): 10-11 digits
  55: { minLength: 10, maxLength: 11, pattern: /^\d{10,11}$/, description: '10-11 digits' },
  
  // Russia / Kazakhstan (7): 10 digits
  7: { minLength: 10, maxLength: 10, pattern: /^\d{10}$/, description: '10 digits' },
  
  // South Korea (82): 9-11 digits
  82: { minLength: 9, maxLength: 11, pattern: /^\d{9,11}$/, description: '9-11 digits' },
  
  // France (33): 9 digits
  33: { minLength: 9, maxLength: 9, pattern: /^\d{9}$/, description: '9 digits' },
  
  // Italy (39): 9-10 digits
  39: { minLength: 9, maxLength: 10, pattern: /^\d{9,10}$/, description: '9-10 digits' },
  
  // Spain (34): 9 digits
  34: { minLength: 9, maxLength: 9, pattern: /^\d{9}$/, description: '9 digits' },
  
  // Netherlands (31): 9 digits
  31: { minLength: 9, maxLength: 9, pattern: /^\d{9}$/, description: '9 digits' },
  
  // UAE (971): 9 digits
  971: { minLength: 9, maxLength: 9, pattern: /^\d{9}$/, description: '9 digits' },
  
  // Singapore (65): 8 digits
  65: { minLength: 8, maxLength: 8, pattern: /^\d{8}$/, description: '8 digits' },
  
  // Pakistan (92): 10 digits
  92: { minLength: 10, maxLength: 10, pattern: /^\d{10}$/, description: '10 digits' },
  
  // Bangladesh (880): 10 digits
  880: { minLength: 10, maxLength: 10, pattern: /^\d{10}$/, description: '10 digits' },
};

/**
 * Validate phone number based on country code
 * @param phoneNumber - Phone number as integer or string
 * @param countryCode - Country code (e.g., 91 for India)
 * @returns Validation result with error message if invalid
 */
export interface PhoneValidationResult {
  isValid: boolean;
  error?: string;
}

export const validatePhoneNumber = (
  phoneNumber: number | string | null,
  countryCode: number | null
): PhoneValidationResult => {
  // Check if country code is provided
  if (!countryCode || !validateCountryCode(countryCode)) {
    return {
      isValid: false,
      error: 'Please select a valid country code'
    };
  }

  // Check if phone number is provided
  if (phoneNumber === null || phoneNumber === undefined || phoneNumber === '') {
    return {
      isValid: false,
      error: 'Phone number is required'
    };
  }

  // Convert to string for validation
  const phoneStr = phoneNumber.toString().replace(/\D/g, ''); // Remove non-digits

  // Check if it's all digits
  if (!/^\d+$/.test(phoneStr)) {
    return {
      isValid: false,
      error: 'Phone number must contain only digits'
    };
  }

  // Get country-specific rule or use general validation
  const rule = COUNTRY_PHONE_RULES[countryCode];

  if (rule) {
    // Country-specific validation
    const phoneLength = phoneStr.length;
    
    if (phoneLength < rule.minLength || phoneLength > rule.maxLength) {
      return {
        isValid: false,
        error: `Phone number must be ${rule.minLength}-${rule.maxLength} digits for this country`
      };
    }

    if (rule.pattern && !rule.pattern.test(phoneStr)) {
      return {
        isValid: false,
        error: `Invalid phone number format. ${rule.description || 'Please check the number'}`
      };
    }
  } else {
    // General validation for unknown countries (7-15 digits)
    const phoneLength = phoneStr.length;
    if (phoneLength < 7 || phoneLength > 15) {
      return {
        isValid: false,
        error: 'Phone number must be between 7 and 15 digits'
      };
    }
  }

  return { isValid: true };
};

/**
 * Combined validation for country code and phone number
 */
export const validatePhoneWithCountryCode = (
  countryCode: number | null,
  phoneNumber: number | string | null
): PhoneValidationResult => {
  // Validate country code
  if (!validateCountryCode(countryCode)) {
    return {
      isValid: false,
      error: 'Please select a valid country code'
    };
  }

  // Validate phone number
  return validatePhoneNumber(phoneNumber, countryCode);
};

export const validatePassword = (password: string): PasswordStrength => {
  const feedback: string[] = [];
  let score = 0;
  let hasMinLength = false;
  let hasUppercase = false;
  let hasLowercase = false;
  let hasNumber = false;
  let hasSpecialChar = false;

  if (password.length >= 8) {
    score += 1;
    hasMinLength = true;
  } else {
    feedback.push('At least 8 characters');
  }

  if (/[a-z]/.test(password)) {
    score += 1;
    hasLowercase = true;
  } else {
    feedback.push('One lowercase letter');
  }

  if (/[A-Z]/.test(password)) {
    score += 1;
    hasUppercase = true;
  } else {
    feedback.push('One uppercase letter');
  }

  if (/\d/.test(password)) {
    score += 1;
    hasNumber = true;
  } else {
    feedback.push('One number');
  }

  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    score += 1;
    hasSpecialChar = true;
  } else {
    feedback.push('One special character');
  }

  return {
    score,
    feedback,
    isValid: score >= 4,
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecialChar
  };
};

export const validateForm = (data: any, rules: Record<string, (value: any) => string | null>): ValidationError[] => {
  const errors: ValidationError[] = [];
  
  Object.entries(rules).forEach(([field, validator]) => {
    const error = validator(data[field]);
    if (error) {
      errors.push({ field, message: error });
    }
  });

  return errors;
};

export const maskEmail = (email: string): string => {
  const [username, domain] = email.split('@');
  if (username.length <= 2) return email;
  
  const maskedUsername = username[0] + '*'.repeat(username.length - 2) + username[username.length - 1];
  return `${maskedUsername}@${domain}`;
};

// Numeric validation utilities
export interface NumericValidationResult {
  isValid: boolean;
  value: number;
  error?: string;
}

export const validateNumericInput = (
  input: string, 
  options: {
    min?: number;
    max?: number;
    allowDecimals?: boolean;
    required?: boolean;
    fieldName?: string;
  } = {}
): NumericValidationResult => {
  const { min = 0, max = Number.MAX_SAFE_INTEGER, allowDecimals = true, required = false, fieldName = 'Field' } = options;
  
  // Handle empty input
  if (!input.trim()) {
    if (required) {
      return { isValid: false, value: 0, error: `${fieldName} is required` };
    }
    return { isValid: true, value: 0 };
  }
  
  // Check for invalid characters
  const invalidChars = /[^0-9.-]/;
  if (invalidChars.test(input)) {
    return { isValid: false, value: 0, error: `${fieldName} can only contain numbers${allowDecimals ? ' and one decimal point' : ''}` };
  }
  
  // Check for multiple decimal points
  const decimalCount = (input.match(/\./g) || []).length;
  if (decimalCount > 1) {
    return { isValid: false, value: 0, error: `${fieldName} can only have one decimal point` };
  }
  
  // Check for scientific notation (e, E)
  if (/[eE]/.test(input)) {
    return { isValid: false, value: 0, error: `${fieldName} cannot use scientific notation` };
  }
  
  // Check for leading/trailing decimal points
  if (input.startsWith('.') || input.endsWith('.')) {
    return { isValid: false, value: 0, error: `${fieldName} cannot start or end with a decimal point` };
  }
  
  // For integer-only fields, check for decimal point
  if (!allowDecimals && input.includes('.')) {
    return { isValid: false, value: 0, error: `${fieldName} must be a whole number` };
  }
  
  // Parse the number
  const numValue = parseFloat(input);
  
  // Check if parsing resulted in NaN
  if (isNaN(numValue)) {
    return { isValid: false, value: 0, error: `${fieldName} must be a valid number` };
  }
  
  // Check if value is within bounds
  if (numValue < min) {
    return { isValid: false, value: numValue, error: `${fieldName} must be at least ${min}` };
  }
  
  if (numValue > max) {
    return { isValid: false, value: numValue, error: `${fieldName} cannot exceed ${max.toLocaleString()}` };
  }
  
  // Check decimal places for monetary values
  if (allowDecimals && input.includes('.')) {
    const decimalPlaces = input.split('.')[1].length;
    if (decimalPlaces > 2) {
      return { isValid: false, value: numValue, error: `${fieldName} can have at most 2 decimal places` };
    }
  }
  
  return { isValid: true, value: numValue };
};

export const validateIntegerInput = (
  input: string,
  options: {
    min?: number;
    max?: number;
    required?: boolean;
    fieldName?: string;
  } = {}
): NumericValidationResult => {
  return validateNumericInput(input, { ...options, allowDecimals: false });
};

export const validateMonetaryInput = (
  input: string,
  options: {
    min?: number;
    max?: number;
    required?: boolean;
    fieldName?: string;
  } = {}
): NumericValidationResult => {
  return validateNumericInput(input, { ...options, allowDecimals: true });
};

// Real-time input sanitization
export const sanitizeNumericInput = (input: string, allowDecimals: boolean = true): string => {
  // Remove all non-numeric characters except decimal point and minus
  let sanitized = input.replace(/[^0-9.-]/g, '');
  
  // For integer-only fields, remove decimal point
  if (!allowDecimals) {
    sanitized = sanitized.replace(/\./g, '');
  }
  
  // Ensure only one decimal point
  const parts = sanitized.split('.');
  if (parts.length > 2) {
    sanitized = parts[0] + '.' + parts.slice(1).join('');
  }
  
  // Remove leading zeros except for "0." or "0"
  if (sanitized.length > 1 && sanitized.startsWith('0') && sanitized[1] !== '.') {
    sanitized = sanitized.replace(/^0+/, '') || '0';
  }
  
  return sanitized;
};