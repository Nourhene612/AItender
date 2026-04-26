-- Fix admin role for account creator
-- This script assigns the superadmin role to nourhen.toumi@supcom.tn

BEGIN;

-- Find the user and tenant
WITH user_info AS (
  SELECT u.id, u.tenant_id, u.role_id
  FROM users u
  WHERE u.email = 'nourhen.toumi@supcom.tn' 
    AND u.is_deleted = FALSE
),

-- Find the superadmin role for their tenant
role_info AS (
  SELECT r.id, r.name, u.tenant_id
  FROM roles r
  JOIN user_info u ON r.tenant_id = u.tenant_id
  WHERE r.name = 'superadmin'
)

-- Update the user with the superadmin role
UPDATE users
SET role_id = (SELECT id FROM role_info),
    updated_at = NOW()
FROM user_info
WHERE users.id = user_info.id
  AND users.email = 'nourhen.toumi@supcom.tn';

-- Show result
SELECT 
  u.email,
  u.full_name,
  r.name as role_name,
  r.is_system,
  u.updated_at
FROM users u
LEFT JOIN roles r ON u.role_id = r.id
WHERE u.email = 'nourhen.toumi@supcom.tn'
  AND u.is_deleted = FALSE;

COMMIT;
