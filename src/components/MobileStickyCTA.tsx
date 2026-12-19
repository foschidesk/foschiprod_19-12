import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Calendar, Menu, MessageCircle } from 'lucide-react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'
import { ROUTES, useAuth } from '../context/AuthContext'
import { useGoToContact } from '../hooks/useGoToContact'
import { APP_EVENTS, dispatchAppEvent } from '../utils/appEvents'
import { buildWhatsAppUrl } from '../config/siteConfig'
import { publicAnalytics } from '../services/publicAnalytics'

export default function MobileStickyCTA() {
  const { theme } = useTheme()
  const { isEn } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()
  const { setActiveView } = useAuth()
  const goToContact = useGoToContact()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()

  const [scrolledEnough, setScrolledEnough] = useState(false)
  const pathname = location.pathname.toLowerCase()
  const isContactRoute = pathname === ROUTES.contact || pathname === '/contact'
  const isBlogRoute = pathname === ROUTES.blog
  const scrollThreshold = isContactRoute || isBlogRoute ? 120 : 420

  useEffect(() => {
    const onScroll = () => {
      setScrolledEnough(window.scrollY > scrollThreshold)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
    }
  }, [scrollThreshold])

  const handleGoToContact = () => {
    publicAnalytics.trackEvent('cta_click', pathname || '/', { source: 'mobile_sticky_contact' })
    goToContact()
  }

  const handleGoHome = () => {
    setActiveView('public')
    navigate(ROUTES.public)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleToggleNav = () => {
    dispatchAppEvent(APP_EVENTS.TOGGLE_MOBILE_NAV)
  }

  return (
    <AnimatePresence>
      {scrolledEnough && (
        <m.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0, y: 20 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="md:hidden fixed bottom-2.5 inset-x-3 z-40 pointer-events-none"
        >
          <div
            className={`pointer-events-auto max-w-md mx-auto flex items-center gap-2 p-1.5 rounded-2xl border backdrop-blur-xl transition-colors ${
              isDark
                ? 'bg-gray-950/92 border-gray-800/90 shadow-2xl shadow-black/50'
                : 'bg-white/94 border-slate-200/90 shadow-lg shadow-slate-900/12'
            }`}
          >
            <button
              type="button"
              onClick={handleToggleNav}
              aria-label={isEn ? 'Open navigation menu' : 'Abrir menú de navegación'}
              className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 active:scale-[0.97] ${
                isDark
                  ? 'border-gray-800 bg-gray-900/80 text-gray-200 hover:border-gray-700 hover:text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Menu className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Menu' : 'Menú'}</span>
            </button>

            {isContactRoute ? (
              <button
                type="button"
                onClick={handleGoHome}
                className={`flex-1 h-9 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 active:scale-[0.98] ${
                  isDark
                    ? 'border-gray-700 bg-gray-900 text-gray-100'
                    : 'border-slate-300 bg-slate-50 text-slate-800'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Home' : 'Inicio'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoToContact}
                className="flex-1 h-9 px-3 rounded-xl bg-primary-gradient hover:brightness-110 active:scale-[0.98] text-white text-xs font-semibold shadow-primary flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Free diagnosis' : 'Diagnóstico gratis'}</span>
              </button>
            )}

            <a
              href={buildWhatsAppUrl(
                isEn
                  ? "Hi FoschiDesk_! I'd like to learn more about your services."
                  : '¡Hola FoschiDesk_! Me interesa saber más sobre sus servicios.',
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                publicAnalytics.trackEvent('whatsapp_click', pathname || '/', { source: 'mobile_sticky_whatsapp' })
              }
              aria-label={isEn ? 'Message on WhatsApp' : 'Escribir por WhatsApp'}
              className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 active:scale-[0.97] ${
                isDark
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-400 hover:bg-emerald-500/20'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>WhatsApp</span>
            </a>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
