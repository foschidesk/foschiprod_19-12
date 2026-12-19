-- ============================================================================
-- Migration 010: Production Security & RLS Hardening (Fase 1)
-- FoschiDesk_ - Hardening de PostgreSQL, RLS, RPCs Admin y Portal Cliente
-- ============================================================================

-- ============================================================================
-- 1. VERIFICACION AUTORITATIVA DE ADMIN (sin enumeracion de terceros)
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
    FROM auth.users u
    WHERE u.id = v_sub::uuid
      AND u.is_project_admin = true
  );
EXCEPTION WHEN OTHERS THEN
  RETURN false;
END;
$$;

-- Overload compatible con llamadas que pasan p_user_id: solo permite verificar
-- el propio UUID del JWT autenticado (o si el llamante ya es admin).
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
      SELECT 1 FROM auth.users u WHERE u.id = p_user_id AND u.is_project_admin = true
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
    FROM auth.users u
    WHERE u.id = p_user_id
      AND u.is_project_admin = true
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
-- 2. BLINDAR RPCs DE GESTION DE USUARIOS (Solo Administradores Autenticados)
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

  UPDATE auth.users
  SET is_project_admin = p_is_admin,
      updated_at = NOW()
  WHERE id = p_target_user_id;

  INSERT INTO admin_audit_logs (admin_email, event_type, status, details)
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
-- 3. HARDENING DE RECUPERACION DE CONTRASEÑA (sin exponer codigo OTP al cliente)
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

  -- Rate limiting: maximo 3 solicitudes en 15 minutos por email
  SELECT COUNT(*) INTO v_recent_attempts
  FROM password_resets
  WHERE LOWER(email) = v_clean_email
    AND created_at > NOW() - INTERVAL '15 minutes';

  IF v_recent_attempts >= 3 THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Demasiadas solicitudes recientes. Por seguridad espera 15 minutos antes de intentar nuevamente.'
    );
  END IF;

  SELECT id, COALESCE(is_project_admin, false) INTO v_user_id, v_is_admin
  FROM auth.users
  WHERE LOWER(email) = v_clean_email;

  IF v_user_id IS NULL OR NOT v_is_admin THEN
    INSERT INTO admin_audit_logs (admin_email, event_type, status, details)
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

  UPDATE password_resets
  SET used = true, updated_at = NOW()
  WHERE LOWER(email) = v_clean_email AND used = false;

  v_code := lpad(floor(random() * 900000 + 100000)::text, 6, '0');
  v_token := gen_random_uuid()::text;
  v_expires := NOW() + INTERVAL '15 minutes';

  INSERT INTO password_resets (email, code, token, expires_at, used)
  VALUES (v_clean_email, v_code, v_token, v_expires, false)
  RETURNING id INTO v_reset_id;

  INSERT INTO admin_audit_logs (admin_email, event_type, status, details)
  VALUES (
    v_clean_email,
    'PASSWORD_RESET_REQUESTED',
    'success',
    jsonb_build_object('reset_id', v_reset_id, 'expires_at', v_expires)
  );

  -- SEGURIDAD: Nunca devolver 'code' en la respuesta JSON al navegador.
  RETURN jsonb_build_object(
    'success', true,
    'message', 'Si el correo corresponde a un administrador autorizado, recibirás las instrucciones en tu bandeja de entrada.',
    'expires_at', v_expires
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', 'No fue posible procesar la solicitud.');
END;
$$;

-- Registrar finalizacion de restablecimiento desde auth nativo en auditoria
CREATE OR REPLACE FUNCTION public.log_admin_password_reset_event(
  p_email TEXT,
  p_method TEXT DEFAULT 'insforge_otp'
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
  SELECT COALESCE(is_project_admin, false) INTO v_is_admin
  FROM auth.users
  WHERE LOWER(email) = v_clean_email;

  IF COALESCE(v_is_admin, false) THEN
    INSERT INTO admin_audit_logs (admin_email, event_type, status, details)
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
-- 4. ENDURECER POLITICAS RLS EN TODAS LAS TABLAS PUBLICAS
-- ============================================================================

-- 4.1 blog_articles
DROP POLICY IF EXISTS "Public can read published articles" ON blog_articles;
DROP POLICY IF EXISTS "Admin full access blog" ON blog_articles;
DROP POLICY IF EXISTS "Read published articles or admin all" ON blog_articles;
DROP POLICY IF EXISTS "Admin insert blog_articles" ON blog_articles;
DROP POLICY IF EXISTS "Admin update blog_articles" ON blog_articles;
DROP POLICY IF EXISTS "Admin delete blog_articles" ON blog_articles;
CREATE POLICY "Read published articles or admin all"
  ON blog_articles FOR SELECT
  USING (is_published = true OR public.verify_admin());
CREATE POLICY "Admin insert blog_articles"
  ON blog_articles FOR INSERT
  WITH CHECK (public.verify_admin());
CREATE POLICY "Admin update blog_articles"
  ON blog_articles FOR UPDATE
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());
CREATE POLICY "Admin delete blog_articles"
  ON blog_articles FOR DELETE
  USING (public.verify_admin());

-- 4.2 generated_articles
DROP POLICY IF EXISTS "Admin full access generated" ON generated_articles;
DROP POLICY IF EXISTS "Admin only generated_articles" ON generated_articles;
CREATE POLICY "Admin only generated_articles"
  ON generated_articles FOR ALL
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

-- 4.3 contact_messages (leads)
DROP POLICY IF EXISTS "Public can insert contact messages" ON contact_messages;
DROP POLICY IF EXISTS "Admin full access contacts" ON contact_messages;
DROP POLICY IF EXISTS "Public can submit contact message" ON contact_messages;
DROP POLICY IF EXISTS "Admin read contact_messages" ON contact_messages;
DROP POLICY IF EXISTS "Admin update contact_messages" ON contact_messages;
DROP POLICY IF EXISTS "Admin delete contact_messages" ON contact_messages;
CREATE POLICY "Public can submit contact message"
  ON contact_messages FOR INSERT
  WITH CHECK (true);
CREATE POLICY "Admin read contact_messages"
  ON contact_messages FOR SELECT
  USING (public.verify_admin());
CREATE POLICY "Admin update contact_messages"
  ON contact_messages FOR UPDATE
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());
CREATE POLICY "Admin delete contact_messages"
  ON contact_messages FOR DELETE
  USING (public.verify_admin());

-- 4.4 newsletter_subscribers
DROP POLICY IF EXISTS "Public can subscribe" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Public can read own subscription" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Admin full access subscribers" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Public can subscribe newsletter" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Admin manage newsletter_subscribers" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Admin update newsletter_subscribers" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Admin delete newsletter_subscribers" ON newsletter_subscribers;
CREATE POLICY "Public can subscribe newsletter"
  ON newsletter_subscribers FOR INSERT
  WITH CHECK (true);
CREATE POLICY "Admin manage newsletter_subscribers"
  ON newsletter_subscribers FOR SELECT
  USING (public.verify_admin());
CREATE POLICY "Admin update newsletter_subscribers"
  ON newsletter_subscribers FOR UPDATE
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());
CREATE POLICY "Admin delete newsletter_subscribers"
  ON newsletter_subscribers FOR DELETE
  USING (public.verify_admin());

-- 4.5 ai_api_logs
DROP POLICY IF EXISTS "Admin full access ai_logs" ON ai_api_logs;
DROP POLICY IF EXISTS "Admin only ai_api_logs" ON ai_api_logs;
CREATE POLICY "Admin only ai_api_logs"
  ON ai_api_logs FOR ALL
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

-- 4.6 site_analytics
DROP POLICY IF EXISTS "Public can insert analytics" ON site_analytics;
DROP POLICY IF EXISTS "Admin full access analytics" ON site_analytics;
DROP POLICY IF EXISTS "Public can insert site_analytics" ON site_analytics;
DROP POLICY IF EXISTS "Admin read site_analytics" ON site_analytics;
DROP POLICY IF EXISTS "Admin update site_analytics" ON site_analytics;
DROP POLICY IF EXISTS "Admin delete site_analytics" ON site_analytics;
CREATE POLICY "Public can insert site_analytics"
  ON site_analytics FOR INSERT
  WITH CHECK (true);
CREATE POLICY "Admin read site_analytics"
  ON site_analytics FOR SELECT
  USING (public.verify_admin());
CREATE POLICY "Admin update site_analytics"
  ON site_analytics FOR UPDATE
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());
CREATE POLICY "Admin delete site_analytics"
  ON site_analytics FOR DELETE
  USING (public.verify_admin());

-- 4.7 password_resets (sin acceso directo desde PostgREST, solo via SECURITY DEFINER)
DROP POLICY IF EXISTS "Public can request password resets" ON password_resets;
DROP POLICY IF EXISTS "Allow reading password resets" ON password_resets;
DROP POLICY IF EXISTS "Allow updating password resets" ON password_resets;
DROP POLICY IF EXISTS "Deny direct access password_resets" ON password_resets;
CREATE POLICY "Deny direct access password_resets"
  ON password_resets FOR ALL
  USING (false)
  WITH CHECK (false);

-- 4.8 admin_audit_logs
DROP POLICY IF EXISTS "Public can insert admin audit logs" ON admin_audit_logs;
DROP POLICY IF EXISTS "Public can view audit logs" ON admin_audit_logs;
DROP POLICY IF EXISTS "Admin read admin_audit_logs" ON admin_audit_logs;
DROP POLICY IF EXISTS "Admin write admin_audit_logs" ON admin_audit_logs;
CREATE POLICY "Admin read admin_audit_logs"
  ON admin_audit_logs FOR SELECT
  USING (public.verify_admin());
CREATE POLICY "Admin write admin_audit_logs"
  ON admin_audit_logs FOR INSERT
  WITH CHECK (public.verify_admin());

-- 4.9 projects
DROP POLICY IF EXISTS "Allow reading projects" ON projects;
DROP POLICY IF EXISTS "Allow reading projects by token" ON projects;
DROP POLICY IF EXISTS "Allow inserting projects" ON projects;
DROP POLICY IF EXISTS "Allow updating projects" ON projects;
DROP POLICY IF EXISTS "Allow deleting projects" ON projects;
DROP POLICY IF EXISTS "Admin only projects" ON projects;
CREATE POLICY "Admin only projects"
  ON projects FOR ALL
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

-- 4.10 project_files
DROP POLICY IF EXISTS "Allow reading project_files" ON project_files;
DROP POLICY IF EXISTS "Allow inserting project_files" ON project_files;
DROP POLICY IF EXISTS "Allow updating project_files" ON project_files;
DROP POLICY IF EXISTS "Allow deleting project_files" ON project_files;
DROP POLICY IF EXISTS "Admin only project_files" ON project_files;
CREATE POLICY "Admin only project_files"
  ON project_files FOR ALL
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

-- 4.11 project_logs
DROP POLICY IF EXISTS "Allow reading project_logs" ON project_logs;
DROP POLICY IF EXISTS "Allow inserting project_logs" ON project_logs;
DROP POLICY IF EXISTS "Allow updating project_logs" ON project_logs;
DROP POLICY IF EXISTS "Allow deleting project_logs" ON project_logs;
DROP POLICY IF EXISTS "Admin only project_logs" ON project_logs;
CREATE POLICY "Admin only project_logs"
  ON project_logs FOR ALL
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

-- 4.12 project_feedback
DROP POLICY IF EXISTS "Allow reading project_feedback" ON project_feedback;
DROP POLICY IF EXISTS "Allow inserting project_feedback" ON project_feedback;
DROP POLICY IF EXISTS "Allow updating project_feedback" ON project_feedback;
DROP POLICY IF EXISTS "Allow deleting project_feedback" ON project_feedback;
DROP POLICY IF EXISTS "Admin only project_feedback" ON project_feedback;
CREATE POLICY "Admin only project_feedback"
  ON project_feedback FOR ALL
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

-- ============================================================================
-- 5. RPCs SEGURAS PARA EL PORTAL PUBLICO DE CLIENTES (requiere client_token)
-- ============================================================================

-- 5.1 Obtener ficha publica del proyecto por token (excluye notas internas y costos)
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
  IF v_clean_token = '' THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_project
  FROM projects
  WHERE client_token = v_clean_token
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

-- 5.2 Obtener archivos/mockups de un proyecto validando su client_token
CREATE OR REPLACE FUNCTION public.get_client_portal_files(p_token text)
RETURNS SETOF project_files
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_project_id UUID;
BEGIN
  SELECT id INTO v_project_id
  FROM projects
  WHERE client_token = TRIM(COALESCE(p_token, ''))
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

-- 5.3 Obtener comentarios y feedback de un proyecto validando su client_token
CREATE OR REPLACE FUNCTION public.get_client_portal_feedback(p_token text)
RETURNS SETOF project_feedback
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_project_id UUID;
BEGIN
  SELECT id INTO v_project_id
  FROM projects
  WHERE client_token = TRIM(COALESCE(p_token, ''))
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

-- 5.4 Enviar nuevo feedback desde el portal publico validando client_token
-- Fuerza author_type='client' y status='pendiente' para evitar suplantacion del equipo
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
  v_project_id UUID;
  v_clean_type text;
  v_clean_rating integer;
  v_inserted project_feedback%ROWTYPE;
BEGIN
  SELECT id INTO v_project_id
  FROM projects
  WHERE client_token = TRIM(COALESCE(p_token, ''))
  LIMIT 1;

  IF v_project_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Token de portal inválido o expirado.');
  END IF;

  IF TRIM(COALESCE(p_author_name, '')) = '' THEN
    RETURN jsonb_build_object('error', 'El nombre es obligatorio.');
  END IF;

  IF TRIM(COALESCE(p_content, '')) = '' THEN
    RETURN jsonb_build_object('error', 'El contenido del comentario es obligatorio.');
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
    NULLIF(LEFT(TRIM(COALESCE(p_author_email, '')), 180), ''),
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
  RETURN jsonb_build_object('error', SQLERRM);
END;
$$;

REVOKE ALL ON FUNCTION public.get_client_portal_project(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_client_portal_files(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_client_portal_feedback(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_client_portal_feedback(text, text, text, text, text, text, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_client_portal_project(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_client_portal_files(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_client_portal_feedback(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_client_portal_feedback(text, text, text, text, text, text, integer) TO anon, authenticated;
