import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Bot,
  ChevronRight,
  Database,
  Globe,
  History,
  Key,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  Sparkles,
} from 'lucide-react'
import { useAuth, AdminTab, ROUTES } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import ThemeToggle from './ThemeToggle'
import ErrorBoundary from '../ErrorBoundary'
import projectService from '../../services/projectService'
import {
  aiGenerationService,
  blogService,
  contactService,
  analyticsService,
  newsletterService,
  adminOverviewService,
  GeneratedArticle,
  AnalyticsSummary,
} from '../../services/backend'
import { APP_EVENTS } from '../../utils/appEvents'
import {
  AdminTabFallback,
  buildAdminNavItems,
  INITIAL_ADMIN_STATS,
  type AdminStats,
} from './dashboard/adminNavConfig'
import AdminSidebar from './dashboard/AdminSidebar'
import AdminOverviewTab from './dashboard/AdminOverviewTab'
import AdminCommandPalette from './dashboard/AdminCommandPalette'

const AIAgent = lazy(() => import('../AIAgent'))
const GeneratedArticlesDashboard = lazy(() => import('../GeneratedArticlesDashboard'))
const ApiConfig = lazy(() => import('../ApiConfig'))
const DatabaseSetup = lazy(() => import('../DatabaseSetup'))
const LeadsManager = lazy(() => import('./LeadsManager'))
const NewsletterManager = lazy(() => import('./NewsletterManager'))
const UserManagement = lazy(() => import('./UserManagement'))
const ProjectsManager = lazy(() => import('./ProjectsManager'))
const AppearanceManager = lazy(() => import('./AppearanceManager'))
const BlogManager = lazy(() => import('./BlogManager'))

export default function AdminDashboard() {
  const { user, logout, setActiveView, activeAdminTab, setActiveAdminTab } = useAuth()
  const navigate = useNavigate()
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)

  const [stats, setStats] = useState<AdminStats>(INITIAL_ADMIN_STATS)
  const [recentLogs, setRecentLogs] = useState<GeneratedArticle[]>([])
  const [analyticsDays, setAnalyticsDays] = useState<number>(30)
  const [analyticsSummary, setAnalyticsSummary] = useState<AnalyticsSummary | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [loadingOverview, setLoadingOverview] = useState(false)

  const handleAnalyticsDaysChange = async (days: number) => {
    setAnalyticsDays(days)
    setAnalyticsLoading(true)
    try {
      const nextSummary = await analyticsService.getSummary(days)
      setAnalyticsSummary(nextSummary)
    } finally {
      setAnalyticsLoading(false)
    }
  }

  const fetchOverviewData = async (daysOverride?: number) => {
    const targetDays = daysOverride ?? analyticsDays
    setLoadingOverview(true)
    try {
      const [overview, logs] = await Promise.all([
        adminOverviewService.getOverview(targetDays),
        aiGenerationService.getHistory(50),
      ])

      setRecentLogs(logs)

      if (overview) {
        setStats(overview.stats)
        setAnalyticsSummary(overview.analytics)
        return
      }

      // Fallback si el RPC aún no está desplegado
      const [articlesResult, leads, projs, analytics, subscribers] = await Promise.all([
        blogService.getAllArticles(),
        contactService.getMessages(),
        projectService.getProjects(),
        analyticsService.getSummary(targetDays),
        newsletterService.listSubscribers().catch(() => []),
      ])

      setAnalyticsSummary(analytics)

      const completed = logs.filter((l: GeneratedArticle) => l.status === 'completed').length
      const errors = logs.filter((l: GeneratedArticle) => l.status === 'error').length
      const groqCount = logs.filter((l: GeneratedArticle) => l.ai_provider === 'groq').length
      const geminiCount = logs.filter((l: GeneratedArticle) => l.ai_provider === 'gemini').length
      const validTimes = logs.filter((l: GeneratedArticle) => l.generation_time_ms && l.generation_time_ms > 0)
      const avgTimeMs =
        validTimes.length > 0
          ? Math.round(
              validTimes.reduce(
                (acc: number, curr: GeneratedArticle) => acc + (curr.generation_time_ms || 0),
                0
              ) / validTimes.length
            )
          : 0

      setStats({
        totalGenerated: logs.length,
        completed,
        errors,
        groqCount,
        geminiCount,
        avgTimeMs,
        blogArticlesCount: articlesResult.data.length,
        leadsCount: leads.length,
        newLeadsCount: leads.filter((l) => l.status === 'new').length,
        projectsCount: projs.length,
        newsletterCount: subscribers.length,
      })
    } catch (err) {
      console.warn('Error loading dashboard stats:', err)
    } finally {
      setLoadingOverview(false)
    }
  }

  useEffect(() => {
    fetchOverviewData()
    const handleRefresh = () => fetchOverviewData()
    const events = [
      APP_EVENTS.GENERATION_CREATED,
      APP_EVENTS.ARTICLE_CREATED,
      APP_EVENTS.ARTICLE_UPDATED,
      APP_EVENTS.ARTICLE_DELETED,
      APP_EVENTS.LEAD_CREATED,
      APP_EVENTS.LEAD_UPDATED,
      APP_EVENTS.LEAD_DELETED,
      APP_EVENTS.PROJECT_CREATED,
    ]
    events.forEach((ev) => window.addEventListener(ev, handleRefresh))
    const handleGlobalShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleGlobalShortcut)
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleRefresh))
      window.removeEventListener('keydown', handleGlobalShortcut)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const navItems = useMemo(() => buildAdminNavItems(stats), [stats])

  const handleTabChange = (tab: AdminTab) => {
    setActiveAdminTab(tab)
    setSidebarOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenPublicSite = () => {
    setActiveView('public')
    navigate(ROUTES.public)
  }

  const handleOpenPublicBlog = () => {
    setActiveView('blog')
    navigate(ROUTES.blog)
  }

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row transition-colors duration-300 ${
        isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <AdminSidebar
        isDark={isDark}
        navItems={navItems}
        activeAdminTab={activeAdminTab}
        sidebarOpen={sidebarOpen}
        isCollapsed={isCollapsed}
        user={user}
        onCloseMobile={() => setSidebarOpen(false)}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        onSelectTab={handleTabChange}
        onOpenPublicSite={handleOpenPublicSite}
        onLogout={logout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header
          className={`sticky top-0 z-30 h-16 backdrop-blur-xl border-b px-3 sm:px-6 flex items-center justify-between gap-2 transition-colors duration-300 ${
            isDark
              ? 'bg-gray-900/80 border-gray-800 text-white'
              : 'bg-white/85 border-slate-200 text-slate-900 shadow-xs'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className={`p-2 md:hidden rounded-lg shrink-0 ${
                isDark
                  ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
              aria-label="Abrir menú lateral"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className={`flex items-center gap-2 text-sm min-w-0 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              <span className={`hidden sm:inline shrink-0 ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>Panel</span>
              <ChevronRight className={`w-4 h-4 hidden sm:inline shrink-0 ${isDark ? 'text-gray-600' : 'text-slate-300'}`} />
              <span className={`font-semibold capitalize truncate ${isDark ? 'text-cyan-400' : 'text-cyan-700'}`}>
                {navItems.find((n) => n.id === activeAdminTab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className={`flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer shrink-0 ${
                isDark
                  ? 'bg-gray-950/80 hover:bg-gray-800 border-gray-800 text-gray-400 hover:text-white'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
              aria-label="Búsqueda rápida (Cmd+K / Ctrl+K)"
              title="Búsqueda rápida (Cmd+K / Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
              <span className="hidden sm:inline">Buscar...</span>
              <kbd
                className={`hidden md:inline px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  isDark ? 'bg-gray-800 text-gray-400' : 'bg-white text-slate-500 border border-slate-200'
                }`}
              >
                ⌘K
              </kbd>
            </button>

            <button
              onClick={() => handleTabChange('database')}
              className={`hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs transition-all cursor-pointer shrink-0 ${
                isDark
                  ? 'bg-gray-950/80 hover:bg-gray-900 border-gray-800 hover:border-emerald-500/40 text-gray-300'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
              }`}
              title="Abrir Estado de Base de Datos"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span>PostgreSQL</span>
              <span className={isDark ? 'text-gray-600' : 'text-slate-400'}>•</span>
              <span className="text-emerald-500 font-mono font-medium">Conectado</span>
            </button>

            <ThemeToggle compact />

            {activeAdminTab !== 'generator' && (
              <button
                onClick={() => handleTabChange('generator')}
                aria-label="Nuevo Artículo con IA"
                className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-cyan-500/20 transition-all shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Nuevo Artículo con IA</span>
                <span className="hidden sm:inline lg:hidden">Generar</span>
              </button>
            )}

            <button
              onClick={handleOpenPublicBlog}
              className={`hidden sm:flex px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors items-center gap-1.5 shrink-0 ${
                isDark
                  ? 'bg-gray-800 hover:bg-gray-700 text-cyan-300 hover:text-white'
                  : 'bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200'
              }`}
              aria-label="Ver Blog Público"
              title="Ver Blog Público"
            >
              <BookOpen className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
              <span className="hidden lg:inline">Ver Blog</span>
            </button>

            <button
              onClick={handleOpenPublicSite}
              className={`hidden sm:flex px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors items-center gap-1.5 shrink-0 ${
                isDark
                  ? 'bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
              }`}
              aria-label="Ir al Sitio Web"
              title="Ir al Sitio Web"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">Sitio Web</span>
            </button>

            <button
              onClick={logout}
              className={`hidden sm:flex px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-medium transition-colors items-center gap-1.5 shrink-0 ${
                isDark
                  ? 'bg-red-950/40 hover:bg-red-900/50 text-red-300 border border-red-800/40'
                  : 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
              }`}
              aria-label="Cerrar Sesión"
              title="Salir"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">Cerrar Sesión</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <ErrorBoundary
            variant="section"
            resetKey={activeAdminTab}
            moduleName={`la pestaña "${activeAdminTab}"`}
          >
            {activeAdminTab === 'overview' && (
              <AdminOverviewTab
                isDark={isDark}
                stats={stats}
                recentLogs={recentLogs}
                analyticsSummary={analyticsSummary}
                analyticsDays={analyticsDays}
                analyticsLoading={analyticsLoading}
                loadingOverview={loadingOverview}
                onAnalyticsDaysChange={handleAnalyticsDaysChange}
                onRefreshOverview={fetchOverviewData}
                onTabChange={handleTabChange}
              />
            )}

            {activeAdminTab === 'projects' && (
              <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                <ProjectsManager
                  onTotalCountChange={(count) =>
                    setStats((prev) => ({ ...prev, projectsCount: count }))
                  }
                />
              </Suspense>
            )}

            {activeAdminTab === 'users' && (
              <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                <UserManagement />
              </Suspense>
            )}

            {activeAdminTab === 'leads' && (
              <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                <LeadsManager
                  onTotalCountChange={(total, newCount) =>
                    setStats((prev) => ({ ...prev, leadsCount: total, newLeadsCount: newCount }))
                  }
                  onOpenProjects={() => handleTabChange('projects')}
                />
              </Suspense>
            )}

            {activeAdminTab === 'newsletter' && (
              <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                <NewsletterManager
                  onTotalCountChange={(total) =>
                    setStats((prev) => ({ ...prev, newsletterCount: total }))
                  }
                />
              </Suspense>
            )}

            {activeAdminTab === 'generator' && (
              <div className="space-y-6 animate-fade-in">
                <div
                  className={`flex items-center justify-between pb-4 border-b ${
                    isDark ? 'border-gray-800' : 'border-slate-200'
                  }`}
                >
                  <div>
                    <h2
                      className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      <Bot className="w-6 h-6 text-cyan-500" />
                      <span>Generador de Artículos con IA</span>
                    </h2>
                    <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                      Crea artículos optimizados con Google Gemini o Groq. Cada generación se guarda automáticamente en PostgreSQL.
                    </p>
                  </div>
                  <button
                    onClick={() => handleTabChange('history')}
                    className={`px-3.5 py-2 rounded-xl text-xs transition-all flex items-center gap-1.5 border ${
                      isDark
                        ? 'bg-gray-900 hover:bg-gray-800 border-gray-700 text-gray-300 hover:text-white'
                        : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
                    }`}
                  >
                    <History className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Ver Historial BD</span>
                  </button>
                </div>

                <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                  <AIAgent embedded={true} />
                </Suspense>
              </div>
            )}

            {activeAdminTab === 'history' && (
              <div className="space-y-6 animate-fade-in">
                <div
                  className={`flex items-center justify-between pb-4 border-b ${
                    isDark ? 'border-gray-800' : 'border-slate-200'
                  }`}
                >
                  <div>
                    <h2
                      className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      <History className="w-6 h-6 text-blue-500" />
                      <span>Historial y Auditoría de IA</span>
                    </h2>
                    <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                      Todos los registros guardados en la tabla{' '}
                      <code className="text-cyan-600 dark:text-cyan-300 font-mono">generated_articles</code> de Supabase.
                    </p>
                  </div>
                  <button
                    onClick={() => handleTabChange('generator')}
                    className="px-3.5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl text-xs font-semibold text-white transition-all flex items-center gap-1.5 shadow-md shadow-cyan-500/20"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Generar Nuevo Artículo</span>
                  </button>
                </div>

                <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                  <GeneratedArticlesDashboard />
                </Suspense>
              </div>
            )}

            {activeAdminTab === 'blog' && (
              <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                <BlogManager
                  onTotalCountChange={(count) =>
                    setStats((prev) =>
                      prev.blogArticlesCount === count ? prev : { ...prev, blogArticlesCount: count }
                    )
                  }
                  onOpenPublicBlog={handleOpenPublicBlog}
                />
              </Suspense>
            )}

            {activeAdminTab === 'appearance' && (
              <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                <AppearanceManager />
              </Suspense>
            )}

            {activeAdminTab === 'database' && (
              <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
                <div className={`pb-4 border-b ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
                  <h2
                    className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    <Database className="w-6 h-6 text-emerald-500" />
                    <span>Estado e Infraestructura de la Base de Datos</span>
                  </h2>
                  <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                    Monitorea la conexión con PostgreSQL en Supabase, verifica las tablas activas y gestiona los comandos CLI del proyecto.
                  </p>
                </div>

                <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                  <DatabaseSetup embedded />
                </Suspense>
              </div>
            )}

            {activeAdminTab === 'apiconfig' && (
              <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
                <div className={`pb-4 border-b ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
                  <h2
                    className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    <Key className="w-6 h-6 text-purple-500" />
                    <span>Configuración de Llaves de API y Modelos</span>
                  </h2>
                  <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                    Gestiona tus credenciales de Google Gemini y Groq, y elige qué modelo de lenguaje usar.
                  </p>
                </div>

                <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                  <ApiConfig onStatusChange={() => {}} onGroqModelChange={() => {}} />
                </Suspense>
              </div>
            )}
          </ErrorBoundary>
        </main>
      </div>

      <AdminCommandPalette
        isOpen={commandPaletteOpen}
        isDark={isDark}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectTab={handleTabChange}
        onOpenPublicBlog={handleOpenPublicBlog}
        onOpenPublicSite={handleOpenPublicSite}
      />
    </div>
  )
}
