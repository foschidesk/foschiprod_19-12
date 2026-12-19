import { useEffect, useRef, useState } from 'react'
import { CheckSquare, FolderGit2, Loader2, X } from 'lucide-react'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import type {
  CreateProjectInput,
  Project,
  ProjectCategory,
  ProjectPriority,
  ProjectStatus,
} from '../../../services/projectService'
import { CATEGORIES } from './projectConfig'

interface ProjectFormModalProps {
  isDark: boolean
  isOpen: boolean
  editingProject: Project | null
  isSubmitting: boolean
  onClose: () => void
  onSubmit: (payload: CreateProjectInput) => Promise<void>
  onValidationError: (message: string) => void
}

export default function ProjectFormModal({
  isDark,
  isOpen,
  editingProject,
  isSubmitting,
  onClose,
  onSubmit,
  onValidationError,
}: ProjectFormModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  useAccessibleModal(isOpen, modalRef, onClose)

  const [formTitle, setFormTitle] = useState('')
  const [formClientName, setFormClientName] = useState('')
  const [formClientEmail, setFormClientEmail] = useState('')
  const [formCategory, setFormCategory] = useState<ProjectCategory>('Desarrollo Web')
  const [formStatus, setFormStatus] = useState<ProjectStatus>('planificacion')
  const [formPriority, setFormPriority] = useState<ProjectPriority>('media')
  const [formBudget, setFormBudget] = useState('0')
  const [formSpent, setFormSpent] = useState('0')
  const [formProgress, setFormProgress] = useState(0)
  const [formStartDate, setFormStartDate] = useState('')
  const [formDeadline, setFormDeadline] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formTechInput, setFormTechInput] = useState('')
  const [formTechs, setFormTechs] = useState<string[]>([])
  const [formDeliverableInput, setFormDeliverableInput] = useState('')
  const [formDeliverables, setFormDeliverables] = useState<string[]>([])
  const [formRepoUrl, setFormRepoUrl] = useState('')
  const [formLiveUrl, setFormLiveUrl] = useState('')
  const [formNotes, setFormNotes] = useState('')

  useEffect(() => {
    if (!isOpen) return
    if (editingProject) {
      setFormTitle(editingProject.title)
      setFormClientName(editingProject.client_name)
      setFormClientEmail(editingProject.client_email || '')
      setFormCategory(editingProject.category)
      setFormStatus(editingProject.status)
      setFormPriority(editingProject.priority)
      setFormBudget(String(editingProject.budget || 0))
      setFormSpent(String(editingProject.spent || 0))
      setFormProgress(editingProject.progress || 0)
      setFormStartDate(editingProject.start_date || '')
      setFormDeadline(editingProject.deadline || '')
      setFormDescription(editingProject.description || '')
      setFormTechInput('')
      setFormTechs(editingProject.technologies || [])
      setFormDeliverableInput('')
      setFormDeliverables(editingProject.deliverables || [])
      setFormRepoUrl(editingProject.repository_url || '')
      setFormLiveUrl(editingProject.live_url || '')
      setFormNotes(editingProject.notes || '')
    } else {
      setFormTitle('')
      setFormClientName('')
      setFormClientEmail('')
      setFormCategory('Desarrollo Web')
      setFormStatus('planificacion')
      setFormPriority('media')
      setFormBudget('0')
      setFormSpent('0')
      setFormProgress(0)
      setFormStartDate(new Date().toISOString().split('T')[0])
      setFormDeadline('')
      setFormDescription('')
      setFormTechInput('')
      setFormTechs(['React', 'TypeScript', 'PostgreSQL'])
      setFormDeliverableInput('')
      setFormDeliverables(['Diseño y arquitectura', 'Desarrollo MVP'])
      setFormRepoUrl('')
      setFormLiveUrl('')
      setFormNotes('')
    }
  }, [isOpen, editingProject])

  if (!isOpen) return null

  const handleAddTech = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return
    e.preventDefault()
    const clean = formTechInput.trim()
    if (clean && !formTechs.includes(clean)) {
      setFormTechs([...formTechs, clean])
      setFormTechInput('')
    }
  }

  const handleAddDeliverable = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return
    e.preventDefault()
    const clean = formDeliverableInput.trim()
    if (clean && !formDeliverables.includes(clean)) {
      setFormDeliverables([...formDeliverables, clean])
      setFormDeliverableInput('')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formTitle.trim() || !formClientName.trim()) {
      onValidationError('El título del proyecto y el nombre del cliente son obligatorios.')
      return
    }

    await onSubmit({
      title: formTitle,
      client_name: formClientName,
      client_email: formClientEmail || undefined,
      category: formCategory,
      status: formStatus,
      priority: formPriority,
      budget: Number(formBudget) || 0,
      spent: Number(formSpent) || 0,
      progress: formProgress,
      start_date: formStartDate || undefined,
      deadline: formDeadline || undefined,
      description: formDescription || undefined,
      technologies: formTechs,
      deliverables: formDeliverables,
      repository_url: formRepoUrl || undefined,
      live_url: formLiveUrl || undefined,
      notes: formNotes || undefined,
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={editingProject ? 'Editar Proyecto' : 'Nuevo Proyecto'}
        tabIndex={-1}
        className={`max-w-2xl w-full rounded-3xl border shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden transition-all outline-none ${
          isDark
            ? 'bg-gray-900 border-gray-800 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 p-4 sm:p-6 pb-4 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-md shrink-0">
              <FolderGit2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold truncate">
                {editingProject ? 'Editar Proyecto' : 'Nuevo Proyecto'}
              </h3>
              <p className="text-xs text-gray-400 truncate">
                Almacenamiento estructurado en PostgreSQL con RLS
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Row 1: Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Título del Proyecto *
              </label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ej. Plataforma SaaS de Telemetría IoT"
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Categoría
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as ProjectCategory)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                }`}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Client & Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Cliente / Empresa *
              </label>
              <input
                type="text"
                required
                value={formClientName}
                onChange={(e) => setFormClientName(e.target.value)}
                placeholder="Ej. AgroTech Solutions"
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Email de Contacto del Cliente
              </label>
              <input
                type="email"
                value={formClientEmail}
                onChange={(e) => setFormClientEmail(e.target.value)}
                placeholder="contacto@cliente.com"
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                }`}
              />
            </div>
          </div>

          {/* Row 3: Status, Priority & Progress */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Estado Actual
              </label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as ProjectStatus)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                }`}
              >
                <option value="planificacion">Planificación</option>
                <option value="en_progreso">En Progreso</option>
                <option value="revision">En Revisión</option>
                <option value="completado">Completado</option>
                <option value="pausado">Pausado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Prioridad
              </label>
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value as ProjectPriority)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                }`}
              >
                <option value="baja">Baja</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
                <option value="critica">Crítica</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold">Progreso</label>
                <span className="font-mono text-xs font-bold text-cyan-400">
                  {formProgress}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={formProgress}
                onChange={(e) => setFormProgress(Number(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Row 4: Budget & Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Presupuesto ($USD)
              </label>
              <input
                type="number"
                min={0}
                step={100}
                value={formBudget}
                onChange={(e) => setFormBudget(e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                  isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Gasto Ejecutado ($USD)
              </label>
              <input
                type="number"
                min={0}
                step={100}
                value={formSpent}
                onChange={(e) => setFormSpent(e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                  isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Fecha Inicio
              </label>
              <input
                type="date"
                value={formStartDate}
                onChange={(e) => setFormStartDate(e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                  isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Fecha Entrega / Deadline
              </label>
              <input
                type="date"
                value={formDeadline}
                onChange={(e) => setFormDeadline(e.target.value)}
                className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                  isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                }`}
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Descripción del Proyecto
            </label>
            <textarea
              rows={3}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Alcance, objetivos clave y especificaciones técnicas..."
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs border leading-relaxed ${
                isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
              }`}
            />
          </div>

          {/* Technologies Tag Input */}
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Stack Tecnológico (Presiona Enter o Añadir)
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={formTechInput}
                onChange={(e) => setFormTechInput(e.target.value)}
                onKeyDown={handleAddTech}
                placeholder="Ej. React, Go, Docker, PostgreSQL..."
                className={`flex-1 px-3.5 py-2 rounded-xl text-xs border ${
                  isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                }`}
              />
              <button
                type="button"
                onClick={handleAddTech}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
              >
                Añadir
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {formTechs.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                >
                  <span>{t}</span>
                  <button
                    type="button"
                    onClick={() => setFormTechs(formTechs.filter((item) => item !== t))}
                    className="text-cyan-400 hover:text-white ml-0.5"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Deliverables Input */}
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Entregables e Hitos Clave
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={formDeliverableInput}
                onChange={(e) => setFormDeliverableInput(e.target.value)}
                onKeyDown={handleAddDeliverable}
                placeholder="Ej. Autenticación OAuth, API GraphQL..."
                className={`flex-1 px-3.5 py-2 rounded-xl text-xs border ${
                  isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                }`}
              />
              <button
                type="button"
                onClick={handleAddDeliverable}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
              >
                Añadir
              </button>
            </div>
            <div className="space-y-1">
              {formDeliverables.map((d, idx) => (
                <div
                  key={`${d}-${idx}`}
                  className={`flex items-center justify-between p-2 rounded-xl text-xs border ${
                    isDark ? 'bg-gray-950/40 border-gray-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckSquare className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                    <span className="break-words min-w-0">{d}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormDeliverables(formDeliverables.filter((item) => item !== d))}
                    className="text-gray-400 hover:text-red-400 text-xs px-1"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* URLs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                URL Repositorio (GitHub/GitLab)
              </label>
              <input
                type="url"
                value={formRepoUrl}
                onChange={(e) => setFormRepoUrl(e.target.value)}
                placeholder="https://github.com/foschidesk/..."
                className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                  isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                URL Demo / Producción
              </label>
              <input
                type="url"
                value={formLiveUrl}
                onChange={(e) => setFormLiveUrl(e.target.value)}
                placeholder="https://proyecto.foschidesk.io"
                className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                  isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                }`}
              />
            </div>
          </div>

          {/* Submit Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
                isDark
                  ? 'border-gray-700 text-gray-300 hover:bg-gray-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold rounded-xl text-xs shadow-lg shadow-cyan-500/25 flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Guardando en PostgreSQL...</span>
                </>
              ) : (
                <span>{editingProject ? 'Guardar Cambios' : 'Crear Proyecto'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
