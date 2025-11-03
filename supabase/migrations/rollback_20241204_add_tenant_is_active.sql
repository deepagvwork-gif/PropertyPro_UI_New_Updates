-- Rollback: Remove is_active column from tenants table

-- Drop index
DROP INDEX IF EXISTS idx_tenants_is_active;

-- Drop column
ALTER TABLE tenants
DROP COLUMN IF EXISTS is_active;

