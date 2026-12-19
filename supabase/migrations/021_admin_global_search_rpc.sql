-- ============================================================================
-- Migration 021: Admin Global Quick Search RPC (Cmd+K)
-- FoschiDesk_ - Búsqueda rápida segura entre proyectos, leads y artículos
-- solo para administradores autenticados (con verificación AAL2 en verify_admin).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.search_admin_global(
  p_query TEXT DEFAULT '',
  p_limit INTEGER DEFAULT 6
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_clean TEXT;
  v_escaped TEXT;
  v_like TEXT;
  v_limit INTEGER;
  v_projects JSONB := '[]'::jsonb;
  v_leads JSONB := '[]'::jsonb;
  v_articles JSONB := '[]'::jsonb;
BEGIN
  IF NOT public.verify_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: solo administradores' USING ERRCODE = '42501';
  END IF;

  v_clean := LEFT(TRIM(COALESCE(p_query, '')), 100);
  v_limit := GREATEST(1, LEAST(COALESCE(p_limit, 6), 12));

  IF LENGTH(v_clean) < 2 THEN
    RETURN jsonb_build_object(
      'projects', '[]'::jsonb,
      'leads', '[]'::jsonb,
      'articles', '[]'::jsonb
    );
  END IF;

  -- Escape LIKE/ILIKE metacharacters so user input is matched literally
  v_escaped := regexp_replace(v_clean, '([%_\\])', '\\\1', 'g');
  v_like := '%' || v_escaped || '%';

  SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
  INTO v_projects
  FROM (
    SELECT
      p.id,
      p.title,
      p.client_name,
      p.status,
      p.category
    FROM public.projects p
    WHERE p.title ILIKE v_like ESCAPE '\'
       OR p.client_name ILIKE v_like ESCAPE '\'
       OR COALESCE(p.category, '') ILIKE v_like ESCAPE '\'
    ORDER BY p.updated_at DESC NULLS LAST, p.created_at DESC
    LIMIT v_limit
  ) row_data;

  SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
  INTO v_leads
  FROM (
    SELECT
      cm.id,
      cm.name,
      cm.email,
      cm.service,
      cm.status
    FROM public.contact_messages cm
    WHERE cm.name ILIKE v_like ESCAPE '\'
       OR cm.email ILIKE v_like ESCAPE '\'
       OR COALESCE(cm.service, '') ILIKE v_like ESCAPE '\'
    ORDER BY cm.created_at DESC
    LIMIT v_limit
  ) row_data;

  SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
  INTO v_articles
  FROM (
    SELECT
      ba.id,
      ba.title,
      ba.slug,
      ba.category,
      ba.is_published
    FROM public.blog_articles ba
    WHERE ba.title ILIKE v_like ESCAPE '\'
       OR COALESCE(ba.slug, '') ILIKE v_like ESCAPE '\'
       OR COALESCE(ba.category, '') ILIKE v_like ESCAPE '\'
    ORDER BY ba.updated_at DESC NULLS LAST, ba.created_at DESC
    LIMIT v_limit
  ) row_data;

  RETURN jsonb_build_object(
    'projects', v_projects,
    'leads', v_leads,
    'articles', v_articles
  );
END;
$$;

REVOKE ALL ON FUNCTION public.search_admin_global(TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_admin_global(TEXT, INTEGER) TO authenticated;
