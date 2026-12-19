-- ============================================================================
-- Migration 009: Project Feedback & Client Reviews
-- Permite a los clientes dejar comentarios, aprobaciones y solicitudes de cambio
-- desde el portal público de cliente, y al equipo responder y gestionar el estado.
-- ============================================================================

CREATE TABLE IF NOT EXISTS project_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_email TEXT,
  author_type TEXT NOT NULL DEFAULT 'client', -- 'client' | 'team'
  content TEXT NOT NULL,
  feedback_type TEXT NOT NULL DEFAULT 'comentario', -- 'comentario' | 'aprobacion' | 'solicitud_cambio' | 'pregunta'
  item_reference TEXT, -- opcional: nombre de entregable, mockup o fase
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  status TEXT NOT NULL DEFAULT 'pendiente', -- 'pendiente' | 'revisado' | 'resuelto'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices de consulta rápida
CREATE INDEX IF NOT EXISTS idx_project_feedback_project_id ON project_feedback(project_id);
CREATE INDEX IF NOT EXISTS idx_project_feedback_created_at ON project_feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_feedback_status ON project_feedback(status);
CREATE INDEX IF NOT EXISTS idx_project_feedback_type ON project_feedback(feedback_type);

-- Row Level Security
ALTER TABLE project_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow reading project_feedback" ON project_feedback;
CREATE POLICY "Allow reading project_feedback"
  ON project_feedback FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow inserting project_feedback" ON project_feedback;
CREATE POLICY "Allow inserting project_feedback"
  ON project_feedback FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow updating project_feedback" ON project_feedback;
CREATE POLICY "Allow updating project_feedback"
  ON project_feedback FOR UPDATE
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow deleting project_feedback" ON project_feedback;
CREATE POLICY "Allow deleting project_feedback"
  ON project_feedback FOR DELETE
  USING (true);
