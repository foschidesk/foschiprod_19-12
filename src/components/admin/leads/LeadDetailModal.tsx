import { useRef } from 'react'
import {
  Calendar,
  Check,
  CheckCircle2,
  Edit2,
  FolderGit2,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Save,
  X,
} from 'lucide-react'
import type { ContactMessage } from '../../../services/backend'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import { getWhatsAppLink, SERVICE_LABELS, STATUS_CONFIG } from './leadConfig'

interface LeadDetailModalProps {
  lead: ContactMessage
  isDark: boolean
  detailNotes: string
  savingNotes: boolean
  notesSuccess: boolean
  convertingLeadId: string | null
  onClose: () => void
  onChangeNotes: (val: string) => void
  onSaveNotes: () => void
  onQuickStatusChange: (lead: ContactMessage, newStatus: string) => void
  onToggleResponded: (lead: ContactMessage) => void
  onUpdateLeadLocal: (next: ContactMessage) => void
  onConvertToProject: (lead: ContactMessage) => void
  onOpenProjects?: () => void
  onOpenEdit: (lead: ContactMessage) => void
}

export default function LeadDetailModal({
  lead,
  isDark,
  detailNotes,
  savingNotes,
  notesSuccess,
  convertingLeadId,
  onClose,
  onChangeNotes,
  onSaveNotes,
  onQuickStatusChange,
  onToggleResponded,
  onUpdateLeadLocal,
  onConvertToProject,
  onOpenProjects,
  onOpenEdit,
}: LeadDetailModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  useAccessibleModal(true, modalRef, onClose)

  const waUrl = getWhatsAppLink(lead.phone, lead.name)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Detalle de ${lead.name}`}
        tabIndex={-1}
        className={`relative w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] outline-none ${
          isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div
          className={`shrink-0 p-4 sm:p-6 border-b flex items-start justify-between gap-3 ${
            isDark ? 'border-gray-800' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white text-base sm:text-lg font-bold uppercase shadow-md shadow-cyan-500/20 shrink-0">
              {lead.name.slice(0, 2)}
            </div>
            <div className="min-w-0">
              <h3 className={`text-lg sm:text-xl font-bold break-words ${isDark ? 'text-white' : 'text-slate-900'}`}>{lead.name}</h3>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-gray-400">
                <span className="flex items-center gap-1 min-w-0">
                  <Mail className="w-3 h-3 shrink-0" />
                  <span className="break-all">{lead.email}</span>
                </span>
                {lead.phone && (
                  <span className="flex items-center gap-1 font-mono">
                    <Phone className="w-3 h-3 shrink-0" />
                    {lead.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`p-2 rounded-xl transition-colors shrink-0 ${
              isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
            }`}
            aria-label="Cerrar detalle"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
          <div className="flex flex-wrap items-center gap-2.5">
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Contactar por WhatsApp</span>
              </a>
            )}

            <a
              href={`mailto:${lead.email}?subject=${encodeURIComponent(`Contacto FoschiDesk_ - Re: ${SERVICE_LABELS[lead.service] || 'Consulta'}`)}`}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 ${
                isDark
                  ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-200'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
              }`}
            >
              <Mail className="w-4 h-4 text-cyan-500" />
              <span>Enviar Correo</span>
            </a>

            {lead.phone && (
              <a
                href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}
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
              disabled={convertingLeadId === lead.id}
              onClick={() =>
                lead.status === 'converted' && onOpenProjects
                  ? (onClose(), onOpenProjects())
                  : onConvertToProject(lead)
              }
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm disabled:opacity-60"
            >
              {convertingLeadId === lead.id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FolderGit2 className="w-4 h-4" />
              )}
              <span>{lead.status === 'converted' ? 'Ver en Proyectos' : 'Convertir a Proyecto'}</span>
            </button>
          </div>

          <div
            className={`p-4 rounded-2xl border grid grid-cols-2 sm:grid-cols-4 gap-3 ${
              isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div>
              <span className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">Estado</span>
              <select
                value={lead.status}
                onChange={(e) => {
                  const newSt = e.target.value
                  onUpdateLeadLocal({ ...lead, status: newSt })
                  onQuickStatusChange(lead, newSt)
                }}
                className={`w-full text-xs font-medium px-2 py-1 rounded-lg border outline-none cursor-pointer ${
                  STATUS_CONFIG[lead.status]?.bg || 'bg-gray-800'
                } ${STATUS_CONFIG[lead.status]?.text || 'text-gray-300'} ${
                  STATUS_CONFIG[lead.status]?.border || 'border-gray-700'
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
              <span
                className={`inline-block px-2 py-1 rounded-lg text-xs font-medium border ${
                  isDark ? 'bg-gray-800 border-gray-700 text-cyan-300' : 'bg-cyan-50 border-cyan-200 text-cyan-800'
                }`}
              >
                {SERVICE_LABELS[lead.service] || lead.service}
              </span>
            </div>

            <div>
              <span className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">Respondido</span>
              <button
                onClick={() => {
                  onToggleResponded(lead)
                  onUpdateLeadLocal({ ...lead, responded: !lead.responded })
                }}
                className={`px-2 py-1 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1 ${
                  lead.responded
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                    : isDark
                      ? 'bg-gray-800 border-gray-700 text-gray-400'
                      : 'bg-slate-200 border-slate-300 text-slate-700'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>{lead.responded ? 'Sí' : 'No'}</span>
              </button>
            </div>

            <div>
              <span className="text-[10px] text-gray-400 uppercase font-semibold block mb-1">Recibido</span>
              <span className="text-xs text-gray-400 flex items-center gap-1 mt-1">
                <Calendar className="w-3 h-3" />
                {new Date(lead.created_at).toLocaleDateString('es-ES')}
              </span>
            </div>
          </div>

          <div>
            <span
              className={`text-xs font-semibold uppercase tracking-wider block mb-2 ${
                isDark ? 'text-gray-400' : 'text-slate-500'
              }`}
            >
              Mensaje Enviado por el Cliente:
            </span>
            <div
              className={`p-4 rounded-2xl border text-sm leading-relaxed whitespace-pre-wrap ${
                isDark ? 'bg-gray-950 border-gray-800 text-gray-200' : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              {lead.message || 'Sin mensaje especificado.'}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span
                className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                  isDark ? 'text-gray-400' : 'text-slate-500'
                }`}
              >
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
              onChange={(e) => onChangeNotes(e.target.value)}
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
                onClick={onSaveNotes}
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

        <div
          className={`shrink-0 p-4 border-t flex flex-wrap items-center justify-between gap-2 ${
            isDark ? 'border-gray-800 bg-gray-950/40' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <button
            onClick={() => {
              const target = lead
              onClose()
              onOpenEdit(target)
            }}
            className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 ${
              isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Edit2 className="w-3.5 h-3.5 text-blue-500" />
            <span>Editar Todos los Datos</span>
          </button>

          <button
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
