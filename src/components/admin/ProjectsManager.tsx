import { useState, useEffect, useMemo, useId } from 'react'
import {
  FolderGit2,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LayoutGrid,
  Table as TableIcon,
  Kanban,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'
import projectService, {
  Project,
  ProjectStatus,
  CreateProjectInput,
} from '../../services/projectService'
import { APP_EVENTS } from '../../utils/appEvents'
import {
  CATEGORIES,
  STATUS_LABELS,
  type ProjectDetailTab,
  type ProjectViewMode,
} from './projects/projectConfig'
import ProjectKanbanBoard from './projects/ProjectKanbanBoard'
import ProjectGridView from './projects/ProjectGridView'
import ProjectTableView from './projects/ProjectTableView'
import ProjectFormModal from './projects/ProjectFormModal'
import ProjectDetailModal from './projects/ProjectDetailModal'
import ProjectAiReportModal from './projects/ProjectAiReportModal'
import ProjectSharePortalModal from './projects/ProjectSharePortalModal'
import ProjectDeleteModal from './projects/ProjectDeleteModal'

interface ProjectsManagerProps {
  onTotalCountChange?: (count: number) => void
}

export default function ProjectsManager({ onTotalCountChange }: ProjectsManagerProps) {
  const { theme } = useTheme()
  const toast = useToast()
  const isDark = theme === 'dark'

  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Filters & Display
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [viewMode, setViewMode] = useState<ProjectViewMode>('kanban')

  // Drag and Drop State for Kanban
  const [draggingProjectId, setDraggingProjectId] = useState<string | null>(null)
  const [dragOverCol, setDragOverCol] = useState<ProjectStatus | null>(null)

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [selectedDetailProject, setSelectedDetailProject] = useState<Project | null>(null)
  const [detailActiveTab, setDetailActiveTab] = useState<ProjectDetailTab>('overview')
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [aiReportProject, setAiReportProject] = useState<Project | null>(null)
  const [sharePortalProject, setSharePortalProject] = useState<Project | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isRegeneratingToken, setIsRegeneratingToken] = useState(false)

  const searchInputId = useId()

  const flashSuccess = (message: string, durationMs = 4000) => {
    setSuccessMsg(message)
    toast.success(message)
    setTimeout(() => setSuccessMsg(null), durationMs)
  }

  const fetchProjects = async (isManual = false) => {
    if (isManual) setRefreshing(true)
    else setLoading(true)
    setError(null)

    try {
      const data = await projectService.getProjects()
      setProjects(data)
      if (onTotalCountChange) {
        onTotalCountChange(data.length)
      }
    } catch (err: any) {
      setError(err?.message || 'Error al conectar con la base de datos de proyectos.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchProjects()
    const handleProjectCreated = () => fetchProjects(true)
    window.addEventListener(APP_EVENTS.PROJECT_CREATED, handleProjectCreated)
    return () => {
      window.removeEventListener(APP_EVENTS.PROJECT_CREATED, handleProjectCreated)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleOpenCreate = () => {
    setEditingProject(null)
    setIsFormOpen(true)
  }

  const handleOpenEdit = (project: Project) => {
    setEditingProject(project)
    setIsFormOpen(true)
  }

  const handleOpenDetail = (project: Project, tab: ProjectDetailTab = 'overview') => {
    setSelectedDetailProject(project)
    setDetailActiveTab(tab)
  }

  const handleSubmitForm = async (payload: CreateProjectInput) => {
    setIsSubmitting(true)
    setError(null)

    try {
      if (editingProject) {
        const res = await projectService.updateProject(editingProject.id, payload)
        if (res.error) {
          setError(res.error)
          toast.error(res.error)
        } else if (res.data) {
          setProjects((prev) =>
            prev.map((p) => (p.id === editingProject.id ? res.data! : p))
          )
          setIsFormOpen(false)
          flashSuccess(`Proyecto "${payload.title}" actualizado exitosamente.`)
        }
      } else {
        const res = await projectService.createProject(payload)
        if (res.error) {
          setError(res.error)
          toast.error(res.error)
        } else if (res.data) {
          const nextProjects = [res.data, ...projects]
          setProjects(nextProjects)
          setIsFormOpen(false)
          if (onTotalCountChange) onTotalCountChange(nextProjects.length)
          flashSuccess(`Proyecto "${payload.title}" creado y almacenado en PostgreSQL.`)
        }
      }
    } catch (err: any) {
      const msg = err?.message || 'Error al guardar los cambios en la base de datos.'
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleMoveColumn = async (projectId: string, newStatus: ProjectStatus) => {
    const target = projects.find((p) => p.id === projectId)
    if (!target || target.status === newStatus) return

    let newProgress = target.progress
    if (newStatus === 'completado' && target.progress < 100) {
      newProgress = 100
    } else if (newStatus !== 'completado' && target.progress === 100) {
      newProgress = 90
    }

    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId ? { ...p, status: newStatus, progress: newProgress } : p
      )
    )

    try {
      const res = await projectService.updateProject(projectId, {
        status: newStatus,
        progress: newProgress,
      })
      if (res.error || !res.data) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId
              ? { ...p, status: target.status, progress: target.progress }
              : p
          )
        )
        const msg = res.error || 'No se pudo actualizar el estado del proyecto.'
        setError(msg)
        toast.error(msg)
      } else {
        flashSuccess(
          `Proyecto movido a "${STATUS_LABELS[newStatus]?.label || newStatus}".`,
          3000
        )
      }
    } catch {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, status: target.status, progress: target.progress }
            : p
        )
      )
      const msg = 'Error de conexión al mover el proyecto.'
      setError(msg)
      toast.error(msg)
    } finally {
      setDraggingProjectId(null)
      setDragOverCol(null)
    }
  }

  const handleQuickProgress = async (project: Project, delta: number) => {
    const nextVal = Math.min(100, Math.max(0, project.progress + delta))
    const nextStatus: ProjectStatus =
      nextVal === 100
        ? 'completado'
        : project.status === 'completado' && nextVal < 100
        ? 'en_progreso'
        : project.status

    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id ? { ...p, progress: nextVal, status: nextStatus } : p
      )
    )

    const ok = await projectService.updateProgress(project.id, nextVal, nextStatus)
    if (!ok) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === project.id
            ? { ...p, progress: project.progress, status: project.status }
            : p
        )
      )
      const msg = 'No fue posible actualizar el progreso del proyecto.'
      setError(msg)
      toast.error(msg)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deletingProject) return
    setIsSubmitting(true)
    try {
      const res = await projectService.deleteProject(deletingProject.id)
      if (res.success) {
        const remaining = projects.filter((p) => p.id !== deletingProject.id)
        setProjects(remaining)
        if (onTotalCountChange) onTotalCountChange(remaining.length)
        if (selectedDetailProject?.id === deletingProject.id) {
          setSelectedDetailProject(null)
        }
        const deletedTitle = deletingProject.title
        setDeletingProject(null)
        flashSuccess(`Proyecto "${deletedTitle}" eliminado correctamente.`)
      } else {
        const msg = res.error || 'No fue posible eliminar el proyecto.'
        setError(msg)
        toast.error(msg)
      }
    } catch (err: any) {
      const msg = err?.message || 'Error de conexión al eliminar.'
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRegenerateToken = async () => {
    if (!sharePortalProject) return
    setIsRegeneratingToken(true)
    try {
      const rotated = await projectService.regenerateClientToken(sharePortalProject.id)
      if (rotated) {
        setSharePortalProject({
          ...sharePortalProject,
          client_token: rotated.token,
          client_token_expires_at: rotated.expiresAt,
        })
        setProjects((prev) =>
          prev.map((p) =>
            p.id === sharePortalProject.id
              ? {
                  ...p,
                  client_token: rotated.token,
                  client_token_expires_at: rotated.expiresAt,
                }
              : p
          )
        )
        flashSuccess(
          'Nuevo token criptográfico generado (vigente por 90 días). Los enlaces anteriores han sido invalidados.'
        )
      } else {
        toast.error('No se pudo rotar el token del portal.')
      }
    } catch {
      toast.error('Error de conexión al regenerar el token.')
    } finally {
      setIsRegeneratingToken(false)
    }
  }

  const handleTotalCostChange = (projectId: string, newSpent: number) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, spent: newSpent } : p))
    )
    setSelectedDetailProject((prev) =>
      prev && prev.id === projectId ? { ...prev, spent: newSpent } : prev
    )
  }

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim()
        const matchTitle = p.title.toLowerCase().includes(q)
        const matchClient = p.client_name.toLowerCase().includes(q)
        const matchDesc = p.description?.toLowerCase().includes(q)
        const matchTech = p.technologies?.some((t) => t.toLowerCase().includes(q))
        if (!matchTitle && !matchClient && !matchDesc && !matchTech) return false
      }
      return true
    })
  }, [projects, statusFilter, categoryFilter, searchTerm])

  const metrics = useMemo(() => {
    const total = projects.length
    const active = projects.filter(
      (p) => p.status === 'en_progreso' || p.status === 'revision'
    ).length
    const completed = projects.filter((p) => p.status === 'completado').length
    const totalBudget = projects.reduce((acc, p) => acc + (Number(p.budget) || 0), 0)
    const totalSpent = projects.reduce((acc, p) => acc + (Number(p.spent) || 0), 0)
    const avgProgress =
      total > 0
        ? Math.round(
            projects.reduce((acc, p) => acc + (p.progress || 0), 0) / total
          )
        : 0
    return { total, active, completed, totalBudget, totalSpent, avgProgress }
  }, [projects])

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div
        className={`p-6 sm:p-8 rounded-3xl border transition-all ${
          isDark
            ? 'bg-gradient-to-br from-gray-900/90 via-gray-900/70 to-gray-950/90 border-gray-800'
            : 'bg-gradient-to-br from-white via-slate-50 to-indigo-50/40 border-slate-200 shadow-sm'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20 shrink-0">
              <FolderGit2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2
                  className={`text-xl sm:text-2xl font-bold ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  Gestión de Proyectos FoschiDesk_
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                  Kanban • IA Reports • Client Portal
                </span>
              </div>
              <p
                className={`text-xs sm:text-sm mt-1 leading-relaxed ${
                  isDark ? 'text-gray-400' : 'text-slate-600'
                }`}
              >
                Control integral de proyectos con tablero interactivo Drag & Drop, generación de Sprint Updates con IA y portales de cliente con enlaces seguros.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => fetchProjects(true)}
              disabled={refreshing || loading}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                isDark
                  ? 'bg-gray-800/80 hover:bg-gray-700 border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
              }`}
              title="Recargar datos desde PostgreSQL"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? 'animate-spin text-cyan-400' : ''}`}
              />
              <span className="hidden sm:inline">
                {refreshing ? 'Recargando...' : 'Recargar'}
              </span>
            </button>

            <button
              onClick={handleOpenCreate}
              className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:via-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-lg shadow-cyan-500/25 transition-all flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Proyecto</span>
            </button>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-dashed border-gray-700/40 dark:border-gray-800">
          <div
            className={`p-3.5 rounded-2xl border ${
              isDark
                ? 'bg-gray-950/40 border-gray-800/80'
                : 'bg-white/80 border-slate-200/80'
            }`}
          >
            <span
              className={`text-[11px] font-medium block mb-1 ${
                isDark ? 'text-gray-400' : 'text-slate-500'
              }`}
            >
              Total Proyectos
            </span>
            <div className="flex items-baseline gap-2">
              <span
                className={`text-2xl font-bold font-mono ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                {metrics.total}
              </span>
              <span className="text-xs text-gray-400">en cartera</span>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-2xl border ${
              isDark
                ? 'bg-cyan-950/20 border-cyan-800/30'
                : 'bg-cyan-50/50 border-cyan-200/60'
            }`}
          >
            <span className="text-[11px] font-medium block mb-1 text-cyan-600 dark:text-cyan-400">
              En Ejecución Activa
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-cyan-600 dark:text-cyan-400">
                {metrics.active}
              </span>
              <span className="text-xs text-cyan-500/80">en progreso/rev.</span>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-2xl border ${
              isDark
                ? 'bg-emerald-950/20 border-emerald-800/30'
                : 'bg-emerald-50/50 border-emerald-200/60'
            }`}
          >
            <span className="text-[11px] font-medium block mb-1 text-emerald-600 dark:text-emerald-400">
              Presupuesto Global
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                ${metrics.totalBudget.toLocaleString('en-US', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
              </span>
              <span className="text-xs text-emerald-500/80">USD</span>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-2xl border ${
              isDark
                ? 'bg-purple-950/20 border-purple-800/30'
                : 'bg-purple-50/50 border-purple-200/60'
            }`}
          >
            <span className="text-[11px] font-medium block mb-1 text-purple-600 dark:text-purple-400">
              Progreso Promedio
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400">
                {metrics.avgProgress}%
              </span>
              <span className="text-xs text-purple-500/80">
                {metrics.completed} finalizados
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div
          className={`p-4 rounded-2xl flex items-start gap-3 text-xs border animate-fade-in ${
            isDark
              ? 'bg-red-950/50 border-red-800/60 text-red-300'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold block mb-0.5">Atención</span>
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-xs font-bold px-1.5 opacity-70 hover:opacity-100"
          >
            ×
          </button>
        </div>
      )}

      {successMsg && (
        <div
          className={`p-4 rounded-2xl flex items-start gap-3 text-xs border animate-fade-in ${
            isDark
              ? 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold block mb-0.5">Operación Completada</span>
            <span>{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-xs font-bold px-1.5 opacity-70 hover:opacity-100"
          >
            ×
          </button>
        </div>
      )}

      {/* Toolbar: Search, Filters & View Mode */}
      <div
        className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
          isDark
            ? 'bg-gray-900/60 border-gray-800'
            : 'bg-white border-slate-200 shadow-xs'
        }`}
      >
        <div className="flex flex-col sm:flex-row items-center gap-2.5 flex-1">
          <div className="relative w-full sm:w-72">
            <label htmlFor={searchInputId} className="sr-only">
              Buscar proyectos
            </label>
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id={searchInputId}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por proyecto, cliente o tecnología..."
              className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                isDark
                  ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500 focus:ring-cyan-500/20'
                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20'
              }`}
            />
          </div>

          <div className="w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-medium border transition-all focus:outline-none focus:ring-2 ${
                isDark
                  ? 'bg-gray-950/80 border-gray-700 text-gray-300 focus:border-cyan-500 focus:ring-cyan-500/20'
                  : 'bg-slate-50 border-slate-300 text-slate-700 focus:border-cyan-500 focus:ring-cyan-500/20'
              }`}
            >
              <option value="all">Todos los Estados</option>
              <option value="planificacion">Planificación</option>
              <option value="en_progreso">En Progreso</option>
              <option value="revision">En Revisión</option>
              <option value="completado">Completados</option>
              <option value="pausado">Pausados</option>
            </select>
          </div>

          <div className="w-full sm:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-medium border transition-all focus:outline-none focus:ring-2 ${
                isDark
                  ? 'bg-gray-950/80 border-gray-700 text-gray-300 focus:border-cyan-500 focus:ring-cyan-500/20'
                  : 'bg-slate-50 border-slate-300 text-slate-700 focus:border-cyan-500 focus:ring-cyan-500/20'
              }`}
            >
              <option value="all">Todas las Categorías</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1 self-end md:self-auto p-1 rounded-xl bg-gray-100 dark:bg-gray-950 border border-slate-200 dark:border-gray-800">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            title="Tablero Kanban (Drag & Drop)"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
              viewMode === 'kanban'
                ? 'bg-white dark:bg-gray-800 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            title="Vista de Cuadrícula"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-gray-800 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tarjetas</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            title="Vista de Tabla"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
              viewMode === 'table'
                ? 'bg-white dark:bg-gray-800 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tabla</span>
          </button>
        </div>
      </div>

      {/* Projects Content */}
      {loading ? (
        <div className="py-20 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-500 mx-auto" />
          <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
            Cargando proyectos desde PostgreSQL...
          </p>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div
          className={`p-12 text-center rounded-3xl border ${
            isDark
              ? 'bg-gray-900/40 border-gray-800'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 flex items-center justify-center mx-auto text-indigo-500 mb-3">
            <FolderGit2 className="w-7 h-7" />
          </div>
          <h3
            className={`text-base font-bold ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            No se encontraron proyectos
          </h3>
          <p
            className={`text-xs max-w-md mx-auto mt-1 ${
              isDark ? 'text-gray-400' : 'text-slate-500'
            }`}
          >
            {searchTerm || statusFilter !== 'all' || categoryFilter !== 'all'
              ? 'Intenta restablecer los filtros para ver todos los proyectos registrados.'
              : 'Comienza creando el primer proyecto para llevar el control de entregables y presupuestos.'}
          </p>
          <button
            onClick={handleOpenCreate}
            className="mt-4 px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-500/20 inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Crear Primer Proyecto</span>
          </button>
        </div>
      ) : viewMode === 'kanban' ? (
        <ProjectKanbanBoard
          isDark={isDark}
          projects={filteredProjects}
          draggingProjectId={draggingProjectId}
          dragOverCol={dragOverCol}
          onSetDraggingProjectId={setDraggingProjectId}
          onSetDragOverCol={setDragOverCol}
          onMoveColumn={handleMoveColumn}
          onOpenDetail={handleOpenDetail}
          onOpenAiReport={setAiReportProject}
          onSharePortal={setSharePortalProject}
          onEdit={handleOpenEdit}
        />
      ) : viewMode === 'grid' ? (
        <ProjectGridView
          isDark={isDark}
          projects={filteredProjects}
          onQuickProgress={handleQuickProgress}
          onOpenDetail={handleOpenDetail}
          onOpenAiReport={setAiReportProject}
          onSharePortal={setSharePortalProject}
          onEdit={handleOpenEdit}
          onDelete={setDeletingProject}
        />
      ) : (
        <ProjectTableView
          isDark={isDark}
          projects={filteredProjects}
          onOpenDetail={handleOpenDetail}
          onOpenAiReport={setAiReportProject}
          onSharePortal={setSharePortalProject}
          onEdit={handleOpenEdit}
          onDelete={setDeletingProject}
        />
      )}

      {/* Modals */}
      <ProjectAiReportModal
        isDark={isDark}
        project={aiReportProject}
        onClose={() => setAiReportProject(null)}
        onCopySuccess={(msg) => toast.success(msg)}
      />

      <ProjectSharePortalModal
        isDark={isDark}
        project={sharePortalProject}
        isRegenerating={isRegeneratingToken}
        onClose={() => setSharePortalProject(null)}
        onRegenerateToken={handleRegenerateToken}
        onCopySuccess={(msg) => toast.success(msg)}
      />

      <ProjectFormModal
        isDark={isDark}
        isOpen={isFormOpen}
        editingProject={editingProject}
        isSubmitting={isSubmitting}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmitForm}
        onValidationError={(msg) => {
          setError(msg)
          toast.error(msg)
        }}
      />

      <ProjectDetailModal
        isDark={isDark}
        project={selectedDetailProject}
        activeTab={detailActiveTab}
        onTabChange={setDetailActiveTab}
        onClose={() => setSelectedDetailProject(null)}
        onOpenAiReport={setAiReportProject}
        onSharePortal={setSharePortalProject}
        onEdit={handleOpenEdit}
        onTotalCostChange={handleTotalCostChange}
      />

      <ProjectDeleteModal
        isDark={isDark}
        project={deletingProject}
        isSubmitting={isSubmitting}
        onClose={() => setDeletingProject(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  )
}
