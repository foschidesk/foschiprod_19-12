import { useRef } from 'react'
import {
  Building2,
  CheckCircle2,
  Clock,
  FolderArchive,
  LayoutGrid,
  MessageSquare,
  Share2,
  Sparkles,
  X,
} from 'lucide-react'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import type { Project } from '../../../services/projectService'
import ProjectFilesManager from '../ProjectFilesManager'
import ProjectTimeTracker from '../ProjectTimeTracker'
import ProjectFeedbackSection from '../../portal/ProjectFeedbackSection'
import { STATUS_LABELS, type ProjectDetailTab } from './projectConfig'

interface ProjectDetailModalProps {
  isDark: boolean
  project: Project | null
  activeTab: ProjectDetailTab
  onTabChange: (tab: ProjectDetailTab) => void
  onClose: () => void
  onOpenAiReport: (project: Project) => void
  onSharePortal: (project: Project) => void
  onEdit: (project: Project) => void
  onTotalCostChange: (projectId: string, newSpent: number) => void
}

export default function ProjectDetailModal({
  isDark,
  project,
  activeTab,
  onTabChange,
  onClose,
  onOpenAiReport,
  onSharePortal,
  onEdit,
  onTotalCostChange,
}: ProjectDetailModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  useAccessibleModal(Boolean(project), modalRef, onClose)

  if (!project) return null

  const statusMeta = STATUS_LABELS[project.status] || STATUS_LABELS.planificacion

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
        aria-label={`Detalle del proyecto ${project.title}`}
        tabIndex={-1}
        className={`max-w-4xl w-full rounded-3xl border shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden transition-all outline-none ${
          isDark
            ? 'bg-gray-900 border-gray-800 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="shrink-0 p-4 sm:p-6 pb-4 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  {project.category}
                </span>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                    isDark ? statusMeta.bgDark : statusMeta.bgLight
                  }`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold break-words">{project.title}</h3>
              <p className="text-xs text-gray-400 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <Building2 className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                <span className="break-words">{project.client_name}</span>
                {project.client_email && (
                  <>
                    <span className="hidden sm:inline">•</span>
                    <a
                      href={`mailto:${project.client_email}`}
                      className="text-cyan-400 hover:underline break-all"
                    >
                      {project.client_email}
                    </a>
                  </>
                )}
              </p>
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

          {/* Modal Tabs Navigation */}
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-200/70 dark:border-gray-800/70 overflow-x-auto">
            <button
              type="button"
              onClick={() => onTabChange('overview')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'overview'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : isDark
                  ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>Visión General & Entregables</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('files')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'files'
                  ? 'bg-purple-600 text-white shadow-md'
                  : isDark
                  ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <FolderArchive className="w-4 h-4 text-purple-300 shrink-0" />
              <span>Archivos & Mockups (Storage)</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('time')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'time'
                  ? 'bg-cyan-600 text-white shadow-md'
                  : isDark
                  ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Clock className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>Control de Horas (Time Tracking)</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('feedback')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'feedback'
                  ? 'bg-amber-600 text-white shadow-md'
                  : isDark
                  ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <MessageSquare className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Feedback & Revisiones</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {project.description && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  Descripción del Proyecto
                </h4>
                <p
                  className={`text-xs leading-relaxed ${
                    isDark ? 'text-gray-300' : 'text-slate-700'
                  }`}
                >
                  {project.description}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div
                className={`p-3 rounded-2xl border ${
                  isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <span className="text-[10px] text-gray-400 block mb-1">Presupuesto</span>
                <span className="font-mono font-bold text-sm text-emerald-400">
                  ${Number(project.budget || 0).toLocaleString()} USD
                </span>
              </div>

              <div
                className={`p-3 rounded-2xl border ${
                  isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <span className="text-[10px] text-gray-400 block mb-1">Gasto Ejecutado</span>
                <span className="font-mono font-bold text-sm text-cyan-400">
                  ${Number(project.spent || 0).toLocaleString()} USD
                </span>
              </div>

              <div
                className={`p-3 rounded-2xl border ${
                  isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <span className="text-[10px] text-gray-400 block mb-1">Fecha Inicio</span>
                <span className="text-xs font-medium">
                  {project.start_date
                    ? new Date(project.start_date).toLocaleDateString('es-ES')
                    : '—'}
                </span>
              </div>

              <div
                className={`p-3 rounded-2xl border ${
                  isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <span className="text-[10px] text-gray-400 block mb-1">Fecha Límite</span>
                <span className="text-xs font-medium text-amber-400">
                  {project.deadline
                    ? new Date(project.deadline).toLocaleDateString('es-ES')
                    : '—'}
                </span>
              </div>
            </div>

            {project.deliverables && project.deliverables.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  Entregables e Hitos Acordados
                </h4>
                <div className="space-y-1.5">
                  {project.deliverables.map((d, i) => (
                    <div
                      key={`${d}-${i}`}
                      className={`p-2.5 rounded-xl text-xs border flex items-center gap-2.5 ${
                        isDark
                          ? 'bg-gray-950/40 border-gray-800 text-gray-200'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{d}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {project.technologies && project.technologies.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                  Stack Tecnológico
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {project.technologies.map((t) => (
                    <span
                      key={t}
                      className="px-3 py-1 rounded-xl text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAiReport(project)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-purple-500/15 text-purple-400 hover:bg-purple-500/25 border border-purple-500/30 flex items-center gap-1.5 shadow-sm"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generar Reporte IA</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSharePortal(project)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 text-cyan-400 hover:bg-cyan-500/25 border border-cyan-500/30 flex items-center gap-1.5 shadow-sm"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Portal Cliente</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onEdit(project)
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl text-xs font-semibold shadow-md"
                >
                  Editar Proyecto
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FILES & MOCKUPS */}
        {activeTab === 'files' && (
          <ProjectFilesManager
            projectId={project.id}
            projectTitle={project.title}
          />
        )}

        {/* TAB 3: TIME TRACKING */}
        {activeTab === 'time' && (
          <ProjectTimeTracker
            projectId={project.id}
            projectTitle={project.title}
            contractedBudget={project.budget}
            onTotalCostChange={(newSpent) =>
              onTotalCostChange(project.id, Math.round(newSpent))
            }
          />
        )}

        {/* TAB 4: CLIENT FEEDBACK */}
        {activeTab === 'feedback' && (
          <ProjectFeedbackSection
            projectId={project.id}
            isClientView={false}
            deliverables={project.deliverables || []}
          />
        )}
        </div>
      </div>
    </div>
  )
}
