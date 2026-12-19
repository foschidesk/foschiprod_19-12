import { useEffect, useId, useMemo, useState } from 'react'
import {
  Palette,
  Sliders,
  Sparkles,
  RotateCcw,
  Save,
  Eye,
  EyeOff,
  Check,
  AlertTriangle,
  Sun,
  Moon,
  Grid,
  Square,
  Type,
  Terminal,
  Copy,
  RefreshCw,
  Wand2,
  Loader2,
  Layers,
  ArrowRight,
  Bot,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useAuth } from '../../context/AuthContext'
import { useAppearance } from '../../context/AppearanceContext'
import { useToast } from '../../context/ToastContext'
import {
  DEFAULT_SITE_APPEARANCE,
  PALETTE_PRESETS,
  generateHarmonizedPalette,
  getContrastRatio,
  resolveActivePaletteColors,
  sanitizeAppearanceConfig,
  sanitizeHexColor,
  type BorderRadiusStyle,
  type CustomPaletteColors,
  type FontScaleStyle,
  type GridPatternStyle,
  type HeadingStyle,
  type SiteAppearanceConfig,
  type SurfaceStyle,
} from '../../types/appearance'

const MIGRATION_019_SNIPPET = `-- Ejecutar en Supabase SQL Editor (supabase/migrations/019_site_appearance_settings.sql)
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

const RADIUS_PREVIEW_PX: Record<BorderRadiusStyle, { card: string; button: string }> = {
  compact: { card: '10px', button: '8px' },
  balanced: { card: '18px', button: '12px' },
  rounded: { card: '28px', button: '18px' },
}

export default function AppearanceManager() {
  const { theme, setTheme } = useTheme()
  const { user } = useAuth()
  const toast = useToast()
  const {
    publishedAppearance,
    source,
    tableMissing,
    setPreviewAppearance,
    saveAppearance,
    resetAppearance,
    refreshAppearance,
  } = useAppearance()

  const isDark = theme === 'dark'
  const logoGradId = useId().replace(/:/g, '')

  const [draft, setDraft] = useState<SiteAppearanceConfig>(publishedAppearance)
  const [liveGlobalPreview, setLiveGlobalPreview] = useState(false)
  const [previewDarkMode, setPreviewDarkMode] = useState<boolean>(
    publishedAppearance.defaultTheme === 'dark',
  )
  const [applyDefaultThemeLocally, setApplyDefaultThemeLocally] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)

  // Keep draft synced when published config reloads from DB if no unsaved edits
  const hasUnsavedChanges = useMemo(() => {
    return (
      JSON.stringify({ ...draft, updatedAt: undefined }) !==
      JSON.stringify({ ...publishedAppearance, updatedAt: undefined })
    )
  }, [draft, publishedAppearance])

  useEffect(() => {
    if (!hasUnsavedChanges) {
      setDraft(publishedAppearance)
    }
  }, [publishedAppearance, hasUnsavedChanges])

  // Apply or clear live site-wide DOM preview
  useEffect(() => {
    if (liveGlobalPreview) {
      setPreviewAppearance(draft)
    } else {
      setPreviewAppearance(null)
    }
  }, [liveGlobalPreview, draft, setPreviewAppearance])

  // Clear preview if user leaves tab without saving
  useEffect(() => {
    return () => {
      setPreviewAppearance(null)
    }
  }, [setPreviewAppearance])

  const activeColors = useMemo(() => resolveActivePaletteColors(draft), [draft])
  const contrast500 = useMemo(() => getContrastRatio(activeColors.primary500, '#ffffff'), [activeColors.primary500])
  const contrast600 = useMemo(() => getContrastRatio(activeColors.primary600, '#ffffff'), [activeColors.primary600])
  const minCtaContrast = Math.min(contrast500, contrast600)

  const handleSelectPreset = (presetId: Exclude<SiteAppearanceConfig['paletteId'], 'custom'>) => {
    const preset = PALETTE_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    setDraft((prev) => ({
      ...prev,
      paletteId: presetId,
      customColors: { ...preset.colors },
    }))
  }

  const handleCustomColorChange = (key: keyof CustomPaletteColors, value: string) => {
    setDraft((prev) => ({
      ...prev,
      paletteId: 'custom',
      customColors: {
        ...prev.customColors,
        [key]: value,
      },
    }))
  }

  const handleCustomHexBlur = (key: keyof CustomPaletteColors) => {
    setDraft((prev) => ({
      ...prev,
      customColors: {
        ...prev.customColors,
        [key]: sanitizeHexColor(prev.customColors[key], DEFAULT_SITE_APPEARANCE.customColors[key]),
      },
    }))
  }

  const handleHarmonizeFromPrimary = () => {
    const base = sanitizeHexColor(draft.customColors.primary500, '#f97316')
    const harmonized = generateHarmonizedPalette(base)
    setDraft((prev) => ({
      ...prev,
      paletteId: 'custom',
      customColors: harmonized,
    }))
    toast.info('Escala de tonos 400–700 generada a partir del color primario.')
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const sanitized = sanitizeAppearanceConfig(draft)
      const res = await saveAppearance(sanitized, user?.id)
      setDraft(res.config)
      setLiveGlobalPreview(false)

      if (applyDefaultThemeLocally) {
        setTheme(res.config.defaultTheme)
      }

      if (res.success) {
        toast.success('Paleta y estilos publicados para todo el sitio.', {
          title: 'Apariencia actualizada',
        })
      } else if (res.tableMissing) {
        toast.warning(
          res.error || 'Guardado en caché local. Ejecutá la migración 019 en Supabase para persistirlo globalmente.',
          { title: 'Migración SQL pendiente' },
        )
      } else {
        toast.error(res.error || 'No se pudo guardar la configuración.')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    setResetting(true)
    try {
      const res = await resetAppearance(user?.id)
      setDraft(res.config)
      setPreviewDarkMode(res.config.defaultTheme === 'dark')
      setLiveGlobalPreview(false)
      if (applyDefaultThemeLocally) {
        setTheme(res.config.defaultTheme)
      }

      if (res.success) {
        toast.success('Se restauró la Identidad Oficial FoschiDesk_ (Paleta A).')
      } else if (res.tableMissing) {
        toast.info('Identidad Oficial restaurada en vista previa local.')
      } else {
        toast.error(res.error || 'No se pudo restablecer la configuración.')
      }
    } finally {
      setResetting(false)
    }
  }

  const handleDiscard = () => {
    setDraft(publishedAppearance)
    setLiveGlobalPreview(false)
    setPreviewDarkMode(publishedAppearance.defaultTheme === 'dark')
    toast.info('Cambios descartados.')
  }

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(MIGRATION_019_SNIPPET)
      setCopiedSql(true)
      toast.success('SQL de migración 019 copiado al portapapeles.')
      setTimeout(() => setCopiedSql(false), 2500)
    } catch {
      toast.error('No se pudo copiar al portapapeles.')
    }
  }

  const cardBg = isDark
    ? 'bg-gray-900/60 border-gray-800'
    : 'bg-white border-slate-200 shadow-xs'

  const previewRadius = RADIUS_PREVIEW_PX[draft.borderRadius]
  const previewGridAlpha =
    draft.gridPattern === 'hidden' ? 0 : draft.gridPattern === 'vivid' ? 0.14 : 0.055

  return (
    <div className="space-y-6 animate-fade-in max-w-7xl mx-auto">
      {/* Header */}
      <div
        className={`pb-5 border-b flex flex-col xl:flex-row xl:items-center justify-between gap-4 ${
          isDark ? 'border-gray-800' : 'border-slate-200'
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              className={`text-xl sm:text-2xl font-bold flex items-center gap-2.5 ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              <Palette className="w-6 h-6 text-primary-500" />
              <span>Apariencia y Estilos del Sitio</span>
            </h2>
            <span
              className={`px-2.5 py-0.5 text-[11px] font-mono rounded-full border ${
                source === 'database'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                  : tableMissing
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                    : isDark
                      ? 'bg-gray-800 border-gray-700 text-gray-300'
                      : 'bg-slate-100 border-slate-300 text-slate-700'
              }`}
            >
              {source === 'database'
                ? 'Sincronizado en PostgreSQL'
                : tableMissing
                  ? 'Caché local · Falta Migración 019'
                  : 'Caché local'}
            </span>
          </div>
          <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            Personalizá la paleta de colores de marca, modo por defecto, curvatura de tarjetas, retícula y tipografía de{' '}
            <strong className="font-semibold">FoschiDesk_</strong>.
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLiveGlobalPreview((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
              liveGlobalPreview
                ? 'bg-primary-gradient text-white border-transparent shadow-primary'
                : isDark
                  ? 'bg-gray-900 hover:bg-gray-800 border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
            }`}
          >
            {liveGlobalPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-primary-500" />}
            <span>{liveGlobalPreview ? 'Previsualizando en vivo' : 'Previsualizar en todo el sitio'}</span>
          </button>

          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleDiscard}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-gray-900 hover:bg-gray-800 border-gray-700 text-gray-300'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
              }`}
            >
              Descartar
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            disabled={resetting || saving}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
              isDark
                ? 'bg-gray-900 hover:bg-gray-800 border-gray-700 text-gray-300 hover:text-white'
                : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
            }`}
            title="Restaurar Paleta A Oficial (Naranja / Coral) y estilos estándar"
          >
            {resetting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
            <span>Restaurar Oficial</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || resetting}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-primary-gradient hover:brightness-110 shadow-primary transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Publicando...' : 'Guardar y Publicar'}</span>
          </button>
        </div>
      </div>

      {/* Warning banner when migration 019 hasn't been executed remotely */}
      {tableMissing && (
        <div
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isDark
              ? 'bg-amber-950/25 border-amber-500/30 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <p className="font-semibold text-sm mb-0.5">
                Tabla <code className="font-mono">site_appearance_settings</code> pendiente en Supabase
              </p>
              <p className={isDark ? 'text-amber-200/80' : 'text-amber-800'}>
                Mientras no se ejecute la migración <code className="font-mono">019_site_appearance_settings.sql</code>,
                los estilos se guardan en el navegador actual. Ejecutá el SQL en tu proyecto de Supabase para sincronizarlos a todos los visitantes.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopySql}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                isDark
                  ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-200'
                  : 'bg-white hover:bg-amber-100 border-amber-300 text-amber-900'
              }`}
            >
              {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSql ? 'SQL Copiado' : 'Copiar SQL 019'}</span>
            </button>
            <button
              type="button"
              onClick={() => void refreshAppearance()}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-gray-900 hover:bg-gray-800 border-gray-700 text-gray-300'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
              }`}
              title="Verificar tabla nuevamente"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Split Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Controls */}
        <div className="xl:col-span-7 space-y-6">
          {/* 1. PALETAS DE COLORES */}
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${cardBg}`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className={`text-base font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  <Sparkles className="w-4 h-4 text-primary-500" />
                  <span>Paleta de Colores de Marca</span>
                </h3>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  Elegí una de las 4 paletas oficiales de FoschiDesk_ o definí una escala personalizada.
                </p>
              </div>
              {hasUnsavedChanges && (
                <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                  Cambios sin publicar
                </span>
              )}
            </div>

            {/* Official Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PALETTE_PRESETS.map((preset) => {
                const isSelected = draft.paletteId === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative group ${
                      isSelected
                        ? isDark
                          ? 'bg-gray-950/90 border-primary-500 ring-1 ring-primary-500/40'
                          : 'bg-slate-50 border-primary-600 ring-1 ring-primary-500/30 shadow-xs'
                        : isDark
                          ? 'bg-gray-950/50 border-gray-800 hover:border-gray-700'
                          : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-5 h-5 rounded-md shadow-xs shrink-0"
                          style={{
                            backgroundImage: `linear-gradient(135deg, ${preset.colors.primary500}, ${preset.colors.primary600})`,
                          }}
                        />
                        <span className={`text-xs font-mono uppercase font-bold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                          {preset.code}
                        </span>
                        {preset.isOfficial && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase bg-primary-500/15 text-primary-400 border border-primary-500/30">
                            Oficial
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-primary-gradient text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>

                    <div className={`font-semibold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {preset.name}
                    </div>
                    <div className={`text-[11px] mb-3 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                      {preset.subtitle}
                    </div>

                    {/* 4 tonal stops */}
                    <div className="flex items-center gap-1.5">
                      {Object.values(preset.colors).map((hex) => (
                        <div key={hex} className="flex-1 flex flex-col gap-1">
                          <div className="h-2 rounded-full" style={{ backgroundColor: hex }} />
                          <span className={`text-[9px] font-mono ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
                            {hex}
                          </span>
                        </div>
                      ))}
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Custom Palette Box */}
            <div
              className={`p-4 rounded-2xl border transition-all ${
                draft.paletteId === 'custom'
                  ? isDark
                    ? 'bg-gray-950/90 border-primary-500 ring-1 ring-primary-500/30'
                    : 'bg-slate-50 border-primary-600 ring-1 ring-primary-500/25'
                  : isDark
                    ? 'bg-gray-950/40 border-gray-800'
                    : 'bg-slate-50/70 border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, paletteId: 'custom' }))}
                  className="flex items-center gap-2 text-left cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                      draft.paletteId === 'custom'
                        ? 'border-primary-500 bg-primary-500 text-white'
                        : isDark
                          ? 'border-gray-600'
                          : 'border-slate-400'
                    }`}
                  >
                    {draft.paletteId === 'custom' && <Check className="w-2.5 h-2.5" />}
                  </span>
                  <span className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Paleta Personalizada (Hexadecimal)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleHarmonizeFromPrimary}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isDark
                      ? 'bg-gray-900 hover:bg-gray-800 border-gray-700 text-gray-200'
                      : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                  }`}
                  title="Calcula automáticamente los tonos 400, 600 y 700 a partir del Primario 500"
                >
                  <Wand2 className="w-3.5 h-3.5 text-primary-500" />
                  <span>Armonizar desde 500</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    { key: 'primary400', label: '400 · Highlight' },
                    { key: 'primary500', label: '500 · Base CTA' },
                    { key: 'primary600', label: '600 · Gradiente fin' },
                    { key: 'primary700', label: '700 · Hover / Texto claro' },
                  ] as const
                ).map(({ key, label }) => {
                  const val = draft.customColors[key]
                  const safeVal = sanitizeHexColor(val, DEFAULT_SITE_APPEARANCE.customColors[key])
                  return (
                    <div
                      key={key}
                      className={`p-2.5 rounded-xl border ${
                        isDark ? 'bg-gray-900/70 border-gray-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      <label className={`block text-[10px] font-mono mb-1.5 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                        {label}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={safeVal}
                          onChange={(e) => handleCustomColorChange(key, e.target.value)}
                          aria-label={label}
                          className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0 p-0"
                        />
                        <input
                          type="text"
                          value={val}
                          maxLength={7}
                          onChange={(e) => handleCustomColorChange(key, e.target.value)}
                          onBlur={() => handleCustomHexBlur(key)}
                          className={`w-full min-w-0 px-2 py-1 rounded-lg border font-mono text-xs uppercase ${
                            isDark
                              ? 'bg-gray-950 border-gray-700 text-white focus:border-primary-500'
                              : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-primary-600'
                          }`}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* WCAG contrast notice */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className={isDark ? 'text-gray-400' : 'text-slate-600'}>
                  Contraste mínimo de botones CTA frente a texto blanco:{' '}
                  <strong
                    className={`font-mono ${
                      minCtaContrast >= 4.5
                        ? 'text-emerald-500'
                        : minCtaContrast >= 3
                          ? 'text-amber-500'
                          : 'text-red-500'
                    }`}
                  >
                    {minCtaContrast.toFixed(2)}:1
                  </strong>
                </span>
                {minCtaContrast < 3.5 && (
                  <span className="text-amber-500 font-medium">
                    Sugerencia: oscurecé 500/600 para mejor legibilidad con texto blanco.
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* 2. ESTILOS DE LA PÁGINA */}
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-6 ${cardBg}`}>
            <div>
              <h3 className={`text-base font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                <Sliders className="w-4 h-4 text-primary-500" />
                <span>Estilos Generales de la Página</span>
              </h3>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                Controlá la atmósfera, curvatura, retícula técnica y tipografía del sitio público y el portal.
              </p>
            </div>

            {/* Modo por defecto */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Modo de color por defecto (nuevos visitantes)
                </label>
                <label className={`inline-flex items-center gap-2 text-xs cursor-pointer ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  <input
                    type="checkbox"
                    checked={applyDefaultThemeLocally}
                    onChange={(e) => setApplyDefaultThemeLocally(e.target.checked)}
                    className="rounded accent-primary-500"
                  />
                  <span>Aplicar también a mi sesión al guardar</span>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { id: 'dark', label: 'Modo Oscuro', desc: 'Ground #020617 · Oficial', icon: Moon },
                    { id: 'light', label: 'Modo Claro', desc: 'Ground #f8fafc · Luminoso', icon: Sun },
                  ] as const
                ).map(({ id, label, desc, icon: Icon }) => {
                  const selected = draft.defaultTheme === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setDraft((prev) => ({ ...prev, defaultTheme: id }))
                        setPreviewDarkMode(id === 'dark')
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                        selected
                          ? isDark
                            ? 'bg-gray-950 border-primary-500 ring-1 ring-primary-500/30'
                            : 'bg-slate-50 border-primary-600 ring-1 ring-primary-500/25'
                          : isDark
                            ? 'bg-gray-950/40 border-gray-800 hover:border-gray-700'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                          id === 'dark' ? 'bg-slate-900 text-slate-100 border border-slate-700' : 'bg-slate-100 text-slate-900 border border-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{label}</div>
                        <div className={`text-[11px] truncate ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>{desc}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Curvatura de esquinas */}
            <div className="space-y-2.5">
              <label className={`block text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                Curvatura / Radio de Esquinas (Bento & Botones)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'compact', label: 'Compacto', detail: '8px – 14px · Precisión' },
                    { id: 'balanced', label: 'Estándar', detail: '16px – 24px · Oficial' },
                    { id: 'rounded', label: 'Amplio', detail: '24px – 32px · Suave' },
                  ] as { id: BorderRadiusStyle; label: string; detail: string }[]
                ).map((opt) => {
                  const selected = draft.borderRadius === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, borderRadius: opt.id }))}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        selected
                          ? isDark
                            ? 'bg-gray-950 border-primary-500 ring-1 ring-primary-500/30'
                            : 'bg-slate-50 border-primary-600 ring-1 ring-primary-500/25'
                          : isDark
                            ? 'bg-gray-950/40 border-gray-800 hover:border-gray-700'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Square
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-primary-500' : isDark ? 'text-gray-500' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <div className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{opt.label}</div>
                        <div className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>{opt.detail}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Estilo de superficies + Retícula */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <label className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  <Layers className="w-3.5 h-3.5 text-primary-500" />
                  <span>Superficies de Tarjetas</span>
                </label>
                <div className="space-y-2">
                  {(
                    [
                      { id: 'glass', label: 'Glassmorphism sutil', desc: 'Desenfoque translúcido y profundidad' },
                      { id: 'solid', label: 'Sólido nítido', desc: 'Máxima claridad sin backdrop-blur' },
                      { id: 'outlined', label: 'Contorno técnico 1px', desc: 'Plano minimalista sin sombras' },
                    ] as { id: SurfaceStyle; label: string; desc: string }[]
                  ).map((opt) => {
                    const selected = draft.surfaceStyle === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, surfaceStyle: opt.id }))}
                        className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                          selected
                            ? isDark
                              ? 'bg-gray-950 border-primary-500 text-white'
                              : 'bg-slate-50 border-primary-600 text-slate-900'
                            : isDark
                              ? 'bg-gray-950/40 border-gray-800 text-gray-300 hover:border-gray-700'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-semibold">{opt.label}</div>
                          <div className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>{opt.desc}</div>
                        </div>
                        {selected && <Check className="w-4 h-4 text-primary-500 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  <Grid className="w-3.5 h-3.5 text-primary-500" />
                  <span>Retícula Técnica de Fondo</span>
                </label>
                <div className="space-y-2">
                  {(
                    [
                      { id: 'subtle', label: 'Retícula sutil (Oficial)', desc: 'Líneas técnicas discretas en Hero' },
                      { id: 'vivid', label: 'Retícula marcada', desc: 'Mayor contraste geométrico de grilla' },
                      { id: 'hidden', label: 'Fondo limpio sin grilla', desc: 'Superficie lisa sin líneas' },
                    ] as { id: GridPatternStyle; label: string; desc: string }[]
                  ).map((opt) => {
                    const selected = draft.gridPattern === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, gridPattern: opt.id }))}
                        className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                          selected
                            ? isDark
                              ? 'bg-gray-950 border-primary-500 text-white'
                              : 'bg-slate-50 border-primary-600 text-slate-900'
                            : isDark
                              ? 'bg-gray-950/40 border-gray-800 text-gray-300 hover:border-gray-700'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-semibold">{opt.label}</div>
                          <div className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>{opt.desc}</div>
                        </div>
                        {selected && <Check className="w-4 h-4 text-primary-500 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Tipografía y Cursor */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gray-800/40 dark:border-gray-800">
              <div className="space-y-2">
                <label className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  <Type className="w-3.5 h-3.5 text-primary-500" />
                  <span>Tipografía de Títulos</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'sans', label: 'Sans UI (Oficial)' },
                      { id: 'tech', label: 'Mono Técnico' },
                    ] as { id: HeadingStyle; label: string }[]
                  ).map((opt) => {
                    const selected = draft.headingStyle === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, headingStyle: opt.id }))}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                          opt.id === 'tech' ? 'font-mono' : 'font-sans'
                        } ${
                          selected
                            ? isDark
                              ? 'bg-gray-950 border-primary-500 text-white'
                              : 'bg-slate-50 border-primary-600 text-slate-900'
                            : isDark
                              ? 'bg-gray-950/40 border-gray-800 text-gray-400 hover:text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className={`block text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Escala Base de Texto
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'compact', label: '15px' },
                      { id: 'normal', label: '16px' },
                      { id: 'comfortable', label: '17px' },
                    ] as { id: FontScaleStyle; label: string }[]
                  ).map((opt) => {
                    const selected = draft.fontScale === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, fontScale: opt.id }))}
                        className={`px-3 py-2 rounded-xl border text-xs font-mono font-semibold transition-all cursor-pointer ${
                          selected
                            ? isDark
                              ? 'bg-gray-950 border-primary-500 text-white'
                              : 'bg-slate-50 border-primary-600 text-slate-900'
                            : isDark
                              ? 'bg-gray-950/40 border-gray-800 text-gray-400 hover:text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Cursor "_" Blink */}
            <div
              className={`p-3.5 rounded-xl border flex items-center justify-between gap-4 ${
                isDark ? 'bg-gray-950/40 border-gray-800' : 'bg-slate-50/70 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary-500/10 text-primary-500 flex items-center justify-center shrink-0">
                  <Terminal className="w-4 h-4" />
                </div>
                <div>
                  <div className={`text-xs font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Parpadeo del cursor <code className="font-mono text-primary-500">_</code> en FoschiDesk_
                  </div>
                  <div className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                    Controla la animación <code className="font-mono">animate-blink</code> del wordmark en navbar y footer.
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.cursorBlink}
                onClick={() => setDraft((prev) => ({ ...prev, cursorBlink: !prev.cursorBlink }))}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  draft.cursorBlink ? 'bg-primary-gradient' : isDark ? 'bg-gray-700' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                    draft.cursorBlink ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Sticky Interactive Live Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-24 space-y-4">
          <div className={`p-5 rounded-2xl border ${cardBg}`}>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Vista Previa Interactiva
                </h3>
                <p className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                  Refleja tu paleta, radio, retícula y tipografía en tiempo real.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl border border-gray-800/30 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setPreviewDarkMode(true)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    previewDarkMode
                      ? 'bg-slate-900 text-white'
                      : isDark
                        ? 'text-gray-400 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Moon className="w-3 h-3" /> Oscuro
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDarkMode(false)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    !previewDarkMode
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                      : isDark
                        ? 'text-gray-400 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sun className="w-3 h-3" /> Claro
                </button>
              </div>
            </div>

            {/* Preview Canvas */}
            <div
              className="relative overflow-hidden border transition-all duration-300 p-5 space-y-5"
              style={{
                borderRadius: previewRadius.card,
                backgroundColor: previewDarkMode ? '#020617' : '#f8fafc',
                borderColor: previewDarkMode ? '#334155' : '#e2e8f0',
                color: previewDarkMode ? '#f8fafc' : '#0f172a',
              }}
            >
              {/* Dynamic Grid inside Preview */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundSize: '36px 36px',
                  backgroundImage:
                    previewGridAlpha > 0
                      ? `linear-gradient(color-mix(in srgb, ${activeColors.primary500} ${Math.round(
                          previewGridAlpha * 100,
                        )}%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, ${activeColors.primary600} ${Math.round(
                          previewGridAlpha * 100,
                        )}%, transparent) 1px, transparent 1px)`
                      : 'none',
                }}
              />

              {/* Mini Header */}
              <div
                className="relative flex items-center justify-between pb-3 border-b"
                style={{ borderColor: previewDarkMode ? '#1e293b' : '#e2e8f0' }}
              >
                <div className="inline-flex items-center gap-2.5">
                  <svg viewBox="0 0 64 64" fill="none" className="w-7 h-7 shrink-0" aria-hidden="true">
                    <rect width="64" height="64" rx="16" fill="#0f172a" />
                    <defs>
                      <linearGradient id={`pv-${logoGradId}`} x1="12" y1="48" x2="32" y2="64" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor={activeColors.primary500} />
                        <stop offset="100%" stopColor={activeColors.primary600} />
                      </linearGradient>
                    </defs>
                    <g transform="translate(4, 4) scale(0.875)">
                      <path d="M12 0 H52 L44 16 H28 V28 H44 L36 44 H12 V0 Z" fill="#ffffff" />
                      <path d="M12 48 H32 L24 64 H12 V48 Z" fill={`url(#pv-${logoGradId})`} />
                    </g>
                  </svg>
                  <span className="text-base font-extrabold tracking-tight">
                    FoschiDesk
                    <span
                      className={`font-mono inline-block ${draft.cursorBlink ? 'animate-blink' : ''}`}
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${activeColors.primary500}, ${activeColors.primary600})`,
                        WebkitBackgroundClip: 'text',
                        backgroundClip: 'text',
                        color: 'transparent',
                      }}
                    >
                      _
                    </span>
                  </span>
                </div>

                <span
                  className="px-2.5 py-1 text-[10px] font-mono uppercase font-semibold border"
                  style={{
                    borderRadius: previewRadius.button,
                    borderColor: activeColors.primary500,
                    color: previewDarkMode ? activeColors.primary400 : activeColors.primary700,
                    backgroundColor: `color-mix(in srgb, ${activeColors.primary500} 12%, transparent)`,
                  }}
                >
                  {draft.paletteId === 'custom' ? 'Personalizada' : `Paleta ${draft.paletteId.toUpperCase()}`}
                </span>
              </div>

              {/* Mini Hero Copy */}
              <div className="relative space-y-2.5">
                <p
                  className="text-[10px] font-mono uppercase tracking-wider font-semibold"
                  style={{ color: previewDarkMode ? activeColors.primary400 : activeColors.primary700 }}
                >
                  Transformando Ideas en Soluciones Digitales Innovadoras.
                </p>
                <div
                  className="text-lg sm:text-xl font-extrabold leading-tight"
                  style={{
                    fontFamily: draft.headingStyle === 'tech' ? 'var(--font-mono)' : 'var(--font-sans)',
                  }}
                >
                  Automatizá ventas y atención{' '}
                  <span
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${activeColors.primary500}, ${activeColors.primary600})`,
                      WebkitBackgroundClip: 'text',
                      backgroundClip: 'text',
                      color: 'transparent',
                    }}
                  >
                    con Inteligencia Artificial
                  </span>
                </div>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: previewDarkMode ? '#94a3b8' : '#475569' }}
                >
                  Sitios web veloces, bots de WhatsApp e IA y flujos conectados a PostgreSQL.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white"
                    style={{
                      borderRadius: previewRadius.button,
                      backgroundImage: `linear-gradient(135deg, ${activeColors.primary500} 0%, ${activeColors.primary600} 100%)`,
                      boxShadow:
                        draft.surfaceStyle === 'outlined'
                          ? 'none'
                          : `0 8px 18px -6px color-mix(in srgb, ${activeColors.primary500} 45%, transparent)`,
                    }}
                  >
                    <span>Agendar diagnóstico</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border"
                    style={{
                      borderRadius: previewRadius.button,
                      borderColor: previewDarkMode ? '#334155' : '#cbd5e1',
                      backgroundColor: previewDarkMode ? '#0f172a' : '#ffffff',
                      color: previewDarkMode ? '#f8fafc' : '#0f172a',
                    }}
                  >
                    Explorar Demo
                  </span>
                </div>
              </div>

              {/* Mini Bento Card */}
              <div
                className="relative p-4 border space-y-2 transition-all"
                style={{
                  borderRadius: previewRadius.card,
                  backgroundColor:
                    draft.surfaceStyle === 'solid'
                      ? previewDarkMode
                        ? '#0f172a'
                        : '#ffffff'
                      : previewDarkMode
                        ? 'rgba(15, 23, 42, 0.78)'
                        : 'rgba(255, 255, 255, 0.85)',
                  backdropFilter: draft.surfaceStyle === 'glass' ? 'blur(12px)' : 'none',
                  borderColor:
                    draft.surfaceStyle === 'outlined'
                      ? activeColors.primary500
                      : previewDarkMode
                        ? '#334155'
                        : '#e2e8f0',
                  boxShadow:
                    draft.surfaceStyle === 'outlined'
                      ? 'none'
                      : previewDarkMode
                        ? '0 10px 30px -15px rgba(0,0,0,0.6)'
                        : '0 8px 24px -12px rgba(15,23,42,0.12)',
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-8 h-8 flex items-center justify-center"
                      style={{
                        borderRadius: previewRadius.button,
                        backgroundColor: `color-mix(in srgb, ${activeColors.primary500} 15%, transparent)`,
                        color: previewDarkMode ? activeColors.primary400 : activeColors.primary600,
                      }}
                    >
                      <Bot className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-wider" style={{ color: previewDarkMode ? activeColors.primary400 : activeColors.primary700 }}>
                        IA Conversacional
                      </div>
                      <div className="text-xs font-bold">Bots de WhatsApp e IA</div>
                    </div>
                  </div>
                  <span
                    className="text-xs font-extrabold font-mono"
                    style={{ color: previewDarkMode ? activeColors.primary400 : activeColors.primary600 }}
                  >
                    24/7
                  </span>
                </div>
                <p className="text-[11px]" style={{ color: previewDarkMode ? '#94a3b8' : '#475569' }}>
                  Responde precios, califica prospectos y registra leads automáticamente.
                </p>
              </div>
            </div>

            {/* Token Summary Chips */}
            <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
              <div
                className={`p-2.5 rounded-xl border flex items-center justify-between ${
                  isDark ? 'bg-gray-950/50 border-gray-800 text-gray-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <span>Gradiente</span>
                <span className="font-mono text-[10px]">
                  {activeColors.primary500} → {activeColors.primary600}
                </span>
              </div>
              <div
                className={`p-2.5 rounded-xl border flex items-center justify-between ${
                  isDark ? 'bg-gray-950/50 border-gray-800 text-gray-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <span>Estilo activo</span>
                <span className="font-mono text-[10px] capitalize">
                  {draft.surfaceStyle} · {draft.borderRadius}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
