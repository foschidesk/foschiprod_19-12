-- ============================================================================
-- Migration 013: Bloque A - Security & Edge Functions Hardening
-- FoschiDesk_ - Expiración de tokens de portal, rate-limit por hash de cliente,
-- validación estricta en RLS públicos y validación de extensiones en project_files.
-- ============================================================================

-- ============================================================================
-- 1. EXPIRACION DE CLIENT_TOKEN EN PROJECTS + ACTUALIZACION DE RPCs DE PORTAL
-- ============================================================================
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS client_token_expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '90 days');

UPDATE public.projects
SET client_token_expires_at = COALESCE(client_token_expires_at, NOW() + INTERVAL '90 days')
WHERE client_token IS NOT NULL
  AND client_token_expires_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_projects_client_token_expires
  ON public.projects(client_token, client_token_expires_at);

-- 1.1 Obtener ficha pública del proyecto por token (valida no-expirado y oculta notas/costos)
CREATE OR REPLACE FUNCTION public.get_client_portal_project(p_token text)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_clean_token text;
  v_project projects%ROWTYPE;
  v_total_hours NUMERIC(10, 2);
BEGIN
  v_clean_token := TRIM(COALESCE(p_token, ''));
  IF v_clean_token = '' OR LENGTH(v_clean_token) < 16 THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_project
  FROM projects
  WHERE client_token = v_clean_token
    AND (client_token_expires_at IS NULL OR client_token_expires_at > NOW())
  LIMIT 1;

  IF v_project.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(SUM(hours_spent), 0) INTO v_total_hours
  FROM project_logs
  WHERE project_id = v_project.id;

  RETURN jsonb_build_object(
    'id', v_project.id,
    'title', v_project.title,
    'slug', v_project.slug,
    'client_token', v_project.client_token,
    'client_token_expires_at', v_project.client_token_expires_at,
    'client_name', v_project.client_name,
    'client_email', v_project.client_email,
    'category', v_project.category,
    'status', v_project.status,
    'priority', v_project.priority,
    'progress', v_project.progress,
    'start_date', v_project.start_date,
    'deadline', v_project.deadline,
    'description', v_project.description,
    'deliverables', COALESCE(v_project.deliverables, '{}'::text[]),
    'technologies', COALESCE(v_project.technologies, '{}'::text[]),
    'repository_url', v_project.repository_url,
    'live_url', v_project.live_url,
    'total_hours', v_total_hours,
    'created_at', v_project.created_at,
    'updated_at', v_project.updated_at
  );
END;
$$;

-- 1.2 Obtener archivos/mockups validando token vigente
CREATE OR REPLACE FUNCTION public.get_client_portal_files(p_token text)
RETURNS SETOF project_files
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_clean_token text;
  v_project_id UUID;
BEGIN
  v_clean_token := TRIM(COALESCE(p_token, ''));
  IF v_clean_token = '' OR LENGTH(v_clean_token) < 16 THEN
    RETURN;
  END IF;

  SELECT id INTO v_project_id
  FROM projects
  WHERE client_token = v_clean_token
    AND (client_token_expires_at IS NULL OR client_token_expires_at > NOW())
  LIMIT 1;

  IF v_project_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT pf.*
  FROM project_files pf
  WHERE pf.project_id = v_project_id
  ORDER BY pf.created_at DESC;
END;
$$;

-- 1.3 Obtener comentarios validando token vigente
CREATE OR REPLACE FUNCTION public.get_client_portal_feedback(p_token text)
RETURNS SETOF project_feedback
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_clean_token text;
  v_project_id UUID;
BEGIN
  v_clean_token := TRIM(COALESCE(p_token, ''));
  IF v_clean_token = '' OR LENGTH(v_clean_token) < 16 THEN
    RETURN;
  END IF;

  SELECT id INTO v_project_id
  FROM projects
  WHERE client_token = v_clean_token
    AND (client_token_expires_at IS NULL OR client_token_expires_at > NOW())
  LIMIT 1;

  IF v_project_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT pfb.*
  FROM project_feedback pfb
  WHERE pfb.project_id = v_project_id
  ORDER BY pfb.created_at DESC;
END;
$$;

-- 1.4 Enviar feedback validando token vigente + rate-limit (máx 10 cada 15 min por proyecto)
CREATE OR REPLACE FUNCTION public.submit_client_portal_feedback(
  p_token text,
  p_author_name text,
  p_author_email text DEFAULT NULL,
  p_content text DEFAULT '',
  p_feedback_type text DEFAULT 'comentario',
  p_item_reference text DEFAULT NULL,
  p_rating integer DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_clean_token text;
  v_project_id UUID;
  v_recent_count integer;
  v_clean_type text;
  v_clean_rating integer;
  v_inserted project_feedback%ROWTYPE;
BEGIN
  v_clean_token := TRIM(COALESCE(p_token, ''));
  IF v_clean_token = '' OR LENGTH(v_clean_token) < 16 THEN
    RETURN jsonb_build_object('error', 'Token de portal inválido o expirado.');
  END IF;

  SELECT id INTO v_project_id
  FROM projects
  WHERE client_token = v_clean_token
    AND (client_token_expires_at IS NULL OR client_token_expires_at > NOW())
  LIMIT 1;

  IF v_project_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Token de portal inválido o expirado.');
  END IF;

  SELECT COUNT(*) INTO v_recent_count
  FROM project_feedback
  WHERE project_id = v_project_id
    AND author_type = 'client'
    AND created_at > NOW() - INTERVAL '15 minutes';

  IF v_recent_count >= 10 THEN
    RETURN jsonb_build_object(
      'error',
      'Se alcanzó el límite temporal de comentarios. Esperá unos minutos antes de enviar otro.'
    );
  END IF;

  IF TRIM(COALESCE(p_author_name, '')) = '' THEN
    RETURN jsonb_build_object('error', 'El nombre es obligatorio.');
  END IF;

  IF TRIM(COALESCE(p_content, '')) = '' THEN
    RETURN jsonb_build_object('error', 'El contenido del comentario es obligatorio.');
  END IF;

  v_clean_type := CASE
    WHEN p_feedback_type IN ('comentario', 'aprobacion', 'solicitud_cambio', 'pregunta') THEN p_feedback_type
    ELSE 'comentario'
  END;

  v_clean_rating := CASE
    WHEN p_rating IS NULL THEN NULL
    ELSE LEAST(5, GREATEST(1, p_rating))
  END;

  INSERT INTO project_feedback (
    project_id,
    author_name,
    author_email,
    author_type,
    content,
    feedback_type,
    item_reference,
    rating,
    status,
    created_at,
    updated_at
  ) VALUES (
    v_project_id,
    LEFT(TRIM(p_author_name), 120),
    NULLIF(LEFT(TRIM(COALESCE(p_author_email, '')), 180), ''),
    'client',
    LEFT(TRIM(p_content), 4000),
    v_clean_type,
    NULLIF(LEFT(TRIM(COALESCE(p_item_reference, '')), 200), ''),
    v_clean_rating,
    'pendiente',
    NOW(),
    NOW()
  )
  RETURNING * INTO v_inserted;

  RETURN jsonb_build_object('data', to_jsonb(v_inserted));
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('error', 'No fue posible registrar el comentario.');
END;
$$;

-- ============================================================================
-- 2. COLUMNA CLIENT_HASH PARA RATE-LIMIT POR VISITANTE EN AI_API_LOGS
-- ============================================================================
ALTER TABLE public.ai_api_logs
  ADD COLUMN IF NOT EXISTS client_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_ai_api_logs_type_client_created
  ON public.ai_api_logs(request_type, client_hash, created_at DESC);

-- ============================================================================
-- 3. VALIDACION REAL EN POLICIES DE INSERCION PUBLICA (sin WITH CHECK (true))
--    Nota: NO llamar verify_admin() dentro de policies con rol `anon`.
-- ============================================================================

-- 3.1 contact_messages
DROP POLICY IF EXISTS "Public can submit contact message" ON public.contact_messages;
DROP POLICY IF EXISTS "Admin insert contact_messages" ON public.contact_messages;

CREATE POLICY "Public can submit contact message"
  ON public.contact_messages FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    LENGTH(TRIM(name)) BETWEEN 2 AND 120
    AND email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
    AND LENGTH(email) <= 180
    AND LENGTH(TRIM(service)) BETWEEN 1 AND 80
    AND LENGTH(TRIM(message)) BETWEEN 10 AND 4000
    AND COALESCE(status, 'new') = 'new'
    AND COALESCE(responded, false) = false
  );

CREATE POLICY "Admin insert contact_messages"
  ON public.contact_messages FOR INSERT
  TO authenticated
  WITH CHECK (public.verify_admin());

-- 3.2 newsletter_subscribers
DROP POLICY IF EXISTS "Public can subscribe newsletter" ON public.newsletter_subscribers;
DROP POLICY IF EXISTS "Admin insert newsletter_subscribers" ON public.newsletter_subscribers;

CREATE POLICY "Public can subscribe newsletter"
  ON public.newsletter_subscribers FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
    AND LENGTH(email) <= 180
    AND COALESCE(is_active, true) = true
  );

CREATE POLICY "Admin insert newsletter_subscribers"
  ON public.newsletter_subscribers FOR INSERT
  TO authenticated
  WITH CHECK (public.verify_admin());

-- 3.3 site_analytics
DROP POLICY IF EXISTS "Public can insert site_analytics" ON public.site_analytics;

CREATE POLICY "Public can insert site_analytics"
  ON public.site_analytics FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    LENGTH(TRIM(page)) BETWEEN 1 AND 240
    AND LENGTH(TRIM(event_type)) BETWEEN 1 AND 80
    AND COALESCE(LENGTH(session_id), 0) <= 120
  );

-- ============================================================================
-- 4. VALIDACION SERVER-SIDE DE EXTENSIONES PERMITIDAS EN PROJECT_FILES
-- ============================================================================
ALTER TABLE public.project_files
  DROP CONSTRAINT IF EXISTS chk_project_files_safe_extension;

ALTER TABLE public.project_files
  ADD CONSTRAINT chk_project_files_safe_extension
  CHECK (
    LOWER(name) ~ '\.(png|jpe?g|webp|gif|pdf|txt|md|csv|json|zip|docx?|xlsx?|pptx?|fig|sketch)$'
  );
