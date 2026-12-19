-- ============================================================================
-- Migration 011: Scope Admin RLS Policies TO authenticated
-- Evita que peticiones anonimas disparen "permission denied for function verify_admin"
-- al evaluar politicas publicas (ej. blog_articles) o tablas administrativas.
-- ============================================================================

-- 1. blog_articles
DROP POLICY IF EXISTS "Read published articles or admin all" ON blog_articles;
DROP POLICY IF EXISTS "Public read published blog_articles" ON blog_articles;
DROP POLICY IF EXISTS "Admin read all blog_articles" ON blog_articles;
DROP POLICY IF EXISTS "Admin insert blog_articles" ON blog_articles;
DROP POLICY IF EXISTS "Admin update blog_articles" ON blog_articles;
DROP POLICY IF EXISTS "Admin delete blog_articles" ON blog_articles;

CREATE POLICY "Public read published blog_articles"
  ON blog_articles FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

CREATE POLICY "Admin read all blog_articles"
  ON blog_articles FOR SELECT
  TO authenticated
  USING (public.verify_admin());

CREATE POLICY "Admin insert blog_articles"
  ON blog_articles FOR INSERT
  TO authenticated
  WITH CHECK (public.verify_admin());

CREATE POLICY "Admin update blog_articles"
  ON blog_articles FOR UPDATE
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

CREATE POLICY "Admin delete blog_articles"
  ON blog_articles FOR DELETE
  TO authenticated
  USING (public.verify_admin());

-- 2. generated_articles
DROP POLICY IF EXISTS "Admin only generated_articles" ON generated_articles;
CREATE POLICY "Admin only generated_articles"
  ON generated_articles FOR ALL
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

-- 3. contact_messages
DROP POLICY IF EXISTS "Public can submit contact message" ON contact_messages;
DROP POLICY IF EXISTS "Admin read contact_messages" ON contact_messages;
DROP POLICY IF EXISTS "Admin update contact_messages" ON contact_messages;
DROP POLICY IF EXISTS "Admin delete contact_messages" ON contact_messages;

CREATE POLICY "Public can submit contact message"
  ON contact_messages FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admin read contact_messages"
  ON contact_messages FOR SELECT
  TO authenticated
  USING (public.verify_admin());

CREATE POLICY "Admin update contact_messages"
  ON contact_messages FOR UPDATE
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

CREATE POLICY "Admin delete contact_messages"
  ON contact_messages FOR DELETE
  TO authenticated
  USING (public.verify_admin());

-- 4. newsletter_subscribers
DROP POLICY IF EXISTS "Public can subscribe newsletter" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Admin manage newsletter_subscribers" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Admin update newsletter_subscribers" ON newsletter_subscribers;
DROP POLICY IF EXISTS "Admin delete newsletter_subscribers" ON newsletter_subscribers;

CREATE POLICY "Public can subscribe newsletter"
  ON newsletter_subscribers FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admin manage newsletter_subscribers"
  ON newsletter_subscribers FOR SELECT
  TO authenticated
  USING (public.verify_admin());

CREATE POLICY "Admin update newsletter_subscribers"
  ON newsletter_subscribers FOR UPDATE
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

CREATE POLICY "Admin delete newsletter_subscribers"
  ON newsletter_subscribers FOR DELETE
  TO authenticated
  USING (public.verify_admin());

-- 5. ai_api_logs
DROP POLICY IF EXISTS "Admin only ai_api_logs" ON ai_api_logs;
CREATE POLICY "Admin only ai_api_logs"
  ON ai_api_logs FOR ALL
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

-- 6. site_analytics
DROP POLICY IF EXISTS "Public can insert site_analytics" ON site_analytics;
DROP POLICY IF EXISTS "Admin read site_analytics" ON site_analytics;
DROP POLICY IF EXISTS "Admin update site_analytics" ON site_analytics;
DROP POLICY IF EXISTS "Admin delete site_analytics" ON site_analytics;

CREATE POLICY "Public can insert site_analytics"
  ON site_analytics FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admin read site_analytics"
  ON site_analytics FOR SELECT
  TO authenticated
  USING (public.verify_admin());

CREATE POLICY "Admin update site_analytics"
  ON site_analytics FOR UPDATE
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

CREATE POLICY "Admin delete site_analytics"
  ON site_analytics FOR DELETE
  TO authenticated
  USING (public.verify_admin());

-- 7. admin_audit_logs
DROP POLICY IF EXISTS "Admin read admin_audit_logs" ON admin_audit_logs;
DROP POLICY IF EXISTS "Admin write admin_audit_logs" ON admin_audit_logs;

CREATE POLICY "Admin read admin_audit_logs"
  ON admin_audit_logs FOR SELECT
  TO authenticated
  USING (public.verify_admin());

CREATE POLICY "Admin write admin_audit_logs"
  ON admin_audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.verify_admin());

-- 8. projects, project_files, project_logs, project_feedback
DROP POLICY IF EXISTS "Admin only projects" ON projects;
CREATE POLICY "Admin only projects"
  ON projects FOR ALL
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

DROP POLICY IF EXISTS "Admin only project_files" ON project_files;
CREATE POLICY "Admin only project_files"
  ON project_files FOR ALL
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

DROP POLICY IF EXISTS "Admin only project_logs" ON project_logs;
CREATE POLICY "Admin only project_logs"
  ON project_logs FOR ALL
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());

DROP POLICY IF EXISTS "Admin only project_feedback" ON project_feedback;
CREATE POLICY "Admin only project_feedback"
  ON project_feedback FOR ALL
  TO authenticated
  USING (public.verify_admin())
  WITH CHECK (public.verify_admin());
