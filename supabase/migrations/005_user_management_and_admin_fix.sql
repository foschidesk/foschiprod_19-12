-- ============================================================================
-- Migration 005: User Management & Authoritative Admin Role Verification
-- ============================================================================

-- ============================================================================
-- 1. VERIFY ADMIN FUNCTION (SECURITY DEFINER)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.verify_admin(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_uid uuid;
  v_jwt_sub text;
BEGIN
  -- If p_user_id was passed explicitly, use it
  IF p_user_id IS NOT NULL THEN
    v_uid := p_user_id;
  ELSE
    -- Attempt to derive from JWT in request headers if available
    BEGIN
      v_jwt_sub := auth.jwt() ->> 'sub';
      IF v_jwt_sub IS NOT NULL AND v_jwt_sub <> '' THEN
        v_uid := v_jwt_sub::uuid;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_uid := NULL;
    END;
  END IF;

  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = v_uid
      AND u.is_project_admin = true
  );
END;
$$;

-- Parameterless overload so that POST /api/database/rpc/verify_admin with body {} works
CREATE OR REPLACE FUNCTION public.verify_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
BEGIN
  RETURN public.verify_admin(NULL);
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_admin(uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.verify_admin() TO authenticated, anon;

-- ============================================================================
-- 2. LIST ALL REGISTERED USERS (SECURITY DEFINER)
-- Returns user accounts from auth.users for the Admin User Management panel.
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
  RETURN QUERY
  SELECT
    u.id,
    u.email,
    COALESCE(
      u.profile ->> 'name',
      split_part(u.email, '@', 1)
    ) AS name,
    COALESCE(u.is_project_admin, false) AS is_project_admin,
    COALESCE(u.email_verified, false) AS email_verified,
    u.created_at,
    u.updated_at
  FROM auth.users u
  ORDER BY u.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_all_users() TO authenticated, anon;

-- ============================================================================
-- 3. TOGGLE USER ADMIN ROLE (SECURITY DEFINER)
-- Allows an administrator to grant or revoke is_project_admin permissions.
-- Prevents revoking the last remaining admin to avoid lockout.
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
  v_target_current_status boolean;
BEGIN
  -- Verify target user exists
  SELECT u.email, COALESCE(u.is_project_admin, false)
  INTO v_target_email, v_target_current_status
  FROM auth.users u
  WHERE u.id = p_target_user_id;

  IF v_target_email IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Usuario objetivo no encontrado.'
    );
  END IF;

  -- If attempting to revoke admin status, check that at least one other admin remains
  IF v_target_current_status = true AND p_is_admin = false THEN
    SELECT count(*) INTO v_admin_count
    FROM auth.users
    WHERE is_project_admin = true;

    IF v_admin_count <= 1 THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Operación cancelada: No se puede revocar permisos al único administrador activo del sistema.'
      );
    END IF;
  END IF;

  -- Apply change
  UPDATE auth.users
  SET is_project_admin = p_is_admin,
      updated_at = NOW()
  WHERE id = p_target_user_id;

  -- Log audit event
  INSERT INTO admin_audit_logs (admin_email, event_type, status, details)
  VALUES (
    v_target_email,
    CASE WHEN p_is_admin THEN 'ADMIN_ROLE_GRANTED' ELSE 'ADMIN_ROLE_REVOKED' END,
    'success',
    jsonb_build_object(
      'target_user_id', p_target_user_id,
      'target_email', v_target_email,
      'new_is_admin', p_is_admin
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

GRANT EXECUTE ON FUNCTION public.toggle_user_admin_role(uuid, boolean) TO authenticated, anon;
