import { supabase } from '../lib/supabase';
import { calculateLeaseStatus, LeaseStatus } from './leaseStatus';

export interface DocumentWithLeaseStatus {
  id: string;
  name: string;
  doc_type?: string;
  propertyName: string;
  type: string;
  size: string;
  uploadDate: string;
  url: string;
  thumbnail: string;
  leaseStatus?: LeaseStatus;
  propertyId: string;
}

/**
 * Get lease status for a specific lease by lease ID
 */
export const getLeaseStatusById = async (leaseId: string): Promise<LeaseStatus | null> => {
  try {
    const { data, error } = await supabase
      .from('leases')
      .select('id, end_date, is_active')
      .eq('id', leaseId)
      .single();

    if (error) {
      console.error('Error fetching lease:', error);
      return null;
    }

    if (!data) {
      return null;
    }

    // If lease is inactive, return inactive status
    if (!data.is_active) {
      return {
        status: 'inactive',
        message: 'Lease Inactive: Ended',
        daysRemaining: 0,
        priority: 2
      };
    }

    // If no end date, consider it active
    if (!data.end_date) {
      return {
        status: 'active',
        message: 'Active',
        daysRemaining: 0,
        priority: 1
      };
    }

    return calculateLeaseStatus(data.end_date);
  } catch (error) {
    console.error('Error getting lease status by ID:', error);
    return null;
  }
};

/**
 * Get lease status for a property by property ID
 */
export const getPropertyLeaseStatus = async (propertyId: string): Promise<LeaseStatus | null> => {
  try {
    const { data, error } = await supabase
      .from('properties')
      .select(`
        leases(
          id,
          end_date,
          is_active
        )
      `)
      .eq('id', propertyId)
      .single();

    if (error) {
      console.error('Error fetching property lease:', error);
      return null;
    }

    if (!data?.leases || data.leases.length === 0) {
      return null;
    }

    // Find the active lease
    const activeLease = data.leases.find((lease: any) => lease.is_active);
    
    if (!activeLease?.end_date) {
      return null;
    }

    return calculateLeaseStatus(activeLease.end_date);
  } catch (error) {
    console.error('Error getting property lease status:', error);
    return null;
  }
};

/**
 * Enhance documents with lease status information
 * Priority: lease_id (if document is tied to a specific lease) > property_id
 */
export const enhanceDocumentsWithLeaseStatus = async (
  documents: any[],
  propertyId?: string
): Promise<DocumentWithLeaseStatus[]> => {
  try {
    const enhancedDocuments: DocumentWithLeaseStatus[] = [];
    
    for (const doc of documents) {
      let leaseStatus: LeaseStatus | null = null;
      const docPropertyId = doc.property_id || doc.propertyId || propertyId;
      
      // Priority 1: If document has a lease_id, get status from that specific lease
      if (doc.lease_id && doc.doc_type === 'lease') {
        leaseStatus = await getLeaseStatusById(doc.lease_id);
      }
      
      // Priority 2: If no lease_id or lease status not found, fallback to property's active lease
      if (!leaseStatus && docPropertyId) {
        leaseStatus = await getPropertyLeaseStatus(docPropertyId);
      }
      
      enhancedDocuments.push({
        ...doc,
        propertyId: docPropertyId || '',
        leaseStatus: leaseStatus || undefined
      });
    }

    return enhancedDocuments;
  } catch (error) {
    console.error('Error enhancing documents with lease status:', error);
    return documents.map(doc => ({
      ...doc,
      propertyId: doc.property_id || doc.propertyId || propertyId || '',
      leaseStatus: undefined
    }));
  }
};

/**
 * Get lease status for multiple properties at once (more efficient)
 */
export const getMultiplePropertiesLeaseStatus = async (propertyIds: string[]): Promise<Record<string, LeaseStatus | null>> => {
  try {
    const { data, error } = await supabase
      .from('properties')
      .select(`
        id,
        leases(
          id,
          end_date,
          is_active
        )
      `)
      .in('id', propertyIds);

    if (error) {
      console.error('Error fetching multiple properties lease status:', error);
      return {};
    }

    const result: Record<string, LeaseStatus | null> = {};

    for (const property of data || []) {
      const activeLease = property.leases?.find((lease: any) => lease.is_active);
      
      if (activeLease?.end_date) {
        result[property.id] = calculateLeaseStatus(activeLease.end_date);
      } else {
        result[property.id] = null;
      }
    }

    return result;
  } catch (error) {
    console.error('Error getting multiple properties lease status:', error);
    return {};
  }
};
