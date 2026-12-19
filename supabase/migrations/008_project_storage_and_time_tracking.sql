-- ============================================================================
-- Migration 008: Project Storage Files & Time Tracking Logs
-- Storage uploads persistence and developer time tracking / cost calculation
-- ============================================================================

-- 1. Project Files & Mockups Table
CREATE TABLE IF NOT EXISTS project_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  file_key TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_size BIGINT DEFAULT 0,
  file_type TEXT,
  category TEXT DEFAULT 'entregable', -- 'mockup' | 'manual' | 'entregable' | 'captura' | 'documento'
  description TEXT,
  uploaded_by TEXT DEFAULT 'TechBridge Team',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_files_project_id ON project_files(project_id);
CREATE INDEX IF NOT EXISTS idx_project_files_category ON project_files(category);

ALTER TABLE project_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow reading project_files" ON project_files;
CREATE POLICY "Allow reading project_files"
  ON project_files FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow inserting project_files" ON project_files;
CREATE POLICY "Allow inserting project_files"
  ON project_files FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow updating project_files" ON project_files;
CREATE POLICY "Allow updating project_files"
  ON project_files FOR UPDATE
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow deleting project_files" ON project_files;
CREATE POLICY "Allow deleting project_files"
  ON project_files FOR DELETE
  USING (true);

-- 2. Project Time Tracking Logs Table
CREATE TABLE IF NOT EXISTS project_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  developer_name TEXT NOT NULL,
  developer_email TEXT,
  task_title TEXT NOT NULL,
  task_category TEXT DEFAULT 'desarrollo', -- 'desarrollo' | 'diseno' | 'qa' | 'devops' | 'arquitectura' | 'reunion'
  hours_spent NUMERIC(6, 2) NOT NULL DEFAULT 1.0,
  hourly_rate NUMERIC(10, 2) NOT NULL DEFAULT 35.0,
  total_cost NUMERIC(10, 2) GENERATED ALWAYS AS (hours_spent * hourly_rate) STORED,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT,
  status TEXT DEFAULT 'completado',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_logs_project_id ON project_logs(project_id);
CREATE INDEX IF NOT EXISTS idx_project_logs_date ON project_logs(log_date DESC);
CREATE INDEX IF NOT EXISTS idx_project_logs_dev ON project_logs(developer_name);

ALTER TABLE project_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow reading project_logs" ON project_logs;
CREATE POLICY "Allow reading project_logs"
  ON project_logs FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow inserting project_logs" ON project_logs;
CREATE POLICY "Allow inserting project_logs"
  ON project_logs FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow updating project_logs" ON project_logs;
CREATE POLICY "Allow updating project_logs"
  ON project_logs FOR UPDATE
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow deleting project_logs" ON project_logs;
CREATE POLICY "Allow deleting project_logs"
  ON project_logs FOR DELETE
  USING (true);
