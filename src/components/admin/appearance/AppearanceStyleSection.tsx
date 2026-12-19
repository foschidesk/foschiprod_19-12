import { Check, Grid, Layers, Moon, Sliders, Square, Sun, Terminal, Type } from 'lucide-react'
import type {
  BorderRadiusStyle,
  FontScaleStyle,
  GridPatternStyle,
  HeadingStyle,
  SiteAppearanceConfig,
  SurfaceStyle,
} from '../../../types/appearance'

interface AppearanceStyleSectionProps {
  draft: SiteAppearanceConfig
  isDark: boolean
  cardBg: string
  applyDefaultThemeLocally: boolean
  onToggleApplyDefaultThemeLocally: (checked: boolean) => void
  onUpdateDraft: (updater: (prev: SiteAppearanceConfig) => SiteAppearanceConfig) => void
  onDefaultThemeChange: (theme: 'dark' | 'light') => void
}

export function AppearanceStyleSection({
  draft,
  isDark,
  cardBg,
  applyDefaultThemeLocally,
  onToggleApplyDefaultThemeLocally,
  onUpdateDraft,
  onDefaultThemeChange,
}: AppearanceStyleSectionProps) {
  return (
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
              onChange={(e) => onToggleApplyDefaultThemeLocally(e.target.checked)}
              className="rounded accent-primary-500"
            />
            <span>Aplicar también a mi sesión al guardar</span>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                onClick={() => onDefaultThemeChange(id)}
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
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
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
                onClick={() => onUpdateDraft((prev) => ({ ...prev, borderRadius: opt.id }))}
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
                <div className="min-w-0">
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
                  onClick={() => onUpdateDraft((prev) => ({ ...prev, surfaceStyle: opt.id }))}
                  className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    selected
                      ? isDark
                        ? 'bg-gray-950 border-primary-500 text-white'
                        : 'bg-slate-50 border-primary-600 text-slate-900'
                      : isDark
                        ? 'bg-gray-950/40 border-gray-800 text-gray-300 hover:border-gray-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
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
                  onClick={() => onUpdateDraft((prev) => ({ ...prev, gridPattern: opt.id }))}
                  className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    selected
                      ? isDark
                        ? 'bg-gray-950 border-primary-500 text-white'
                        : 'bg-slate-50 border-primary-600 text-slate-900'
                      : isDark
                        ? 'bg-gray-950/40 border-gray-800 text-gray-300 hover:border-gray-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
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
                  onClick={() => onUpdateDraft((prev) => ({ ...prev, headingStyle: opt.id }))}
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
                  onClick={() => onUpdateDraft((prev) => ({ ...prev, fontScale: opt.id }))}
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
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-primary-500/10 text-primary-500 flex items-center justify-center shrink-0">
            <Terminal className="w-4 h-4" />
          </div>
          <div className="min-w-0">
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
          onClick={() => onUpdateDraft((prev) => ({ ...prev, cursorBlink: !prev.cursorBlink }))}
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
  )
}
