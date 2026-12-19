-- ============================================================================
-- Migration 016: Security Log Retention & Automated Cleanup
-- FoschiDesk_ - Retencion y depuracion periodica de logs operativos (ai_api_logs,
-- site_analytics, password_resets expirados y admin_audit_logs antiguos).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.cleanup_old_security_logs(
  p_retention_days integer DEFAULT 90
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_days integer;
  v_audit_days integer;
  v_cutoff timestamptz;
  v_audit_cutoff timestamptz;
  v_ai_deleted integer := 0;
  v_analytics_deleted integer := 0;
  v_resets_deleted integer := 0;
  v_audit_deleted integer := 0;
  v_actor_email text;
BEGIN
  IF NOT public.verify_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: se requiere rol de administrador.'
      USING ERRCODE = '42501';
  END IF;

  v_days := LEAST(GREATEST(COALESCE(p_retention_days, 90), 7), 3650);
  v_audit_days := GREATEST(v_days, 180);
  v_cutoff := NOW() - make_interval(days => v_days);
  v_audit_cutoff := NOW() - make_interval(days => v_audit_days);
  v_actor_email := COALESCE(auth.jwt() ->> 'email', 'system_cleanup');

  DELETE FROM public.ai_api_logs
  WHERE created_at < v_cutoff;
  GET DIAGNOSTICS v_ai_deleted = ROW_COUNT;

  DELETE FROM public.site_analytics
  WHERE created_at < v_cutoff;
  GET DIAGNOSTICS v_analytics_deleted = ROW_COUNT;

  DELETE FROM public.password_resets
  WHERE (used = true OR expires_at < NOW())
    AND created_at < NOW() - INTERVAL '7 days';
  GET DIAGNOSTICS v_resets_deleted = ROW_COUNT;

  DELETE FROM public.admin_audit_logs
  WHERE created_at < v_audit_cutoff;
  GET DIAGNOSTICS v_audit_deleted = ROW_COUNT;

  INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
  VALUES (
    v_actor_email,
    'SECURITY_LOG_CLEANUP',
    'success',
    jsonb_build_object(
      'retention_days', v_days,
      'audit_retention_days', v_audit_days,
      'deleted', jsonb_build_object(
        'ai_api_logs', v_ai_deleted,
        'site_analytics', v_analytics_deleted,
        'password_resets', v_resets_deleted,
        'admin_audit_logs', v_audit_deleted
      )
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'retention_days', v_days,
    'audit_retention_days', v_audit_days,
    'deleted', jsonb_build_object(
      'ai_api_logs', v_ai_deleted,
      'site_analytics', v_analytics_deleted,
      'password_resets', v_resets_deleted,
      'admin_audit_logs', v_audit_deleted
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_old_security_logs(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cleanup_old_security_logs(integer) TO authenticated;

-- Programacion automatica opcional si pg_cron esta habilitado en el proyecto Supabase
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'foschidesk-weekly-log-cleanup',
      '0 4 * * 0',
      $cron$SELECT public.cleanup_old_security_logs(90);$cron$
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Ignorar silenciosamente si pg_cron no esta disponible o requiere permisos extra
  NULL;
END;
$$;
