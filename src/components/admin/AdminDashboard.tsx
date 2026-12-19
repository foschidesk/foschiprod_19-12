import { useState, useEffect, useMemo, lazy, Suspense } from 'react'
import {
  LayoutDashboard,
  Bot,
  History,
  BookOpen,
  Key,
  LogOut,
  Globe,
  Sparkles,
  Zap,
  Database,
  ArrowRight,
  TrendingUp,
  CheckCircle,
  AlertTriangle,
  Clock,
  Cpu,
  RefreshCw,
  PlusCircle,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Menu,
  X,
  Shield,
  Layers,
  Search,
  Calendar,
  Filter,
  Eye,
  Copy,
  Check,
  FileText,
  Users,
  UserCheck,
  FolderGit2,
  Mail,
  Palette,
} from 'lucide-react'
import { useAuth, AdminTab, ROUTES } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../../context/ThemeContext'
import ThemeToggle from './ThemeToggle'
import BrandLogo from '../BrandLogo'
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

const AIAgent = lazy(() => import('../AIAgent'))
const GeneratedArticlesDashboard = lazy(() => import('../GeneratedArticlesDashboard'))
const ApiConfig = lazy(() => import('../ApiConfig'))
const DatabaseSetup = lazy(() => import('../DatabaseSetup'))
const LeadsManager = lazy(() => import('./LeadsManager'))
const NewsletterManager = lazy(() => import('./NewsletterManager'))
const UserManagement = lazy(() => import('./UserManagement'))
const ProjectsManager = lazy(() => import('./ProjectsManager'))
const ActivityStreamWidget = lazy(() => import('./ActivityStreamWidget'))
const ConversionAnalyticsPanel = lazy(() => import('./ConversionAnalyticsPanel'))
const AppearanceManager = lazy(() => import('./AppearanceManager'))
const BlogManager = lazy(() => import('./BlogManager'))

function AdminTabFallback({ isDark, compact = false }: { isDark: boolean; compact?: boolean }) {
  return (
    <div
      className={`rounded-2xl border flex items-center justify-center ${
        compact ? 'py-10' : 'py-20'
      } ${
        isDark
          ? 'bg-gray-900/50 border-gray-800 text-gray-400'
          : 'bg-white border-slate-200 text-slate-500 shadow-xs'
      }`}
    >
      <div className="flex items-center gap-3 text-xs font-medium">
        <Loader2 className="w-5 h-5 text-cyan-500 animate-spin" />
        <span>Cargando módulo...</span>
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  const { user, logout, setActiveView, activeAdminTab, setActiveAdminTab } = useAuth()
  const navigate = useNavigate()
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)

  // Search and filter state for generated articles
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFilterProvider, setSelectedFilterProvider] = useState<'all' | 'gemini' | 'groq'>('all')
  const [selectedFilterStatus, setSelectedFilterStatus] = useState<'all' | 'completed' | 'error'>('all')
  const [selectedArticleDetail, setSelectedArticleDetail] = useState<GeneratedArticle | null>(null)
  const [detailCopied, setDetailCopied] = useState(false)
  const [logsPage, setLogsPage] = useState(1)
  const LOGS_PAGE_SIZE = 8

  // Metrics for overview
  const [stats, setStats] = useState({
    totalGenerated: 0,
    completed: 0,
    errors: 0,
    groqCount: 0,
    geminiCount: 0,
    avgTimeMs: 0,
    blogArticlesCount: 0,
    leadsCount: 0,
    newLeadsCount: 0,
    projectsCount: 0,
    newsletterCount: 0,
  })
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
      const articles = articlesResult.data

      setAnalyticsSummary(analytics)

      const total = logs.length
      const completed = logs.filter((l: GeneratedArticle) => l.status === 'completed').length
      const errors = logs.filter((l: GeneratedArticle) => l.status === 'error').length
      const groqCount = logs.filter((l: GeneratedArticle) => l.ai_provider === 'groq').length
      const geminiCount = logs.filter((l: GeneratedArticle) => l.ai_provider === 'gemini').length
      const validTimes = logs.filter((l: GeneratedArticle) => l.generation_time_ms && l.generation_time_ms > 0)
      const avgTime = validTimes.length > 0
        ? Math.round(validTimes.reduce((acc: number, curr: GeneratedArticle) => acc + (curr.generation_time_ms || 0), 0) / validTimes.length)
        : 0

      const newLeads = leads.filter((l) => l.status === 'new').length

      setStats({
        totalGenerated: total,
        completed,
        errors,
        groqCount,
        geminiCount,
        avgTimeMs: avgTime,
        blogArticlesCount: articles.length,
        leadsCount: leads.length,
        newLeadsCount: newLeads,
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

    const handleGen = () => fetchOverviewData()
    const handleArticleChange = () => fetchOverviewData()
    window.addEventListener(APP_EVENTS.GENERATION_CREATED, handleGen)
    window.addEventListener(APP_EVENTS.ARTICLE_CREATED, handleArticleChange)
    window.addEventListener(APP_EVENTS.ARTICLE_UPDATED, handleArticleChange)
    window.addEventListener(APP_EVENTS.ARTICLE_DELETED, handleArticleChange)
    window.addEventListener(APP_EVENTS.LEAD_CREATED, handleGen)
    window.addEventListener(APP_EVENTS.LEAD_UPDATED, handleGen)
    window.addEventListener(APP_EVENTS.LEAD_DELETED, handleGen)
    return () => {
      window.removeEventListener(APP_EVENTS.GENERATION_CREATED, handleGen)
      window.removeEventListener(APP_EVENTS.ARTICLE_CREATED, handleArticleChange)
      window.removeEventListener(APP_EVENTS.ARTICLE_UPDATED, handleArticleChange)
      window.removeEventListener(APP_EVENTS.ARTICLE_DELETED, handleArticleChange)
      window.removeEventListener(APP_EVENTS.LEAD_CREATED, handleGen)
      window.removeEventListener(APP_EVENTS.LEAD_UPDATED, handleGen)
      window.removeEventListener(APP_EVENTS.LEAD_DELETED, handleGen)
    }
  }, [])

  // Filtered logs computation
  const filteredLogs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return recentLogs.filter((log) => {
      // 1. Provider filter
      if (selectedFilterProvider !== 'all' && log.ai_provider !== selectedFilterProvider) {
        return false
      }

      // 2. Status filter
      if (selectedFilterStatus !== 'all' && log.status !== selectedFilterStatus) {
        return false
      }

      // 3. Search query matching
      if (!query) return true

      const titleMatch = (log.title || '').toLowerCase().includes(query)
      const topicMatch = (log.topic || '').toLowerCase().includes(query)
      const categoryMatch = (log.category || '').toLowerCase().includes(query)
      const modelMatch = (log.model_used || '').toLowerCase().includes(query)

      let dateMatch = false
      if (log.created_at) {
        const rawDate = String(log.created_at).toLowerCase()
        if (rawDate.includes(query)) {
          dateMatch = true
        } else {
          const d = new Date(log.created_at)
          if (!isNaN(d.getTime())) {
            const dateStrEs = d.toLocaleDateString('es-ES', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            }).toLowerCase()

            const dateShortEs = d.toLocaleDateString('es-ES', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            }).toLowerCase()

            const dateStrEn = d.toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            }).toLowerCase()

            dateMatch = dateStrEs.includes(query) || dateShortEs.includes(query) || dateStrEn.includes(query)
          }
        }
      }

      return titleMatch || topicMatch || categoryMatch || modelMatch || dateMatch
    })
  }, [recentLogs, searchQuery, selectedFilterProvider, selectedFilterStatus])

  useEffect(() => {
    setLogsPage(1)
  }, [searchQuery, selectedFilterProvider, selectedFilterStatus])

  const totalLogsPages = Math.max(1, Math.ceil(filteredLogs.length / LOGS_PAGE_SIZE))
  const safeLogsPage = Math.min(logsPage, totalLogsPages)
  const paginatedLogs = useMemo(() => {
    const start = (safeLogsPage - 1) * LOGS_PAGE_SIZE
    return filteredLogs.slice(start, start + LOGS_PAGE_SIZE)
  }, [filteredLogs, safeLogsPage])

  const copyDetailContent = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setDetailCopied(true)
      setTimeout(() => setDetailCopied(false), 2000)
    } catch {
      // Fallback
    }
  }

  const formatCreationDate = (dateStr?: string) => {
    if (!dateStr) return '—'
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const navItems: { id: AdminTab; label: string; icon: any; badge?: string }[] = [
    { id: 'overview', label: 'Resumen General', icon: LayoutDashboard },
    {
      id: 'projects',
      label: 'Proyectos',
      icon: FolderGit2,
      badge: stats.projectsCount > 0 ? stats.projectsCount.toString() : undefined,
    },
    { id: 'users', label: 'Gestión de Usuarios', icon: UserCheck, badge: 'Roles' },
    {
      id: 'leads',
      label: 'Clientes y Leads',
      icon: Users,
      badge: stats.newLeadsCount > 0 ? `${stats.newLeadsCount} nuevos` : (stats.leadsCount > 0 ? stats.leadsCount.toString() : undefined),
    },
    {
      id: 'newsletter',
      label: 'Newsletter',
      icon: Mail,
      badge: stats.newsletterCount > 0 ? stats.newsletterCount.toString() : undefined,
    },
    { id: 'generator', label: 'Generador de IA', icon: Bot, badge: 'IA Suite' },
    { id: 'history', label: 'Historial de IA', icon: History, badge: stats.totalGenerated.toString() },
    { id: 'blog', label: 'Artículos en Blog', icon: BookOpen, badge: stats.blogArticlesCount.toString() },
    { id: 'appearance', label: 'Apariencia y Estilos', icon: Palette, badge: 'Tema' },
    { id: 'database', label: 'Base de Datos', icon: Database, badge: 'PostgreSQL' },
    { id: 'apiconfig', label: 'Configuración APIs', icon: Key },
  ]

  const handleTabChange = (tab: AdminTab) => {
    setActiveAdminTab(tab)
    setSidebarOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className={`min-h-screen flex flex-col md:flex-row transition-colors duration-300 ${
      isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Mobile Drawer Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:sticky top-0 h-screen z-50 transition-all duration-300 border-r flex flex-col justify-between backdrop-blur-xl ${
          isDark ? 'bg-gray-900/95 border-gray-800' : 'bg-white/95 border-slate-200 shadow-sm'
        } ${
          sidebarOpen ? 'translate-x-0 w-72' : '-translate-x-full md:translate-x-0'
        } ${isCollapsed ? 'md:w-20' : 'md:w-64'}`}
      >
        {/* Brand / Logo */}
        <div>
          <div className={`p-4 border-b flex items-center justify-between ${
            isDark ? 'border-gray-800' : 'border-slate-200'
          }`}>
            <div className="flex items-center overflow-hidden group">
              <BrandLogo
                size="md"
                variant={isCollapsed ? 'icon' : 'full'}
                subtitle={isCollapsed ? undefined : 'Admin IA Suite'}
              />
            </div>

            <button
              onClick={() => setSidebarOpen(false)}
              className={`p-1 md:hidden rounded-lg transition-colors ${
                isDark ? 'text-gray-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1.5 mt-3">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeAdminTab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? isDark
                        ? 'bg-gradient-to-r from-cyan-500/20 to-blue-600/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                        : 'bg-cyan-50 text-cyan-800 border border-cyan-300 font-semibold shadow-xs'
                      : isDark
                        ? 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/60'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                  title={item.label}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${
                    isActive ? (isDark ? 'text-cyan-400' : 'text-cyan-600') : (isDark ? 'text-gray-400' : 'text-slate-500')
                  }`} />
                  {!isCollapsed && (
                    <div className="flex-1 flex items-center justify-between truncate text-left">
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`ml-2 px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                            isActive
                              ? isDark ? 'bg-cyan-500/30 text-cyan-200' : 'bg-cyan-200/70 text-cyan-800'
                              : isDark ? 'bg-gray-800 text-gray-400' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Theme Toggle, Profile & Logout */}
        <div className={`p-3 border-t space-y-2 ${
          isDark ? 'border-gray-800' : 'border-slate-200'
        }`}>
          {/* Theme Toggle switch in sidebar */}
          {!isCollapsed && (
            <div className="pb-1">
              <ThemeToggle showLabel className="w-full justify-between" />
            </div>
          )}

          {/* Quick link to public web */}
          <button
            onClick={() => setActiveView('public')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
              isDark
                ? 'text-gray-400 hover:text-cyan-300 hover:bg-gray-800/80'
                : 'text-slate-600 hover:text-cyan-700 hover:bg-slate-100'
            }`}
            title="Volver a la Web Pública"
          >
            <Globe className="w-4 h-4 shrink-0 text-cyan-500" />
            {!isCollapsed && <span>Ver Sitio Web Público</span>}
          </button>

          {/* User Info */}
          <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
            isDark ? 'bg-gray-950/60 border-gray-800/80' : 'bg-slate-50 border-slate-200 shadow-xs'
          }`}>
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-xs font-bold text-white shrink-0 uppercase shadow-xs">
                {(user?.name || user?.email || 'AD').slice(0, 2)}
              </div>
              {!isCollapsed && (
                <div className="truncate text-left">
                  <div className={`text-xs font-semibold truncate ${
                    isDark ? 'text-gray-200' : 'text-slate-800'
                  }`}>
                    {user?.name || user?.username || 'Administrador'}
                  </div>
                  <div className={`text-[10px] truncate ${
                    isDark ? 'text-cyan-400/80' : 'text-cyan-700'
                  }`}>
                    {user?.email || 'admin@foschidesk.io'}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={logout}
              className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                isDark
                  ? 'text-gray-400 hover:text-red-400 hover:bg-red-950/30'
                  : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
              }`}
              title="Cerrar Sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Collapse Toggle (Desktop only) */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className={`hidden md:flex w-full items-center justify-center py-1.5 text-[11px] rounded-lg transition-colors ${
              isDark
                ? 'text-gray-500 hover:text-gray-300 hover:bg-gray-800/40'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
            }`}
          >
            {isCollapsed ? '→' : '← Colapsar Menú'}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className={`sticky top-0 z-30 h-16 backdrop-blur-xl border-b px-4 sm:px-6 flex items-center justify-between transition-colors duration-300 ${
          isDark ? 'bg-gray-900/80 border-gray-800 text-white' : 'bg-white/85 border-slate-200 text-slate-900 shadow-xs'
        }`}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className={`p-2 md:hidden rounded-lg ${
                isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className={`flex items-center gap-2 text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              <span className={`hidden sm:inline ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>Panel</span>
              <ChevronRight className={`w-4 h-4 hidden sm:inline ${isDark ? 'text-gray-600' : 'text-slate-300'}`} />
              <span className={`font-semibold capitalize ${isDark ? 'text-cyan-400' : 'text-cyan-700'}`}>
                {navItems.find((n) => n.id === activeAdminTab)?.label}
              </span>
            </div>
          </div>

          {/* Topbar Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Status indicator (links to database tab) */}
            <button
              onClick={() => handleTabChange('database')}
              className={`hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs transition-all hover:scale-105 cursor-pointer ${
                isDark
                  ? 'bg-gray-950/80 hover:bg-gray-900 border-gray-800 hover:border-emerald-500/40 text-gray-300'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
              }`}
              title="Abrir Estado de Base de Datos"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Supabase PostgreSQL</span>
              <span className={isDark ? 'text-gray-600' : 'text-slate-400'}>•</span>
              <span className="text-emerald-500 font-mono font-medium">Conectado</span>
            </button>

            {/* Theme Toggle Switch in Topbar */}
            <ThemeToggle compact />

            {/* Quick Action Button */}
            {activeAdminTab !== 'generator' && (
              <button
                onClick={() => handleTabChange('generator')}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-cyan-500/20 transition-all hover:scale-105"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Nuevo Artículo con IA</span>
                <span className="sm:hidden">Generar</span>
              </button>
            )}

            {/* Blog Button */}
            <button
              onClick={() => {
                setActiveView('blog')
                navigate(ROUTES.blog)
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                isDark
                  ? 'bg-gray-800 hover:bg-gray-700 text-cyan-300 hover:text-white'
                  : 'bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200'
              }`}
              title="Ver Blog Público"
            >
              <BookOpen className="w-3.5 h-3.5 text-cyan-500" />
              <span className="hidden md:inline">Ver Blog</span>
            </button>

            <button
              onClick={() => {
                setActiveView('public')
                navigate(ROUTES.public)
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                isDark
                  ? 'bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sitio Web</span>
            </button>

            <button
              onClick={logout}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                isDark
                  ? 'bg-red-950/40 hover:bg-red-900/50 text-red-300 border border-red-800/40'
                  : 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
              }`}
              title="Salir"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Cerrar Sesión</span>
            </button>
          </div>
        </header>

        {/* Dynamic Body Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <ErrorBoundary
            variant="section"
            resetKey={activeAdminTab}
            moduleName={`la pestaña "${activeAdminTab}"`}
          >
          {/* TAB 1: OVERVIEW */}
          {activeAdminTab === 'overview' && (
            <div className="space-y-8 animate-fade-in">
              {/* Welcome Banner */}
              <div className={`relative overflow-hidden p-6 sm:p-8 rounded-3xl border backdrop-blur-xl transition-colors ${
                isDark
                  ? 'bg-gradient-to-r from-cyan-950/50 via-blue-950/40 to-purple-950/40 border-cyan-800/30 text-white'
                  : 'bg-gradient-to-r from-cyan-50 via-blue-50 to-indigo-50 border-cyan-200 text-slate-900 shadow-sm'
              }`}>
                <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div>
                    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-3 border ${
                      isDark
                        ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300'
                        : 'bg-cyan-100 border-cyan-200 text-cyan-800'
                    }`}>
                      <Shield className="w-3.5 h-3.5 text-cyan-500" />
                      <span>Sesión Administrador Activa</span>
                    </div>
                    <h1 className={`text-2xl sm:text-3xl font-bold mb-2 ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}>
                      Suite Privada de Inteligencia Artificial
                    </h1>
                    <p className={`text-sm max-w-2xl leading-relaxed ${
                      isDark ? 'text-gray-400' : 'text-slate-600'
                    }`}>
                      Genera contenido editorial con Google Gemini y Groq, consulta el historial de ejecuciones guardado en PostgreSQL y gestiona las publicaciones del blog desde este panel centralizado.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      onClick={() => handleTabChange('projects')}
                      className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 border shadow-sm ${
                        isDark
                          ? 'bg-gray-900/80 hover:bg-gray-800 border-gray-700 text-gray-200'
                          : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs'
                      }`}
                    >
                      <FolderGit2 className="w-4 h-4 text-indigo-500" />
                      <span>Proyectos ({stats.projectsCount})</span>
                    </button>
                    <button
                      onClick={() => handleTabChange('users')}
                      className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 border shadow-sm ${
                        isDark
                          ? 'bg-gray-900/80 hover:bg-gray-800 border-gray-700 text-gray-200'
                          : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs'
                      }`}
                    >
                      <UserCheck className="w-4 h-4 text-cyan-500" />
                      <span>Usuarios & Roles</span>
                    </button>
                    <button
                      onClick={() => handleTabChange('leads')}
                      className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 border shadow-sm ${
                        stats.newLeadsCount > 0
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25 animate-pulse'
                          : isDark
                            ? 'bg-gray-900/80 hover:bg-gray-800 border-gray-700 text-gray-200'
                            : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs'
                      }`}
                    >
                      <Users className="w-4 h-4 text-emerald-500" />
                      <span>Clientes & Leads ({stats.leadsCount})</span>
                      {stats.newLeadsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-white">
                          {stats.newLeadsCount} nuevos
                        </span>
                      )}
                    </button>
                    <button
                      onClick={() => handleTabChange('generator')}
                      className="px-5 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl text-white font-semibold text-sm shadow-lg shadow-cyan-500/25 transition-all flex items-center gap-2 hover:scale-105"
                    >
                      <Bot className="w-4 h-4" />
                      <span>Ir al Generador</span>
                    </button>
                    <button
                      onClick={() => handleTabChange('history')}
                      className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 border ${
                        isDark
                          ? 'bg-gray-900/80 hover:bg-gray-800 border-gray-700 text-gray-200'
                          : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs'
                      }`}
                    >
                      <History className="w-4 h-4" />
                      <span>Ver Historial BD</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* KPI Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 sm:gap-6">
                {/* Projects Card */}
                <div
                  onClick={() => handleTabChange('projects')}
                  className={`p-5 rounded-2xl backdrop-blur-sm border transition-all cursor-pointer group ${
                    isDark
                      ? 'bg-gray-900/60 border-gray-800 hover:border-indigo-500/40 hover:bg-gray-900/90'
                      : 'bg-white border-slate-200 shadow-xs hover:border-indigo-500/60 hover:bg-slate-50'
                  }`}
                  title="Abrir panel de Gestión de Proyectos"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Proyectos FoschiDesk_</span>
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-500 group-hover:scale-110 transition-transform">
                      <FolderGit2 className="w-5 h-5" />
                    </div>
                  </div>
                  <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {stats.projectsCount}
                  </div>
                  <div className="text-xs flex items-center gap-1.5">
                    <span className="text-indigo-400 font-semibold">
                      En desarrollo y entregados
                    </span>
                  </div>
                </div>

                {/* Leads & Clients Card */}
                <div
                  onClick={() => handleTabChange('leads')}
                  className={`p-5 rounded-2xl backdrop-blur-sm border transition-all cursor-pointer group ${
                    isDark
                      ? 'bg-gray-900/60 border-gray-800 hover:border-emerald-500/40 hover:bg-gray-900/90'
                      : 'bg-white border-slate-200 shadow-xs hover:border-emerald-500/60 hover:bg-slate-50'
                  }`}
                  title="Abrir panel de Clientes y Leads"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Clientes & Leads</span>
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 group-hover:scale-110 transition-transform">
                      <Users className="w-5 h-5" />
                    </div>
                  </div>
                  <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {stats.leadsCount}
                  </div>
                  <div className="text-xs flex items-center gap-1.5">
                    {stats.newLeadsCount > 0 ? (
                      <span className="text-emerald-500 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                        {stats.newLeadsCount} nuevo{stats.newLeadsCount > 1 ? 's' : ''} sin responder
                      </span>
                    ) : (
                      <span className={isDark ? 'text-gray-400' : 'text-slate-500'}>
                        {stats.leadsCount > 0 ? 'Leads gestionados' : 'Sin leads aún'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Total Generated */}
                <div className={`p-5 rounded-2xl backdrop-blur-sm border transition-all ${
                  isDark ? 'bg-gray-900/60 border-gray-800 hover:border-cyan-500/30' : 'bg-white border-slate-200 shadow-xs hover:border-cyan-400/60'
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Total Generaciones IA</span>
                    <div className="w-9 h-9 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-500">
                      <Bot className="w-5 h-5" />
                    </div>
                  </div>
                  <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {stats.totalGenerated}
                  </div>
                  <div className={`text-xs flex items-center gap-1.5 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                    <span className="text-emerald-500 font-semibold">
                      {stats.completed} exitosos
                    </span>
                    <span>•</span>
                    <span className="text-red-500">{stats.errors} errores</span>
                  </div>
                </div>

                {/* Published Articles */}
                <div className={`p-5 rounded-2xl backdrop-blur-sm border transition-all ${
                  isDark ? 'bg-gray-900/60 border-gray-800 hover:border-blue-500/30' : 'bg-white border-slate-200 shadow-xs hover:border-blue-400/60'
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Artículos en Blog</span>
                    <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
                      <BookOpen className="w-5 h-5" />
                    </div>
                  </div>
                  <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {stats.blogArticlesCount}
                  </div>
                  <div className={`text-xs flex items-center gap-1.5 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                    <span className="text-cyan-600 dark:text-cyan-400 font-semibold">Sincronizados en BD</span>
                  </div>
                </div>

                {/* Provider breakdown */}
                <div className={`p-5 rounded-2xl backdrop-blur-sm border transition-all ${
                  isDark ? 'bg-gray-900/60 border-gray-800 hover:border-purple-500/30' : 'bg-white border-slate-200 shadow-xs hover:border-purple-400/60'
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Proveedores de IA</span>
                    <div className="w-9 h-9 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-500">
                      <Cpu className="w-5 h-5" />
                    </div>
                  </div>
                  <div className={`text-xl font-bold mb-2 font-mono flex items-center gap-2 ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}>
                    <span className="text-orange-500">Groq: {stats.groqCount}</span>
                    <span className={isDark ? 'text-gray-600' : 'text-slate-300'}>/</span>
                    <span className="text-blue-500">Gemini: {stats.geminiCount}</span>
                  </div>
                  <div className={`text-xs truncate ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                    Selección dinámica de modelos
                  </div>
                </div>

                {/* Average Time */}
                <div className={`p-5 rounded-2xl backdrop-blur-sm border transition-all ${
                  isDark ? 'bg-gray-900/60 border-gray-800 hover:border-emerald-500/30' : 'bg-white border-slate-200 shadow-xs hover:border-emerald-400/60'
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Tiempo Medio Inferencia</span>
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                      <Clock className="w-5 h-5" />
                    </div>
                  </div>
                  <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {stats.avgTimeMs > 0 ? `${(stats.avgTimeMs / 1000).toFixed(1)}s` : '---'}
                  </div>
                  <div className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                    Promedio de respuesta de la IA
                  </div>
                </div>
              </div>

              {/* CONVERSION & TRAFFIC ANALYTICS PANEL (site_analytics) */}
              <Suspense fallback={<AdminTabFallback isDark={isDark} compact />}>
                <ConversionAnalyticsPanel
                  summary={analyticsSummary}
                  loading={loadingOverview || analyticsLoading}
                  isDark={isDark}
                  selectedDays={analyticsDays}
                  onDaysChange={handleAnalyticsDaysChange}
                  onRefresh={() => fetchOverviewData(analyticsDays)}
                  onOpenLeads={() => handleTabChange('leads')}
                />
              </Suspense>

              {/* REAL-TIME ACTIVITY STREAM WIDGET */}
              <Suspense fallback={<AdminTabFallback isDark={isDark} compact />}>
                <ActivityStreamWidget
                  onNavigateTab={(tab) => handleTabChange(tab)}
                  onSelectProject={(_id, _tab) => {
                    handleTabChange('projects')
                  }}
                />
              </Suspense>

              {/* Action Cards */}
              <div>
                <h3 className={`text-base font-bold mb-4 flex items-center gap-2 ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}>
                  <Layers className="w-4 h-4 text-cyan-500" />
                  <span>Accesos Rápidos</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                  {/* Action Card: Clientes y Leads */}
                  <div
                    onClick={() => handleTabChange('leads')}
                    className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
                      isDark
                        ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-emerald-500/40'
                        : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-emerald-400/50 shadow-xs'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Users className="w-5 h-5" />
                    </div>
                    <div className="flex items-center justify-between mb-1">
                      <h4 className={`font-semibold text-base transition-colors ${
                        isDark ? 'text-white group-hover:text-emerald-300' : 'text-slate-900 group-hover:text-emerald-700'
                      }`}>
                        Clientes y Leads
                      </h4>
                      {stats.newLeadsCount > 0 && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                      )}
                    </div>
                    <p className={`text-xs leading-relaxed mb-3 ${
                      isDark ? 'text-gray-400' : 'text-slate-600'
                    }`}>
                      Revisa los mensajes del formulario de contacto, gestiona clientes, llama o abre WhatsApp con un clic.
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-semibold group-hover:translate-x-1 transition-transform">
                      Ver {stats.leadsCount} Leads <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <div
                    onClick={() => handleTabChange('generator')}
                    className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
                      isDark
                        ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-cyan-500/40'
                        : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-cyan-400/50 shadow-xs'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Bot className="w-5 h-5" />
                    </div>
                    <h4 className={`font-semibold text-base mb-1 transition-colors ${
                      isDark ? 'text-white group-hover:text-cyan-300' : 'text-slate-900 group-hover:text-cyan-700'
                    }`}>
                      Generador de Artículos IA
                    </h4>
                    <p className={`text-xs leading-relaxed mb-3 ${
                      isDark ? 'text-gray-400' : 'text-slate-600'
                    }`}>
                      Escribe un tema y deja que Gemini o Groq redacten un artículo con guardado automático en PostgreSQL.
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs text-cyan-600 dark:text-cyan-400 font-semibold group-hover:translate-x-1 transition-transform">
                      Abrir Generador <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <div
                    onClick={() => handleTabChange('history')}
                    className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
                      isDark
                        ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-blue-500/40'
                        : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-blue-400/50 shadow-xs'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <History className="w-5 h-5" />
                    </div>
                    <h4 className={`font-semibold text-base mb-1 transition-colors ${
                      isDark ? 'text-white group-hover:text-blue-300' : 'text-slate-900 group-hover:text-blue-700'
                    }`}>
                      Historial y Auditoría
                    </h4>
                    <p className={`text-xs leading-relaxed mb-3 ${
                      isDark ? 'text-gray-400' : 'text-slate-600'
                    }`}>
                      Explora todas las generaciones previas, descarga en Markdown o publica artículos directamente en el blog.
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 font-semibold group-hover:translate-x-1 transition-transform">
                      Explorar Historial <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <div
                    onClick={() => handleTabChange('database')}
                    className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
                      isDark
                        ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-emerald-500/40'
                        : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-emerald-400/50 shadow-xs'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Database className="w-5 h-5" />
                    </div>
                    <h4 className={`font-semibold text-base mb-1 transition-colors ${
                      isDark ? 'text-white group-hover:text-emerald-300' : 'text-slate-900 group-hover:text-emerald-700'
                    }`}>
                      Estado Base de Datos
                    </h4>
                    <p className={`text-xs leading-relaxed mb-3 ${
                      isDark ? 'text-gray-400' : 'text-slate-600'
                    }`}>
                      Verifica la conexión con Supabase PostgreSQL, revisa las tablas activas y utilidades del CLI.
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-semibold group-hover:translate-x-1 transition-transform">
                      Ver Base de Datos <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <div
                    onClick={() => handleTabChange('apiconfig')}
                    className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
                      isDark
                        ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-purple-500/40'
                        : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-purple-400/50 shadow-xs'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Key className="w-5 h-5" />
                    </div>
                    <h4 className={`font-semibold text-base mb-1 transition-colors ${
                      isDark ? 'text-white group-hover:text-purple-300' : 'text-slate-900 group-hover:text-purple-700'
                    }`}>
                      Configuración de APIs
                    </h4>
                    <p className={`text-xs leading-relaxed mb-3 ${
                      isDark ? 'text-gray-400' : 'text-slate-600'
                    }`}>
                      Administra tus llaves de Gemini y Groq, y selecciona qué modelo LLM emplear para las solicitudes.
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs text-purple-600 dark:text-purple-400 font-semibold group-hover:translate-x-1 transition-transform">
                      Configurar Llaves <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <div
                    onClick={() => handleTabChange('newsletter')}
                    className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
                      isDark
                        ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-blue-500/40'
                        : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-blue-400/50 shadow-xs'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Mail className="w-5 h-5" />
                    </div>
                    <h4 className={`font-semibold text-base mb-1 transition-colors ${
                      isDark ? 'text-white group-hover:text-blue-300' : 'text-slate-900 group-hover:text-blue-700'
                    }`}>
                      Suscriptores Newsletter
                    </h4>
                    <p className={`text-xs leading-relaxed mb-3 ${
                      isDark ? 'text-gray-400' : 'text-slate-600'
                    }`}>
                      Consultá la lista de emails captados en el blog y footer, y exportá el listado completo en CSV.
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 font-semibold group-hover:translate-x-1 transition-transform">
                      Ver {stats.newsletterCount} Suscriptores <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <div
                    onClick={() => handleTabChange('appearance')}
                    className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
                      isDark
                        ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-primary-500/40'
                        : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-primary-500/50 shadow-xs'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Palette className="w-5 h-5" />
                    </div>
                    <h4 className={`font-semibold text-base mb-1 transition-colors ${
                      isDark ? 'text-white group-hover:text-primary-400' : 'text-slate-900 group-hover:text-primary-700'
                    }`}>
                      Apariencia y Estilos
                    </h4>
                    <p className={`text-xs leading-relaxed mb-3 ${
                      isDark ? 'text-gray-400' : 'text-slate-600'
                    }`}>
                      Modificá la paleta de colores, modo por defecto, curvatura, retícula técnica y tipografía del sitio.
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs text-primary-600 dark:text-primary-400 font-semibold group-hover:translate-x-1 transition-transform">
                      Personalizar Tema <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>

              {/* SEARCH BAR & GENERATED ARTICLES TABLE */}
              <div className={`border rounded-2xl overflow-hidden backdrop-blur-sm transition-colors ${
                isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                {/* Header & Search Bar Controls */}
                <div className={`p-5 border-b flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                  isDark ? 'border-gray-800' : 'border-slate-200'
                }`}>
                  <div>
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-cyan-500" />
                      <h3 className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        Artículos Generados con IA (PostgreSQL)
                      </h3>
                      <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                        isDark ? 'bg-cyan-500/20 text-cyan-300' : 'bg-cyan-100 text-cyan-800'
                      }`}>
                        {filteredLogs.length} de {recentLogs.length}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                      Filtra por título, fecha de creación o modelo de lenguaje utilizado.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                    {/* Search Input Box */}
                    <div className="relative flex-1 md:w-80">
                      <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
                        isDark ? 'text-gray-400' : 'text-slate-400'
                      }`} />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Buscar por título, fecha o modelo..."
                        className={`w-full pl-9 pr-8 py-2 rounded-xl text-xs font-medium border transition-colors ${
                          isDark
                            ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500 focus:bg-gray-900'
                            : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-600 focus:bg-white'
                        }`}
                      />
                      {searchQuery && (
                        <button
                          onClick={() => setSearchQuery('')}
                          className={`absolute right-2.5 top-1/2 -translate-y-1/2 transition-colors ${
                            isDark ? 'text-gray-400 hover:text-white' : 'text-slate-400 hover:text-slate-700'
                          }`}
                          title="Limpiar búsqueda"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Refresh Button */}
                    <button
                      onClick={() => fetchOverviewData()}
                      disabled={loadingOverview}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors shrink-0 ${
                        isDark
                          ? 'bg-gray-950/80 hover:bg-gray-800 border-gray-700 text-gray-300 hover:text-white'
                          : 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
                      <span className="hidden sm:inline">Actualizar</span>
                    </button>
                  </div>
                </div>

                {/* Filter Pills Bar */}
                <div className={`px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 text-xs ${
                  isDark ? 'bg-gray-950/40 border-gray-800 text-gray-400' : 'bg-slate-50/70 border-slate-200 text-slate-600'
                }`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold flex items-center gap-1 uppercase tracking-wider">
                      <Filter className="w-3 h-3" /> Proveedor:
                    </span>
                    {(['all', 'gemini', 'groq'] as const).map((prov) => (
                      <button
                        key={prov}
                        onClick={() => setSelectedFilterProvider(prov)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] transition-all ${
                          selectedFilterProvider === prov
                            ? isDark
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold shadow-xs'
                              : 'bg-cyan-100 text-cyan-800 border border-cyan-300 font-semibold shadow-xs'
                            : isDark
                              ? 'bg-gray-800/80 text-gray-400 hover:text-white'
                              : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
                        }`}
                      >
                        {prov === 'all' ? 'Todos' : prov.toUpperCase()}
                      </button>
                    ))}

                    <span className={`mx-1 ${isDark ? 'text-gray-700' : 'text-slate-300'}`}>|</span>

                    <span className="text-[11px] font-semibold uppercase tracking-wider">
                      Estado:
                    </span>
                    {(['all', 'completed', 'error'] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => setSelectedFilterStatus(st)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] transition-all ${
                          selectedFilterStatus === st
                            ? isDark
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold shadow-xs'
                              : 'bg-cyan-100 text-cyan-800 border border-cyan-300 font-semibold shadow-xs'
                            : isDark
                              ? 'bg-gray-800/80 text-gray-400 hover:text-white'
                              : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
                        }`}
                      >
                        {st === 'all' ? 'Todos' : st === 'completed' ? 'Exitosos' : 'Errores'}
                      </button>
                    ))}
                  </div>

                  {(searchQuery || selectedFilterProvider !== 'all' || selectedFilterStatus !== 'all') && (
                    <button
                      onClick={() => {
                        setSearchQuery('')
                        setSelectedFilterProvider('all')
                        setSelectedFilterStatus('all')
                      }}
                      className="text-cyan-600 dark:text-cyan-400 hover:underline text-[11px] font-medium"
                    >
                      Restablecer filtros
                    </button>
                  )}
                </div>

                {/* Table Content */}
                {filteredLogs.length === 0 ? (
                  <div className="p-12 text-center">
                    <Search className={`w-8 h-8 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-slate-400'}`} />
                    <p className={`text-sm font-semibold mb-1 ${isDark ? 'text-gray-300' : 'text-slate-800'}`}>
                      No se encontraron artículos
                    </p>
                    <p className={`text-xs max-w-md mx-auto mb-4 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                      {searchQuery
                        ? `No hay resultados que coincidan con "${searchQuery}". Prueba buscando por modelo (ej. gemini, llama), fecha (ej. 2026, sep) o título.`
                        : 'No hay registros en la base de datos con los filtros seleccionados.'}
                    </p>
                    {(searchQuery || selectedFilterProvider !== 'all' || selectedFilterStatus !== 'all') && (
                      <button
                        onClick={() => {
                          setSearchQuery('')
                          setSelectedFilterProvider('all')
                          setSelectedFilterStatus('all')
                        }}
                        className="px-3.5 py-1.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 rounded-lg text-xs font-semibold transition-all"
                      >
                        Limpiar todos los filtros
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className={`uppercase tracking-wider border-b text-[11px] ${
                        isDark ? 'bg-gray-950/80 text-gray-400 border-gray-800' : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        <tr>
                          <th className="px-4 py-3">Título / Tema</th>
                          <th className="px-4 py-3">Modelo Usado</th>
                          <th className="px-4 py-3">Fecha de Creación</th>
                          <th className="px-4 py-3">Proveedor</th>
                          <th className="px-4 py-3">Estado</th>
                          <th className="px-4 py-3">Tiempo</th>
                          <th className="px-4 py-3 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y text-xs ${
                        isDark ? 'divide-gray-800/60 text-gray-300' : 'divide-slate-200 text-slate-700'
                      }`}>
                        {paginatedLogs.map((log) => (
                          <tr
                            key={log.id}
                            className={`transition-colors cursor-pointer ${
                              isDark ? 'hover:bg-gray-800/30' : 'hover:bg-slate-50/80'
                            }`}
                            onClick={() => setSelectedArticleDetail(log)}
                          >
                            <td className="px-4 py-3 max-w-xs">
                              <div className={`font-semibold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                {log.title || log.topic}
                              </div>
                              <div className={`text-[10px] truncate ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
                                {log.category || 'Tecnología'}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-mono text-[11px] max-w-[150px] truncate border ${
                                isDark
                                  ? 'bg-gray-800/60 border-gray-700 text-gray-300'
                                  : 'bg-slate-100 border-slate-200 text-slate-700'
                              }`}>
                                <Cpu className="w-3 h-3 text-cyan-500 shrink-0" />
                                <span className="truncate">{log.model_used || 'default'}</span>
                              </span>
                            </td>
                            <td className={`px-4 py-3 whitespace-nowrap ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                              <div className="flex items-center gap-1.5">
                                <Calendar className="w-3 h-3 text-gray-500" />
                                <span className="font-mono text-[11px]">
                                  {formatCreationDate(log.created_at)}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                  log.ai_provider === 'groq'
                                    ? 'bg-orange-500/10 text-orange-500 border border-orange-500/20'
                                    : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                                }`}
                              >
                                {log.ai_provider}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  log.status === 'completed'
                                    ? 'bg-emerald-500/10 text-emerald-500'
                                    : 'bg-red-500/10 text-red-500'
                                }`}
                              >
                                {log.status === 'completed' ? (
                                  <>
                                    <CheckCircle className="w-3 h-3" /> Exitoso
                                  </>
                                ) : (
                                  <>
                                    <AlertTriangle className="w-3 h-3" /> Error
                                  </>
                                )}
                              </span>
                            </td>
                            <td className={`px-4 py-3 font-mono ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                              {log.generation_time_ms ? `${log.generation_time_ms}ms` : '—'}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => setSelectedArticleDetail(log)}
                                  className={`p-1.5 rounded-lg transition-colors ${
                                    isDark
                                      ? 'text-gray-400 hover:text-cyan-300 hover:bg-gray-800'
                                      : 'text-slate-500 hover:text-cyan-700 hover:bg-slate-100'
                                  }`}
                                  title="Ver detalle"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleTabChange('history')}
                                  className="text-cyan-600 dark:text-cyan-400 hover:underline font-medium text-xs"
                                >
                                  Historial →
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Table Footer Count & Pagination */}
                <div className={`p-3.5 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
                  isDark ? 'border-gray-800 bg-gray-950/40 text-gray-400' : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}>
                  <span>
                    Mostrando{' '}
                    <strong className={isDark ? 'text-white' : 'text-slate-900'}>
                      {filteredLogs.length === 0 ? 0 : (safeLogsPage - 1) * LOGS_PAGE_SIZE + 1}–{Math.min(safeLogsPage * LOGS_PAGE_SIZE, filteredLogs.length)}
                    </strong>{' '}
                    de <strong className={isDark ? 'text-white' : 'text-slate-900'}>{filteredLogs.length}</strong> artículos
                    {searchQuery && ` que coinciden con "${searchQuery}"`}
                  </span>

                  <div className="flex flex-wrap items-center gap-3">
                    {filteredLogs.length > LOGS_PAGE_SIZE && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                          disabled={safeLogsPage <= 1}
                          className={`p-1.5 rounded-lg border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                            isDark
                              ? 'border-gray-700 bg-gray-900 text-gray-300 hover:bg-gray-800'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                          title="Página anterior"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 font-mono text-[11px]">
                          Pág. {safeLogsPage} / {totalLogsPages}
                        </span>
                        <button
                          onClick={() => setLogsPage((p) => Math.min(totalLogsPages, p + 1))}
                          disabled={safeLogsPage >= totalLogsPages}
                          className={`p-1.5 rounded-lg border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                            isDark
                              ? 'border-gray-700 bg-gray-900 text-gray-300 hover:bg-gray-800'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                          title="Página siguiente"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <button
                      onClick={() => handleTabChange('history')}
                      className="text-cyan-600 dark:text-cyan-400 hover:underline font-semibold flex items-center gap-1"
                    >
                      <span>Abrir panel completo de auditoría</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB PROJECTS: GESTIÓN DE PROYECTOS */}
          {activeAdminTab === 'projects' && (
            <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
              <ProjectsManager
                onTotalCountChange={(count) =>
                  setStats((prev) => ({ ...prev, projectsCount: count }))
                }
              />
            </Suspense>
          )}

          {/* TAB USERS: GESTIÓN DE USUARIOS Y ROLES */}
          {activeAdminTab === 'users' && (
            <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
              <UserManagement />
            </Suspense>
          )}

          {/* TAB LEADS: CLIENTES Y PROSPECTOS */}
          {activeAdminTab === 'leads' && (
            <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
              <LeadsManager
                onTotalCountChange={(total, newCount) =>
                  setStats((prev) => ({ ...prev, leadsCount: total, newLeadsCount: newCount }))
                }
              />
            </Suspense>
          )}

          {/* TAB NEWSLETTER: SUSCRIPTORES */}
          {activeAdminTab === 'newsletter' && (
            <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
              <NewsletterManager
                onTotalCountChange={(total) =>
                  setStats((prev) => ({ ...prev, newsletterCount: total }))
                }
              />
            </Suspense>
          )}

          {/* TAB 2: GENERATOR */}
          {activeAdminTab === 'generator' && (
            <div className="space-y-6 animate-fade-in">
              <div className={`flex items-center justify-between pb-4 border-b ${
                isDark ? 'border-gray-800' : 'border-slate-200'
              }`}>
                <div>
                  <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}>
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

              {/* AIAgent Component */}
              <div>
                <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                  <AIAgent embedded={true} />
                </Suspense>
              </div>
            </div>
          )}

          {/* TAB 3: HISTORY */}
          {activeAdminTab === 'history' && (
            <div className="space-y-6 animate-fade-in">
              <div className={`flex items-center justify-between pb-4 border-b ${
                isDark ? 'border-gray-800' : 'border-slate-200'
              }`}>
                <div>
                  <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}>
                    <History className="w-6 h-6 text-blue-500" />
                    <span>Historial y Auditoría de IA</span>
                  </h2>
                  <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                    Todos los registros guardados en la tabla <code className="text-cyan-600 dark:text-cyan-300 font-mono">generated_articles</code> de Supabase.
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

              {/* GeneratedArticlesDashboard Component */}
              <div>
                <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                  <GeneratedArticlesDashboard />
                </Suspense>
              </div>
            </div>
          )}

          {/* TAB 4: BLOG ARTICLES */}
          {activeAdminTab === 'blog' && (
            <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
              <BlogManager
                onTotalCountChange={(count) =>
                  setStats((prev) => (prev.blogArticlesCount === count ? prev : { ...prev, blogArticlesCount: count }))
                }
                onOpenPublicBlog={() => setActiveView('blog')}
              />
            </Suspense>
          )}

          {/* TAB APPEARANCE: PALETA Y ESTILOS DEL SITIO */}
          {activeAdminTab === 'appearance' && (
            <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
              <AppearanceManager />
            </Suspense>
          )}

          {/* TAB 5: DATABASE STATUS */}
          {activeAdminTab === 'database' && (
            <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
              <div className={`pb-4 border-b ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
                <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}>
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

          {/* TAB 6: APIS */}
          {activeAdminTab === 'apiconfig' && (
            <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
              <div className={`pb-4 border-b ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
                <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}>
                  <Key className="w-6 h-6 text-purple-500" />
                  <span>Configuración de Llaves de API y Modelos</span>
                </h2>
                <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  Gestiona tus credenciales de Google Gemini y Groq, y elige qué modelo de lenguaje usar.
                </p>
              </div>

              <div>
                <Suspense fallback={<AdminTabFallback isDark={isDark} />}>
                  <ApiConfig
                    onStatusChange={() => {}}
                    onGroqModelChange={() => {}}
                  />
                </Suspense>
              </div>
            </div>
          )}
          </ErrorBoundary>
        </main>
      </div>

      {/* ARTICLE DETAIL MODAL */}
      {selectedArticleDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className={`relative w-full max-w-3xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
            isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Modal Header */}
            <div className={`p-6 border-b flex items-start justify-between gap-4 ${
              isDark ? 'border-gray-800' : 'border-slate-200'
            }`}>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                    selectedArticleDetail.ai_provider === 'groq'
                      ? 'bg-orange-500/10 text-orange-500 border border-orange-500/20'
                      : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                  }`}>
                    {selectedArticleDetail.ai_provider}
                  </span>
                  <span className={`inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded border ${
                    isDark ? 'bg-gray-800 border-gray-700 text-gray-300' : 'bg-slate-100 border-slate-200 text-slate-700'
                  }`}>
                    <Cpu className="w-3 h-3 text-cyan-500" />
                    {selectedArticleDetail.model_used || 'default'}
                  </span>
                  <span className={`inline-flex items-center gap-1 text-[11px] ${
                    isDark ? 'text-gray-400' : 'text-slate-500'
                  }`}>
                    <Calendar className="w-3 h-3" />
                    {formatCreationDate(selectedArticleDetail.created_at)}
                  </span>
                </div>
                <h3 className={`text-xl font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {selectedArticleDetail.title || selectedArticleDetail.topic}
                </h3>
                <p className={`text-xs mt-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                  Tema: {selectedArticleDetail.topic} • Categoría: {selectedArticleDetail.category}
                </p>
              </div>

              <button
                onClick={() => setSelectedArticleDetail(null)}
                className={`p-2 rounded-xl transition-colors shrink-0 ${
                  isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                  isDark ? 'text-gray-400' : 'text-slate-500'
                }`}>
                  <FileText className="w-3.5 h-3.5 text-cyan-500" />
                  Contenido Markdown Generado
                </span>
                <button
                  onClick={() => copyDetailContent(selectedArticleDetail.content)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    detailCopied
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
                      : isDark
                        ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-300'
                        : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  }`}
                >
                  {detailCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Markdown</span>
                    </>
                  )}
                </button>
              </div>

              <div className={`p-4 rounded-2xl border text-xs font-mono leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-[360px] ${
                isDark ? 'bg-gray-950 border-gray-800 text-gray-300' : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}>
                {selectedArticleDetail.content || 'Sin contenido de texto.'}
              </div>
            </div>

            {/* Modal Footer */}
            <div className={`p-4 border-t flex items-center justify-between ${
              isDark ? 'border-gray-800 bg-gray-950/50' : 'border-slate-200 bg-slate-50'
            }`}>
              <div className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                {selectedArticleDetail.generation_time_ms ? `Tiempo de respuesta: ${selectedArticleDetail.generation_time_ms}ms` : ''}
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    setSelectedArticleDetail(null)
                    handleTabChange('history')
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold transition-all shadow-sm"
                >
                  Abrir en Historial Completo
                </button>
                <button
                  onClick={() => setSelectedArticleDetail(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                    isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
