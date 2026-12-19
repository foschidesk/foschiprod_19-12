-- ============================================================================
-- Migration 015: Supabase Compatibility & Admin Profiles
-- FoschiDesk_ - Desacopla el rol admin de auth.users hacia public.admin_profiles,
-- adapta las RPCs de usuarios/recuperacion a Supabase Auth y asegura el bucket
-- privado `project-files` en Supabase Storage.
-- ============================================================================

-- ============================================================================
-- 1. TABLA PUBLICA DE PERFILES & ROLES ADMIN (public.admin_profiles)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  is_project_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_profiles_email
  ON public.admin_profiles (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_admin_profiles_is_admin
  ON public.admin_profiles (is_project_admin)
  WHERE is_project_admin = true;

ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read admin_profiles" ON public.admin_profiles;
DROP POLICY IF EXISTS "Users can read own profile" ON public.admin_profiles;
CREATE POLICY "Users can read own profile"
  ON public.admin_profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Sincronizacion automatica al crear o actualizar usuarios en auth.users
CREATE OR REPLACE FUNCTION public.handle_sync_admin_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_name TEXT;
BEGIN
  v_name := COALESCE(
    NEW.raw_user_meta_data ->> 'name',
    NEW.raw_user_meta_data ->> 'full_name',
    split_part(COALESCE(NEW.email, ''), '@', 1)
  );

  INSERT INTO public.admin_profiles (user_id, email, full_name, is_project_admin, created_at, updated_at)
  VALUES (
    NEW.id,
    LOWER(COALESCE(NEW.email, '')),
    v_name,
    false,
    COALESCE(NEW.created_at, NOW()),
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.admin_profiles.full_name),
      updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_sync_admin_profile ON auth.users;
CREATE TRIGGER on_auth_user_sync_admin_profile
  AFTER INSERT OR UPDATE OF email, raw_user_meta_data ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_sync_admin_profile();

-- Backfill inicial para cuentas ya existentes en auth.users
INSERT INTO public.admin_profiles (user_id, email, full_name, is_project_admin, created_at, updated_at)
SELECT
  u.id,
  LOWER(COALESCE(u.email, '')),
  COALESCE(
    u.raw_user_meta_data ->> 'name',
    u.raw_user_meta_data ->> 'full_name',
    split_part(COALESCE(u.email, ''), '@', 1)
  ),
  false,
  COALESCE(u.created_at, NOW()),
  NOW()
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

-- ============================================================================
-- 2. VERIFY ADMIN (consultando public.admin_profiles)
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
BEGIN
  v_role := COALESCE(auth.jwt() ->> 'role', '');
  IF current_user IN ('postgres', 'supabase_admin') OR v_role = 'service_role' THEN
    RETURN true;
  END IF;

  v_sub := auth.jwt() ->> 'sub';
  IF v_sub IS NULL OR v_sub = '' THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.admin_profiles ap
    WHERE ap.user_id = v_sub::uuid
      AND ap.is_project_admin = true
  );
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

  RETURN EXISTS (
    SELECT 1
    FROM public.admin_profiles ap
    WHERE ap.user_id = p_user_id
      AND ap.is_project_admin = true
  );
EXCEPTION WHEN OTHERS THEN
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.verify_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_admin(uuid) TO authenticated;

-- ============================================================================
-- 3. GESTION DE USUARIOS COMPATIBLE CON SUPABASE AUTH
-- ============================================================================
CREATE OR REPLACE FUNCTION public.list_all_users()
RETURNS TABLE (
  id uuid,
  email text,
  name text,
  is_project_admin boolean,
  email_verified boolean,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
BEGIN
  IF NOT public.verify_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: se requiere rol de administrador.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.email::text,
    COALESCE(
      ap.full_name,
      u.raw_user_meta_data ->> 'name',
      u.raw_user_meta_data ->> 'full_name',
      split_part(u.email::text, '@', 1)
    ) AS name,
    COALESCE(ap.is_project_admin, false) AS is_project_admin,
    (u.email_confirmed_at IS NOT NULL) AS email_verified,
    u.created_at,
    u.updated_at
  FROM auth.users u
  LEFT JOIN public.admin_profiles ap ON ap.user_id = u.id
  ORDER BY u.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_all_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_all_users() TO authenticated;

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

  IF v_target_current_status = true AND p_is_admin = false THEN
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
  VALUES (p_target_user_id, LOWER(v_target_email), v_target_name, p_is_admin, NOW())
  ON CONFLICT (user_id) DO UPDATE
  SET is_project_admin = p_is_admin,
      email = LOWER(v_target_email),
      updated_at = NOW();

  INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
  VALUES (
    v_target_email,
    CASE WHEN p_is_admin THEN 'ADMIN_ROLE_GRANTED' ELSE 'ADMIN_ROLE_REVOKED' END,
    'success',
    jsonb_build_object(
      'target_user_id', p_target_user_id,
      'target_email', v_target_email,
      'new_is_admin', p_is_admin,
      'performed_by', v_actor_email
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_target_user_id,
    'email', v_target_email,
    'is_project_admin', p_is_admin,
    'message', CASE
      WHEN p_is_admin THEN 'Permisos de administrador concedidos exitosamente.'
      ELSE 'Permisos de administrador revocados exitosamente.'
    END
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_user_admin_role(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_user_admin_role(uuid, boolean) TO authenticated;

-- ============================================================================
-- 4. RECUPERACION DE CONTRASEÑA ADMIN COMPATIBLE CON SUPABASE AUTH
-- ============================================================================
DROP FUNCTION IF EXISTS public.reset_admin_password_direct(text, text, text);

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
  v_recent_attempts INTEGER;
  v_code VARCHAR(10);
  v_token TEXT;
  v_expires TIMESTAMPTZ;
  v_reset_id UUID;
  v_clean_email TEXT;
BEGIN
  v_clean_email := LOWER(TRIM(COALESCE(p_email, '')));
  IF v_clean_email = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Correo electrónico requerido.');
  END IF;

  SELECT COUNT(*) INTO v_recent_attempts
  FROM public.password_resets
  WHERE LOWER(email) = v_clean_email
    AND created_at > NOW() - INTERVAL '15 minutes';

  IF v_recent_attempts >= 3 THEN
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

  IF v_user_id IS NULL OR NOT v_is_admin THEN
    INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
    VALUES (
      v_clean_email,
      'PASSWORD_RESET_DENIED',
      'denied',
      jsonb_build_object('reason', 'non_admin_or_unknown')
    );
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Esta cuenta no existe o no posee permisos de administrador para restablecer clave.'
    );
  END IF;

  UPDATE public.password_resets
  SET used = true, updated_at = NOW()
  WHERE LOWER(email) = v_clean_email AND used = false;

  v_code := lpad(floor(random() * 900000 + 100000)::text, 6, '0');
  v_token := gen_random_uuid()::text;
  v_expires := NOW() + INTERVAL '15 minutes';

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
  v_is_admin BOOLEAN;
BEGIN
  v_clean_email := LOWER(TRIM(COALESCE(p_email, '')));
  SELECT COALESCE(ap.is_project_admin, false) INTO v_is_admin
  FROM public.admin_profiles ap
  WHERE LOWER(ap.email) = v_clean_email
  LIMIT 1;

  IF COALESCE(v_is_admin, false) THEN
    INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
    VALUES (
      v_clean_email,
      'PASSWORD_RESET_COMPLETED',
      'success',
      jsonb_build_object('method', p_method)
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.request_admin_password_reset(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_admin_password_reset(text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.log_admin_password_reset_event(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_admin_password_reset_event(text, text) TO anon, authenticated;

-- ============================================================================
-- 5. BUCKET PRIVADO Y POLITICAS DE SUPABASE STORAGE (`project-files`)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('project-files', 'project-files', false, 26214400)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 26214400;

DROP POLICY IF EXISTS "Admin full access project-files objects" ON storage.objects;
CREATE POLICY "Admin full access project-files objects"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'project-files' AND public.verify_admin())
  WITH CHECK (bucket_id = 'project-files' AND public.verify_admin());
