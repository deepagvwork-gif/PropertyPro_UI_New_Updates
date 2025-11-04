import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, X } from 'lucide-react';
import { COUNTRY_CODES, CountryCode, searchCountryCodes, getCountryByCode } from '../../utils/countryCodes';

interface CountryCodeSelectorProps {
  value: number | null;
  onChange: (code: number | null) => void;
  error?: string;
  className?: string;
  placeholder?: string;
}

export const CountryCodeSelector: React.FC<CountryCodeSelectorProps> = ({
  value,
  onChange,
  error,
  className = '',
  placeholder = 'Select country'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredCountries, setFilteredCountries] = useState<CountryCode[]>(COUNTRY_CODES);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedCountry = value ? getCountryByCode(value) : null;

  // Filter countries based on search query
  useEffect(() => {
    if (searchQuery.trim()) {
      setFilteredCountries(searchCountryCodes(searchQuery));
    } else {
      setFilteredCountries(COUNTRY_CODES);
    }
  }, [searchQuery]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const handleSelect = (country: CountryCode) => {
    onChange(country.code);
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
    setIsOpen(false);
    setSearchQuery('');
  };

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen && inputRef.current) {
            setTimeout(() => inputRef.current?.focus(), 0);
          }
        }}
        className={`
          w-full h-11 px-3 rounded-lg glass-input text-glass
          transition-all duration-200 flex items-center justify-between
          ${error ? 'border-red-400 focus:border-red-300' : 'focus:border-white'}
          ${isOpen ? 'border-white' : ''}
          focus:outline-none
        `}
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {selectedCountry ? (
            <>
              <span className="text-lg flex-shrink-0">{selectedCountry.flag}</span>
              <span className="text-sm font-medium truncate">{selectedCountry.dialCode}</span>
            </>
          ) : (
            <span className="text-glass-muted text-sm">{placeholder}</span>
          )}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {selectedCountry && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 hover:bg-white hover:bg-opacity-10 rounded transition-colors"
            >
              <X size={14} className="text-glass-muted" />
            </button>
          )}
          <ChevronDown 
            size={16} 
            className={`text-glass-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} 
          />
        </div>
      </button>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 glass-card rounded-lg shadow-lg border border-white border-opacity-20 max-h-80 overflow-hidden flex flex-col">
          {/* Search input */}
          <div className="p-2 border-b border-white border-opacity-10">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-glass-muted" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search country..."
                className="w-full pl-10 pr-3 py-2 rounded-lg glass-input text-glass text-sm focus:outline-none focus:border-white"
              />
            </div>
          </div>

          {/* Country list */}
          <div className="overflow-y-auto flex-1">
            {filteredCountries.length > 0 ? (
              filteredCountries.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => handleSelect(country)}
                  className={`
                    w-full px-3 py-2 text-left flex items-center gap-3 hover:bg-white hover:bg-opacity-10 transition-colors
                    ${value === country.code ? 'bg-white bg-opacity-10' : ''}
                  `}
                >
                  <span className="text-lg flex-shrink-0">{country.flag}</span>
                  <span className="text-sm font-medium text-glass flex-shrink-0 w-16">{country.dialCode}</span>
                  <span className="text-sm text-glass-muted truncate">{country.name}</span>
                </button>
              ))
            ) : (
              <div className="px-3 py-4 text-center text-sm text-glass-muted">
                No countries found
              </div>
            )}
          </div>
        </div>
      )}

      {error && (
        <p className="mt-1 text-sm text-red-300">{error}</p>
      )}
    </div>
  );
};

