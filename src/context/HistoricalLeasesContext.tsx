import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface HistoricalLeasesContextValue {
  /** Whether to show historical/inactive leases */
  showHistoricalLeases: boolean;
  /** Toggle historical leases visibility */
  toggleHistoricalLeases: () => void;
  /** Set historical leases visibility */
  setShowHistoricalLeases: (show: boolean) => void;
}

const HistoricalLeasesContext = createContext<HistoricalLeasesContextValue | undefined>(undefined);

interface HistoricalLeasesProviderProps {
  children: ReactNode;
}

export const HistoricalLeasesProvider: React.FC<HistoricalLeasesProviderProps> = ({ children }) => {
  // Default to false (only show active leases)
  const [showHistoricalLeases, setShowHistoricalLeases] = useState(false);
  
  const toggleHistoricalLeases = () => {
    setShowHistoricalLeases(prev => !prev);
  };
  
  const value: HistoricalLeasesContextValue = {
    showHistoricalLeases,
    toggleHistoricalLeases,
    setShowHistoricalLeases
  };
  
  return (
    <HistoricalLeasesContext.Provider value={value}>
      {children}
    </HistoricalLeasesContext.Provider>
  );
};

export const useHistoricalLeases = (): HistoricalLeasesContextValue => {
  const context = useContext(HistoricalLeasesContext);
  if (!context) {
    throw new Error('useHistoricalLeases must be used within a HistoricalLeasesProvider');
  }
  return context;
};

