import { Check, Sparkles, Wand2 } from 'lucide-react'
import {
  DEFAULT_SITE_APPEARANCE,
  PALETTE_PRESETS,
  sanitizeHexColor,
  type CustomPaletteColors,
  type SiteAppearanceConfig,
} from '../../../types/appearance'

interface AppearancePaletteSectionProps {
  draft: SiteAppearanceConfig
  isDark: boolean
  cardBg: string
  hasUnsavedChanges: boolean
  minCtaContrast: number
  onSelectPreset: (presetId: Exclude<SiteAppearanceConfig['paletteId'], 'custom'>) => void
  onSelectCustom: () => void
  onCustomColorChange: (key: keyof CustomPaletteColors, value: string) => void
  onCustomHexBlur: (key: keyof CustomPaletteColors) => void
  onHarmonize: () => void
}

export function AppearancePaletteSection({
  draft,
  isDark,
  cardBg,
  hasUnsavedChanges,
  minCtaContrast,
  onSelectPreset,
  onSelectCustom,
  onCustomColorChange,
  onCustomHexBlur,
  onHarmonize,
}: AppearancePaletteSectionProps) {
  return (
    <section className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${cardBg}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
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
              onClick={() => onSelectPreset(preset.id)}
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
                  <div key={hex} className="flex-1 flex flex-col gap-1 min-w-0">
                    <div className="h-2 rounded-full" style={{ backgroundColor: hex }} />
                    <span className={`text-[9px] font-mono truncate ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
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
            onClick={onSelectCustom}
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
            onClick={onHarmonize}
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
                    onChange={(e) => onCustomColorChange(key, e.target.value)}
                    aria-label={label}
                    className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0 p-0"
                  />
                  <input
                    type="text"
                    value={val}
                    maxLength={7}
                    onChange={(e) => onCustomColorChange(key, e.target.value)}
                    onBlur={() => onCustomHexBlur(key)}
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
  )
}
