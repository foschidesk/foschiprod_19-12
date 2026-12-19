-- ============================================================================
-- Migration 014: Bloque B - Performance, Indexes & Server-Side SQL RPCs
-- FoschiDesk_ - Agregaciones SQL para Analytics, Resumen Dashboard Admin y
-- paginación/filtrado server-side para Leads/Clientes.
-- ============================================================================

-- ============================================================================
-- 1. INDICES COMPUESTOS PARA CONSULTAS DE ANALITICA, LEADS Y LOGS IA
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_site_analytics_created_event
  ON public.site_analytics (created_at DESC, event_type);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at_desc
  ON public.contact_messages (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status_created
  ON public.contact_messages (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_generated_articles_created_desc
  ON public.generated_articles (created_at DESC);

-- ============================================================================
-- 2. RPC: public.get_analytics_summary(p_days integer)
-- Agrega métricas de conversión, eventos top, objetivos y tendencia de 7 días
-- directamente en PostgreSQL (evita transferir miles de filas al navegador).
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_analytics_summary(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_days integer;
  v_since timestamptz;
  v_total_page_views bigint := 0;
  v_unique_sessions_raw bigint := 0;
  v_unique_sessions bigint := 0;
  v_total_interactions bigint := 0;
  v_leads_submitted bigint := 0;
  v_whatsapp_clicks bigint := 0;
  v_demo_interactions bigint := 0;
  v_service_clicks bigint := 0;
  v_conversion_rate numeric := 0;
  v_top_events jsonb := '[]'::jsonb;
  v_top_targets jsonb := '[]'::jsonb;
  v_daily_trend jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.verify_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: solo administradores' USING ERRCODE = '42501';
  END IF;

  v_days := GREATEST(1, LEAST(COALESCE(p_days, 30), 365));
  v_since := NOW() - make_interval(days => v_days);

  SELECT
    COUNT(*) FILTER (WHERE event_type = 'page_view'),
    COUNT(DISTINCT NULLIF(session_id, '')),
    COUNT(*) FILTER (WHERE COALESCE(event_type, 'unknown') <> 'page_view'),
    COUNT(*) FILTER (WHERE event_type = 'contact_submit'),
    COUNT(*) FILTER (WHERE event_type = 'whatsapp_click'),
    COUNT(*) FILTER (
      WHERE event_type IN (
        'demo_tab_view',
        'demo_sample_select',
        'demo_live_prompt',
        'demo_pipeline_run',
        'demo_cta_click'
      )
    ),
    COUNT(*) FILTER (
      WHERE event_type IN (
        'service_card_click',
        'hero_implement_click',
        'plan_select'
      )
    )
  INTO
    v_total_page_views,
    v_unique_sessions_raw,
    v_total_interactions,
    v_leads_submitted,
    v_whatsapp_clicks,
    v_demo_interactions,
    v_service_clicks
  FROM public.site_analytics
  WHERE created_at >= v_since;

  v_unique_sessions := CASE
    WHEN v_unique_sessions_raw > 0 THEN v_unique_sessions_raw
    WHEN v_total_page_views > 0 THEN v_total_page_views
    ELSE 0
  END;

  v_conversion_rate := CASE
    WHEN v_unique_sessions > 0 THEN ROUND((v_leads_submitted::numeric / v_unique_sessions::numeric) * 100, 1)
    ELSE 0
  END;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'eventType', t.event_type,
        'count', t.cnt
      )
      ORDER BY t.cnt DESC, t.event_type ASC
    ),
    '[]'::jsonb
  )
  INTO v_top_events
  FROM (
    SELECT
      COALESCE(NULLIF(event_type, ''), 'unknown') AS event_type,
      COUNT(*)::bigint AS cnt
    FROM public.site_analytics
    WHERE created_at >= v_since
      AND COALESCE(event_type, 'unknown') <> 'page_view'
    GROUP BY COALESCE(NULLIF(event_type, ''), 'unknown')
    ORDER BY cnt DESC, event_type ASC
    LIMIT 6
  ) t;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'label', t.target_label,
        'count', t.cnt
      )
      ORDER BY t.cnt DESC, t.target_label ASC
    ),
    '[]'::jsonb
  )
  INTO v_top_targets
  FROM (
    SELECT
      target_label,
      COUNT(*)::bigint AS cnt
    FROM (
      SELECT
        COALESCE(
          NULLIF(metadata->>'label', ''),
          CASE WHEN NULLIF(metadata->>'plan', '') IS NOT NULL THEN 'Plan ' || (metadata->>'plan') END,
          CASE WHEN NULLIF(metadata->>'service', '') IS NOT NULL THEN 'Servicio: ' || (metadata->>'service') END,
          CASE WHEN NULLIF(metadata->>'tab', '') IS NOT NULL THEN 'Demo: ' || (metadata->>'tab') END,
          CASE WHEN NULLIF(metadata->>'source', '') IS NOT NULL THEN 'Origen: ' || (metadata->>'source') END
        ) AS target_label
      FROM public.site_analytics
      WHERE created_at >= v_since
        AND COALESCE(event_type, 'unknown') <> 'page_view'
    ) extracted
    WHERE target_label IS NOT NULL
    GROUP BY target_label
    ORDER BY cnt DESC, target_label ASC
    LIMIT 5
  ) t;

  WITH days_series AS (
    SELECT generate_series(
      (NOW() AT TIME ZONE 'UTC')::date - 6,
      (NOW() AT TIME ZONE 'UTC')::date,
      INTERVAL '1 day'
    )::date AS day_date
  ),
  daily_counts AS (
    SELECT
      (created_at AT TIME ZONE 'UTC')::date AS day_date,
      COUNT(*) FILTER (WHERE event_type = 'page_view')::bigint AS views,
      COUNT(*) FILTER (WHERE COALESCE(event_type, 'unknown') <> 'page_view')::bigint AS interactions,
      COUNT(*) FILTER (WHERE event_type = 'contact_submit')::bigint AS leads
    FROM public.site_analytics
    WHERE created_at >= ((NOW() AT TIME ZONE 'UTC')::date - 6)::timestamptz
    GROUP BY (created_at AT TIME ZONE 'UTC')::date
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'date', to_char(ds.day_date, 'YYYY-MM-DD'),
        'label', to_char(ds.day_date, 'DD/MM'),
        'views', COALESCE(dc.views, 0),
        'interactions', COALESCE(dc.interactions, 0),
        'leads', COALESCE(dc.leads, 0)
      )
      ORDER BY ds.day_date ASC
    ),
    '[]'::jsonb
  )
  INTO v_daily_trend
  FROM days_series ds
  LEFT JOIN daily_counts dc ON dc.day_date = ds.day_date;

  RETURN jsonb_build_object(
    'days', v_days,
    'totalPageViews', v_total_page_views,
    'uniqueSessions', v_unique_sessions,
    'totalInteractions', v_total_interactions,
    'leadsSubmitted', v_leads_submitted,
    'whatsappClicks', v_whatsapp_clicks,
    'demoInteractions', v_demo_interactions,
    'serviceClicks', v_service_clicks,
    'conversionRate', v_conversion_rate,
    'topEvents', v_top_events,
    'topTargets', v_top_targets,
    'dailyTrend', v_daily_trend
  );
END;
$$;

-- ============================================================================
-- 3. RPC: public.get_leads_paginated(...)
-- Filtrado por estado, servicio y búsqueda + paginación server-side y conteos
-- globales por etapa del pipeline.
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
  v_search := TRIM(COALESCE(p_search, ''));
  v_like := '%' || v_search || '%';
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
      OR cm.name ILIKE v_like
      OR cm.email ILIKE v_like
      OR COALESCE(cm.phone, '') ILIKE v_like
      OR COALESCE(cm.service, '') ILIKE v_like
      OR COALESCE(cm.message, '') ILIKE v_like
      OR COALESCE(cm.notes, '') ILIKE v_like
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
        OR cm.name ILIKE v_like
        OR cm.email ILIKE v_like
        OR COALESCE(cm.phone, '') ILIKE v_like
        OR COALESCE(cm.service, '') ILIKE v_like
        OR COALESCE(cm.message, '') ILIKE v_like
        OR COALESCE(cm.notes, '') ILIKE v_like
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
-- 4. RPC: public.get_admin_dashboard_overview(p_days integer)
-- Devuelve en 1 sola llamada todos los KPIs del dashboard + analytics summary.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_overview(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_total_generated bigint := 0;
  v_completed bigint := 0;
  v_errors bigint := 0;
  v_groq_count bigint := 0;
  v_gemini_count bigint := 0;
  v_avg_time_ms integer := 0;
  v_blog_articles_count bigint := 0;
  v_leads_count bigint := 0;
  v_new_leads_count bigint := 0;
  v_projects_count bigint := 0;
  v_newsletter_count bigint := 0;
  v_analytics jsonb;
BEGIN
  IF NOT public.verify_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: solo administradores' USING ERRCODE = '42501';
  END IF;

  SELECT
    COUNT(*)::bigint,
    COUNT(*) FILTER (WHERE status = 'completed')::bigint,
    COUNT(*) FILTER (WHERE status = 'error')::bigint,
    COUNT(*) FILTER (WHERE ai_provider = 'groq')::bigint,
    COUNT(*) FILTER (WHERE ai_provider = 'gemini')::bigint,
    COALESCE(ROUND(AVG(generation_time_ms) FILTER (WHERE generation_time_ms IS NOT NULL AND generation_time_ms > 0))::integer, 0)
  INTO
    v_total_generated,
    v_completed,
    v_errors,
    v_groq_count,
    v_gemini_count,
    v_avg_time_ms
  FROM public.generated_articles;

  SELECT COUNT(*)::bigint
  INTO v_blog_articles_count
  FROM public.blog_articles
  WHERE is_published = true;

  SELECT
    COUNT(*)::bigint,
    COUNT(*) FILTER (WHERE status = 'new')::bigint
  INTO
    v_leads_count,
    v_new_leads_count
  FROM public.contact_messages;

  SELECT COUNT(*)::bigint
  INTO v_projects_count
  FROM public.projects;

  SELECT COUNT(*)::bigint
  INTO v_newsletter_count
  FROM public.newsletter_subscribers;

  v_analytics := public.get_analytics_summary(p_days);

  RETURN jsonb_build_object(
    'stats', jsonb_build_object(
      'totalGenerated', v_total_generated,
      'completed', v_completed,
      'errors', v_errors,
      'groqCount', v_groq_count,
      'geminiCount', v_gemini_count,
      'avgTimeMs', v_avg_time_ms,
      'blogArticlesCount', v_blog_articles_count,
      'leadsCount', v_leads_count,
      'newLeadsCount', v_new_leads_count,
      'projectsCount', v_projects_count,
      'newsletterCount', v_newsletter_count
    ),
    'analytics', v_analytics
  );
END;
$$;

-- ============================================================================
-- 5. PERMISOS ESTRICTOS: SOLO USUARIOS AUTENTICADOS (VALIDADOS POR verify_admin)
-- ============================================================================
REVOKE ALL ON FUNCTION public.get_analytics_summary(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_analytics_summary(integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_leads_paginated(text, text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_leads_paginated(text, text, text, integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_admin_dashboard_overview(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_overview(integer) TO authenticated;
