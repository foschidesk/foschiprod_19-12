import { useState, useEffect, useMemo, useId, useRef, type ReactNode, type RefObject } from 'react'
import {
  Users,
  Search,
  Filter,
  RefreshCw,
  Plus,
  Trash2,
  Edit2,
  Eye,
  Phone,
  Mail,
  MessageCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  AlertCircle,
  X,
  Check,
  Send,
  Loader2,
  ArrowUpDown,
  Building,
  Sparkles,
  ExternalLink,
  Save,
  ChevronLeft,
  ChevronRight,
  FolderGit2,
} from 'lucide-react'
import { contactService, ContactMessage, LeadsCounts } from '../../services/backend'
import projectService from '../../services/projectService'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'
import { useAccessibleModal } from '../../hooks/useAccessibleModal'
import { formatPhoneNumber } from '../../utils/phoneFormatter'
import { APP_EVENTS } from '../../utils/appEvents'
import { downloadCsv } from '../../utils/csvExport'

interface LeadsManagerProps {
  onTotalCountChange?: (count: number, newCount: number) => void
  onOpenProjects?: () => void
}

type StatusType = 'new' | 'contacted' | 'in_progress' | 'converted' | 'archived'

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; border: string; dot: string }> = {
  new: {
    label: 'Nuevo',
    bg: 'bg-emerald-500/10',
    text: 'text-emerald-500 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  contacted: {
    label: 'Contactado',
    bg: 'bg-blue-500/10',
    text: 'text-blue-500 dark:text-blue-400',
    border: 'border-blue-500/30',
    dot: 'bg-blue-500',
  },
  in_progress: {
    label: 'En Progreso',
    bg: 'bg-amber-500/10',
    text: 'text-amber-500 dark:text-amber-400',
    border: 'border-amber-500/30',
    dot: 'bg-amber-500',
  },
  converted: {
    label: 'Convertido',
    bg: 'bg-purple-500/10',
    text: 'text-purple-500 dark:text-purple-400',
    border: 'border-purple-500/30',
    dot: 'bg-purple-500',
  },
  archived: {
    label: 'Archivado',
    bg: 'bg-gray-500/10',
    text: 'text-gray-500 dark:text-gray-400',
    border: 'border-gray-500/30',
    dot: 'bg-gray-400',
  },
}

const SERVICE_LABELS: Record<string, string> = {
  ventas: 'App de Ventas',
  logistica: 'Solución Logística',
  web: 'Página Web',
  ia: 'Agente IA / Chatbot',
  automatizacion: 'Automatización',
  consultoria: 'Consultoría / Formación',
  otro: 'Otro requerimiento',
}

export default function LeadsManager({ onTotalCountChange, onOpenProjects }: LeadsManagerProps) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [leads, setLeads] = useState<ContactMessage[]>([])
  const [totalFiltered, setTotalFiltered] = useState(0)
  const [serverCounts, setServerCounts] = useState<LeadsCounts>({
    total: 0,
    new: 0,
    contacted: 0,
    in_progress: 0,
    converted: 0,
    archived: 0,
    responded: 0,
  })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | StatusType>('all')
  const [serviceFilter, setServiceFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Modals state
  const [viewLead, setViewLead] = useState<ContactMessage | null>(null)
  const [editLead, setEditLead] = useState<ContactMessage | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [deleteConfirmLead, setDeleteConfirmLead] = useState<ContactMessage | null>(null)

  // Form states for Create / Edit
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    phone: '',
    service: 'ia',
    message: '',
    status: 'new' as StatusType,
    responded: false,
    notes: '',
  })
  const [formSubmitting, setFormSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  // Notes editing inside detail modal
  const [detailNotes, setDetailNotes] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [notesSuccess, setNotesSuccess] = useState(false)

  // 1-click lead-to-project conversion
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null)
  const [convertedProjectNotice, setConvertedProjectNotice] = useState<{
    leadName: string
    projectTitle: string
    alreadyExisted?: boolean
  } | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchQuery])

  // Fetch leads server-side
  const fetchLeads = async (isManual = false) => {
    if (isManual) setRefreshing(true)
    else setLoading(true)

    try {
      const res = await contactService.getPaginatedMessages({
        status: statusFilter,
        service: serviceFilter,
        search: debouncedSearch,
        page: currentPage,
        pageSize,
      })
      setLeads(res.items)
      setTotalFiltered(res.totalFiltered)
      setServerCounts(res.counts)

      if (onTotalCountChange) {
        onTotalCountChange(res.counts.total, res.counts.new)
      }
    } catch (err) {
      console.error('Error fetching leads:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchLeads()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, serviceFilter, debouncedSearch, currentPage, pageSize])

  useEffect(() => {
    const handleUpdate = () => fetchLeads(true)
    window.addEventListener(APP_EVENTS.LEAD_CREATED, handleUpdate)
    window.addEventListener(APP_EVENTS.LEAD_UPDATED, handleUpdate)
    window.addEventListener(APP_EVENTS.LEAD_DELETED, handleUpdate)

    return () => {
      window.removeEventListener(APP_EVENTS.LEAD_CREATED, handleUpdate)
      window.removeEventListener(APP_EVENTS.LEAD_UPDATED, handleUpdate)
      window.removeEventListener(APP_EVENTS.LEAD_DELETED, handleUpdate)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, serviceFilter, debouncedSearch, currentPage, pageSize])

  // Sync detail notes when viewLead changes
  useEffect(() => {
    if (viewLead) {
      setDetailNotes(viewLead.notes || '')
      setNotesSuccess(false)
    }
  }, [viewLead])

  useEffect(() => {
    setCurrentPage(1)
  }, [debouncedSearch, statusFilter, serviceFilter, pageSize])

  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedLeads = leads

  // Metrics globales desde PostgreSQL
  const stats = useMemo(() => {
    const total = serverCounts.total
    const nuevos = serverCounts.new
    const enProceso = serverCounts.contacted + serverCounts.in_progress
    const convertidos = serverCounts.converted
    const respondidos = serverCounts.responded
    const responseRate = total > 0 ? Math.round((respondidos / total) * 100) : 0
    return { total, nuevos, enProceso, convertidos, respondidos, responseRate }
  }, [serverCounts])

  // Handlers for Quick Actions
  const toast = useToast()
  const viewLeadModalRef = useRef<HTMLDivElement>(null)
  const editFormModalRef = useRef<HTMLDivElement>(null)
  const deleteModalRef = useRef<HTMLDivElement>(null)

  useAccessibleModal(isCreateOpen || Boolean(editLead), editFormModalRef, () => {
    setIsCreateOpen(false)
    setEditLead(null)
  })
  useAccessibleModal(Boolean(deleteConfirmLead), deleteModalRef, () => setDeleteConfirmLead(null))

  const handleQuickStatusChange = async (lead: ContactMessage, newStatus: string) => {
    const prevStatus = lead.status
    setActionError(null)
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, status: newStatus } : l)))
    const res = await contactService.updateStatus(lead.id, newStatus)
    if (!res.success) {
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, status: prevStatus } : l)))
      const msg = res.error || 'No se pudo actualizar el estado del lead.'
      setActionError(msg)
      toast.error(msg)
    } else {
      toast.success(`Estado de ${lead.name} actualizado.`)
    }
  }

  const handleToggleResponded = async (lead: ContactMessage) => {
    const prevVal = lead.responded
    const newVal = !lead.responded
    setActionError(null)
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, responded: newVal } : l)))
    const res = await contactService.markAsResponded(lead.id, newVal)
    if (!res.success) {
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, responded: prevVal } : l)))
      const msg = res.error || 'No se pudo actualizar el estado de respuesta.'
      setActionError(msg)
      toast.error(msg)
    } else {
      toast.success(newVal ? 'Lead marcado como respondido.' : 'Lead marcado como pendiente.')
    }
  }

  const handleConvertToProject = async (lead: ContactMessage) => {
    if (convertingLeadId) return
    setActionError(null)
    setConvertingLeadId(lead.id)
    try {
      const res = await projectService.convertLeadToProject(lead)
      if (res.error || !res.data) {
        const msg = res.error || 'No se pudo convertir el lead en proyecto.'
        setActionError(msg)
        toast.error(msg)
        return
      }

      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, status: 'converted', responded: true } : l))
      )
      setViewLead((prev) =>
        prev && prev.id === lead.id ? { ...prev, status: 'converted', responded: true } : prev
      )
      setConvertedProjectNotice({
        leadName: lead.name,
        projectTitle: res.data.title,
        alreadyExisted: res.alreadyExisted,
      })

      if (res.alreadyExisted) {
        toast.info(`Este lead ya estaba vinculado al proyecto "${res.data.title}".`)
      } else {
        toast.success(`Proyecto "${res.data.title}" creado desde ${lead.name}.`)
      }
      fetchLeads(true)
    } finally {
      setConvertingLeadId(null)
    }
  }

  // Open Create Modal
  const handleOpenCreate = () => {
    setFormState({
      name: '',
      email: '',
      phone: '',
      service: 'ia',
      message: '',
      status: 'new',
      responded: false,
      notes: '',
    })
    setFormError(null)
    setIsCreateOpen(true)
  }

  // Open Edit Modal
  const handleOpenEdit = (lead: ContactMessage) => {
    setFormState({
      name: lead.name,
      email: lead.email,
      phone: lead.phone || '',
      service: lead.service || 'otro',
      message: lead.message || '',
      status: (lead.status as StatusType) || 'new',
      responded: !!lead.responded,
      notes: lead.notes || '',
    })
    setFormError(null)
    setEditLead(lead)
  }

  // Submit Create
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formState.name.trim() || !formState.email.trim()) {
      setFormError('El nombre y correo electrónico son requeridos.')
      return
    }

    setFormSubmitting(true)
    setFormError(null)

    try {
      const res = await contactService.createLead(formState)
      if (res.success) {
        setIsCreateOpen(false)
        toast.success(`Cliente "${formState.name.trim()}" creado en PostgreSQL.`)
        fetchLeads(true)
      } else {
        const msg = res.error || 'Error al guardar el nuevo cliente.'
        setFormError(msg)
        toast.error(msg)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar.'
      setFormError(msg)
      toast.error(msg)
    } finally {
      setFormSubmitting(false)
    }
  }

  // Submit Edit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editLead) return

    setFormSubmitting(true)
    setFormError(null)

    try {
      const res = await contactService.updateLead(editLead.id, {
        name: formState.name.trim(),
        email: formState.email.trim(),
        phone: formState.phone.trim() || null,
        service: formState.service,
        message: formState.message.trim(),
        status: formState.status,
        responded: formState.responded,
        notes: formState.notes.trim() || null,
      })

      if (res.success) {
        setEditLead(null)
        toast.success(`Datos de "${formState.name.trim()}" actualizados.`)
        fetchLeads(true)
      } else {
        const msg = res.error || 'Error al actualizar el cliente.'
        setFormError(msg)
        toast.error(msg)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al actualizar.'
      setFormError(msg)
      toast.error(msg)
    } finally {
      setFormSubmitting(false)
    }
  }

  // Delete Lead
  const handleDeleteConfirm = async () => {
    if (!deleteConfirmLead) return
    const targetLead = deleteConfirmLead
    setActionError(null)
    setDeleteConfirmLead(null)
    const res = await contactService.deleteLead(targetLead.id)
    if (res.success) {
      setLeads((prev) => prev.filter((l) => l.id !== targetLead.id))
      if (viewLead?.id === targetLead.id) setViewLead(null)
      toast.success(`Lead ${targetLead.name} eliminado.`)
    } else {
      const msg = res.error || 'No se pudo eliminar el lead en la base de datos.'
      setActionError(msg)
      toast.error(msg)
    }
  }

  // Save Notes from Detail View
  const handleSaveDetailNotes = async () => {
    if (!viewLead) return
    setSavingNotes(true)
    setActionError(null)
    try {
      const cleanNotes = detailNotes.trim() || null
      const res = await contactService.updateLead(viewLead.id, { notes: cleanNotes })
      if (!res.success) {
        const msg = res.error || 'No se pudieron guardar las notas.'
        setActionError(msg)
        toast.error(msg)
        return
      }
      setViewLead((prev) => (prev ? { ...prev, notes: cleanNotes } : null))
      setLeads((prev) => prev.map((l) => (l.id === viewLead.id ? { ...l, notes: cleanNotes } : l)))
      setNotesSuccess(true)
      toast.success('Notas internas guardadas.')
      setTimeout(() => setNotesSuccess(false), 2500)
    } catch {
      const msg = 'Error de conexión al guardar notas.'
      setActionError(msg)
      toast.error(msg)
    } finally {
      setSavingNotes(false)
    }
  }

  // Export CSV (descarga todos los leads que coincidan con el filtro actual)
  const handleExportCSV = async () => {
    if (stats.total === 0) return
    const exportList = await contactService.getMessages({
      status: statusFilter,
      service: serviceFilter,
      search: debouncedSearch,
    })
    if (exportList.length === 0) return
    const headers = ['ID', 'Nombre', 'Email', 'Teléfono', 'Servicio', 'Estado', 'Respondido', 'Fecha', 'Mensaje', 'Notas']
    const rows = exportList.map((l) => [
      l.id,
      l.name,
      l.email,
      l.phone || '',
      SERVICE_LABELS[l.service] || l.service,
      STATUS_CONFIG[l.status]?.label || l.status,
      l.responded ? 'Sí' : 'No',
      new Date(l.created_at).toLocaleString('es-ES'),
      l.message || '',
      l.notes || '',
    ])

    downloadCsv(`leads_foschidesk_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows)
    toast.success(`CSV exportado (${exportList.length} registros).`)
  }

  // Generate clean WhatsApp link
  const getWhatsAppLink = (phone?: string | null, name?: string) => {
    if (!phone) return null
    const cleanDigits = phone.replace(/[^\d]/g, '')
    if (cleanDigits.length < 8) return null
    const greeting = encodeURIComponent(`Hola ${name || ''}, me pongo en contacto desde FoschiDesk_ respecto a tu consulta en nuestro sitio web.`)
    return `https://wa.me/${cleanDigits}?text=${greeting}`
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Main Actions */}
      <div className={`p-6 rounded-3xl border transition-all ${
        isDark ? 'bg-gray-900/80 border-gray-800' : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-500">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h1 className={`text-xl sm:text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Gestión de Clientes y Leads
                </h1>
                <p className={`text-xs sm:text-sm ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                  Mensajes recibidos del formulario público y prospectos registrados en PostgreSQL ({stats.total} total)
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => fetchLeads(true)}
              disabled={refreshing}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 ${
                isDark
                  ? 'bg-gray-800/80 hover:bg-gray-700 border-gray-700 text-gray-200'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
              }`}
              title="Refrescar datos desde la base de datos"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-cyan-500' : ''}`} />
              <span>{refreshing ? 'Actualizando...' : 'Refrescar'}</span>
            </button>

            <button
              onClick={handleExportCSV}
              disabled={stats.total === 0}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 disabled:opacity-50 ${
                isDark
                  ? 'bg-gray-800/80 hover:bg-gray-700 border-gray-700 text-gray-200'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
              }`}
              title="Exportar base a formato CSV para Excel o CRM"
            >
              <Download className="w-3.5 h-3.5 text-cyan-500" />
              <span>Exportar CSV</span>
            </button>

            <button
              onClick={handleOpenCreate}
              className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-500/20 transition-all flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Cliente / Lead</span>
            </button>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-dashed border-gray-700/50 dark:border-gray-800">
          <div className={`p-4 rounded-2xl border ${
            isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Total Leads</span>
            <div className={`text-2xl font-bold font-mono mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {stats.total}
            </div>
          </div>

          <div className={`p-4 rounded-2xl border ${
            isDark ? 'bg-emerald-950/20 border-emerald-500/20' : 'bg-emerald-50/70 border-emerald-200'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Nuevos Sin Atender</span>
              {stats.nuevos > 0 && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              )}
            </div>
            <div className="text-2xl font-bold font-mono mt-1 text-emerald-600 dark:text-emerald-400">
              {stats.nuevos}
            </div>
          </div>

          <div className={`p-4 rounded-2xl border ${
            isDark ? 'bg-blue-950/20 border-blue-500/20' : 'bg-blue-50/70 border-blue-200'
          }`}>
            <span className="text-xs font-medium text-blue-600 dark:text-blue-400">En Gestión</span>
            <div className="text-2xl font-bold font-mono mt-1 text-blue-600 dark:text-blue-400">
              {stats.enProceso}
            </div>
          </div>

          <div className={`p-4 rounded-2xl border ${
            isDark ? 'bg-purple-950/20 border-purple-500/20' : 'bg-purple-50/70 border-purple-200'
          }`}>
            <span className="text-xs font-medium text-purple-600 dark:text-purple-400">Convertidos / Éxito</span>
            <div className="text-2xl font-bold font-mono mt-1 text-purple-600 dark:text-purple-400">
              {stats.convertidos}
            </div>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="px-2 py-0.5 rounded hover:bg-red-500/20 font-semibold"
          >
            ✕
          </button>
        </div>
      )}

      {convertedProjectNotice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
            isDark
              ? 'bg-indigo-950/30 border-indigo-500/30 text-indigo-200'
              : 'bg-indigo-50 border-indigo-200 text-indigo-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-indigo-500 shrink-0" />
            <span>
              {convertedProjectNotice.alreadyExisted
                ? `El lead "${convertedProjectNotice.leadName}" ya tenía un proyecto vinculado: `
                : `Proyecto creado desde "${convertedProjectNotice.leadName}": `}
              <strong>{convertedProjectNotice.projectTitle}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            {onOpenProjects && (
              <button
                type="button"
                onClick={() => {
                  setConvertedProjectNotice(null)
                  onOpenProjects()
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-colors"
              >
                Abrir Proyectos
              </button>
            )}
            <button
              type="button"
              onClick={() => setConvertedProjectNotice(null)}
              className="px-2 py-1 rounded hover:bg-indigo-500/20 font-semibold"
              aria-label="Cerrar aviso"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
        isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
      }`}>
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por cliente, email, teléfono, requerimiento o nota..."
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-colors ${
              isDark
                ? 'bg-gray-800/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500'
                : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white'
            }`}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Status Filter Pill Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(['all', 'new', 'contacted', 'in_progress', 'converted', 'archived'] as const).map((st) => {
            const isActive = statusFilter === st
            const label = st === 'all' ? 'Todos' : STATUS_CONFIG[st]?.label || st
            const count = st === 'all' ? serverCounts.total : serverCounts[st]
            return (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  isActive
                    ? 'bg-cyan-500 text-white shadow-xs font-semibold'
                    : isDark
                      ? 'bg-gray-800 hover:bg-gray-700 text-gray-300'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>{label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  isActive ? 'bg-cyan-600 text-white' : isDark ? 'bg-gray-700 text-gray-400' : 'bg-slate-200 text-slate-600'
                }`}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Service Dropdown */}
        <div className="shrink-0">
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className={`px-3 py-2 rounded-xl border text-xs font-medium outline-none transition-colors ${
              isDark
                ? 'bg-gray-800 border-gray-700 text-gray-200 focus:border-cyan-500'
                : 'bg-slate-100 border-slate-200 text-slate-700 focus:border-cyan-500'
            }`}
          >
            <option value="all">Todos los servicios</option>
            <option value="ia">Agente IA / Chatbot</option>
            <option value="ventas">App de Ventas</option>
            <option value="logistica">Logística</option>
            <option value="web">Página Web</option>
            <option value="automatizacion">Automatización</option>
            <option value="consultoria">Consultoría</option>
            <option value="otro">Otro</option>
          </select>
        </div>
      </div>

      {/* Main Table / Data Grid */}
      <div className={`rounded-2xl border overflow-hidden transition-all ${
        isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
      }`}>
        {loading ? (
          <div className="p-12 text-center flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 text-cyan-500 animate-spin mb-3" />
            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Cargando mensajes y leads de PostgreSQL...
            </p>
          </div>
        ) : paginatedLeads.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-500 mb-4">
              <Users className="w-8 h-8" />
            </div>
            <h3 className={`text-lg font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {stats.total === 0 ? 'No hay mensajes ni leads registrados aún' : 'No se encontraron resultados'}
            </h3>
            <p className={`text-xs sm:text-sm max-w-md mx-auto mb-6 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              {stats.total === 0
                ? 'Cuando los usuarios completen el formulario de contacto en la web o registres un prospecto manualmente, aparecerán aquí.'
                : 'Intentá ajustar el término de búsqueda o quitar los filtros aplicados.'}
            </p>
            {stats.total === 0 ? (
              <button
                onClick={handleOpenCreate}
                className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-500/20 transition-all inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar Primer Cliente</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  setSearchQuery('')
                  setStatusFilter('all')
                  setServiceFilter('all')
                }}
                className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                  isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Limpiar Filtros
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className={`border-b text-[11px] uppercase tracking-wider font-semibold ${
                isDark ? 'border-gray-800 bg-gray-950/60 text-gray-400' : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}>
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Cliente</th>
                  <th className="py-3.5 px-4 font-semibold">Teléfono / WhatsApp</th>
                  <th className="py-3.5 px-4 font-semibold">Servicio Solicitado</th>
                  <th className="py-3.5 px-4 font-semibold">Estado Lead</th>
                  <th className="py-3.5 px-4 font-semibold">Respondido</th>
                  <th className="py-3.5 px-4 font-semibold">Mensaje & Notas</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-gray-800/80' : 'divide-slate-100'}`}>
                {paginatedLeads.map((lead) => {
                  const statusInfo = STATUS_CONFIG[lead.status] || STATUS_CONFIG.new
                  const waUrl = getWhatsAppLink(lead.phone, lead.name)
                  const formattedDate = new Date(lead.created_at).toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })

                  return (
                    <tr
                      key={lead.id}
                      className={`transition-colors group ${
                        isDark ? 'hover:bg-gray-800/40' : 'hover:bg-slate-50'
                      }`}
                    >
                      {/* Cliente info */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 flex items-center justify-center text-xs font-bold text-cyan-400 shrink-0 uppercase">
                            {lead.name.slice(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <div className={`font-semibold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                              {lead.name}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-gray-400 truncate">
                              <Mail className="w-3 h-3 shrink-0" />
                              <a
                                href={`mailto:${lead.email}`}
                                className="hover:text-cyan-400 hover:underline truncate"
                              >
                                {lead.email}
                              </a>
                            </div>
                            <div className="text-[10px] text-gray-500 mt-0.5 flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              <span>{formattedDate}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Phone / WhatsApp */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {lead.phone ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-slate-700 dark:text-gray-300">
                              {lead.phone}
                            </span>
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 border border-emerald-500/20 transition-colors"
                                title="Abrir chat directo en WhatsApp"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <a
                              href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}
                              className="p-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 border border-blue-500/20 transition-colors"
                              title="Llamar al cliente"
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        ) : (
                          <span className="text-gray-400 dark:text-gray-600 text-xs italic">
                            No indicado
                          </span>
                        )}
                      </td>

                      {/* Servicio */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${
                          isDark
                            ? 'bg-gray-800/80 border-gray-700 text-cyan-300'
                            : 'bg-cyan-50 border-cyan-200 text-cyan-800 font-semibold'
                        }`}>
                          {SERVICE_LABELS[lead.service] || lead.service}
                        </span>
                      </td>

                      {/* Status Dropdown */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          value={lead.status}
                          onChange={(e) => handleQuickStatusChange(lead, e.target.value)}
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border outline-none cursor-pointer transition-colors ${statusInfo.bg} ${statusInfo.text} ${statusInfo.border}`}
                        >
                          <option value="new" className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}>
                            ● Nuevo
                          </option>
                          <option value="contacted" className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}>
                            ● Contactado
                          </option>
                          <option value="in_progress" className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}>
                            ● En Progreso
                          </option>
                          <option value="converted" className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}>
                            ● Convertido
                          </option>
                          <option value="archived" className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}>
                            ● Archivado
                          </option>
                        </select>
                      </td>

                      {/* Responded Toggle */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          onClick={() => handleToggleResponded(lead)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                            lead.responded
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                              : isDark
                                ? 'bg-gray-800/80 border-gray-700 text-gray-400 hover:text-white'
                                : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                          }`}
                          title="Alternar estado de respondido"
                        >
                          <CheckCircle2 className={`w-3.5 h-3.5 ${lead.responded ? 'text-emerald-500' : 'text-gray-400'}`} />
                          <span>{lead.responded ? 'Respondido' : 'Pendiente'}</span>
                        </button>
                      </td>

                      {/* Mensaje & Notas preview */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div
                          onClick={() => setViewLead(lead)}
                          className="cursor-pointer group-hover:text-cyan-400 transition-colors"
                          title="Clic para ver detalle completo"
                        >
                          <p className={`line-clamp-1 text-xs ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                            {lead.message}
                          </p>
                          {lead.notes && (
                            <span className="inline-block mt-0.5 text-[10px] font-mono text-cyan-500 truncate max-w-full">
                              📝 Nota: {lead.notes}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Acciones */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() =>
                              lead.status === 'converted' && onOpenProjects
                                ? onOpenProjects()
                                : handleConvertToProject(lead)
                            }
                            disabled={convertingLeadId === lead.id}
                            className={`p-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                              lead.status === 'converted'
                                ? isDark
                                  ? 'text-purple-400 hover:bg-purple-950/40'
                                  : 'text-purple-600 hover:bg-purple-50'
                                : isDark
                                  ? 'text-gray-400 hover:text-indigo-400 hover:bg-indigo-950/40'
                                  : 'text-slate-500 hover:text-indigo-600 hover:bg-indigo-50'
                            }`}
                            title={
                              lead.status === 'converted'
                                ? 'Ya convertido — Abrir Proyectos'
                                : 'Convertir en proyecto (1 clic)'
                            }
                          >
                            {convertingLeadId === lead.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <FolderGit2 className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            onClick={() => setViewLead(lead)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isDark
                                ? 'text-gray-400 hover:text-cyan-400 hover:bg-gray-800'
                                : 'text-slate-500 hover:text-cyan-600 hover:bg-slate-100'
                            }`}
                            title="Ver detalles completos"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => handleOpenEdit(lead)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isDark
                                ? 'text-gray-400 hover:text-blue-400 hover:bg-gray-800'
                                : 'text-slate-500 hover:text-blue-600 hover:bg-slate-100'
                            }`}
                            title="Editar lead"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => setDeleteConfirmLead(lead)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isDark
                                ? 'text-gray-400 hover:text-red-400 hover:bg-red-950/30'
                                : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                            }`}
                            title="Eliminar lead de la base"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer info & Pagination */}
        <div className={`p-4 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
          isDark ? 'border-gray-800 bg-gray-950/40 text-gray-400' : 'border-slate-200 bg-slate-50 text-slate-600'
        }`}>
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Mostrando{' '}
              <strong className={isDark ? 'text-white' : 'text-slate-900'}>
                {totalFiltered === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, totalFiltered)}
              </strong>{' '}
              de <strong className={isDark ? 'text-white' : 'text-slate-900'}>{totalFiltered}</strong> clientes/leads
              {totalFiltered !== stats.total ? ` (${stats.total} totales)` : ''}
            </span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              aria-label="Filas por página"
              className={`px-2 py-1 rounded-lg border text-[11px] font-medium outline-none cursor-pointer ${
                isDark
                  ? 'bg-gray-900 border-gray-700 text-gray-300'
                  : 'bg-white border-slate-300 text-slate-700'
              }`}
            >
              <option value={10}>10 / pág.</option>
              <option value={20}>20 / pág.</option>
              <option value={50}>50 / pág.</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            {totalFiltered > pageSize && (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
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
                  Pág. {safePage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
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
            <span className="hidden sm:inline text-[11px] text-gray-500">
              Supabase PostgreSQL
            </span>
          </div>
        </div>
      </div>

      {/* MODAL 1: VIEW LEAD DETAILS */}
      {viewLead && (
        <LeadDetailModalWrapper
          modalRef={viewLeadModalRef}
          onClose={() => setViewLead(null)}
          title={viewLead.name}
          isDark={isDark}
        >
            {/* Modal Header */}
            <div className={`p-6 border-b flex items-start justify-between gap-4 ${
              isDark ? 'border-gray-800' : 'border-slate-200'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white text-lg font-bold uppercase shadow-md shadow-cyan-500/20">
                  {viewLead.name.slice(0, 2)}
                </div>
                <div>
                  <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {viewLead.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-gray-400">
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {viewLead.email}
                    </span>
                    {viewLead.phone && (
                      <span className="flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3" />
                        {viewLead.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setViewLead(null)}
                className={`p-2 rounded-xl transition-colors ${
                  isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Quick Contact Buttons */}
              <div className="flex flex-wrap items-center gap-2.5">
                {getWhatsAppLink(viewLead.phone, viewLead.name) && (
                  <a
                    href={getWhatsAppLink(viewLead.phone, viewLead.name)!}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Contactar por WhatsApp</span>
                  </a>
                )}

                <a
                  href={`mailto:${viewLead.email}?subject=${encodeURIComponent(`Contacto FoschiDesk_ - Re: ${SERVICE_LABELS[viewLead.service] || 'Consulta'}`)}`}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 ${
                    isDark
                      ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-200'
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                  }`}
                >
                  <Mail className="w-4 h-4 text-cyan-500" />
                  <span>Enviar Correo</span>
                </a>

                {viewLead.phone && (
                  <a
                    href={`tel:${viewLead.phone.replace(/[^\d+]/g, '')}`}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 ${
                      isDark
                        ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-200'
                        : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                    }`}
                  >
                    <Phone className="w-4 h-4 text-blue-500" />
                    <span>Llamar</span>
                  </a>
                )}

                <button
                  type="button"
                  disabled={convertingLeadId === viewLead.id}
                  onClick={() =>
                    viewLead.status === 'converted' && onOpenProjects
                      ? (setViewLead(null), onOpenProjects())
                      : handleConvertToProject(viewLead)
                  }
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm disabled:opacity-60"
                >
                  {convertingLeadId === viewLead.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FolderGit2 className="w-4 h-4" />
                  )}
                  <span>
                    {viewLead.status === 'converted' ? 'Ver en Proyectos' : 'Convertir a Proyecto'}
                  </span>
                </button>
              </div>

              {/* Status and Meta Pills */}
              <div className={`p-4 rounded-2xl border grid grid-cols-2 sm:grid-cols-4 gap-3 ${
                isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">Estado</span>
                  <select
                    value={viewLead.status}
                    onChange={(e) => {
                      const newSt = e.target.value
                      setViewLead({ ...viewLead, status: newSt })
                      handleQuickStatusChange(viewLead, newSt)
                    }}
                    className={`text-xs font-medium px-2 py-1 rounded-lg border outline-none cursor-pointer ${
                      STATUS_CONFIG[viewLead.status]?.bg || 'bg-gray-800'
                    } ${STATUS_CONFIG[viewLead.status]?.text || 'text-gray-300'} ${
                      STATUS_CONFIG[viewLead.status]?.border || 'border-gray-700'
                    }`}
                  >
                    <option value="new">Nuevo</option>
                    <option value="contacted">Contactado</option>
                    <option value="in_progress">En Progreso</option>
                    <option value="converted">Convertido</option>
                    <option value="archived">Archivado</option>
                  </select>
                </div>

                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">Servicio</span>
                  <span className={`inline-block px-2 py-1 rounded-lg text-xs font-medium border ${
                    isDark ? 'bg-gray-800 border-gray-700 text-cyan-300' : 'bg-cyan-50 border-cyan-200 text-cyan-800'
                  }`}>
                    {SERVICE_LABELS[viewLead.service] || viewLead.service}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">Respondido</span>
                  <button
                    onClick={() => {
                      handleToggleResponded(viewLead)
                      setViewLead({ ...viewLead, responded: !viewLead.responded })
                    }}
                    className={`px-2 py-1 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1 ${
                      viewLead.responded
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                        : isDark
                          ? 'bg-gray-800 border-gray-700 text-gray-400'
                          : 'bg-slate-200 border-slate-300 text-slate-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{viewLead.responded ? 'Sí' : 'No'}</span>
                  </button>
                </div>

                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">Recibido</span>
                  <span className="text-xs text-gray-400 flex items-center gap-1 mt-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(viewLead.created_at).toLocaleDateString('es-ES')}
                  </span>
                </div>
              </div>

              {/* Message from Contact Form */}
              <div>
                <span className={`text-xs font-semibold uppercase tracking-wider block mb-2 ${
                  isDark ? 'text-gray-400' : 'text-slate-500'
                }`}>
                  Mensaje Enviado por el Cliente:
                </span>
                <div className={`p-4 rounded-2xl border text-sm leading-relaxed whitespace-pre-wrap ${
                  isDark ? 'bg-gray-950 border-gray-800 text-gray-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}>
                  {viewLead.message || 'Sin mensaje especificado.'}
                </div>
              </div>

              {/* Internal Notes Editor */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                    isDark ? 'text-gray-400' : 'text-slate-500'
                  }`}>
                    Notas Internas / Seguimiento CRM
                  </span>
                  {notesSuccess && (
                    <span className="text-xs text-emerald-500 flex items-center gap-1 font-medium">
                      <Check className="w-3.5 h-3.5" />
                      <span>Nota guardada en PostgreSQL</span>
                    </span>
                  )}
                </div>
                <textarea
                  value={detailNotes}
                  onChange={(e) => setDetailNotes(e.target.value)}
                  placeholder="Escribí aquí notas internas sobre este cliente (e.g. Presupuesto enviado, fecha de reunión, requerimientos técnicos acordados)..."
                  rows={3}
                  className={`w-full p-3 rounded-xl border text-xs sm:text-sm outline-none resize-none transition-colors ${
                    isDark
                      ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white'
                  }`}
                />
                <div className="flex justify-end mt-2">
                  <button
                    onClick={handleSaveDetailNotes}
                    disabled={savingNotes}
                    className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                  >
                    {savingNotes ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>Guardar Notas</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className={`p-4 border-t flex items-center justify-between ${
              isDark ? 'border-gray-800 bg-gray-950/40' : 'border-slate-200 bg-slate-50'
            }`}>
              <button
                onClick={() => {
                  const leadToEdit = viewLead
                  setViewLead(null)
                  handleOpenEdit(leadToEdit)
                }}
                className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                  isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Edit2 className="w-3.5 h-3.5 text-blue-500" />
                <span>Editar Todos los Datos</span>
              </button>

              <button
                onClick={() => setViewLead(null)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Cerrar
              </button>
            </div>
        </LeadDetailModalWrapper>
      )}

      {/* MODAL 2: CREATE / EDIT LEAD */}
      {(isCreateOpen || editLead) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsCreateOpen(false)
              setEditLead(null)
            }
          }}
        >
          <div
            ref={editFormModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={isCreateOpen ? 'Registrar Nuevo Cliente / Lead' : 'Editar Datos del Cliente'}
            tabIndex={-1}
            className={`relative w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] outline-none ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Modal Header */}
            <div className={`p-6 border-b flex items-center justify-between ${
              isDark ? 'border-gray-800' : 'border-slate-200'
            }`}>
              <div>
                <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {isCreateOpen ? 'Registrar Nuevo Cliente / Lead' : 'Editar Datos del Cliente'}
                </h3>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                  Se almacenará y actualizará de inmediato en Supabase PostgreSQL
                </p>
              </div>

              <button
                onClick={() => {
                  setIsCreateOpen(false)
                  setEditLead(null)
                }}
                className={`p-2 rounded-xl transition-colors ${
                  isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={isCreateOpen ? handleCreateSubmit : handleEditSubmit} className="p-6 overflow-y-auto space-y-4">
              {formError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                    Nombre Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="Ej. Lucas González"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-colors ${
                      isDark
                        ? 'bg-gray-800/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                    Correo Electrónico *
                  </label>
                  <input
                    type="email"
                    required
                    value={formState.email}
                    onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                    placeholder="lucas@empresa.com"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-colors ${
                      isDark
                        ? 'bg-gray-800/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={formState.phone}
                    onChange={(e) => setFormState({ ...formState, phone: formatPhoneNumber(e.target.value) })}
                    placeholder="+54 9 11 1234-5678"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-colors font-mono ${
                      isDark
                        ? 'bg-gray-800/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                    Servicio de Interés
                  </label>
                  <select
                    value={formState.service}
                    onChange={(e) => setFormState({ ...formState, service: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-colors ${
                      isDark
                        ? 'bg-gray-800 border-gray-700 text-white focus:border-cyan-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:bg-white'
                    }`}
                  >
                    <option value="ia">Agente IA / Chatbot</option>
                    <option value="ventas">Aplicación de Ventas</option>
                    <option value="logistica">Solución de Logística</option>
                    <option value="web">Página Web</option>
                    <option value="automatizacion">Automatización de Procesos</option>
                    <option value="consultoria">Consultoría / Capacitación</option>
                    <option value="otro">Otro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                    Estado del Lead
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) => setFormState({ ...formState, status: e.target.value as StatusType })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-colors ${
                      isDark
                        ? 'bg-gray-800 border-gray-700 text-white focus:border-cyan-500'
                        : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:bg-white'
                    }`}
                  >
                    <option value="new">Nuevo (Sin contactar)</option>
                    <option value="contacted">Contactado</option>
                    <option value="in_progress">En Progreso / Negociación</option>
                    <option value="converted">Convertido (Cliente ganado)</option>
                    <option value="archived">Archivado</option>
                  </select>
                </div>

                <div className="flex items-center pt-6">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={formState.responded}
                      onChange={(e) => setFormState({ ...formState, responded: e.target.checked })}
                      className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                    />
                    <span className={isDark ? 'text-gray-300' : 'text-slate-700'}>
                      Marcar como respondido
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Requerimiento o Mensaje del Cliente
                </label>
                <textarea
                  value={formState.message}
                  onChange={(e) => setFormState({ ...formState, message: e.target.value })}
                  placeholder="Descripción de la necesidad, proyecto o consulta..."
                  rows={3}
                  className={`w-full p-3 rounded-xl border text-xs sm:text-sm outline-none resize-none transition-colors ${
                    isDark
                      ? 'bg-gray-800/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Notas Internas
                </label>
                <textarea
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  placeholder="Anotaciones privadas del equipo (presupuesto estimado, reuniones acordadas)..."
                  rows={2}
                  className={`w-full p-3 rounded-xl border text-xs sm:text-sm outline-none resize-none transition-colors ${
                    isDark
                      ? 'bg-gray-800/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white'
                  }`}
                />
              </div>

              {/* Modal Footer */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-gray-700/50 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateOpen(false)
                    setEditLead(null)
                  }}
                  className={`px-4 py-2.5 rounded-xl text-xs font-medium border transition-colors ${
                    isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-500/20 transition-all flex items-center gap-2 disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99]"
                >
                  {formSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando en BD...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{isCreateOpen ? 'Crear Cliente' : 'Guardar Cambios'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: DELETE CONFIRMATION */}
      {deleteConfirmLead && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteConfirmLead(null)
          }}
        >
          <div
            ref={deleteModalRef}
            role="dialog"
            aria-modal="true"
            aria-label="¿Eliminar este cliente?"
            tabIndex={-1}
            className={`relative w-full max-w-md rounded-3xl border shadow-2xl p-6 outline-none ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 mb-4">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold mb-1">
              ¿Eliminar este cliente?
            </h3>
            <p className={`text-xs leading-relaxed mb-4 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Estás a punto de borrar permanentemente a <strong>{deleteConfirmLead.name}</strong> ({deleteConfirmLead.email}) de la base de datos PostgreSQL en Supabase. Esta acción no se puede deshacer.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeleteConfirmLead(null)}
                className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                  isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Cancelar
              </button>

              <button
                onClick={handleDeleteConfirm}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold transition-all shadow-md shadow-red-600/20"
              >
                Sí, Eliminar de PostgreSQL
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function LeadDetailModalWrapper({
  modalRef,
  onClose,
  title,
  isDark,
  children,
}: {
  modalRef: RefObject<HTMLDivElement>
  onClose: () => void
  title: string
  isDark: boolean
  children: ReactNode
}) {
  useAccessibleModal(true, modalRef, onClose)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Detalle de ${title}`}
        tabIndex={-1}
        className={`relative w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] outline-none ${
          isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {children}
      </div>
    </div>
  )
}
