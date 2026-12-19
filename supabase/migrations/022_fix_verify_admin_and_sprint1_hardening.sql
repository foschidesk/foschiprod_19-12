-- ============================================================================
-- Migration 022: Sprint 1 Security Hardening
-- FoschiDesk_
--   1. Corrige bypass critico de current_user dentro de SECURITY DEFINER en
--      public.verify_admin() y public.verify_admin(uuid).
--   2. Serializa cambios de rol en public.toggle_user_admin_role() con
--      pg_advisory_xact_lock y evita filtrar SQLERRM crudo al cliente.
--   3. Revoca ejecucion publica/anonima de la RPC heredada
--      public.request_admin_password_reset(text) (el flujo activo usa
--      Supabase Auth OTP + Turnstile nativo).
-- ============================================================================

-- ============================================================================
-- 1. VERIFY_ADMIN SIN BYPASS POR current_user EN SECURITY DEFINER
--    NOTA: En PostgreSQL, dentro de una funcion SECURITY DEFINER propiedad de
--    postgres/supabase_admin, current_user SIEMPRE es el propietario de la
--    funcion y NO el rol que la invoca. PostgREST se conecta como
--    'authenticator' y fija el JWT; SQL Editor / migraciones / pg_cron se
--    conectan con session_user IN ('postgres', 'supabase_admin') sin JWT de
--    usuario ('anon'/'authenticated').
-- ============================================================================
CREATE OR REPLACE FUNCTION public.verify_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_sub text;
  v_role text;
  v_is_admin boolean;
  v_has_verified_mfa boolean;
BEGIN
  v_role := COALESCE(auth.jwt() ->> 'role', '');

  -- Solo service_role o ejecucion administrativa directa (no via PostgREST anon/authenticated)
  IF v_role = 'service_role'
     OR (session_user IN ('postgres', 'supabase_admin') AND v_role NOT IN ('anon', 'authenticated')) THEN
    RETURN true;
  END IF;

  v_sub := NULLIF(TRIM(COALESCE(auth.jwt() ->> 'sub', '')), '');
  IF v_sub IS NULL THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles ap
    WHERE ap.user_id = v_sub::uuid
      AND ap.is_project_admin = true
  ) INTO v_is_admin;

  IF NOT COALESCE(v_is_admin, false) THEN
    RETURN false;
  END IF;

  -- Si el administrador tiene un factor MFA/TOTP verificado, exigir sesion AAL2
  SELECT EXISTS (
    SELECT 1
    FROM auth.mfa_factors mf
    WHERE mf.user_id = v_sub::uuid
      AND mf.status = 'verified'
  ) INTO v_has_verified_mfa;

  IF COALESCE(v_has_verified_mfa, false) AND COALESCE(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' THEN
    RETURN false;
  END IF;

  RETURN true;
EXCEPTION WHEN OTHERS THEN
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_admin(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_sub text;
  v_role text;
  v_is_privileged boolean;
  v_is_admin boolean;
  v_has_verified_mfa boolean;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN public.verify_admin();
  END IF;

  v_role := COALESCE(auth.jwt() ->> 'role', '');
  v_is_privileged :=
    v_role = 'service_role'
    OR (session_user IN ('postgres', 'supabase_admin') AND v_role NOT IN ('anon', 'authenticated'));

  IF v_is_privileged THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.user_id = p_user_id
        AND ap.is_project_admin = true
    );
  END IF;

  v_sub := NULLIF(TRIM(COALESCE(auth.jwt() ->> 'sub', '')), '');
  IF v_sub IS NULL THEN
    RETURN false;
  END IF;

  -- Solo un admin verificado (con AAL2 si aplica) puede consultar el rol de otro UUID
  IF v_sub::uuid <> p_user_id AND NOT public.verify_admin() THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles ap
    WHERE ap.user_id = p_user_id
      AND ap.is_project_admin = true
  ) INTO v_is_admin;

  IF NOT COALESCE(v_is_admin, false) THEN
    RETURN false;
  END IF;

  IF v_sub::uuid = p_user_id THEN
    SELECT EXISTS (
      SELECT 1
      FROM auth.mfa_factors mf
      WHERE mf.user_id = p_user_id
        AND mf.status = 'verified'
    ) INTO v_has_verified_mfa;

    IF COALESCE(v_has_verified_mfa, false) AND COALESCE(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' THEN
      RETURN false;
    END IF;
  END IF;

  RETURN true;
EXCEPTION WHEN OTHERS THEN
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.verify_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_admin(uuid) TO authenticated, service_role;

-- ============================================================================
-- 2. TOGGLE_USER_ADMIN_ROLE CON ADVISORY LOCK Y SIN FILTRAR SQLERRM
-- ============================================================================
CREATE OR REPLACE FUNCTION public.toggle_user_admin_role(
  p_target_user_id uuid,
  p_is_admin boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_admin_count integer;
  v_target_email text;
  v_target_name text;
  v_target_current_status boolean;
  v_actor_email text;
BEGIN
  IF NOT public.verify_admin() THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Acceso denegado: se requiere rol de administrador autenticado.'
    );
  END IF;

  IF p_target_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Identificador de usuario inválido.'
    );
  END IF;

  -- Serializa cambios concurrentes de privilegios para evitar dejar 0 admins activos
  PERFORM pg_advisory_xact_lock(hashtext('foschidesk_toggle_admin_role'));

  v_actor_email := COALESCE(auth.jwt() ->> 'email', 'admin');

  SELECT
    u.email::text,
    COALESCE(u.raw_user_meta_data ->> 'name', u.raw_user_meta_data ->> 'full_name', split_part(u.email::text, '@', 1)),
    COALESCE(ap.is_project_admin, false)
  INTO v_target_email, v_target_name, v_target_current_status
  FROM auth.users u
  LEFT JOIN public.admin_profiles ap ON ap.user_id = u.id
  WHERE u.id = p_target_user_id;

  IF v_target_email IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Usuario objetivo no encontrado.'
    );
  END IF;

  IF v_target_current_status = true AND COALESCE(p_is_admin, false) = false THEN
    SELECT count(*) INTO v_admin_count
    FROM public.admin_profiles
    WHERE is_project_admin = true;

    IF v_admin_count <= 1 THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Operación cancelada: No se puede revocar permisos al único administrador activo del sistema.'
      );
    END IF;
  END IF;

  INSERT INTO public.admin_profiles (user_id, email, full_name, is_project_admin, updated_at)
  VALUES (p_target_user_id, LOWER(v_target_email), v_target_name, COALESCE(p_is_admin, false), NOW())
  ON CONFLICT (user_id) DO UPDATE
  SET is_project_admin = COALESCE(p_is_admin, false),
      email = LOWER(v_target_email),
      updated_at = NOW();

  INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
  VALUES (
    v_target_email,
    CASE WHEN COALESCE(p_is_admin, false) THEN 'ADMIN_ROLE_GRANTED' ELSE 'ADMIN_ROLE_REVOKED' END,
    'success',
    jsonb_build_object(
      'target_user_id', p_target_user_id,
      'target_email', v_target_email,
      'new_is_admin', COALESCE(p_is_admin, false),
      'performed_by', v_actor_email
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_target_user_id,
    'email', v_target_email,
    'is_project_admin', COALESCE(p_is_admin, false),
    'message', CASE
      WHEN COALESCE(p_is_admin, false) THEN 'Permisos de administrador concedidos exitosamente.'
      ELSE 'Permisos de administrador revocados exitosamente.'
    END
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false,
    'error', 'No fue posible actualizar los permisos del usuario.'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_user_admin_role(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_user_admin_role(uuid, boolean) TO authenticated;

-- ============================================================================
-- 3. REVOCAR ACCESO PUBLICO/ANONIMO A request_admin_password_reset (LEGADO)
--    El flujo actual usa supabase.auth.resetPasswordForEmail con Turnstile
--    nativo y verifica el OTP con verifyOtp('recovery').
-- ============================================================================
DO $$
BEGIN
  IF to_regprocedure('public.request_admin_password_reset(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.request_admin_password_reset(text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.request_admin_password_reset(text) TO service_role;
  END IF;
END;
$$;
