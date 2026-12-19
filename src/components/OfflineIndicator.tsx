import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'

export default function OfflineIndicator() {
  const isOnline = useOnlineStatus()
  const { theme } = useTheme()
  const { isEn } = useLanguage()
  const isDark = theme === 'dark'

  if (isOnline) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-16 md:bottom-6 left-4 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border shadow-xl text-xs font-semibold ${
        isDark
          ? 'bg-gray-900/95 border-amber-500/40 text-amber-300 backdrop-blur-xl'
          : 'bg-white/95 border-amber-300 text-amber-800 backdrop-blur-xl'
      }`}
    >
      <WifiOff className="w-4 h-4 text-amber-500 shrink-0" />
      <span>
        {isEn
          ? 'Offline mode · Viewing cached content'
          : 'Sin conexión · Navegando contenido en caché'}
      </span>
    </div>
  )
}
