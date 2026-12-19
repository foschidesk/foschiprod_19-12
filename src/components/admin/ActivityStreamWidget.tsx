import { useState, useEffect, useMemo, useId } from 'react'
import {
  Activity,
  FolderGit2,
  FolderArchive,
  Clock,
  RefreshCw,
  Search,
  Filter,
  ExternalLink,
  Download,
  Copy,
  Check,
  Play,
  Pause,
  ArrowRight,
  TrendingUp,
  FileText,
  User,
  DollarSign,
  Layers,
  ChevronRight,
  Sparkles,
  Eye,
  Sliders,
  MessageSquare,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import activityService, { ActivityItem, ActivityType, ActivitySummaryMetrics } from '../../services/activityService'
import { sanitizeHttpUrl } from '../../utils/safeUrl'

interface ActivityStreamWidgetProps {
  onNavigateTab?: (tab: any) => void
  onSelectProject?: (projectId: string, tab?: 'overview' | 'files' | 'time' | 'feedback') => void
}

export default function ActivityStreamWidget({
  onNavigateTab,
  onSelectProject,
}: ActivityStreamWidgetProps) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [metrics, setMetrics] = useState<ActivitySummaryMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [isLiveActive, setIsLiveActive] = useState(true)
  const [selectedType, setSelectedType] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(new Date())

  const searchInputId = useId()

  // Carga autoritativa desde PostgreSQL
  const fetchActivity = async (isManual = false) => {
    if (isManual) setRefreshing(true)
    try {
      const { items, metrics: summary } = await activityService.getActivityStream(30)
      setActivities(items)
      setMetrics(summary)
      setLastRefreshedAt(new Date())
    } catch (err) {
      console.warn('[ActivityStreamWidget] Error cargando actividades:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  // Carga inicial
  useEffect(() => {
    fetchActivity()
  }, [])

  // Ciclo en tiempo real: auto-actualización cada 12 segundos solo si la pestaña está visible
  useEffect(() => {
    if (!isLiveActive) return

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchActivity(false)
      }
    }, 12000)

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchActivity(false)
      }
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isLiveActive])

  // Formato relativo de tiempo en español
  const getRelativeTime = (timestampStr: string): string => {
    if (!timestampStr) return 'Reciente'
    const now = new Date().getTime()
    const itemTime = new Date(timestampStr).getTime()
    const diffSeconds = Math.max(0, Math.floor((now - itemTime) / 1000))

    if (diffSeconds < 45) return 'Hace unos segundos'
    const diffMinutes = Math.floor(diffSeconds / 60)
    if (diffMinutes < 60) return `Hace ${diffMinutes} min`
    const diffHours = Math.floor(diffMinutes / 60)
    if (diffHours < 24) return `Hace ${diffHours} h`
    const diffDays = Math.floor(diffHours / 24)
    if (diffDays === 1) return 'Ayer'
    if (diffDays < 7) return `Hace ${diffDays} días`
    return new Date(timestampStr).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
  }

  // Copia rápida de enlace de archivo
  const handleCopyLink = (e: React.MouseEvent, url?: string, id?: string) => {
    e.stopPropagation()
    const safeUrl = sanitizeHttpUrl(url)
    if (!safeUrl || !id) return
    navigator.clipboard.writeText(safeUrl)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2500)
  }

  // Filtrado de actividades
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      if (selectedType !== 'all' && act.type !== selectedType) return false

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const matchTitle = act.title.toLowerCase().includes(q)
        const matchProj = act.projectTitle.toLowerCase().includes(q)
        const matchAuthor = act.authorName.toLowerCase().includes(q)
        const matchDesc = act.description?.toLowerCase().includes(q) || false
        const matchFile = act.metadata?.fileName?.toLowerCase().includes(q) || false
        if (!matchTitle && !matchProj && !matchAuthor && !matchDesc && !matchFile) return false
      }

      return true
    })
  }, [activities, selectedType, searchQuery])

  // Click en item para acción contextual
  const handleItemClick = (act: ActivityItem) => {
    setExpandedId(expandedId === act.id ? null : act.id)

    // Si tiene projectId y callback, opcionalmente saltar al proyecto
    if (onSelectProject && act.projectId) {
      if (act.type === 'file') {
        onSelectProject(act.projectId, 'files')
      } else if (act.type === 'time_log') {
        onSelectProject(act.projectId, 'time')
      } else if (act.type === 'feedback') {
        onSelectProject(act.projectId, 'feedback')
      } else {
        onSelectProject(act.projectId, 'overview')
      }
    } else if (onNavigateTab && act.type === 'project') {
      onNavigateTab('projects')
    }
  }

  return (
    <div className={`p-6 sm:p-7 rounded-3xl border transition-all ${
      isDark
        ? 'bg-gradient-to-br from-gray-900/90 via-gray-900/60 to-gray-950/80 border-gray-800'
        : 'bg-gradient-to-br from-white via-slate-50 to-indigo-50/20 border-slate-200 shadow-sm'
    }`}>
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 pb-5 border-b border-gray-200 dark:border-gray-800/80">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-cyan-500/20 shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Flujo de Actividad en Tiempo Real
                </h3>

                {/* Live Pulse Indicator */}
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                    isLiveActive
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                      : 'bg-gray-500/10 text-gray-400 border-gray-500/20'
                  }`}
                  title={isLiveActive ? 'Stream en vivo activo (sincronizando cada 12s)' : 'Stream pausado'}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    isLiveActive ? 'bg-emerald-400 animate-ping' : 'bg-gray-400'
                  }`} />
                  <span>{isLiveActive ? 'EN VIVO' : 'PAUSADO'}</span>
                </div>
              </div>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Actualizaciones de proyectos, subida de archivos/mockups a Storage y horas registradas.
              </p>
            </div>
          </div>
        </div>

        {/* Live Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Pause / Resume Button */}
          <button
            type="button"
            onClick={() => setIsLiveActive(!isLiveActive)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isLiveActive
                ? isDark
                  ? 'bg-gray-800/80 hover:bg-gray-700 border-gray-700 text-gray-300'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
                : 'bg-cyan-600 text-white border-cyan-600 shadow-sm'
            }`}
            title={isLiveActive ? 'Pausar auto-actualización' : 'Reanudar auto-actualización'}
          >
            {isLiveActive ? (
              <>
                <Pause className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Pausar</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-white" />
                <span className="hidden sm:inline">Reanudar</span>
              </>
            )}
          </button>

          {/* Manual Refresh */}
          <button
            type="button"
            onClick={() => fetchActivity(true)}
            disabled={refreshing}
            className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isDark
                ? 'bg-gray-800/80 hover:bg-gray-700 border-gray-700 text-gray-300'
                : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
            }`}
            title="Sincronizar ahora con PostgreSQL"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
            <span className="hidden sm:inline">{refreshing ? 'Sincronizando...' : 'Sincronizar'}</span>
          </button>
        </div>
      </div>

      {/* Metrics Ticker Cards */}
      {metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <div className={`p-3.5 rounded-2xl border transition-all ${
            isDark ? 'bg-gray-950/40 border-gray-800/70' : 'bg-white/80 border-slate-200 shadow-xs'
          }`}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-gray-400">Total Eventos</span>
              <Activity className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className={`text-xl font-bold font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {metrics.totalEvents}
              </span>
              <span className="text-[11px] text-gray-500">en bitácora</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border transition-all ${
            isDark ? 'bg-indigo-950/20 border-indigo-800/30' : 'bg-indigo-50/50 border-indigo-200/60'
          }`}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-indigo-400">Proyectos Activos</span>
              <FolderGit2 className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono text-indigo-400">
                {metrics.recentProjectsCount}
              </span>
              <span className="text-[11px] text-indigo-500/80">en seguimiento</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border transition-all ${
            isDark ? 'bg-purple-950/20 border-purple-800/30' : 'bg-purple-50/50 border-purple-200/60'
          }`}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-purple-400">Archivos en Storage</span>
              <FolderArchive className="w-3.5 h-3.5 text-purple-400" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono text-purple-400">
                {metrics.recentFilesCount}
              </span>
              <span className="text-[11px] text-purple-500/80">mockups/manuales</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border transition-all ${
            isDark ? 'bg-cyan-950/20 border-cyan-800/30' : 'bg-cyan-50/50 border-cyan-200/60'
          }`}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-cyan-400">Horas Registradas</span>
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono text-cyan-400">
                {metrics.recentHoursTotal.toFixed(1)}h
              </span>
              <span className="text-[11px] text-cyan-500/80">
                (${metrics.recentCostTotal.toLocaleString('en-US', { maximumFractionDigits: 0 })} USD)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setSelectedType('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
              selectedType === 'all'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-transparent shadow-xs'
                : isDark
                ? 'bg-gray-900 border-gray-800 text-gray-400 hover:text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos ({activities.length})
          </button>

          <button
            type="button"
            onClick={() => setSelectedType('project')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 whitespace-nowrap ${
              selectedType === 'project'
                ? 'bg-indigo-600 text-white border-transparent shadow-xs'
                : isDark
                ? 'bg-gray-900 border-gray-800 text-gray-400 hover:text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderGit2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>Proyectos</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedType('file')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 whitespace-nowrap ${
              selectedType === 'file'
                ? 'bg-purple-600 text-white border-transparent shadow-xs'
                : isDark
                ? 'bg-gray-900 border-gray-800 text-gray-400 hover:text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderArchive className="w-3.5 h-3.5 text-purple-400" />
            <span>Archivos & Storage</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedType('time_log')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 whitespace-nowrap ${
              selectedType === 'time_log'
                ? 'bg-cyan-600 text-white border-transparent shadow-xs'
                : isDark
                ? 'bg-gray-900 border-gray-800 text-gray-400 hover:text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>Time Tracking</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedType('feedback')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 whitespace-nowrap ${
              selectedType === 'feedback'
                ? 'bg-amber-600 text-white border-transparent shadow-xs'
                : isDark
                ? 'bg-gray-900 border-gray-800 text-gray-400 hover:text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
            <span>Feedback ({metrics?.recentFeedbackCount || 0})</span>
          </button>
        </div>

        {/* Search */}
        <div className="relative sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            id={searchInputId}
            type="text"
            placeholder="Buscar en el flujo..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs border transition-colors ${
              isDark
                ? 'bg-gray-950/80 border-gray-800 text-white placeholder-gray-500 focus:border-cyan-500'
                : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-cyan-500'
            } outline-hidden`}
          />
        </div>
      </div>

      {/* Stream Items List */}
      <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
        {loading ? (
          <div className="py-12 text-center space-y-2">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-cyan-400" />
            <p className="text-xs text-gray-400">Sincronizando stream de eventos...</p>
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className={`p-8 rounded-2xl border text-center ${
            isDark ? 'bg-gray-950/40 border-gray-800 text-gray-400' : 'bg-slate-50 border-slate-200 text-slate-500'
          }`}>
            <Activity className="w-8 h-8 mx-auto text-gray-500 mb-2 opacity-50" />
            <p className="text-xs font-medium">No se encontraron eventos recientes con los filtros aplicados.</p>
          </div>
        ) : (
          filteredActivities.map((item) => {
            const isExpanded = expandedId === item.id
            const isProject = item.type === 'project'
            const isFile = item.type === 'file'
            const isLog = item.type === 'time_log'
            const isFeedback = item.type === 'feedback'

            return (
              <div
                key={item.id}
                onClick={() => handleItemClick(item)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer group ${
                  isDark
                    ? 'bg-gray-900/50 hover:bg-gray-800/70 border-gray-800/90 hover:border-gray-700'
                    : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-slate-300 shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {/* Icon Category Avatar */}
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
                      isProject
                        ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                        : isFile
                        ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
                        : isFeedback
                        ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                        : 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400'
                    }`}>
                      {isProject ? (
                        <FolderGit2 className="w-4 h-4" />
                      ) : isFile ? (
                        <FolderArchive className="w-4 h-4" />
                      ) : isFeedback ? (
                        <MessageSquare className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-bold truncate group-hover:text-cyan-400 transition-colors ${
                          isDark ? 'text-white' : 'text-slate-900'
                        }`}>
                          {item.title}
                        </span>

                        {/* Badge */}
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${item.badge.bg} ${item.badge.color} ${item.badge.border}`}>
                          {item.badge.label}
                        </span>
                      </div>

                      <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                        {item.subtitle}
                      </p>

                      {/* Expanded Details */}
                      {isExpanded && item.description && (
                        <div className={`mt-2 p-2.5 rounded-xl text-xs border ${
                          isDark ? 'bg-gray-950/60 border-gray-800 text-gray-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}>
                          <p className="leading-relaxed text-[11px]">{item.description}</p>

                          {/* Quick File Download Button if file */}
                          {isFile && sanitizeHttpUrl(item.metadata.fileUrl) && (
                            <div className="mt-2 flex items-center gap-2 pt-2 border-t border-gray-800/60">
                              <a
                                href={sanitizeHttpUrl(item.metadata.fileUrl)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs"
                              >
                                <Download className="w-3 h-3" />
                                <span>Descargar</span>
                              </a>
                              <button
                                type="button"
                                onClick={(e) => handleCopyLink(e, item.metadata.fileUrl, item.id)}
                                className="px-2 py-1 rounded-lg border text-[11px] border-gray-700 hover:bg-gray-800 text-gray-300 flex items-center gap-1"
                              >
                                {copiedId === item.id ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-400" />
                                    <span>Copiado</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3 text-gray-400" />
                                    <span>Copiar Enlace</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Relative Timestamp & Context Arrow */}
                  <div className="text-right shrink-0 flex items-center gap-1.5">
                    <span className="text-[11px] font-mono text-gray-400 block" title={new Date(item.timestamp).toLocaleString('es-ES')}>
                      {getRelativeTime(item.timestamp)}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-500 group-hover:translate-x-0.5 group-hover:text-cyan-400 transition-transform" />
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Footer Info */}
      <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
        <span>
          Sincronizado con PostgreSQL • Última comprobación:{' '}
          <strong className={isDark ? 'text-gray-300' : 'text-slate-700'}>
            {lastRefreshedAt.toLocaleTimeString('es-ES')}
          </strong>
        </span>

        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('projects')}
            className="text-cyan-600 dark:text-cyan-400 hover:underline font-semibold flex items-center gap-1"
          >
            <span>Ver Tablero Kanban de Proyectos</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  )
}
