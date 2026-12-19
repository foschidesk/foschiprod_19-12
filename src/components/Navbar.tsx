import { useState, useEffect, useCallback } from 'react'
import {
  Menu,
  X,
  Shield,
  ArrowLeft,
  ArrowRight,
  Home,
  Layers,
  Bot,
  CreditCard,
  BookOpen,
  MessageSquare,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ROUTES, useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'
import { useScrollToSection } from '../hooks/useScrollToSection'
import { prefetchContactPage, useGoToContact } from '../hooks/useGoToContact'
import { APP_EVENTS } from '../utils/appEvents'
import ThemeToggle from './admin/ThemeToggle'
import LanguageToggle from './LanguageToggle'
import BrandLogo from './BrandLogo'
import PWAInstallButton from './PWAInstallButton'

interface NavLinkItem {
  name: string
  sectionId: string
  isPage: boolean
  icon: typeof Home
}

interface NavbarProps {
  onBeforeNavigate?: () => void
}

export default function Navbar({ onBeforeNavigate }: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [activeSection, setActiveSection] = useState<string>('inicio')

  const { isAuthenticated, setActiveView } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const scrollToSection = useScrollToSection()
  const goToContact = useGoToContact()
  const { theme } = useTheme()
  const { isEn } = useLanguage()
  const shouldReduceMotion = useReducedMotion()
  const isDark = theme === 'dark'

  const pathname = location.pathname.toLowerCase()
  const isBlogRoute = pathname === ROUTES.blog
  const isContactRoute = pathname === ROUTES.contact || pathname === '/contact'
  const isLandingRoute = !isBlogRoute && !isContactRoute

  const navLinks: NavLinkItem[] = isEn
    ? [
        { name: 'Home', sectionId: 'inicio', isPage: false, icon: Home },
        { name: 'Services', sectionId: 'servicios', isPage: false, icon: Layers },
        { name: 'AI Demo', sectionId: 'demo-ia', isPage: false, icon: Bot },
        { name: 'Plans', sectionId: 'planes', isPage: false, icon: CreditCard },
        { name: 'Blog', sectionId: 'blog', isPage: true, icon: BookOpen },
      ]
    : [
        { name: 'Inicio', sectionId: 'inicio', isPage: false, icon: Home },
        { name: 'Servicios', sectionId: 'servicios', isPage: false, icon: Layers },
        { name: 'Demo IA', sectionId: 'demo-ia', isPage: false, icon: Bot },
        { name: 'Planes', sectionId: 'planes', isPage: false, icon: CreditCard },
        { name: 'Blog', sectionId: 'blog', isPage: true, icon: BookOpen },
      ]

  useEffect(() => {
    let rafId = 0
    const updateScrollState = () => {
      const y = window.scrollY
      setScrolled(y > 24)

      const docHeight = document.documentElement.scrollHeight - window.innerHeight
      const progress = docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0
      setScrollProgress(progress)

      if (!isLandingRoute) return

      const sections = ['inicio', 'servicios', 'demo-ia', 'planes']
      const offset = y + 140
      let current = 'inicio'
      for (const id of sections) {
        const el = document.getElementById(id)
        if (el && el.offsetTop <= offset) {
          current = id
        }
      }
      setActiveSection(current)
    }

    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        updateScrollState()
        rafId = 0
      })
    }

    updateScrollState()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [isLandingRoute, pathname])

  useEffect(() => {
    const onToggleMobileNav = () => setIsOpen((prev) => !prev)
    window.addEventListener(APP_EVENTS.TOGGLE_MOBILE_NAV, onToggleMobileNav)
    return () => window.removeEventListener(APP_EVENTS.TOGGLE_MOBILE_NAV, onToggleMobileNav)
  }, [])

  useEffect(() => {
    setIsOpen(false)
  }, [pathname, location.search])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  const handleNavClick = useCallback(
    (link: NavLinkItem) => {
      onBeforeNavigate?.()
      if (link.isPage) {
        setActiveView('blog')
        navigate(ROUTES.blog)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        scrollToSection(link.sectionId)
      }
    },
    [navigate, onBeforeNavigate, scrollToSection, setActiveView],
  )

  const handleNavPrefetch = (link: NavLinkItem) => {
    if (link.isPage) {
      void import('./BlogPage')
    } else if (link.sectionId === 'demo-ia') {
      void import('./AISuiteShowcase')
    } else if (link.sectionId === 'planes') {
      void import('./Plans')
    }
  }

  const handleBrandClick = () => {
    onBeforeNavigate?.()
    scrollToSection('inicio')
  }

  const handleContactAction = () => {
    onBeforeNavigate?.()
    goToContact()
  }

  const isDocked = scrolled || !isLandingRoute
  const activeKey = isBlogRoute ? 'blog' : isContactRoute ? '' : activeSection

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 lg:px-4 pointer-events-none">
        <div
          className={`pointer-events-auto relative mx-auto transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isDocked
              ? scrolled
                ? isDark
                  ? 'lg:mt-3 max-w-7xl lg:rounded-2xl bg-gray-950/90 backdrop-blur-xl border-b lg:border border-gray-800/90 text-white shadow-xl shadow-black/25'
                  : 'lg:mt-3 max-w-7xl lg:rounded-2xl bg-white/92 backdrop-blur-xl border-b lg:border border-slate-200/90 text-slate-900 shadow-lg shadow-slate-900/8'
                : isDark
                  ? 'max-w-full bg-gray-950/88 backdrop-blur-xl border-b border-gray-800/80 text-white'
                  : 'max-w-full bg-white/90 backdrop-blur-xl border-b border-slate-200/80 text-slate-900'
              : 'max-w-full bg-transparent border-b border-transparent'
          }`}
        >
          {/* Barra sutil de progreso de lectura integrada al borde */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[2px] overflow-hidden lg:rounded-b-2xl pointer-events-none"
          >
            <div
              className="h-full bg-primary-gradient origin-left transition-transform duration-100"
              style={{ transform: `scaleX(${scrollProgress})` }}
            />
          </div>

          <div
            className={`mx-auto transition-[max-width,padding] duration-300 ${
              isDocked && scrolled
                ? 'px-4 sm:px-6'
                : 'max-w-7xl px-4 sm:px-6 lg:px-8'
            }`}
          >
            <div className="flex items-center justify-between gap-3 lg:gap-4 xl:gap-8 h-14 lg:h-[68px]">
              {/* Zona 1: Brand wordmark */}
              <button
                type="button"
                onClick={handleBrandClick}
                className="flex items-center group whitespace-nowrap shrink-0 cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                aria-label={isEn ? 'FoschiDesk_ Home' : 'FoschiDesk_ Inicio'}
              >
                <BrandLogo size="md" />
              </button>

              {/* Zona 2: Enlaces limpios con indicador animado */}
              <nav
                aria-label={isEn ? 'Main navigation' : 'Navegación principal'}
                className="hidden lg:flex items-center gap-0.5 xl:gap-2"
              >
                {navLinks.map((link) => {
                  const isActive = activeKey === link.sectionId
                  return (
                    <button
                      key={link.sectionId}
                      type="button"
                      onMouseEnter={() => handleNavPrefetch(link)}
                      onFocus={() => handleNavPrefetch(link)}
                      onClick={() => handleNavClick(link)}
                      aria-current={isActive ? 'location' : undefined}
                      className={`relative px-2.5 xl:px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                        isActive
                          ? isDark
                            ? 'text-white'
                            : 'text-primary-700'
                          : isDark
                            ? 'text-gray-300 hover:text-white hover:bg-gray-800/45'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/75'
                      }`}
                    >
                      {isActive && (
                        <m.span
                          layoutId="navbar-active-indicator"
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 440, damping: 34 }
                          }
                          aria-hidden="true"
                          className="absolute left-3 right-3 bottom-0.5 h-[2px] rounded-full bg-primary-gradient"
                        />
                      )}
                      <span className="relative z-10">{link.name}</span>
                    </button>
                  )
                })}
              </nav>

              {/* Zona 3: Utilidades + CTA principal */}
              <div className="hidden lg:flex items-center gap-2 xl:gap-2.5 shrink-0">
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('dashboard')
                      navigate(ROUTES.dashboard)
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                      isDark
                        ? 'border-primary-500/30 bg-primary-500/10 text-primary-400 hover:bg-primary-500/20'
                        : 'border-primary-500/30 bg-primary-500/10 text-primary-700 hover:bg-primary-500/15'
                    }`}
                    title={isEn ? 'Go to Admin Dashboard' : 'Ir al Panel de Administración'}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Dashboard</span>
                  </button>
                )}

                <PWAInstallButton variant="compact" />

                <LanguageToggle compact />

                <ThemeToggle compact />

                {isContactRoute ? (
                  <button
                    type="button"
                    onClick={handleBrandClick}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                      isDark
                        ? 'border-gray-700 bg-gray-900 text-gray-100 hover:border-primary-500/50 hover:text-white'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-primary-500 hover:text-primary-700'
                    }`}
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Back to home' : 'Volver al inicio'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onMouseEnter={prefetchContactPage}
                    onFocus={prefetchContactPage}
                    onClick={handleContactAction}
                    className="group inline-flex items-center gap-1.5 px-5 py-2.5 bg-primary-gradient hover:brightness-110 active:scale-[0.98] text-white rounded-full text-sm font-semibold shadow-primary transition-all hover:scale-[1.03] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                  >
                    <span>{isEn ? "Let's talk" : 'Hablemos'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </button>
                )}
              </div>

              {/* Mobile Controls */}
              <div className="lg:hidden flex items-center gap-1.5 shrink-0">
                <LanguageToggle compact />
                <ThemeToggle compact />
                <button
                  type="button"
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                    isOpen
                      ? 'border-primary-500/50 bg-primary-500/12 text-primary-500'
                      : isDark
                        ? 'border-gray-800 bg-gray-900/70 text-gray-200 hover:text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:text-slate-900'
                  }`}
                  onClick={() => setIsOpen((prev) => !prev)}
                  aria-label={isOpen ? (isEn ? 'Close menu' : 'Cerrar menú') : isEn ? 'Open menu' : 'Abrir menú'}
                  aria-expanded={isOpen}
                  aria-controls="mobile-nav-menu"
                >
                  {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Backdrop + Mobile Menu Drawer (siempre accesible desde arriba o el dock inferior) */}
      <AnimatePresence>
        {isOpen && (
          <>
            <m.div
              key="mobile-nav-backdrop"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsOpen(false)}
              aria-hidden="true"
              className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-xs"
            />

            <m.div
              key="mobile-nav-drawer"
              id="mobile-nav-menu"
              role="dialog"
              aria-modal="true"
              aria-label={isEn ? 'Site navigation' : 'Menú de navegación'}
              initial={shouldReduceMotion ? false : { opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className={`lg:hidden fixed top-16 inset-x-3 z-50 rounded-2xl p-4 border shadow-2xl transition-colors ${
                isDark
                  ? 'bg-gray-950/96 border-gray-800 text-white backdrop-blur-xl'
                  : 'bg-white/96 border-slate-200 text-slate-900 backdrop-blur-xl'
              }`}
            >
              <div className="grid grid-cols-1 gap-1.5">
                {navLinks.map((link) => {
                  const Icon = link.icon
                  const isActive = activeKey === link.sectionId
                  return (
                    <button
                      key={link.sectionId}
                      type="button"
                      onClick={() => {
                        setIsOpen(false)
                        handleNavClick(link)
                      }}
                      aria-current={isActive ? 'location' : undefined}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? isDark
                            ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                            : 'bg-primary-500/10 text-primary-700 border border-primary-500/25'
                          : isDark
                            ? 'text-gray-200 hover:bg-gray-900 hover:text-white'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary-500' : 'opacity-70'}`} />
                        <span>{link.name}</span>
                      </span>
                      <ArrowRight className="w-4 h-4 opacity-50" />
                    </button>
                  )
                })}

                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false)
                    handleContactAction()
                  }}
                  aria-current={isContactRoute ? 'location' : undefined}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    isContactRoute
                      ? isDark
                        ? 'bg-primary-500/15 text-primary-400 border border-primary-500/30'
                        : 'bg-primary-500/10 text-primary-700 border border-primary-500/25'
                      : isDark
                        ? 'text-gray-200 hover:bg-gray-900 hover:text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <MessageSquare className={`w-4 h-4 shrink-0 ${isContactRoute ? 'text-primary-500' : 'opacity-70'}`} />
                    <span>{isEn ? 'Contact' : 'Contacto'}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 opacity-50" />
                </button>
              </div>

              <div className={`pt-3 mt-3 border-t flex flex-col gap-2.5 ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false)
                      setActiveView('dashboard')
                      navigate(ROUTES.dashboard)
                    }}
                    className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 bg-primary-500/15 text-primary-400 border border-primary-500/30 cursor-pointer"
                  >
                    <Shield className="w-4 h-4" />
                    <span>{isEn ? 'Admin Panel' : 'Panel de Administración'}</span>
                  </button>
                )}

                <PWAInstallButton variant="inline" onAction={() => setIsOpen(false)} />

                {isContactRoute ? (
                  <button
                    type="button"
                    className={`w-full px-5 py-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                      isDark
                        ? 'border-gray-700 bg-gray-900 text-gray-100'
                        : 'border-slate-300 bg-slate-50 text-slate-900'
                    }`}
                    onClick={() => {
                      setIsOpen(false)
                      handleBrandClick()
                    }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{isEn ? 'Back to home' : 'Volver al inicio'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="w-full px-5 py-3 bg-primary-gradient text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-primary cursor-pointer"
                    onClick={() => {
                      setIsOpen(false)
                      handleContactAction()
                    }}
                  >
                    <span>{isEn ? 'Book free diagnosis' : 'Agendar diagnóstico gratis'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </m.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
