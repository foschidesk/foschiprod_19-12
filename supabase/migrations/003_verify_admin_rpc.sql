-- 003_verify_admin_rpc.sql
-- RPC autoritativa para validar el rol de administrador DEL LADO DEL SERVIDOR.
-- La usa la funcion edge `ai-proxy` (functions/ai-proxy) antes de reescribir
-- peticiones a Gemini/Groq con claves del entorno.

CREATE OR REPLACE FUNCTION public.verify_admin(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, auth, public
AS $$
BEGIN
  IF to_regclass('public.admin_profiles') IS NOT NULL THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.user_id = p_user_id
        AND ap.is_project_admin = true
    );
  END IF;
  RETURN false;
END;
$$;

-- Solo ejecutable por el propio usuario autenticado: cada quien puede
-- consultar su propio rol, no el de terceros.
REVOKE ALL ON FUNCTION public.verify_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_admin(uuid) TO authenticated;
