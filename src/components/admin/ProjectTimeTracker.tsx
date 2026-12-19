import { useState, useEffect, useId, useMemo } from 'react'
import {
  Clock,
  Plus,
  Calendar,
  User,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Edit3,
  X,
  Search,
  RefreshCw,
  Download,
  Filter,
  Check,
  Building2,
  Code2,
  Loader2,
  Layers,
  Sparkles,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import projectService, { ProjectLog, TaskCategory, CreateProjectLogInput } from '../../services/projectService'
import { downloadCsv } from '../../utils/csvExport'

const CATEGORY_MAP: Record<TaskCategory, { label: string; color: string; bgDark: string; bgLight: string }> = {
  desarrollo: {
    label: 'Desarrollo Core',
    color: 'text-cyan-400',
    bgDark: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300',
    bgLight: 'bg-cyan-50 border-cyan-200 text-cyan-800',
  },
  diseno: {
    label: 'Diseño UI/UX',
    color: 'text-purple-400',
    bgDark: 'bg-purple-500/15 border-purple-500/30 text-purple-300',
    bgLight: 'bg-purple-50 border-purple-200 text-purple-800',
  },
  qa: {
    label: 'QA & Testing',
    color: 'text-amber-400',
    bgDark: 'bg-amber-500/15 border-amber-500/30 text-amber-300',
    bgLight: 'bg-amber-50 border-amber-200 text-amber-800',
  },
  devops: {
    label: 'Cloud & DevOps',
    color: 'text-blue-400',
    bgDark: 'bg-blue-500/15 border-blue-500/30 text-blue-300',
    bgLight: 'bg-blue-50 border-blue-200 text-blue-800',
  },
  arquitectura: {
    label: 'Arquitectura',
    color: 'text-emerald-400',
    bgDark: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
    bgLight: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  },
  reunion: {
    label: 'Reunión / Sync',
    color: 'text-pink-400',
    bgDark: 'bg-pink-500/15 border-pink-500/30 text-pink-300',
    bgLight: 'bg-pink-50 border-pink-200 text-pink-800',
  },
  soporte: {
    label: 'Soporte / Bugfix',
    color: 'text-orange-400',
    bgDark: 'bg-orange-500/15 border-orange-500/30 text-orange-300',
    bgLight: 'bg-orange-50 border-orange-200 text-orange-800',
  },
}

interface ProjectTimeTrackerProps {
  projectId: string
  projectTitle: string
  contractedBudget: number
  onTotalCostChange?: (totalCost: number) => void
  readOnly?: boolean
}

export default function ProjectTimeTracker({
  projectId,
  projectTitle,
  contractedBudget,
  onTotalCostChange,
  readOnly = false,
}: ProjectTimeTrackerProps) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [logs, setLogs] = useState<ProjectLog[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [filterDeveloper, setFilterDeveloper] = useState<string>('all')
  const [filterCategory, setFilterCategory] = useState<string>('all')

  // Form / Modal State
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingLog, setEditingLog] = useState<ProjectLog | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Form Inputs
  const [devName, setDevName] = useState('')
  const [devEmail, setDevEmail] = useState('')
  const [taskTitle, setTaskTitle] = useState('')
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('desarrollo')
  const [hoursSpent, setHoursSpent] = useState<string>('4.0')
  const [hourlyRate, setHourlyRate] = useState<string>('40.0')
  const [logDate, setLogDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [description, setDescription] = useState('')
  const [logStatus, setLogStatus] = useState<'completado' | 'en_progreso' | 'bloqueado'>('completado')

  const searchInputId = useId()

  const loadLogs = async (isManual = false) => {
    if (isManual) setRefreshing(true)
    else setLoading(true)
    setError(null)

    try {
      const data = await projectService.getProjectLogs(projectId)
      setLogs(data)
      const cost = data.reduce((acc, l) => acc + (Number(l.total_cost) || Number(l.hours_spent) * Number(l.hourly_rate) || 0), 0)
      if (onTotalCostChange) onTotalCostChange(cost)
    } catch (err: any) {
      setError(err?.message || 'Error al obtener registros de horas.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadLogs()
  }, [projectId])

  // Calculated Metrics
  const metrics = useMemo(() => {
    const totalHours = logs.reduce((acc, l) => acc + Number(l.hours_spent || 0), 0)
    const totalCost = logs.reduce((acc, l) => {
      const itemCost = Number(l.total_cost) || Number(l.hours_spent) * Number(l.hourly_rate) || 0
      return acc + itemCost
    }, 0)
    const avgRate = totalHours > 0 ? Math.round(totalCost / totalHours) : 0
    const budgetBurn = contractedBudget > 0 ? Math.round((totalCost / contractedBudget) * 100) : 0

    // Unique developers list
    const developers = Array.from(new Set(logs.map((l) => l.developer_name).filter(Boolean)))

    return { totalHours, totalCost, avgRate, budgetBurn, developers }
  }, [logs, contractedBudget])

  const handleOpenCreate = () => {
    setEditingLog(null)
    setDevName('')
    setDevEmail('')
    setTaskTitle('')
    setTaskCategory('desarrollo')
    setHoursSpent('4.0')
    setHourlyRate('40.0')
    setLogDate(new Date().toISOString().split('T')[0])
    setDescription('')
    setLogStatus('completado')
    setIsFormOpen(true)
  }

  const handleOpenEdit = (log: ProjectLog) => {
    setEditingLog(log)
    setDevName(log.developer_name)
    setDevEmail(log.developer_email || '')
    setTaskTitle(log.task_title)
    setTaskCategory(log.task_category)
    setHoursSpent(String(log.hours_spent))
    setHourlyRate(String(log.hourly_rate))
    setLogDate(log.log_date || new Date().toISOString().split('T')[0])
    setDescription(log.description || '')
    setLogStatus(log.status)
    setIsFormOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!devName.trim() || !taskTitle.trim()) {
      setError('El nombre del desarrollador y el título de la tarea son obligatorios.')
      return
    }

    const h = Number(hoursSpent) || 0
    if (h <= 0) {
      setError('La cantidad de horas debe ser mayor a cero.')
      return
    }

    setIsSubmitting(true)
    setError(null)

    const payload: CreateProjectLogInput = {
      project_id: projectId,
      developer_name: devName.trim(),
      developer_email: devEmail.trim() || undefined,
      task_title: taskTitle.trim(),
      task_category: taskCategory,
      hours_spent: h,
      hourly_rate: Number(hourlyRate) || 35,
      log_date: logDate,
      description: description.trim() || undefined,
      status: logStatus,
    }

    try {
      if (editingLog) {
        const res = await projectService.updateProjectLog(editingLog.id, projectId, payload)
        if (res.error) {
          setError(res.error)
        } else if (res.data) {
          setLogs(logs.map((l) => (l.id === editingLog.id ? res.data! : l)))
          setSuccessMsg('Registro de horas actualizado correctamente.')
          setIsFormOpen(false)
          setTimeout(() => setSuccessMsg(null), 3000)
        }
      } else {
        const res = await projectService.createProjectLog(payload)
        if (res.error) {
          setError(res.error)
        } else if (res.data) {
          setLogs([res.data, ...logs])
          setSuccessMsg('Horas registradas en PostgreSQL y costo acumulado actualizado.')
          setIsFormOpen(false)
          setTimeout(() => setSuccessMsg(null), 3000)
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Error al guardar el registro de tiempo.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    setConfirmDeleteId(null)
    setDeletingId(id)
    try {
      const res = await projectService.deleteProjectLog(id, projectId)
      if (res.success) {
        setLogs((prev) => prev.filter((l) => l.id !== id))
        setSuccessMsg('Registro eliminado y presupuesto recalculado.')
        setTimeout(() => setSuccessMsg(null), 3000)
      } else {
        setError(res.error || 'Error al eliminar el registro.')
      }
    } catch (err: any) {
      setError(err?.message || 'Error al eliminar.')
    } finally {
      setDeletingId(null)
    }
  }

  // Export CSV safely with formula neutralization and Blob download
  const handleExportCSV = () => {
    if (logs.length === 0) return
    const headers = ['Fecha', 'Desarrollador', 'Email', 'Tarea', 'Categoría', 'Horas', 'Tarifa USD/h', 'Costo Total USD', 'Estado', 'Descripción']
    const rows = logs.map((l) => [
      l.log_date,
      l.developer_name,
      l.developer_email || '',
      l.task_title,
      l.task_category,
      l.hours_spent,
      l.hourly_rate,
      l.total_cost || l.hours_spent * l.hourly_rate,
      l.status,
      l.description || '',
    ])

    const safeSlug = (projectTitle || 'proyecto').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'proyecto'
    downloadCsv(`time-tracking-${safeSlug}.csv`, headers, rows)
  }

  const filteredLogs = logs.filter((l) => {
    if (filterDeveloper !== 'all' && l.developer_name !== filterDeveloper) return false
    if (filterCategory !== 'all' && l.task_category !== filterCategory) return false
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim()
      const matchDev = l.developer_name.toLowerCase().includes(q)
      const matchTask = l.task_title.toLowerCase().includes(q)
      const matchDesc = l.description?.toLowerCase().includes(q)
      if (!matchDev && !matchTask && !matchDesc) return false
    }
    return true
  })

  // Estimated real-time cost calculation for form
  const formCalculatedCost = (Number(hoursSpent) || 0) * (Number(hourlyRate) || 0)

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className={`text-base sm:text-lg font-bold flex items-center gap-2 ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}>
            <Clock className="w-5 h-5 text-cyan-400" />
            <span>Control de Horas & Costo Hora/Hombre</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 font-mono border border-cyan-500/20">
              {logs.length} registros
            </span>
          </h3>
          <p className="text-xs text-gray-400 mt-1">
            Auditoría de dedicación por desarrollador, cálculo de costo real y consumo del presupuesto.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={logs.length === 0}
            className={`p-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-all ${
              isDark
                ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-300'
                : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
            }`}
            title="Exportar registros a archivo CSV"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={() => loadLogs(true)}
            disabled={refreshing || loading}
            className={`p-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-all ${
              isDark
                ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-300'
                : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
            }`}
            title="Recargar registros"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>

          {!readOnly && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-3.5 py-2 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md flex items-center gap-1.5 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Registrar Horas</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="p-1 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg(null)} className="p-1 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Financial & Time Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Hours */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] text-gray-400 font-medium">Horas Dedicadas</span>
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className={`text-2xl font-bold font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {metrics.totalHours.toFixed(1)}
            </span>
            <span className="text-xs text-gray-400">horas</span>
          </div>
        </div>

        {/* Total Cost Spent */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] text-gray-400 font-medium">Costo Total HH</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-emerald-400">
              ${metrics.totalCost.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
            </span>
            <span className="text-xs text-emerald-500/80">USD</span>
          </div>
        </div>

        {/* Average Hourly Rate */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] text-gray-400 font-medium">Tarifa Media HH</span>
            <TrendingUp className="w-4 h-4 text-purple-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-purple-400">
              ${metrics.avgRate}
            </span>
            <span className="text-xs text-purple-500/80">USD/h</span>
          </div>
        </div>

        {/* Budget Burn Percentage */}
        <div className={`p-4 rounded-2xl border transition-all ${
          isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] text-gray-400 font-medium">Consumo Presupuesto</span>
            {metrics.budgetBurn > 90 ? (
              <AlertTriangle className="w-4 h-4 text-red-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-cyan-400" />
            )}
          </div>
          <div className="flex items-baseline gap-1.5 mb-2">
            <span className={`text-2xl font-bold font-mono ${
              metrics.budgetBurn > 90
                ? 'text-red-400'
                : metrics.budgetBurn > 70
                ? 'text-amber-400'
                : 'text-cyan-400'
            }`}>
              {metrics.budgetBurn}%
            </span>
            <span className="text-xs text-gray-400">
              de ${Number(contractedBudget || 0).toLocaleString()} USD
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-gray-800 rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                metrics.budgetBurn > 90
                  ? 'bg-red-500'
                  : metrics.budgetBurn > 70
                  ? 'bg-amber-500'
                  : 'bg-cyan-500'
              }`}
              style={{ width: `${Math.min(100, metrics.budgetBurn)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            id={searchInputId}
            type="text"
            placeholder="Buscar por desarrollador, tarea o notas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs border transition-colors ${
              isDark
                ? 'bg-gray-900 border-gray-800 text-white placeholder-gray-500 focus:border-cyan-500'
                : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-cyan-500'
            } outline-hidden`}
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Developer Filter */}
          {metrics.developers.length > 0 && (
            <select
              value={filterDeveloper}
              onChange={(e) => setFilterDeveloper(e.target.value)}
              className={`px-3 py-2 rounded-xl text-xs border ${
                isDark ? 'bg-gray-900 border-gray-800 text-gray-300' : 'bg-white border-slate-200 text-slate-700'
              } outline-hidden`}
            >
              <option value="all">Todos los Desarrolladores</option>
              {metrics.developers.map((dev) => (
                <option key={dev} value={dev}>
                  {dev}
                </option>
              ))}
            </select>
          )}

          {/* Category Filter */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className={`px-3 py-2 rounded-xl text-xs border ${
              isDark ? 'bg-gray-900 border-gray-800 text-gray-300' : 'bg-white border-slate-200 text-slate-700'
            } outline-hidden`}
          >
            <option value="all">Todas las Categorías</option>
            {Object.entries(CATEGORY_MAP).map(([key, config]) => (
              <option key={key} value={key}>
                {config.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Logs Table / List */}
      {loading ? (
        <div className="py-12 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-cyan-400" />
          <p className="text-xs text-gray-400">Cargando bitácora de horas...</p>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className={`p-8 rounded-3xl border text-center ${
          isDark ? 'bg-gray-950/40 border-gray-800 text-gray-400' : 'bg-slate-50 border-slate-200 text-slate-600'
        }`}>
          <Clock className="w-10 h-10 mx-auto text-gray-500 mb-2 opacity-50" />
          <p className="text-xs font-medium">No hay registros de horas coincidentes.</p>
        </div>
      ) : (
        <div className={`rounded-2xl border overflow-hidden ${
          isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={`border-b ${isDark ? 'bg-gray-950/80 border-gray-800 text-gray-400' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                <tr>
                  <th className="py-3 px-4 font-semibold">Fecha</th>
                  <th className="py-3 px-4 font-semibold">Desarrollador</th>
                  <th className="py-3 px-4 font-semibold">Tarea / Entregable</th>
                  <th className="py-3 px-4 font-semibold">Categoría</th>
                  <th className="py-3 px-4 font-semibold text-right">Dedicación</th>
                  <th className="py-3 px-4 font-semibold text-right">Tarifa</th>
                  <th className="py-3 px-4 font-semibold text-right">Costo Total</th>
                  {!readOnly && <th className="py-3 px-4 font-semibold text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800/80">
                {filteredLogs.map((log) => {
                  const cat = CATEGORY_MAP[log.task_category] || CATEGORY_MAP.desarrollo
                  const cost = Number(log.total_cost) || Number(log.hours_spent) * Number(log.hourly_rate)

                  return (
                    <tr
                      key={log.id}
                      className={`transition-colors ${
                        isDark ? 'hover:bg-gray-800/40' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono whitespace-nowrap text-gray-400">
                        {log.log_date}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-medium">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-cyan-400" />
                          <span className={isDark ? 'text-white' : 'text-slate-900'}>
                            {log.developer_name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`font-semibold block ${isDark ? 'text-gray-200' : 'text-slate-800'}`}>
                          {log.task_title}
                        </span>
                        {log.description && (
                          <span className="text-[11px] text-gray-400 block line-clamp-1 mt-0.5">
                            {log.description}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          isDark ? cat.bgDark : cat.bgLight
                        }`}>
                          {cat.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-right whitespace-nowrap text-cyan-400">
                        {log.hours_spent} h
                      </td>
                      <td className="py-3 px-4 font-mono text-right whitespace-nowrap text-gray-400">
                        ${log.hourly_rate}/h
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-right whitespace-nowrap text-emerald-400">
                        ${cost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      {!readOnly && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(log)}
                              className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800"
                              title="Editar registro"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === log.id ? (
                              <div className="flex items-center gap-1 p-1 rounded-lg bg-red-500/10 border border-red-500/30">
                                <button
                                  type="button"
                                  disabled={deletingId === log.id}
                                  onClick={() => handleDelete(log.id)}
                                  className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-[10px] font-bold"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-0.5 text-[10px] text-gray-400 hover:text-white"
                                  title="Cancelar"
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={deletingId === log.id}
                                onClick={() => setConfirmDeleteId(log.id)}
                                className="p-1 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10"
                                title="Eliminar registro"
                              >
                                {deletingId === log.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* MODAL: REGISTRAR / EDITAR HORAS                            */}
      {/* ========================================================== */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFormOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingLog ? 'Editar Registro de Horas' : 'Registrar Horas de Trabajo'}
            className={`max-w-lg w-full rounded-3xl border shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 p-4 sm:p-6 pb-4 border-b border-gray-200 dark:border-gray-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold truncate">
                    {editingLog ? 'Editar Registro de Horas' : 'Registrar Horas de Trabajo'}
                  </h3>
                  <p className="text-xs text-gray-400 truncate">Proyecto: {projectTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Cerrar modal"
                className="p-1.5 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Developer Name */}
                <div>
                  <label className="block text-xs font-semibold mb-1 text-gray-300">
                    Desarrollador / Especialista *
                  </label>
                  <input
                    type="text"
                    required
                    value={devName}
                    onChange={(e) => setDevName(e.target.value)}
                    placeholder="Ej. Santiago Fernández"
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                      isDark ? 'bg-gray-950 border-gray-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                    } outline-hidden`}
                  />
                </div>

                {/* Developer Email */}
                <div>
                  <label className="block text-xs font-semibold mb-1 text-gray-300">
                    Correo Electrónico (opcional)
                  </label>
                  <input
                    type="email"
                    value={devEmail}
                    onChange={(e) => setDevEmail(e.target.value)}
                    placeholder="desarrollo@foschidesk.io"
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                      isDark ? 'bg-gray-950 border-gray-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                    } outline-hidden`}
                  />
                </div>
              </div>

              {/* Task Title */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-gray-300">
                  Tarea / Componente Implementado *
                </label>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Ej. Configuración de pipeline CI/CD en GitHub Actions"
                  className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                    isDark ? 'bg-gray-950 border-gray-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                  } outline-hidden`}
                />
              </div>

              {/* Category & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-gray-300">
                    Categoría de Tarea
                  </label>
                  <select
                    value={taskCategory}
                    onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                      isDark ? 'bg-gray-950 border-gray-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                    } outline-hidden`}
                  >
                    {Object.entries(CATEGORY_MAP).map(([key, config]) => (
                      <option key={key} value={key}>
                        {config.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 text-gray-300">
                    Fecha de Ejecución
                  </label>
                  <input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                      isDark ? 'bg-gray-950 border-gray-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                    } outline-hidden`}
                  />
                </div>
              </div>

              {/* Hours & Rate */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-gray-300">
                    Horas Dedicadas *
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="100"
                    required
                    value={hoursSpent}
                    onChange={(e) => setHoursSpent(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                      isDark ? 'bg-gray-950 border-gray-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                    } outline-hidden`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 text-gray-300">
                    Tarifa USD / Hora
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                      isDark ? 'bg-gray-950 border-gray-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                    } outline-hidden`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1 text-gray-300">
                    Costo Total HH
                  </label>
                  <div className={`px-3.5 py-2 rounded-xl text-xs border font-mono font-bold text-emerald-400 flex items-center justify-between ${
                    isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <span>${formCalculatedCost.toFixed(2)}</span>
                    <span className="text-[10px] text-gray-500 font-normal">USD</span>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-gray-300">
                  Notas de Avance / Entregables asociados
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detalla qué pull requests, pruebas o artefactos se produjeron durante estas horas..."
                  className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                    isDark ? 'bg-gray-950 border-gray-800 text-white placeholder-gray-500' : 'bg-white border-slate-300 text-slate-900'
                  } outline-hidden resize-none`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                    isDark ? 'text-gray-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando en PostgreSQL...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{editingLog ? 'Actualizar Registro' : 'Guardar Horas'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
