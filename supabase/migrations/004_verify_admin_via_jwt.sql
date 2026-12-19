-- 004_verify_admin_via_jwt.sql
-- Mejora de la RPC verify_admin (reemplaza la version de 003):
--   * En lugar de recibir p_user_id (que un cliente podria falsificar para
--     preguntar por el rol de OTRO usuario), extrae el subject (uuid) del
--     JWT de la sesion autenticada via auth.jwt() -> 'sub'.
--   * SECURITY DEFINER: puede leer auth.users sin conceder acceso directo a
--     la tabla; aun asi solo devuelve el rol DEL PROPIO usuario, nunca de
--     terceros (el sub viene del token verificado por PostgREST).
-- Uso esperado:
--   POST {base}/api/database/rpc/verify_admin
--   Authorization: Bearer <access_token del usuario>
--   body: {}

CREATE OR REPLACE FUNCTION public.verify_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
DECLARE
  v_sub text;
BEGIN
  v_sub := auth.jwt() ->> 'sub';
  IF v_sub IS NULL OR v_sub = '' THEN
    RETURN false;
  END IF;

  IF to_regclass('public.admin_profiles') IS NOT NULL THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.user_id = v_sub::uuid
        AND ap.is_project_admin = true
    );
  END IF;
  RETURN false;
EXCEPTION WHEN OTHERS THEN
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_admin() TO authenticated;
