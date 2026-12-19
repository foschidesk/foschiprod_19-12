import { useRef } from 'react'
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import type { Project } from '../../../services/projectService'

interface ProjectDeleteModalProps {
  isDark: boolean
  project: Project | null
  isSubmitting: boolean
  onClose: () => void
  onConfirm: () => void
}

export default function ProjectDeleteModal({
  isDark,
  project,
  isSubmitting,
  onClose,
  onConfirm,
}: ProjectDeleteModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  useAccessibleModal(Boolean(project), modalRef, onClose)

  if (!project) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label="¿Eliminar Proyecto?"
        tabIndex={-1}
        className={`max-w-md w-full p-5 sm:p-8 rounded-3xl border shadow-2xl max-h-[92dvh] overflow-y-auto transition-all outline-none ${
          isDark
            ? 'bg-gray-900 border-gray-800 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 mx-auto mb-4">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <h3 className="text-lg font-bold text-center mb-2">
          ¿Eliminar Proyecto?
        </h3>

        <p
          className={`text-xs sm:text-sm text-center leading-relaxed mb-6 break-words ${
            isDark ? 'text-gray-400' : 'text-slate-600'
          }`}
        >
          Estás a punto de eliminar permanentemente el proyecto{' '}
          <strong className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            "{project.title}"
          </strong>{' '}
          de la base de datos PostgreSQL. Esta acción no se puede deshacer.
        </p>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            className={`sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold border transition-all ${
              isDark
                ? 'border-gray-700 text-gray-300 hover:bg-gray-800'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="sm:flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-red-600/20 transition-all flex items-center justify-center gap-1.5"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Trash2 className="w-4 h-4 shrink-0" />
            )}
            <span>Eliminar Definitivamente</span>
          </button>
        </div>
      </div>
    </div>
  )
}
