import { useLanguage } from '../context/LanguageContext'
import { useTheme } from '../context/ThemeContext'

interface LanguageToggleProps {
  compact?: boolean
  className?: string
}

export default function LanguageToggle({ compact = false, className = '' }: LanguageToggleProps) {
  const { lang, setLang } = useLanguage()
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <div
      role="group"
      aria-label={lang === 'en' ? 'Select site language' : 'Seleccionar idioma del sitio'}
      className={`inline-flex items-center p-0.5 rounded-xl border transition-colors shrink-0 ${
        isDark
          ? 'bg-gray-900/85 border-gray-800 text-gray-400'
          : 'bg-slate-100 border-slate-200 text-slate-600'
      } ${className}`}
    >
      {(['es', 'en'] as const).map((code) => {
        const active = lang === code
        const label = code.toUpperCase()
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            aria-pressed={active}
            aria-label={code === 'es' ? 'Español' : 'English'}
            title={code === 'es' ? 'Cambiar a Español' : 'Switch to English'}
            className={`${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
            } font-bold tracking-wide rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 active:scale-95 ${
              active
                ? 'bg-primary-gradient text-white shadow-xs'
                : isDark
                  ? 'text-gray-300 hover:text-white hover:bg-gray-800/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
            }`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
