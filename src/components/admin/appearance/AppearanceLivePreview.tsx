import { useId } from 'react'
import { ArrowRight, Bot, Moon, Sun } from 'lucide-react'
import type { CustomPaletteColors, SiteAppearanceConfig } from '../../../types/appearance'
import { computePreviewGridAlpha, RADIUS_PREVIEW_PX } from './appearanceConfig'

interface AppearanceLivePreviewProps {
  draft: SiteAppearanceConfig
  activeColors: CustomPaletteColors
  isDark: boolean
  cardBg: string
  previewDarkMode: boolean
  onSetPreviewDarkMode: (isDark: boolean) => void
}

export function AppearanceLivePreview({
  draft,
  activeColors,
  isDark,
  cardBg,
  previewDarkMode,
  onSetPreviewDarkMode,
}: AppearanceLivePreviewProps) {
  const logoGradId = useId().replace(/:/g, '')
  const previewRadius = RADIUS_PREVIEW_PX[draft.borderRadius]
  const previewGridAlpha = computePreviewGridAlpha(draft.gridPattern)

  return (
    <div className="xl:col-span-5 xl:sticky xl:top-24 space-y-4">
      <div className={`p-5 rounded-2xl border ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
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
              onClick={() => onSetPreviewDarkMode(true)}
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
              onClick={() => onSetPreviewDarkMode(false)}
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
            className="relative flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-8 h-8 flex items-center justify-center shrink-0"
                  style={{
                    borderRadius: previewRadius.button,
                    backgroundColor: `color-mix(in srgb, ${activeColors.primary500} 15%, transparent)`,
                    color: previewDarkMode ? activeColors.primary400 : activeColors.primary600,
                  }}
                >
                  <Bot className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider" style={{ color: previewDarkMode ? activeColors.primary400 : activeColors.primary700 }}>
                    IA Conversacional
                  </div>
                  <div className="text-xs font-bold">Bots de WhatsApp e IA</div>
                </div>
              </div>
              <span
                className="text-xs font-extrabold font-mono shrink-0"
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
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          <div
            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
              isDark ? 'bg-gray-950/50 border-gray-800 text-gray-300' : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <span>Gradiente</span>
            <span className="font-mono text-[10px]">
              {activeColors.primary500} → {activeColors.primary600}
            </span>
          </div>
          <div
            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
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
  )
}
