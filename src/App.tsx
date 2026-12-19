import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { LazyMotion, domAnimation } from 'framer-motion'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Services from './components/Services'
import WhatsAppButton from './components/WhatsAppButton'
import MobileStickyCTA from './components/MobileStickyCTA'
import OfflineIndicator from './components/OfflineIndicator'

import { AuthProvider, ROUTES } from './context/AuthContext'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import { AppearanceProvider } from './context/AppearanceContext'
import { LanguageProvider, useLanguage } from './context/LanguageContext'
import { ToastProvider } from './context/ToastContext'
import ErrorBoundary from './components/ErrorBoundary'
import ProtectedRoute from './components/auth/ProtectedRoute'
import { publicAnalytics } from './services/publicAnalytics'
import { useDocumentSeo, getDefaultSeoCopy, getSectionSeoCopy } from './hooks/useDocumentSeo'
import { APP_EVENTS, type SelectContactServiceDetail } from './utils/appEvents'

const About = lazy(() => import('./components/About'))
const Process = lazy(() => import('./components/Process'))
const Technologies = lazy(() => import('./components/Technologies'))
const AISuiteShowcase = lazy(() => import('./components/AISuiteShowcase'))
const Testimonials = lazy(() => import('./components/Testimonials'))
const Plans = lazy(() => import('./components/Plans'))
const BlogPreview = lazy(() => import('./components/BlogPreview'))
const FAQ = lazy(() => import('./components/FAQ'))
const FinalCTA = lazy(() => import('./components/FinalCTA'))
const Footer = lazy(() => import('./components/Footer'))

const LoginView = lazy(() => import('./components/auth/LoginView'))
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard'))
const BlogPage = lazy(() => import('./components/BlogPage'))
const ContactPage = lazy(() => import('./components/ContactPage'))
const ClientProjectPortal = lazy(() => import('./components/portal/ClientProjectPortal'))

function SectionFallback({ minHeight = 'min-h-[320px]' }: { minHeight?: string }) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <div
      aria-hidden="true"
      className={`${minHeight} w-full flex items-center justify-center ${
        isDark ? 'bg-gray-950' : 'bg-slate-50'
      }`}
    >
      <div className="w-6 h-6 rounded-full border-2 border-primary-500/25 border-t-primary-500 animate-spin" />
    </div>
  )
}

function RouteFallback() {
  const { theme } = useTheme()
  const { isEn } = useLanguage()
  const isDark = theme === 'dark'

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center gap-3 transition-colors ${
        isDark ? 'bg-gray-950 text-gray-300' : 'bg-slate-50 text-slate-700'
      }`}
    >
      <div className="w-9 h-9 rounded-full border-2 border-primary-500/30 border-t-primary-500 animate-spin" />
      <p className="text-xs font-medium tracking-wide opacity-80">
        {isEn ? 'Loading FoschiDesk_...' : 'Cargando FoschiDesk_...'}
      </p>
    </div>
  )
}

function PublicLanding() {
  const location = useLocation()
  const navigate = useNavigate()
  const { section } = useParams<{ section?: string }>()
  const { isEn } = useLanguage()

  useEffect(() => {
    publicAnalytics.trackPageView(location.pathname || '/')
  }, [location.pathname])

  useEffect(() => {
    const hashSection = location.hash ? location.hash.replace(/^#/, '').trim() : ''
    const targetId = (section || hashSection).toLowerCase()
    if (!targetId) return

    if (targetId === 'contacto' || targetId === 'contact') {
      navigate(ROUTES.contact, { replace: true })
      return
    }

    let attempts = 20
    const tryScroll = () => {
      const target = document.getElementById(targetId)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
      if (attempts > 0) {
        attempts -= 1
        window.setTimeout(tryScroll, 90)
      }
    }
    const timerId = window.setTimeout(tryScroll, 90)
    return () => window.clearTimeout(timerId)
  }, [section, location.hash, navigate])

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-primary-600 focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg focus:outline-none"
      >
        {isEn ? 'Skip to content' : 'Saltar al contenido'}
      </a>
      <Navbar />
      <main id="main-content">
        <Hero />
        <Services />
        <ErrorBoundary variant="section" moduleName={isEn ? 'Landing Sections' : 'Secciones de la página'}>
          <Suspense fallback={<SectionFallback minHeight="min-h-[420px]" />}>
            <div className="section-offscreen">
              <About />
            </div>
            <div className="section-offscreen">
              <Process />
            </div>
            <div className="section-offscreen">
              <Technologies />
            </div>
            <AISuiteShowcase />
            <div className="section-offscreen">
              <Testimonials />
            </div>
            <Plans />
            <div className="section-offscreen">
              <BlogPreview />
            </div>
            <div className="section-offscreen">
              <FAQ />
            </div>
            <div className="section-offscreen">
              <FinalCTA />
            </div>
          </Suspense>
        </ErrorBoundary>
      </main>
      <Suspense fallback={null}>
        <Footer />
      </Suspense>
      <WhatsAppButton />
      <MobileStickyCTA />
    </>
  )
}

function MainApp() {
  const { theme } = useTheme()
  const { lang } = useLanguage()
  const location = useLocation()
  const navigate = useNavigate()
  const isDark = theme === 'dark'

  useEffect(() => {
    const onNavigateContact = (e: Event) => {
      const detail = (e as CustomEvent<SelectContactServiceDetail | undefined>)?.detail
      const url = detail?.service
        ? `${ROUTES.contact}?servicio=${encodeURIComponent(detail.service)}`
        : ROUTES.contact
      navigate(url, { state: detail?.service ? { preselectService: detail } : undefined })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    window.addEventListener(APP_EVENTS.NAVIGATE_CONTACT, onNavigateContact)
    return () => window.removeEventListener(APP_EVENTS.NAVIGATE_CONTACT, onNavigateContact)
  }, [navigate])

  const pathname = location.pathname.toLowerCase()
  const isBlogRoute = pathname === ROUTES.blog
  const isPrivateRoute =
    pathname.startsWith(ROUTES.dashboard) ||
    pathname.startsWith(ROUTES.login) ||
    pathname.startsWith('/portal')

  const seoDefaults = getDefaultSeoCopy(lang)
  const sectionSeo = getSectionSeoCopy(pathname, lang)
  const routeTitle = pathname.startsWith(ROUTES.dashboard)
    ? seoDefaults.dashboardTitle
    : pathname.startsWith(ROUTES.login)
      ? seoDefaults.loginTitle
      : pathname.startsWith('/portal')
        ? seoDefaults.portalTitle
        : sectionSeo.title

  useDocumentSeo({
    enabled: !isBlogRoute,
    title: routeTitle,
    description: isPrivateRoute ? seoDefaults.homeDescription : sectionSeo.description,
    canonicalPath: pathname === '/' ? '/' : pathname,
    robots: isPrivateRoute ? 'noindex, nofollow' : 'index, follow',
  })

  return (
    <div
      className={`min-h-screen overflow-x-clip transition-colors duration-300 ${
        isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Rutas de vistas */}
          <Route
            path={ROUTES.dashboard}
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route path={ROUTES.login} element={<LoginView />} />
          <Route path={ROUTES.blog} element={<BlogPage />} />
          <Route path={ROUTES.contact} element={<ContactPage />} />
          <Route path="/contact" element={<Navigate to={ROUTES.contact} replace />} />
          <Route path="/portal/:token" element={<ClientProjectPortal />} />
          <Route path="/portal" element={<Navigate to={ROUTES.public} replace />} />

          {/* Anchors de la landing ('/' y '/servicios', '/planes', ...) */}
          <Route path="/" element={<PublicLanding />} />
          <Route path="/:section" element={<PublicLanding />} />

          {/* Alias historicos y fallback */}
          <Route path="/admin" element={<Navigate to={ROUTES.dashboard} replace />} />
          <Route path="*" element={<Navigate to={ROUTES.public} replace />} />
        </Routes>
      </Suspense>
      <OfflineIndicator />
    </div>
  )
}

function App() {
  return (
    <LazyMotion features={domAnimation} strict>
      <ThemeProvider>
        <AppearanceProvider>
          <LanguageProvider>
            <ToastProvider>
              <AuthProvider>
                <MainApp />
              </AuthProvider>
            </ToastProvider>
          </LanguageProvider>
        </AppearanceProvider>
      </ThemeProvider>
    </LazyMotion>
  )
}

export default App
