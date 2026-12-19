-- ============================================================================
-- Migration 006: Projects Management System
-- TechBridge Client & Internal Projects Management with Full CRUD
-- ============================================================================

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT UNIQUE,
  client_name TEXT NOT NULL,
  client_email TEXT,
  category TEXT NOT NULL DEFAULT 'Desarrollo Web',
  status TEXT NOT NULL DEFAULT 'en_progreso',
  priority TEXT NOT NULL DEFAULT 'media',
  budget NUMERIC(12, 2) DEFAULT 0,
  spent NUMERIC(12, 2) DEFAULT 0,
  progress INTEGER DEFAULT 0,
  start_date DATE,
  deadline DATE,
  description TEXT,
  deliverables TEXT[] DEFAULT '{}',
  technologies TEXT[] DEFAULT '{}',
  repository_url TEXT,
  live_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_category ON projects(category);
CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_deadline ON projects(deadline);

-- Enable Row Level Security (RLS)
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- Policies for full database access
DROP POLICY IF EXISTS "Allow reading projects" ON projects;
CREATE POLICY "Allow reading projects"
  ON projects FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow inserting projects" ON projects;
CREATE POLICY "Allow inserting projects"
  ON projects FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow updating projects" ON projects;
CREATE POLICY "Allow updating projects"
  ON projects FOR UPDATE
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow deleting projects" ON projects;
CREATE POLICY "Allow deleting projects"
  ON projects FOR DELETE
  USING (true);

-- Seed initial high-quality projects for TechBridge if empty
INSERT INTO projects (title, slug, client_name, client_email, category, status, priority, budget, spent, progress, start_date, deadline, description, deliverables, technologies, repository_url, live_url, notes)
SELECT
  'Plataforma SaaS de Telemetría IoT',
  'plataforma-saas-telemetria-iot',
  'AgroTech Solutions',
  'contacto@agrotech.io',
  'Cloud & DevOps',
  'en_progreso',
  'alta',
  18500.00,
  11200.00,
  65,
  '2026-08-15',
  '2026-11-30',
  'Arquitectura cloud distribuida para recolección, ingestión y análisis en tiempo real de métricas de sensores agrícolas en campo.',
  ARRAY['Pipeline de ingesta MQTT/Kafka', 'Dashboard interactivo de telemetría', 'Módulo de alertas tempranas con SMS/WhatsApp', 'API REST para integraciones ERP'],
  ARRAY['PostgreSQL', 'TimescaleDB', 'React', 'Docker', 'Go', 'Tailwind CSS'],
  'https://github.com/techbridge/iot-telemetry-saas',
  'https://iot-preview.techbridge.io',
  'Fase 2 de pruebas de carga en servidores de staging completada con éxito.'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE slug = 'plataforma-saas-telemetria-iot');

INSERT INTO projects (title, slug, client_name, client_email, category, status, priority, budget, spent, progress, start_date, deadline, description, deliverables, technologies, repository_url, live_url, notes)
SELECT
  'Asistente IA Generativo para Atención Médica',
  'asistente-ia-atencion-medica',
  'Clínica Santa María',
  'sistemas@clinicasantamaria.com',
  'Inteligencia Artificial',
  'revision',
  'critica',
  24000.00,
  22500.00,
  92,
  '2026-07-01',
  '2026-10-28',
  'Agente inteligente basado en LLMs con RAG especializado en triaje preliminar y respuestas a preguntas frecuentes de pacientes con estricta privacidad HIPAA.',
  ARRAY['Base de conocimientos RAG indexada', 'Integración con WhatsApp Business Cloud API', 'Panel de supervisión médica con métricas de precisión', 'Historial auditado de consultas'],
  ARRAY['Gemini 2.0 Flash', 'FastAPI', 'Python', 'React', 'pgvector', 'PostgreSQL'],
  'https://github.com/techbridge/clinic-ai-agent',
  'https://medai-demo.techbridge.io',
  'Validación clínica final con médicos especialistas programada para esta semana.'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE slug = 'asistente-ia-atencion-medica');

INSERT INTO projects (title, slug, client_name, client_email, category, status, priority, budget, spent, progress, start_date, deadline, description, deliverables, technologies, repository_url, live_url, notes)
SELECT
  'Portal E-commerce B2B de Repuestos Industriales',
  'portal-ecommerce-b2b-repuestos',
  'Metalmecánica Andina',
  'ventas@metalmecanica-andina.com',
  'E-commerce',
  'completado',
  'media',
  14200.00,
  14200.00,
  100,
  '2026-05-10',
  '2026-09-15',
  'Tienda virtual corporativa con catálogo de más de 15,000 SKUs, cálculo de flete dinámico y pasarela de pagos B2B con líneas de crédito.',
  ARRAY['Catálogo interactivo con filtros por modelo y marca', 'Pasarela de pagos Stripe & transferencias bancarias', 'Integración bidireccional con SAP Business One', 'Portal de clientes con descargas de facturas'],
  ARRAY['Next.js', 'PostgreSQL', 'Stripe', 'Tailwind CSS', 'Redis'],
  'https://github.com/techbridge/b2b-industrial-parts',
  'https://repuestos.metalmecanica-andina.com',
  'Entregado en producción y con soporte post-lanzamiento activo.'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE slug = 'portal-ecommerce-b2b-repuestos');

INSERT INTO projects (title, slug, client_name, client_email, category, status, priority, budget, spent, progress, start_date, deadline, description, deliverables, technologies, repository_url, live_url, notes)
SELECT
  'App Móvil de Gestión de Flota y Envíos',
  'app-movil-gestion-flota',
  'Logística Express Sur',
  'operaciones@express-sur.com',
  'Mobile App',
  'planificacion',
  'media',
  16500.00,
  2400.00,
  18,
  '2026-10-01',
  '2027-01-20',
  'Aplicación móvil para conductores y despachadores con seguimiento GPS en vivo, prueba de entrega digital y optimización de rutas.',
  ARRAY['Wireframes de UX y prototipo interactivo en Figma', 'Módulo de tracking GPS en segundo plano', 'Firma digital y captura de fotos de remito', 'Panel web para despachadores'],
  ARRAY['React Native', 'TypeScript', 'Node.js', 'PostgreSQL', 'Mapbox'],
  'https://github.com/techbridge/fleet-dispatch-app',
  '',
  'Fase de diseño aprobada; iniciando sprint de desarrollo de geolocalización.'
WHERE NOT EXISTS (SELECT 1 FROM projects WHERE slug = 'app-movil-gestion-flota');
