import { useRef, useState } from 'react'
import { Download, Share, PlusSquare, X } from 'lucide-react'
import { usePWAInstall } from '../hooks/usePWAInstall'
import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'
import { useAccessibleModal } from '../hooks/useAccessibleModal'

interface PWAInstallButtonProps {
  variant?: 'compact' | 'inline'
  className?: string
  onAction?: () => void
}

export default function PWAInstallButton({
  variant = 'compact',
  className = '',
  onAction,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall()
  const { theme } = useTheme()
  const { isEn } = useLanguage()
  const isDark = theme === 'dark'

  const [showIOSGuide, setShowIOSGuide] = useState(false)
  const modalRef = useRef<HTMLDivElement>(null)

  useAccessibleModal(showIOSGuide, modalRef, () => setShowIOSGuide(false))

  if (isInstalled || (!isInstallable && !isIOS)) return null

  const handleClick = async () => {
    if (isIOS && !isInstallable) {
      setShowIOSGuide(true)
      onAction?.()
      return
    }
    await promptInstall()
    onAction?.()
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label={isEn ? 'Install FoschiDesk_ app' : 'Instalar app FoschiDesk_'}
        title={isEn ? 'Install FoschiDesk_ as an app' : 'Instalar FoschiDesk_ como aplicación'}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
          variant === 'compact' ? 'px-2.5 py-2' : 'px-3.5 py-2.5 w-full'
        } ${
          isDark
            ? 'border-gray-800 bg-gray-900/70 text-gray-200 hover:border-primary-500/50 hover:text-white'
            : 'border-slate-200 bg-white text-slate-700 hover:border-primary-500 hover:text-primary-700 shadow-xs'
        } ${className}`}
      >
        <Download className="w-3.5 h-3.5 text-primary-500 shrink-0" />
        <span>{isEn ? 'Install App' : 'Instalar App'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-pwa-install-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowIOSGuide(false)
          }}
        >
          <div
            ref={modalRef}
            tabIndex={-1}
            className={`w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-2xl border p-5 sm:p-6 shadow-2xl outline-none ${
              isDark
                ? 'bg-gray-900 border-gray-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-primary-500 font-semibold">
                  PWA · iOS Safari
                </p>
                <h3 id="ios-pwa-install-title" className="text-lg font-bold mt-0.5">
                  {isEn ? 'Install FoschiDesk_' : 'Instalar FoschiDesk_'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label={isEn ? 'Close instructions' : 'Cerrar instrucciones'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  isDark ? 'text-gray-400 hover:bg-gray-800 hover:text-white' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className={`space-y-3 text-sm ${isDark ? 'text-gray-300' : 'text-slate-600'}`}>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-primary-500/15 text-primary-500 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  {isEn ? 'Tap the ' : 'Tocá el botón '}
                  <Share className="inline w-4 h-4 text-primary-500 mx-0.5" aria-hidden="true" />
                  <strong>{isEn ? 'Share' : 'Compartir'}</strong>
                  {isEn ? ' button in Safari.' : ' en la barra de Safari.'}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-primary-500/15 text-primary-500 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  {isEn ? 'Select ' : 'Elegí '}
                  <PlusSquare className="inline w-4 h-4 text-primary-500 mx-0.5" aria-hidden="true" />
                  <strong>{isEn ? 'Add to Home Screen' : 'Agregar a inicio'}</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-primary-500/15 text-primary-500 font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  {isEn
                    ? 'Confirm to open FoschiDesk_ full screen like a native app.'
                    : 'Confirmá para abrir FoschiDesk_ en pantalla completa como app nativa.'}
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full py-2.5 rounded-xl bg-primary-gradient text-white text-sm font-semibold shadow-primary cursor-pointer"
            >
              {isEn ? 'Got it' : 'Entendido'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
