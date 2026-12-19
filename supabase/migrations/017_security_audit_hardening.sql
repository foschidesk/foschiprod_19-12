-- ============================================================================
-- Migration 017: Security Audit Hardening (MFA RLS, Audit Logs, Enumeration & Storage MIME)
-- FoschiDesk_ - Endurece verify_admin() con exigencia AAL2 para cuentas con 2FA,
-- restringe log_admin_password_reset_event a sesiones autenticadas propias,
-- elimina enumeracion/flooding y random() debil en request_admin_password_reset,
-- y aplica lista blanca MIME al bucket privado `project-files`.
-- ============================================================================

-- ============================================================================
-- 1. VERIFY_ADMIN CON EXIGENCIA AAL2 PARA CUENTAS CON MFA/2FA ACTIVO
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
  IF current_user IN ('postgres', 'supabase_admin') OR v_role = 'service_role' THEN
    RETURN true;
  END IF;

  v_sub := auth.jwt() ->> 'sub';
  IF v_sub IS NULL OR v_sub = '' THEN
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
  v_is_admin boolean;
  v_has_verified_mfa boolean;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN public.verify_admin();
  END IF;

  IF current_user IN ('postgres', 'supabase_admin') OR COALESCE(auth.jwt() ->> 'role', '') = 'service_role' THEN
    RETURN EXISTS (
      SELECT 1 FROM public.admin_profiles ap WHERE ap.user_id = p_user_id AND ap.is_project_admin = true
    );
  END IF;

  v_sub := auth.jwt() ->> 'sub';
  IF v_sub IS NULL OR v_sub = '' THEN
    RETURN false;
  END IF;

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
GRANT EXECUTE ON FUNCTION public.verify_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_admin(uuid) TO authenticated;

-- ============================================================================
-- 2. RESTRINGIR LOG_ADMIN_PASSWORD_RESET_EVENT A SESIONES AUTENTICADAS PROPIAS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.log_admin_password_reset_event(
  p_email TEXT,
  p_method TEXT DEFAULT 'supabase_otp'
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_clean_email TEXT;
  v_jwt_email TEXT;
  v_sub TEXT;
  v_is_admin BOOLEAN;
  v_safe_method TEXT;
BEGIN
  v_sub := NULLIF(TRIM(COALESCE(auth.jwt() ->> 'sub', '')), '');
  v_jwt_email := LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', '')));
  v_clean_email := LOWER(TRIM(COALESCE(p_email, '')));

  IF v_sub IS NULL OR v_jwt_email = '' OR v_jwt_email <> v_clean_email THEN
    RETURN;
  END IF;

  SELECT COALESCE(ap.is_project_admin, false) INTO v_is_admin
  FROM public.admin_profiles ap
  WHERE ap.user_id = v_sub::uuid
    AND LOWER(ap.email) = v_clean_email
  LIMIT 1;

  IF COALESCE(v_is_admin, false) THEN
    v_safe_method := CASE
      WHEN p_method IN ('supabase_otp', 'supabase_recovery', 'admin_manual') THEN p_method
      ELSE 'supabase_otp'
    END;

    INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
    VALUES (
      v_clean_email,
      'PASSWORD_RESET_COMPLETED',
      'success',
      jsonb_build_object('method', v_safe_method, 'user_id', v_sub)
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.log_admin_password_reset_event(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_admin_password_reset_event(text, text) TO authenticated;

-- ============================================================================
-- 3. ENDURECER REQUEST_ADMIN_PASSWORD_RESET (ANTI-ENUMERACION, ANTI-FLOOD, CSPRNG)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.request_admin_password_reset(
  p_email TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_user_id UUID;
  v_is_admin BOOLEAN;
  v_recent_resets INTEGER;
  v_recent_email_audits INTEGER;
  v_recent_denied_global INTEGER;
  v_code VARCHAR(10);
  v_token TEXT;
  v_expires TIMESTAMPTZ;
  v_reset_id UUID;
  v_clean_email TEXT;
  v_rand_bigint BIGINT;
BEGIN
  v_clean_email := LOWER(TRIM(COALESCE(p_email, '')));
  IF v_clean_email = '' OR LENGTH(v_clean_email) > 180 OR v_clean_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Correo electrónico inválido.');
  END IF;

  -- Rate limiting por correo sobre solicitudes exitosas y denegadas en los ultimos 15 min
  SELECT COUNT(*) INTO v_recent_resets
  FROM public.password_resets
  WHERE LOWER(email) = v_clean_email
    AND created_at > NOW() - INTERVAL '15 minutes';

  SELECT COUNT(*) INTO v_recent_email_audits
  FROM public.admin_audit_logs
  WHERE LOWER(admin_email) = v_clean_email
    AND event_type IN ('PASSWORD_RESET_REQUESTED', 'PASSWORD_RESET_DENIED')
    AND created_at > NOW() - INTERVAL '15 minutes';

  IF GREATEST(v_recent_resets, v_recent_email_audits) >= 3 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Demasiadas solicitudes recientes. Por seguridad espera 15 minutos antes de intentar nuevamente.'
    );
  END IF;

  SELECT u.id, COALESCE(ap.is_project_admin, false)
  INTO v_user_id, v_is_admin
  FROM auth.users u
  LEFT JOIN public.admin_profiles ap ON ap.user_id = u.id
  WHERE LOWER(u.email::text) = v_clean_email
  LIMIT 1;

  v_expires := NOW() + INTERVAL '15 minutes';

  IF v_user_id IS NULL OR NOT v_is_admin THEN
    -- Evitar flooding de admin_audit_logs con correos aleatorios
    SELECT COUNT(*) INTO v_recent_denied_global
    FROM public.admin_audit_logs
    WHERE event_type = 'PASSWORD_RESET_DENIED'
      AND created_at > NOW() - INTERVAL '15 minutes';

    IF v_recent_denied_global < 25 THEN
      INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
      VALUES (
        v_clean_email,
        'PASSWORD_RESET_DENIED',
        'denied',
        jsonb_build_object('reason', 'non_admin_or_unknown')
      );
    END IF;

    -- Respuesta uniforme sin enumerar existencia ni privilegios de cuenta
    RETURN jsonb_build_object(
      'success', true,
      'message', 'Si el correo corresponde a un administrador autorizado, recibirás las instrucciones en tu bandeja de entrada.',
      'expires_at', v_expires
    );
  END IF;

  UPDATE public.password_resets
  SET used = true, updated_at = NOW()
  WHERE LOWER(email) = v_clean_email AND used = false;

  -- Generacion CSPRNG basada en gen_random_uuid() en lugar de random()
  v_rand_bigint := ('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint;
  v_code := lpad((100000 + (abs(v_rand_bigint) % 900000))::text, 6, '0');
  v_token := gen_random_uuid()::text;

  INSERT INTO public.password_resets (email, code, token, expires_at, used)
  VALUES (v_clean_email, v_code, v_token, v_expires, false)
  RETURNING id INTO v_reset_id;

  INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
  VALUES (
    v_clean_email,
    'PASSWORD_RESET_REQUESTED',
    'success',
    jsonb_build_object('reset_id', v_reset_id, 'expires_at', v_expires)
  );

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Si el correo corresponde a un administrador autorizado, recibirás las instrucciones en tu bandeja de entrada.',
    'expires_at', v_expires
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', 'No fue posible procesar la solicitud.');
END;
$$;

REVOKE ALL ON FUNCTION public.request_admin_password_reset(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_admin_password_reset(text) TO anon, authenticated;

-- ============================================================================
-- 4. LISTA BLANCA DE MIME TYPES EN BUCKET PRIVADO `project-files`
--    (Excluye text/html, image/svg+xml, scripts y ejecutables)
-- ============================================================================
UPDATE storage.buckets
SET public = false,
    file_size_limit = 26214400,
    allowed_mime_types = ARRAY[
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'application/pdf',
      'text/plain',
      'text/markdown',
      'text/csv',
      'application/csv',
      'application/json',
      'application/zip',
      'application/x-zip-compressed',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/octet-stream'
    ]::text[]
WHERE id = 'project-files';
