-- ============================================================================
-- TENANTS
-- ============================================================================
-- Create two test tenants: Tenant A and Tenant B
INSERT INTO tenants (id, name, email, subscription_plan) 
VALUES 
  ('00000000-0000-0000-0000-00000000a001', 'Tenant A', 'contact@tenanta.tn', 'professional'),
  ('00000000-0000-0000-0000-00000000b002', 'Tenant B', 'contact@tenantb.ma', 'starter');

-- ============================================================================
-- ROLES (RBAC) - 6 rôles pour chaque tenant
-- ============================================================================
-- Rôles pour Tenant A
INSERT INTO roles (id, tenant_id, name, description, permissions, is_system) VALUES
  ('a0000000-a000-a000-a000-000000000001', '00000000-0000-0000-0000-00000000a001', 'superadmin', 'Super Administrator', '{"admin": "all"}'::jsonb, true),
  ('a0000000-a000-a000-a000-000000000002', '00000000-0000-0000-0000-00000000a001', 'admin', 'Administrator - Full tenant control', '{"documents": ["read", "write", "delete", "analyze"], "users": ["read", "write", "delete"], "tenants": ["read", "write"], "reports": ["read", "generate"], "audit": ["read"]}'::jsonb, true),
  ('a0000000-a000-a000-a000-000000000003', '00000000-0000-0000-0000-00000000a001', 'manager', 'Manager - Document and user management', '{"documents": ["read", "write", "analyze"], "users": ["read", "write"], "tenants": ["read"], "reports": ["read", "generate"], "audit": ["read"]}'::jsonb, true),
  ('a0000000-a000-a000-a000-000000000004', '00000000-0000-0000-0000-00000000a001', 'analyst', 'Analyst - Read and analyze documents', '{"documents": ["read", "analyze"], "users": ["read"], "reports": ["read", "generate"], "audit": ["read"]}'::jsonb, true),
  ('a0000000-a000-a000-a000-000000000005', '00000000-0000-0000-0000-00000000a001', 'contributor', 'Contributor - Document creation and editing', '{"documents": ["read", "write"], "users": ["read"], "reports": ["read"]}'::jsonb, true),
  ('a0000000-a000-a000-a000-000000000006', '00000000-0000-0000-0000-00000000a001', 'viewer', 'Viewer - Read-only access', '{"documents": ["read"], "reports": ["read"]}'::jsonb, true);

-- Rôles pour Tenant B
INSERT INTO roles (id, tenant_id, name, description, permissions, is_system) VALUES
  ('b0000000-b000-b000-b000-000000000001', '00000000-0000-0000-0000-00000000b002', 'superadmin', 'Super Administrator', '{"admin": "all"}'::jsonb, true),
  ('b0000000-b000-b000-b000-000000000002', '00000000-0000-0000-0000-00000000b002', 'admin', 'Administrator - Full tenant control', '{"documents": ["read", "write", "delete", "analyze"], "users": ["read", "write", "delete"], "tenants": ["read", "write"], "reports": ["read", "generate"], "audit": ["read"]}'::jsonb, true),
  ('b0000000-b000-b000-b000-000000000003', '00000000-0000-0000-0000-00000000b002', 'manager', 'Manager - Document and user management', '{"documents": ["read", "write", "analyze"], "users": ["read", "write"], "tenants": ["read"], "reports": ["read", "generate"], "audit": ["read"]}'::jsonb, true),
  ('b0000000-b000-b000-b000-000000000004', '00000000-0000-0000-0000-00000000b002', 'analyst', 'Analyst - Read and analyze documents', '{"documents": ["read", "analyze"], "users": ["read"], "reports": ["read", "generate"], "audit": ["read"]}'::jsonb, true),
  ('b0000000-b000-b000-b000-000000000005', '00000000-0000-0000-0000-00000000b002', 'contributor', 'Contributor - Document creation and editing', '{"documents": ["read", "write"], "users": ["read"], "reports": ["read"]}'::jsonb, true),
  ('b0000000-b000-b000-b000-000000000006', '00000000-0000-0000-0000-00000000b002', 'viewer', 'Viewer - Read-only access', '{"documents": ["read"], "reports": ["read"]}'::jsonb, true);

-- ============================================================================
-- USERS (with password: demonstration123)
-- Hash: $argon2id$v=19$m=65536,t=3,p=4$pRH+PDD/oeGlT0/m7TiMtw$SpCoEHDazgGARsXWpWBowLbajb8E/KwXVoinwA5BPfs
-- ============================================================================
-- Tenant A: Hamed Ben Hamed
INSERT INTO users (id, tenant_id, email, full_name, hashed_password, role_id, is_active) VALUES
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000a001', 'hamed.benhamed@tenanta.tn', 'Hamed Ben Hamed', '$argon2id$v=19$m=65536,t=3,p=4$pRH+PDD/oeGlT0/m7TiMtw$SpCoEHDazgGARsXWpWBowLbajb8E/KwXVoinwA5BPfs', 'a0000000-a000-a000-a000-000000000001', true);

-- Tenant A: Amal Ben Khalifa
INSERT INTO users (id, tenant_id, email, full_name, hashed_password, role_id, is_active) VALUES
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-00000000a001', 'amal.benkhalifa@tenanta.tn', 'Amal Ben Khalifa', '$argon2id$v=19$m=65536,t=3,p=4$pRH+PDD/oeGlT0/m7TiMtw$SpCoEHDazgGARsXWpWBowLbajb8E/KwXVoinwA5BPfs', 'a0000000-a000-a000-a000-000000000001', true);

-- Tenant B: Sara Mansouri
INSERT INTO users (id, tenant_id, email, full_name, hashed_password, role_id, is_active) VALUES
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-00000000b002', 'sara.mansouri@tenantb.ma', 'Sara Mansouri', '$argon2id$v=19$m=65536,t=3,p=4$pRH+PDD/oeGlT0/m7TiMtw$SpCoEHDazgGARsXWpWBowLbajb8E/KwXVoinwA5BPfs', 'b0000000-b000-b000-b000-000000000001', true);

-- ============================================================================
-- DOCUMENTS (Test data from commands.md)
-- ============================================================================
-- Tenant A Documents
INSERT INTO documents (id, tenant_id, filename, storage_path, status, document_metadata, uploaded_by)
VALUES
  ('d0000001-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000a001', 'AO-Infrastructure-2026.pdf', 's3://tenderai-bucket/tenants/a001/docs/AO-Infrastructure-2026.pdf', 'completed', '{"compliance_score": 87, "budget_eur": 5000000, "deadline": "2026-06-01", "reference": "AO-2026-001"}', '11111111-1111-1111-1111-111111111111'),
  ('d0000002-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000a001', 'AO-Pont-Nord.pdf', 's3://tenderai-bucket/tenants/a001/docs/AO-Pont-Nord.pdf', 'processing', '{"compliance_score": 72, "budget_eur": 3200000, "deadline": "2026-07-15", "reference": "AO-2026-002"}', '11111111-1111-1111-1111-111111111111');

-- Tenant B Documents
INSERT INTO documents (id, tenant_id, filename, storage_path, status, document_metadata, uploaded_by)
VALUES
  ('d0000003-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000b002', 'AO-Station-Eau.pdf', 's3://tenderai-bucket/tenants/b002/docs/AO-Station-Eau.pdf', 'completed', '{"compliance_score": 91, "budget_eur": 8700000, "deadline": "2026-05-20", "reference": "AO-2026-010"}', '22222222-2222-2222-2222-222222222222'),
  ('d0000004-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000b002', 'AO-Barrage-Sud.pdf', 's3://tenderai-bucket/tenants/b002/docs/AO-Barrage-Sud.pdf', 'uploaded', '{"compliance_score": 65, "budget_eur": 12000000, "deadline": "2026-08-30", "reference": "AO-2026-011"}', '22222222-2222-2222-2222-222222222222');

SELECT 'Test data created successfully!' AS status;
---Get-Content C:\Users\amelb\Desktop\tender_ai\backend\infra\final_users.sql | docker exec -i tenderai-postgres psql -U postgres -d tenderaidb