import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  Eye,
  FolderGit2,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react'
import type { ContactMessage } from '../../../services/backend'
import { getWhatsAppLink, SERVICE_LABELS, STATUS_CONFIG } from './leadConfig'

interface LeadsTableProps {
  isDark: boolean
  loading: boolean
  leads: ContactMessage[]
  totalCount: number
  totalFiltered: number
  pageSize: number
  safePage: number
  totalPages: number
  convertingLeadId: string | null
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  onOpenCreate: () => void
  onClearFilters: () => void
  onQuickStatusChange: (lead: ContactMessage, newStatus: string) => void
  onToggleResponded: (lead: ContactMessage) => void
  onConvertToProject: (lead: ContactMessage) => void
  onOpenProjects?: () => void
  onViewLead: (lead: ContactMessage) => void
  onEditLead: (lead: ContactMessage) => void
  onDeleteLead: (lead: ContactMessage) => void
}

export default function LeadsTable({
  isDark,
  loading,
  leads,
  totalCount,
  totalFiltered,
  pageSize,
  safePage,
  totalPages,
  convertingLeadId,
  onPageChange,
  onPageSizeChange,
  onOpenCreate,
  onClearFilters,
  onQuickStatusChange,
  onToggleResponded,
  onConvertToProject,
  onOpenProjects,
  onViewLead,
  onEditLead,
  onDeleteLead,
}: LeadsTableProps) {
  return (
    <div
      className={`rounded-2xl border overflow-hidden transition-all ${
        isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
      }`}
    >
      {loading ? (
        <div className="p-12 text-center flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-cyan-500 animate-spin mb-3" />
          <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
            Cargando mensajes y leads de PostgreSQL...
          </p>
        </div>
      ) : leads.length === 0 ? (
        <div className="p-16 text-center">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-500 mb-4">
            <Users className="w-8 h-8" />
          </div>
          <h3 className={`text-lg font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {totalCount === 0 ? 'No hay mensajes ni leads registrados aún' : 'No se encontraron resultados'}
          </h3>
          <p className={`text-xs sm:text-sm max-w-md mx-auto mb-6 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
            {totalCount === 0
              ? 'Cuando los usuarios completen el formulario de contacto en la web o registres un prospecto manualmente, aparecerán aquí.'
              : 'Intentá ajustar el término de búsqueda o quitar los filtros aplicados.'}
          </p>
          {totalCount === 0 ? (
            <button
              onClick={onOpenCreate}
              className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-500/20 transition-all inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Primer Cliente</span>
            </button>
          ) : (
            <button
              onClick={onClearFilters}
              className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                isDark
                  ? 'border-gray-700 text-gray-300 hover:bg-gray-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Limpiar Filtros
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead
              className={`border-b text-[11px] uppercase tracking-wider font-semibold ${
                isDark
                  ? 'border-gray-800 bg-gray-950/60 text-gray-400'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
            >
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
              {leads.map((lead) => {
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
                    className={`transition-colors group ${isDark ? 'hover:bg-gray-800/40' : 'hover:bg-slate-50'}`}
                  >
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
                            <a href={`mailto:${lead.email}`} className="hover:text-cyan-400 hover:underline truncate">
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

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {lead.phone ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-700 dark:text-gray-300">{lead.phone}</span>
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
                        <span className="text-gray-400 dark:text-gray-600 text-xs italic">No indicado</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${
                          isDark
                            ? 'bg-gray-800/80 border-gray-700 text-cyan-300'
                            : 'bg-cyan-50 border-cyan-200 text-cyan-800 font-semibold'
                        }`}
                      >
                        {SERVICE_LABELS[lead.service] || lead.service}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <select
                        value={lead.status}
                        onChange={(e) => onQuickStatusChange(lead, e.target.value)}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium border outline-none cursor-pointer transition-colors ${statusInfo.bg} ${statusInfo.text} ${statusInfo.border}`}
                      >
                        <option value="new" className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}>
                          ● Nuevo
                        </option>
                        <option
                          value="contacted"
                          className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}
                        >
                          ● Contactado
                        </option>
                        <option
                          value="in_progress"
                          className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}
                        >
                          ● En Progreso
                        </option>
                        <option
                          value="converted"
                          className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}
                        >
                          ● Convertido
                        </option>
                        <option
                          value="archived"
                          className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}
                        >
                          ● Archivado
                        </option>
                      </select>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        onClick={() => onToggleResponded(lead)}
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

                    <td className="py-3.5 px-4 max-w-xs">
                      <div
                        onClick={() => onViewLead(lead)}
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

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() =>
                            lead.status === 'converted' && onOpenProjects ? onOpenProjects() : onConvertToProject(lead)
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
                          onClick={() => onViewLead(lead)}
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
                          onClick={() => onEditLead(lead)}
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
                          onClick={() => onDeleteLead(lead)}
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

      <div
        className={`p-4 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
          isDark ? 'border-gray-800 bg-gray-950/40 text-gray-400' : 'border-slate-200 bg-slate-50 text-slate-600'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Mostrando{' '}
            <strong className={isDark ? 'text-white' : 'text-slate-900'}>
              {totalFiltered === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, totalFiltered)}
            </strong>{' '}
            de <strong className={isDark ? 'text-white' : 'text-slate-900'}>{totalFiltered}</strong> clientes/leads
            {totalFiltered !== totalCount ? ` (${totalCount} totales)` : ''}
          </span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Filas por página"
            className={`px-2 py-1 rounded-lg border text-[11px] font-medium outline-none cursor-pointer ${
              isDark ? 'bg-gray-900 border-gray-700 text-gray-300' : 'bg-white border-slate-300 text-slate-700'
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
                onClick={() => onPageChange(Math.max(1, safePage - 1))}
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
                onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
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
          <span className="hidden sm:inline text-[11px] text-gray-500">Supabase PostgreSQL</span>
        </div>
      </div>
    </div>
  )
}
