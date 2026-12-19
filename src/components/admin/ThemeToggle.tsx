import { Sun, Moon } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useLanguage } from '../../context/LanguageContext'

interface ThemeToggleProps {
  compact?: boolean
  showLabel?: boolean
  className?: string
}

export default function ThemeToggle({ compact = false, showLabel = false, className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme()
  const { isEn } = useLanguage()
  const isDark = theme === 'dark'
  const ariaLabel = isDark
    ? isEn
      ? 'Switch to light mode'
      : 'Cambiar a modo claro'
    : isEn
      ? 'Switch to dark mode'
      : 'Cambiar a modo oscuro'

  if (compact) {
    return (
      <button
        onClick={toggleTheme}
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={`relative inline-flex items-center justify-center p-2 rounded-xl transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
          isDark
            ? 'bg-gray-800/80 text-amber-400 hover:text-amber-300 hover:bg-gray-700/80 border border-gray-700/60 shadow-sm'
            : 'bg-slate-100 text-slate-700 hover:text-cyan-600 hover:bg-slate-200 border border-slate-300 shadow-sm'
        } ${className}`}
      >
        {isDark ? (
          <Sun className="w-4 h-4 transition-transform duration-300 hover:rotate-45" />
        ) : (
          <Moon className="w-4 h-4 transition-transform duration-300 hover:-rotate-12 text-slate-700" />
        )}
      </button>
    )
  }

  return (
    <button
      onClick={toggleTheme}
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={ariaLabel}
      className={`group relative flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-300 select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
        isDark
          ? 'bg-gray-900/90 hover:bg-gray-800/90 text-gray-300 border border-gray-800 hover:border-gray-700'
          : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-sm'
      } ${className}`}
    >
      {/* Sliding Switch Pill */}
      <div
        className={`relative w-10 h-5 rounded-full p-0.5 transition-colors duration-300 flex items-center ${
          isDark ? 'bg-gray-800 border border-gray-700' : 'bg-slate-200 border border-slate-300'
        }`}
      >
        <div
          className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] transform transition-transform duration-300 shadow-sm ${
            isDark
              ? 'translate-x-5 bg-gradient-to-r from-cyan-500 to-blue-500 text-white'
              : 'translate-x-0 bg-amber-400 text-amber-950'
          }`}
        >
          {isDark ? <Moon className="w-2.5 h-2.5" /> : <Sun className="w-2.5 h-2.5" />}
        </div>
      </div>

      {showLabel && (
        <span className="truncate">
          {isDark ? (isEn ? 'Dark Mode' : 'Modo Oscuro') : isEn ? 'Light Mode' : 'Modo Claro'}
        </span>
      )}
    </button>
  )
}
