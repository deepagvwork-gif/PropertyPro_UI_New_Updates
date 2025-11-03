import { supabase } from '../lib/supabase';

/**
 * Purge all user data from Supabase database and storage buckets
 * This is a permanent action that cannot be undone
 */
export const purgeUserData = async (userId: string): Promise<void> => {
  try {
    console.log('Starting user data purge for user:', userId);
    
    // 1. Delete from storage buckets first
    await deleteUserStorageFiles(userId);
    
    // 2. Delete database records (hard delete except audit tables)
    await deleteUserDatabaseRecords(userId);
    
    // 3. Delete auth user via Edge Function (requires admin privileges)
    try {
      console.log('Calling delete-user Edge Function...');
      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { userId }
      });
      
      if (error) {
        console.warn('Edge Function error:', error);
        throw error;
      }
      
      if (data?.success) {
        console.log('Auth user deleted successfully via Edge Function');
      } else {
        console.warn('Edge Function returned unsuccessful response:', data);
      }
    } catch (error) {
      console.error('Failed to delete auth user via Edge Function:', error);
      console.warn('User account deleted from database but auth user may still exist.');
      console.warn('User can be manually deleted from Supabase Auth dashboard.');
      // Don't throw - we've already deleted all the important data
    }
    
    console.log('User data purge completed successfully');
  } catch (error) {
    console.error('Error purging user data:', error);
    throw error;
  }
};

/**
 * Delete all user files from storage buckets
 */
const deleteUserStorageFiles = async (userId: string): Promise<void> => {
  console.log('Deleting user storage files...');
  
  try {
    // Get user's properties to find associated images
    const { data: properties, error: propertiesError } = await supabase
      .from('properties')
      .select('id')
      .eq('owner_id', userId);
    
    if (propertiesError) {
      console.error('Error fetching properties for storage deletion:', propertiesError);
    }
    
    const propertyIds = properties?.map(p => p.id) || [];
    
    // Delete from property-images bucket
    if (propertyIds.length > 0) {
      console.log(`Deleting images for ${propertyIds.length} properties...`);
      for (const propertyId of propertyIds) {
        try {
          const { data: files, error: listError } = await supabase.storage
            .from('property-images')
            .list(propertyId);
          
          if (listError) {
            console.warn(`Error listing files for property ${propertyId}:`, listError);
            continue;
          }
          
          if (files && files.length > 0) {
            const filePaths = files.map(f => `${propertyId}/${f.name}`);
            const { error: removeError } = await supabase.storage
              .from('property-images')
              .remove(filePaths);
            
            if (removeError) {
              console.warn(`Error removing files for property ${propertyId}:`, removeError);
            } else {
              console.log(`Deleted ${files.length} images for property ${propertyId}`);
            }
          }
        } catch (error) {
          console.warn(`Error deleting images for property ${propertyId}:`, error);
        }
      }
    }
    
    // Delete from documents bucket
    const { data: docs, error: docsError } = await supabase
      .from('documents')
      .select('url')
      .eq('uploaded_by', userId);
    
    if (docsError) {
      console.error('Error fetching documents for storage deletion:', docsError);
    }
    
    if (docs && docs.length > 0) {
      console.log(`Deleting ${docs.length} documents from storage...`);
      for (const doc of docs) {
        try {
          const url = new URL(doc.url);
          const pathParts = url.pathname.split('/documents/');
          if (pathParts.length > 1) {
            const { error: removeError } = await supabase.storage
              .from('documents')
              .remove([pathParts[1]]);
            
            if (removeError) {
              console.warn('Error removing document from storage:', removeError);
            }
          }
        } catch (error) {
          console.warn('Error deleting document from storage:', error);
        }
      }
    }
    
    console.log('Storage files deletion completed');
  } catch (error) {
    console.error('Error in deleteUserStorageFiles:', error);
    throw error;
  }
};

/**
 * Delete all user records from database tables
 * ✨ SIMPLIFIED: Now uses CASCADE foreign keys - database handles all deletions automatically!
 * 
 * What CASCADE deletes automatically:
 * - properties (and all child records: leases, payments, documents, images, etc.)
 * - user_settings
 * - user_subscriptions (and billing_history via CASCADE)
 * - notifications
 * - messages (sender/recipient)
 * - email_tokens
 * - login_activity
 * - data_export_requests
 * - reconciliation_sessions (and bank_transactions, payment_reconciliations)
 * - reconciliation_patterns
 * - telegram_users
 * 
 * What gets SET NULL (preserved for history):
 * - communication_log.sent_by
 * - documents.uploaded_by
 * - payment_reconciliations.reviewed_by
 * - maintenance_requests.assigned_to
 * - error_logs.user_id
 * - property_images.created_by
 */
const deleteUserDatabaseRecords = async (userId: string): Promise<void> => {
  console.log('Deleting user database records with CASCADE...');
  
  try {
    // ✨ ONE DELETE - CASCADE handles everything!
    const { error: usersError } = await supabase
      .from('users')
      .delete()
      .eq('id', userId);
    
    if (usersError) {
      console.error('Error deleting user record:', usersError);
      throw usersError;
    }
    
    console.log('✅ User deleted successfully!');
    console.log('✅ CASCADE automatically deleted:');
    console.log('   • All properties and their leases');
    console.log('   • All payments and reconciliations');
    console.log('   • All documents and images');
    console.log('   • All notifications and messages');
    console.log('   • All settings and subscriptions');
    console.log('   • All sessions and patterns');
    console.log('✅ Historical logs preserved (user reference removed)');
    
  } catch (error) {
    console.error('Error in deleteUserDatabaseRecords:', error);
    throw error;
  }
};

