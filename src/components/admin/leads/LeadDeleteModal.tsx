import { useRef } from 'react'
import { Trash2 } from 'lucide-react'
import type { ContactMessage } from '../../../services/backend'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'

interface LeadDeleteModalProps {
  lead: ContactMessage
  isDark: boolean
  onCancel: () => void
  onConfirm: () => void
}

export default function LeadDeleteModal({ lead, isDark, onCancel, onConfirm }: LeadDeleteModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  useAccessibleModal(true, modalRef, onCancel)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label="¿Eliminar este cliente?"
        tabIndex={-1}
        className={`relative w-full max-w-md rounded-3xl border shadow-2xl p-5 sm:p-6 max-h-[92dvh] overflow-y-auto outline-none ${
          isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 mb-4">
          <Trash2 className="w-6 h-6" />
        </div>

        <h3 className="text-lg font-bold mb-1">¿Eliminar este cliente?</h3>
        <p className={`text-xs leading-relaxed mb-4 break-words ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
          Estás a punto de borrar permanentemente a <strong>{lead.name}</strong> (<span className="break-all">{lead.email}</span>) de la base de datos
          PostgreSQL en Supabase. Esta acción no se puede deshacer.
        </p>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center sm:justify-end gap-2.5 sm:gap-3 pt-2">
          <button
            onClick={onCancel}
            className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
              isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Cancelar
          </button>

          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold transition-all shadow-md shadow-red-600/20"
          >
            Sí, Eliminar de PostgreSQL
          </button>
        </div>
      </div>
    </div>
  )
}
