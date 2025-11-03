/**
 * Property Cleanup Utilities
 * 
 * Provides functions to clean up orphaned or incomplete property records.
 * Useful for handling edge cases where property creation was interrupted.
 */

import { supabase } from '../lib/supabase';

export interface OrphanedProperty {
  property_id: string;
  property_name: string;
  created_at: string;
  has_tenant: boolean;
  has_lease: boolean;
  has_payments: boolean;
  lease_count: number;
  payment_count: number;
}

/**
 * Find properties with active leases but no payments (potential Step 4 abandonments)
 */
export const findOrphanedProperties = async (userId: string): Promise<OrphanedProperty[]> => {
  try {
    // Get all properties with their lease and payment counts
    const { data: properties, error: propError } = await supabase
      .from('properties')
      .select(`
        id,
        name,
        created_at,
        leases!inner (
          id,
          tenant_id,
          created_at
        )
      `)
      .eq('owner_id', userId);

    if (propError) throw propError;
    if (!properties || properties.length === 0) return [];

    // For each property, check payment counts
    const orphanedProperties: OrphanedProperty[] = [];

    for (const prop of properties) {
      const leases = Array.isArray(prop.leases) ? prop.leases : [prop.leases];
      const leaseIds = leases.map((l: any) => l.id);

      // Count payments for all leases of this property
      const { count: paymentCount, error: paymentError } = await supabase
        .from('payments')
        .select('id', { count: 'exact', head: true })
        .in('lease_id', leaseIds);

      if (paymentError) {
        console.error('Error counting payments:', paymentError);
        continue;
      }

      // Check if property was created recently (within last 24 hours) with no payments
      const createdAt = new Date(prop.created_at);
      const now = new Date();
      const hoursSinceCreation = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);

      if (hoursSinceCreation < 24 && (paymentCount || 0) === 0) {
        orphanedProperties.push({
          property_id: prop.id,
          property_name: prop.name,
          created_at: prop.created_at,
          has_tenant: leases.some((l: any) => l.tenant_id),
          has_lease: leases.length > 0,
          has_payments: (paymentCount || 0) > 0,
          lease_count: leases.length,
          payment_count: paymentCount || 0
        });
      }
    }

    return orphanedProperties;
  } catch (error) {
    console.error('Error finding orphaned properties:', error);
    throw error;
  }
};

/**
 * Delete a property and all related records (cascading delete)
 * Note: This relies on database CASCADE constraints
 */
export const deletePropertyWithRelated = async (propertyId: string, userId: string): Promise<boolean> => {
  try {
    // Verify ownership first (RLS will also check, but explicit check for better UX)
    const { data: property, error: checkError } = await supabase
      .from('properties')
      .select('id, owner_id')
      .eq('id', propertyId)
      .single();

    if (checkError || !property) {
      throw new Error('Property not found');
    }

    if (property.owner_id !== userId) {
      throw new Error('Unauthorized: You do not own this property');
    }

    // Delete property (cascade will handle leases, payments, images, etc.)
    const { error: deleteError } = await supabase
      .from('properties')
      .delete()
      .eq('id', propertyId);

    if (deleteError) {
      throw deleteError;
    }

    return true;
  } catch (error) {
    console.error('Error deleting property:', error);
    throw error;
  }
};

/**
 * Clean up incomplete property records created within the last hour
 * This is a safety mechanism for abandoned property creation flows
 */
export const cleanupRecentIncompleteProperties = async (userId: string): Promise<number> => {
  try {
    const orphaned = await findOrphanedProperties(userId);
    
    // Filter to only very recent ones (last hour)
    const recentOrphaned = orphaned.filter(prop => {
      const createdAt = new Date(prop.created_at);
      const now = new Date();
      const hoursSinceCreation = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
      return hoursSinceCreation < 1;
    });

    // Delete each orphaned property
    let deletedCount = 0;
    for (const prop of recentOrphaned) {
      try {
        await deletePropertyWithRelated(prop.property_id, userId);
        deletedCount++;
      } catch (err) {
        console.error(`Failed to delete property ${prop.property_id}:`, err);
      }
    }

    return deletedCount;
  } catch (error) {
    console.error('Error during cleanup:', error);
    throw error;
  }
};

