import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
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
  type CustomPaletteColors,
  type SiteAppearanceConfig,
} from '../../types/appearance'
import { MIGRATION_019_SNIPPET } from './appearance/appearanceConfig'
import { AppearancePaletteSection } from './appearance/AppearancePaletteSection'
import { AppearanceStyleSection } from './appearance/AppearanceStyleSection'
import { AppearanceLivePreview } from './appearance/AppearanceLivePreview'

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
        <div className="xl:col-span-7 space-y-6">
          <AppearancePaletteSection
            draft={draft}
            isDark={isDark}
            cardBg={cardBg}
            hasUnsavedChanges={hasUnsavedChanges}
            minCtaContrast={minCtaContrast}
            onSelectPreset={handleSelectPreset}
            onSelectCustom={() => setDraft((prev) => ({ ...prev, paletteId: 'custom' }))}
            onCustomColorChange={handleCustomColorChange}
            onCustomHexBlur={handleCustomHexBlur}
            onHarmonize={handleHarmonizeFromPrimary}
          />

          <AppearanceStyleSection
            draft={draft}
            isDark={isDark}
            cardBg={cardBg}
            applyDefaultThemeLocally={applyDefaultThemeLocally}
            onToggleApplyDefaultThemeLocally={setApplyDefaultThemeLocally}
            onUpdateDraft={setDraft}
            onDefaultThemeChange={(nextTheme) => {
              setDraft((prev) => ({ ...prev, defaultTheme: nextTheme }))
              setPreviewDarkMode(nextTheme === 'dark')
            }}
          />
        </div>

        <AppearanceLivePreview
          draft={draft}
          activeColors={activeColors}
          isDark={isDark}
          cardBg={cardBg}
          previewDarkMode={previewDarkMode}
          onSetPreviewDarkMode={setPreviewDarkMode}
        />
      </div>
    </div>
  )
}
