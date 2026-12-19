-- ============================================================================
-- Migration 019: Global Site Appearance & Styles Settings
-- FoschiDesk_ - Persistencia segura de paleta de colores y estilos del sitio
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.site_appearance_settings (
  id TEXT PRIMARY KEY DEFAULT 'global' CHECK (id = 'global'),
  palette_id TEXT NOT NULL DEFAULT 'a' CHECK (palette_id IN ('a', 'b', 'c', 'd', 'custom')),
  custom_colors JSONB NOT NULL DEFAULT '{"primary400":"#fb923c","primary500":"#f97316","primary600":"#ef4444","primary700":"#dc2626"}'::jsonb,
  default_theme TEXT NOT NULL DEFAULT 'dark' CHECK (default_theme IN ('dark', 'light')),
  border_radius TEXT NOT NULL DEFAULT 'balanced' CHECK (border_radius IN ('compact', 'balanced', 'rounded')),
  surface_style TEXT NOT NULL DEFAULT 'glass' CHECK (surface_style IN ('glass', 'solid', 'outlined')),
  grid_pattern TEXT NOT NULL DEFAULT 'subtle' CHECK (grid_pattern IN ('subtle', 'vivid', 'hidden')),
  heading_style TEXT NOT NULL DEFAULT 'sans' CHECK (heading_style IN ('sans', 'tech')),
  font_scale TEXT NOT NULL DEFAULT 'normal' CHECK (font_scale IN ('compact', 'normal', 'comfortable')),
  cursor_blink BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT site_appearance_custom_colors_valid CHECK (
    jsonb_typeof(custom_colors) = 'object'
    AND (custom_colors ->> 'primary400') ~ '^#[0-9a-fA-F]{6}$'
    AND (custom_colors ->> 'primary500') ~ '^#[0-9a-fA-F]{6}$'
    AND (custom_colors ->> 'primary600') ~ '^#[0-9a-fA-F]{6}$'
    AND (custom_colors ->> 'primary700') ~ '^#[0-9a-fA-F]{6}$'
  )
);

-- Semilla inicial con la Identidad Visual Oficial FoschiDesk_ (Paleta A)
INSERT INTO public.site_appearance_settings (
  id,
  palette_id,
  custom_colors,
  default_theme,
  border_radius,
  surface_style,
  grid_pattern,
  heading_style,
  font_scale,
  cursor_blink
)
VALUES (
  'global',
  'a',
  '{"primary400":"#fb923c","primary500":"#f97316","primary600":"#ef4444","primary700":"#dc2626"}'::jsonb,
  'dark',
  'balanced',
  'glass',
  'subtle',
  'sans',
  'normal',
  true
)
ON CONFLICT (id) DO NOTHING;

-- Habilitar RLS estricta
ALTER TABLE public.site_appearance_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.site_appearance_settings FROM PUBLIC;
GRANT SELECT ON TABLE public.site_appearance_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.site_appearance_settings TO authenticated;

DROP POLICY IF EXISTS "Public can read site appearance" ON public.site_appearance_settings;
CREATE POLICY "Public can read site appearance"
  ON public.site_appearance_settings FOR SELECT
  TO anon, authenticated
  USING (id = 'global');

DROP POLICY IF EXISTS "Admin can insert site appearance" ON public.site_appearance_settings;
CREATE POLICY "Admin can insert site appearance"
  ON public.site_appearance_settings FOR INSERT
  TO authenticated
  WITH CHECK (id = 'global' AND public.verify_admin());

DROP POLICY IF EXISTS "Admin can update site appearance" ON public.site_appearance_settings;
CREATE POLICY "Admin can update site appearance"
  ON public.site_appearance_settings FOR UPDATE
  TO authenticated
  USING (id = 'global' AND public.verify_admin())
  WITH CHECK (id = 'global' AND public.verify_admin());

-- Auditoría automática de cambios de apariencia en admin_audit_logs
CREATE OR REPLACE FUNCTION public.audit_site_appearance_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor_email TEXT;
BEGIN
  v_actor_email := COALESCE(auth.jwt() ->> 'email', 'admin');

  INSERT INTO public.admin_audit_logs (admin_email, event_type, status, details)
  VALUES (
    v_actor_email,
    'SITE_APPEARANCE_UPDATED',
    'success',
    jsonb_build_object(
      'palette_id', NEW.palette_id,
      'default_theme', NEW.default_theme,
      'border_radius', NEW.border_radius,
      'surface_style', NEW.surface_style,
      'grid_pattern', NEW.grid_pattern,
      'heading_style', NEW.heading_style,
      'font_scale', NEW.font_scale,
      'cursor_blink', NEW.cursor_blink
    )
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_site_appearance_change ON public.site_appearance_settings;
CREATE TRIGGER trg_audit_site_appearance_change
  AFTER INSERT OR UPDATE ON public.site_appearance_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_site_appearance_change();
