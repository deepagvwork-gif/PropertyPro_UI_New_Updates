/**
 * AddressDisplay Component
 * Displays structured address in a formatted way
 * Falls back to legacy address field if structured data not available
 */

import React from 'react';
import { MapPin } from 'lucide-react';
import { formatAddressForDisplay } from '../../utils/addressUtils';

interface AddressDisplayProps {
  // New structured address fields
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  formatted_address?: string;
  // Legacy field (fallback)
  address?: string;
  // Display options
  showIcon?: boolean;
  className?: string;
  compact?: boolean;
}

export const AddressDisplay: React.FC<AddressDisplayProps> = ({
  address_line1,
  address_line2,
  city,
  state,
  country,
  postal_code,
  formatted_address,
  address, // Legacy fallback
  showIcon = false,
  className = '',
  compact = false
}) => {
  // Determine which address to display
  let displayAddress: string;

  // Priority 1: Use formatted_address from Google if available
  if (formatted_address) {
    displayAddress = formatted_address;
  }
  // Priority 2: Build from structured fields
  else if (address_line1 && city && state) {
    displayAddress = formatAddressForDisplay({
      address_line1,
      address_line2,
      city,
      state,
      country,
      postal_code
    });
  }
  // Priority 3: Fall back to legacy address field
  else if (address) {
    displayAddress = address;
  }
  // No address available
  else {
    displayAddress = 'Address not available';
  }

  // Compact mode - single line
  if (compact) {
    return (
      <div className={`flex items-center gap-1.5 text-sm ${className}`}>
        {showIcon && <MapPin size={14} className="flex-shrink-0" />}
        <span className="truncate">{displayAddress}</span>
      </div>
    );
  }

  // Full mode - multi-line with structured display
  return (
    <div className={`${className}`}>
      {showIcon && (
        <div className="flex items-start gap-2">
          <MapPin size={16} className="flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            {address_line1 && (
              <>
                <p className="text-sm font-medium">{address_line1}</p>
                {address_line2 && <p className="text-sm">{address_line2}</p>}
                <p className="text-sm">
                  {city && `${city}, `}
                  {state && `${state}`}
                  {postal_code && ` ${postal_code}`}
                </p>
                {country && country !== 'India' && (
                  <p className="text-sm text-glass-muted">{country}</p>
                )}
              </>
            )}
            {!address_line1 && <p className="text-sm">{displayAddress}</p>}
          </div>
        </div>
      )}
      {!showIcon && (
        <>
          {address_line1 ? (
            <>
              <p className="text-sm font-medium">{address_line1}</p>
              {address_line2 && <p className="text-sm">{address_line2}</p>}
              <p className="text-sm">
                {city && `${city}, `}
                {state && `${state}`}
                {postal_code && ` ${postal_code}`}
              </p>
              {country && country !== 'India' && (
                <p className="text-sm text-glass-muted">{country}</p>
              )}
            </>
          ) : (
            <p className="text-sm">{displayAddress}</p>
          )}
        </>
      )}
    </div>
  );
};

