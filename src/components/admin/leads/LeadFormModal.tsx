import { useRef, type FormEvent } from 'react'
import { AlertCircle, Check, Loader2, X } from 'lucide-react'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import { formatPhoneNumber } from '../../../utils/phoneFormatter'
import type { LeadFormState, LeadStatusType } from './leadConfig'

interface LeadFormModalProps {
  isCreate: boolean
  isDark: boolean
  formState: LeadFormState
  formSubmitting: boolean
  formError: string | null
  onChange: (next: LeadFormState) => void
  onSubmit: (e: FormEvent) => void
  onClose: () => void
}

export default function LeadFormModal({
  isCreate,
  isDark,
  formState,
  formSubmitting,
  formError,
  onChange,
  onSubmit,
  onClose,
}: LeadFormModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  useAccessibleModal(true, modalRef, onClose)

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
        aria-label={isCreate ? 'Registrar Nuevo Cliente / Lead' : 'Editar Datos del Cliente'}
        tabIndex={-1}
        className={`relative w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] outline-none ${
          isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div
          className={`shrink-0 p-4 sm:p-6 border-b flex items-center justify-between gap-3 ${
            isDark ? 'border-gray-800' : 'border-slate-200'
          }`}
        >
          <div className="min-w-0">
            <h3 className={`text-lg sm:text-xl font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isCreate ? 'Registrar Nuevo Cliente / Lead' : 'Editar Datos del Cliente'}
            </h3>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Se almacenará y actualizará de inmediato en Supabase PostgreSQL
            </p>
          </div>

          <button
            onClick={onClose}
            className={`p-2 rounded-xl transition-colors shrink-0 ${
              isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
            }`}
            aria-label="Cerrar formulario"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4">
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
                onChange={(e) => onChange({ ...formState, name: e.target.value })}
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
                onChange={(e) => onChange({ ...formState, email: e.target.value })}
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
                onChange={(e) => onChange({ ...formState, phone: formatPhoneNumber(e.target.value) })}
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
                onChange={(e) => onChange({ ...formState, service: e.target.value })}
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
                onChange={(e) => onChange({ ...formState, status: e.target.value as LeadStatusType })}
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

            <div className="flex items-center sm:pt-6">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={formState.responded}
                  onChange={(e) => onChange({ ...formState, responded: e.target.checked })}
                  className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
                />
                <span className={isDark ? 'text-gray-300' : 'text-slate-700'}>Marcar como respondido</span>
              </label>
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
              Requerimiento o Mensaje del Cliente
            </label>
            <textarea
              value={formState.message}
              onChange={(e) => onChange({ ...formState, message: e.target.value })}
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
              onChange={(e) => onChange({ ...formState, notes: e.target.value })}
              placeholder="Anotaciones privadas del equipo (presupuesto estimado, reuniones acordadas)..."
              rows={2}
              className={`w-full p-3 rounded-xl border text-xs sm:text-sm outline-none resize-none transition-colors ${
                isDark
                  ? 'bg-gray-800/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500'
                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white'
              }`}
            />
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-end gap-2 sm:gap-3 border-t border-gray-700/50 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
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
                  <span>{isCreate ? 'Crear Cliente' : 'Guardar Cambios'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
