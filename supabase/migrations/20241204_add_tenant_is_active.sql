-- Add is_active column to tenants table
ALTER TABLE tenants
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_tenants_is_active ON tenants(is_active);

-- Update existing tenants based on whether they have an active lease
UPDATE tenants
SET is_active = EXISTS (
  SELECT 1 
  FROM leases 
  WHERE leases.tenant_id = tenants.id 
  AND leases.is_active = true
);

-- Add comment
COMMENT ON COLUMN tenants.is_active IS 'Whether the tenant currently has an active lease on any property';

