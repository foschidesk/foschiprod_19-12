-- ============================================================================
-- Migration 018: Deep Security Audit Hardening
-- FoschiDesk_ - Reemplaza default legacy random() en projects.client_token por CSPRNG,
-- valida rangos de progreso/presupuesto, escapa comodines LIKE en get_leads_paginated,
-- y endurece la validacion de tokens/email en los RPCs del Portal de Cliente.
-- ============================================================================

-- ============================================================================
-- 1. CSPRNG DEFAULT PARA CLIENT_TOKEN Y CHECK CONSTRAINTS EN PROJECTS
-- ============================================================================
ALTER TABLE public.projects
  ALTER COLUMN client_token
  SET DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

UPDATE public.projects
SET client_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
WHERE client_token IS NULL OR LENGTH(TRIM(client_token)) < 16;

ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS chk_projects_progress_range;

ALTER TABLE public.projects
  ADD CONSTRAINT chk_projects_progress_range
  CHECK (progress BETWEEN 0 AND 100);

ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS chk_projects_budget_spent_nonneg;

ALTER TABLE public.projects
  ADD CONSTRAINT chk_projects_budget_spent_nonneg
  CHECK (COALESCE(budget, 0) >= 0 AND COALESCE(spent, 0) >= 0);

-- ============================================================================
-- 2. ESCAPE DE COMODINES LIKE Y LIMITE DE BUSQUEDA EN get_leads_paginated
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_leads_paginated(
  p_status text DEFAULT 'all',
  p_service text DEFAULT 'all',
  p_search text DEFAULT '',
  p_limit integer DEFAULT 10,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_status text;
  v_service text;
  v_search text;
  v_search_escaped text;
  v_like text;
  v_limit integer;
  v_offset integer;
  v_counts jsonb;
  v_total_filtered bigint := 0;
  v_items jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.verify_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: solo administradores' USING ERRCODE = '42501';
  END IF;

  v_status := LOWER(TRIM(COALESCE(NULLIF(p_status, ''), 'all')));
  v_service := LOWER(TRIM(COALESCE(NULLIF(p_service, ''), 'all')));
  v_search := LEFT(TRIM(COALESCE(p_search, '')), 120);
  v_search_escaped := regexp_replace(v_search, '([%_\\])', '\\\1', 'g');
  v_like := '%' || v_search_escaped || '%';
  v_limit := GREATEST(1, LEAST(COALESCE(p_limit, 10), 100));
  v_offset := GREATEST(0, COALESCE(p_offset, 0));

  SELECT jsonb_build_object(
    'total', COUNT(*)::bigint,
    'new', COUNT(*) FILTER (WHERE status = 'new')::bigint,
    'contacted', COUNT(*) FILTER (WHERE status = 'contacted')::bigint,
    'in_progress', COUNT(*) FILTER (WHERE status = 'in_progress')::bigint,
    'converted', COUNT(*) FILTER (WHERE status = 'converted')::bigint,
    'archived', COUNT(*) FILTER (WHERE status = 'archived')::bigint,
    'responded', COUNT(*) FILTER (WHERE COALESCE(responded, false) = true)::bigint
  )
  INTO v_counts
  FROM public.contact_messages;

  SELECT COUNT(*)::bigint
  INTO v_total_filtered
  FROM public.contact_messages cm
  WHERE (v_status = 'all' OR cm.status = v_status)
    AND (v_service = 'all' OR LOWER(COALESCE(cm.service, '')) = v_service)
    AND (
      v_search = ''
      OR cm.name ILIKE v_like ESCAPE '\'
      OR cm.email ILIKE v_like ESCAPE '\'
      OR COALESCE(cm.phone, '') ILIKE v_like ESCAPE '\'
      OR COALESCE(cm.service, '') ILIKE v_like ESCAPE '\'
      OR COALESCE(cm.message, '') ILIKE v_like ESCAPE '\'
      OR COALESCE(cm.notes, '') ILIKE v_like ESCAPE '\'
    );

  SELECT COALESCE(
    jsonb_agg(to_jsonb(paged)),
    '[]'::jsonb
  )
  INTO v_items
  FROM (
    SELECT
      cm.id,
      cm.name,
      cm.email,
      cm.phone,
      cm.service,
      cm.message,
      cm.status,
      cm.responded,
      cm.notes,
      cm.created_at,
      cm.updated_at
    FROM public.contact_messages cm
    WHERE (v_status = 'all' OR cm.status = v_status)
      AND (v_service = 'all' OR LOWER(COALESCE(cm.service, '')) = v_service)
      AND (
        v_search = ''
        OR cm.name ILIKE v_like ESCAPE '\'
        OR cm.email ILIKE v_like ESCAPE '\'
        OR COALESCE(cm.phone, '') ILIKE v_like ESCAPE '\'
        OR COALESCE(cm.service, '') ILIKE v_like ESCAPE '\'
        OR COALESCE(cm.message, '') ILIKE v_like ESCAPE '\'
        OR COALESCE(cm.notes, '') ILIKE v_like ESCAPE '\'
      )
    ORDER BY cm.created_at DESC
    LIMIT v_limit
    OFFSET v_offset
  ) paged;

  RETURN jsonb_build_object(
    'items', v_items,
    'totalFiltered', v_total_filtered,
    'counts', COALESCE(v_counts, '{}'::jsonb)
  );
END;
$$;

-- ============================================================================
-- 3. VALIDACION ESTRICTA DE TOKEN Y EMAIL EN RPCs DEL PORTAL CLIENTE
-- ============================================================================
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
  IF v_clean_token !~ '^[A-Za-z0-9_-]{16,128}$' THEN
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
  IF v_clean_token !~ '^[A-Za-z0-9_-]{16,128}$' THEN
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
  IF v_clean_token !~ '^[A-Za-z0-9_-]{16,128}$' THEN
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
  v_clean_email text;
  v_project_id UUID;
  v_recent_count integer;
  v_clean_type text;
  v_clean_rating integer;
  v_inserted project_feedback%ROWTYPE;
BEGIN
  v_clean_token := TRIM(COALESCE(p_token, ''));
  IF v_clean_token !~ '^[A-Za-z0-9_-]{16,128}$' THEN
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

  v_clean_email := NULLIF(LEFT(TRIM(COALESCE(p_author_email, '')), 180), '');
  IF v_clean_email IS NOT NULL AND v_clean_email !~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
    RETURN jsonb_build_object('error', 'El formato del correo electrónico no es válido.');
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
    v_clean_email,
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
