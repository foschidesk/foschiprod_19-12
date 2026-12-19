import type { BorderRadiusStyle, GridPatternStyle } from '../../../types/appearance'

export const MIGRATION_019_SNIPPET = `-- Ejecutar en Supabase SQL Editor (supabase/migrations/019_site_appearance_settings.sql)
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
  updated_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL
);
ALTER TABLE public.site_appearance_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.site_appearance_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.site_appearance_settings TO authenticated;
CREATE POLICY "Public can read site appearance" ON public.site_appearance_settings FOR SELECT TO anon, authenticated USING (id = 'global');
CREATE POLICY "Admin can insert site appearance" ON public.site_appearance_settings FOR INSERT TO authenticated WITH CHECK (id = 'global' AND public.verify_admin());
CREATE POLICY "Admin can update site appearance" ON public.site_appearance_settings FOR UPDATE TO authenticated USING (id = 'global' AND public.verify_admin()) WITH CHECK (id = 'global' AND public.verify_admin());`

export const RADIUS_PREVIEW_PX: Record<BorderRadiusStyle, { card: string; button: string }> = {
  compact: { card: '10px', button: '8px' },
  balanced: { card: '18px', button: '12px' },
  rounded: { card: '28px', button: '18px' },
}

export function computePreviewGridAlpha(gridPattern: GridPatternStyle): number {
  if (gridPattern === 'hidden') return 0
  if (gridPattern === 'vivid') return 0.14
  return 0.055
}
