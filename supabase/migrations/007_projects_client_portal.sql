-- ============================================================================
-- Migration 007: Projects Client Portal Token & Public View Support
-- ============================================================================

-- Add client_token column if not exists
ALTER TABLE projects ADD COLUMN IF NOT EXISTS client_token TEXT;

-- Generate unique tokens for existing projects
UPDATE projects 
SET client_token = md5(random()::text || id::text || clock_timestamp()::text) 
WHERE client_token IS NULL;

-- Set default for future inserts
ALTER TABLE projects ALTER COLUMN client_token SET DEFAULT md5(random()::text || gen_random_uuid()::text);

-- Create unique index on client_token
CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_client_token ON projects(client_token);

-- Update RLS to ensure public read access via client_token
DROP POLICY IF EXISTS "Allow reading projects by token" ON projects;
CREATE POLICY "Allow reading projects by token"
  ON projects FOR SELECT
  USING (true);
