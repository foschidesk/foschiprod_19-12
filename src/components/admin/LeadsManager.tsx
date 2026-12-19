import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Download, FolderGit2, Plus, RefreshCw, Search, Users, X } from 'lucide-react'
import { contactService, type ContactMessage, type LeadsCounts } from '../../services/backend'
import projectService from '../../services/projectService'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'
import { APP_EVENTS } from '../../utils/appEvents'
import { downloadCsv } from '../../utils/csvExport'
import {
  INITIAL_LEAD_FORM_STATE,
  SERVICE_LABELS,
  STATUS_CONFIG,
  type LeadFormState,
  type LeadStatusType,
} from './leads/leadConfig'
import LeadsTable from './leads/LeadsTable'
import LeadDetailModal from './leads/LeadDetailModal'
import LeadFormModal from './leads/LeadFormModal'
import LeadDeleteModal from './leads/LeadDeleteModal'

interface LeadsManagerProps {
  onTotalCountChange?: (count: number, newCount: number) => void
  onOpenProjects?: () => void
}

const EMPTY_COUNTS: LeadsCounts = {
  total: 0,
  new: 0,
  contacted: 0,
  in_progress: 0,
  converted: 0,
  archived: 0,
  responded: 0,
}

export default function LeadsManager({ onTotalCountChange, onOpenProjects }: LeadsManagerProps) {
  const { theme } = useTheme()
  const toast = useToast()
  const isDark = theme === 'dark'

  const [leads, setLeads] = useState<ContactMessage[]>([])
  const [totalFiltered, setTotalFiltered] = useState(0)
  const [serverCounts, setServerCounts] = useState<LeadsCounts>(EMPTY_COUNTS)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | LeadStatusType>('all')
  const [serviceFilter, setServiceFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [viewLead, setViewLead] = useState<ContactMessage | null>(null)
  const [editLead, setEditLead] = useState<ContactMessage | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [deleteConfirmLead, setDeleteConfirmLead] = useState<ContactMessage | null>(null)

  const [formState, setFormState] = useState<LeadFormState>(INITIAL_LEAD_FORM_STATE)
  const [formSubmitting, setFormSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [detailNotes, setDetailNotes] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [notesSuccess, setNotesSuccess] = useState(false)

  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null)
  const [convertedProjectNotice, setConvertedProjectNotice] = useState<{
    leadName: string
    projectTitle: string
    alreadyExisted?: boolean
  } | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery), 250)
    return () => window.clearTimeout(timer)
  }, [searchQuery])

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
      onTotalCountChange?.(res.counts.total, res.counts.new)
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

  const stats = useMemo(
    () => ({
      total: serverCounts.total,
      nuevos: serverCounts.new,
      enProceso: serverCounts.contacted + serverCounts.in_progress,
      convertidos: serverCounts.converted,
    }),
    [serverCounts]
  )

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

  const handleOpenCreate = () => {
    setFormState(INITIAL_LEAD_FORM_STATE)
    setFormError(null)
    setIsCreateOpen(true)
  }

  const handleOpenEdit = (lead: ContactMessage) => {
    setFormState({
      name: lead.name,
      email: lead.email,
      phone: lead.phone || '',
      service: lead.service || 'otro',
      message: lead.message || '',
      status: (lead.status as LeadStatusType) || 'new',
      responded: !!lead.responded,
      notes: lead.notes || '',
    })
    setFormError(null)
    setEditLead(lead)
  }

  const handleCreateSubmit = async (e: FormEvent) => {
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

  const handleEditSubmit = async (e: FormEvent) => {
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

  const handleClearFilters = () => {
    setSearchQuery('')
    setStatusFilter('all')
    setServiceFilter('all')
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div
        className={`p-6 rounded-3xl border transition-all ${
          isDark ? 'bg-gray-900/80 border-gray-800' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-dashed border-gray-700/50 dark:border-gray-800">
          <div className={`p-4 rounded-2xl border ${isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'}`}>
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Total Leads</span>
            <div className={`text-2xl font-bold font-mono mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>{stats.total}</div>
          </div>
          <div className={`p-4 rounded-2xl border ${isDark ? 'bg-emerald-950/20 border-emerald-500/20' : 'bg-emerald-50/70 border-emerald-200'}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Nuevos Sin Atender</span>
              {stats.nuevos > 0 && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />}
            </div>
            <div className="text-2xl font-bold font-mono mt-1 text-emerald-600 dark:text-emerald-400">{stats.nuevos}</div>
          </div>
          <div className={`p-4 rounded-2xl border ${isDark ? 'bg-blue-950/20 border-blue-500/20' : 'bg-blue-50/70 border-blue-200'}`}>
            <span className="text-xs font-medium text-blue-600 dark:text-blue-400">En Gestión</span>
            <div className="text-2xl font-bold font-mono mt-1 text-blue-600 dark:text-blue-400">{stats.enProceso}</div>
          </div>
          <div className={`p-4 rounded-2xl border ${isDark ? 'bg-purple-950/20 border-purple-500/20' : 'bg-purple-50/70 border-purple-200'}`}>
            <span className="text-xs font-medium text-purple-600 dark:text-purple-400">Convertidos / Éxito</span>
            <div className="text-2xl font-bold font-mono mt-1 text-purple-600 dark:text-purple-400">{stats.convertidos}</div>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="px-2 py-0.5 rounded hover:bg-red-500/20 font-semibold">
            ✕
          </button>
        </div>
      )}

      {convertedProjectNotice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
            isDark ? 'bg-indigo-950/30 border-indigo-500/30 text-indigo-200' : 'bg-indigo-50 border-indigo-200 text-indigo-900'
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

      <div
        className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
          isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
        }`}
      >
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
              aria-label="Limpiar búsqueda"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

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
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-cyan-600 text-white' : isDark ? 'bg-gray-700 text-gray-400' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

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

      <LeadsTable
        isDark={isDark}
        loading={loading}
        leads={leads}
        totalCount={stats.total}
        totalFiltered={totalFiltered}
        pageSize={pageSize}
        safePage={safePage}
        totalPages={totalPages}
        convertingLeadId={convertingLeadId}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
        onOpenCreate={handleOpenCreate}
        onClearFilters={handleClearFilters}
        onQuickStatusChange={handleQuickStatusChange}
        onToggleResponded={handleToggleResponded}
        onConvertToProject={handleConvertToProject}
        onOpenProjects={onOpenProjects}
        onViewLead={setViewLead}
        onEditLead={handleOpenEdit}
        onDeleteLead={setDeleteConfirmLead}
      />

      {viewLead && (
        <LeadDetailModal
          lead={viewLead}
          isDark={isDark}
          detailNotes={detailNotes}
          savingNotes={savingNotes}
          notesSuccess={notesSuccess}
          convertingLeadId={convertingLeadId}
          onClose={() => setViewLead(null)}
          onChangeNotes={setDetailNotes}
          onSaveNotes={handleSaveDetailNotes}
          onQuickStatusChange={handleQuickStatusChange}
          onToggleResponded={handleToggleResponded}
          onUpdateLeadLocal={setViewLead}
          onConvertToProject={handleConvertToProject}
          onOpenProjects={onOpenProjects}
          onOpenEdit={handleOpenEdit}
        />
      )}

      {(isCreateOpen || editLead) && (
        <LeadFormModal
          isCreate={isCreateOpen}
          isDark={isDark}
          formState={formState}
          formSubmitting={formSubmitting}
          formError={formError}
          onChange={setFormState}
          onSubmit={isCreateOpen ? handleCreateSubmit : handleEditSubmit}
          onClose={() => {
            setIsCreateOpen(false)
            setEditLead(null)
          }}
        />
      )}

      {deleteConfirmLead && (
        <LeadDeleteModal
          lead={deleteConfirmLead}
          isDark={isDark}
          onCancel={() => setDeleteConfirmLead(null)}
          onConfirm={handleDeleteConfirm}
        />
      )}
    </div>
  )
}
