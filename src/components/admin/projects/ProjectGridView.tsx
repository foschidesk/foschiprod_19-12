import {
  Building2,
  Calendar,
  Clock,
  Edit3,
  Eye,
  FolderArchive,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type { Project } from '../../../services/projectService'
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  type ProjectDetailTab,
} from './projectConfig'

interface ProjectGridViewProps {
  isDark: boolean
  projects: Project[]
  onQuickProgress: (project: Project, delta: number) => void
  onOpenDetail: (project: Project, tab?: ProjectDetailTab) => void
  onOpenAiReport: (project: Project) => void
  onSharePortal: (project: Project) => void
  onEdit: (project: Project) => void
  onDelete: (project: Project) => void
}

export default function ProjectGridView({
  isDark,
  projects,
  onQuickProgress,
  onOpenDetail,
  onOpenAiReport,
  onSharePortal,
  onEdit,
  onDelete,
}: ProjectGridViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {projects.map((p) => {
        const statusMeta = STATUS_LABELS[p.status] || STATUS_LABELS.planificacion
        const priorityMeta = PRIORITY_LABELS[p.priority] || PRIORITY_LABELS.media

        return (
          <div
            key={p.id}
            className={`rounded-3xl border p-5 flex flex-col justify-between transition-all duration-200 hover:shadow-xl group ${
              isDark
                ? 'bg-gray-900/70 border-gray-800 hover:border-gray-700 hover:bg-gray-900/95'
                : 'bg-white border-slate-200 shadow-xs hover:border-slate-300 hover:shadow-slate-200/60'
            }`}
          >
            <div>
              {/* Top Badges */}
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 border border-indigo-500/20 truncate">
                  {p.category}
                </span>

                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${priorityMeta.badgeClass}`}
                  >
                    {priorityMeta.label}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      isDark ? statusMeta.bgDark : statusMeta.bgLight
                    }`}
                  >
                    {statusMeta.label}
                  </span>
                </div>
              </div>

              {/* Title & Client */}
              <h3
                onClick={() => onOpenDetail(p, 'overview')}
                className={`font-bold text-base line-clamp-1 cursor-pointer transition-colors ${
                  isDark
                    ? 'text-white group-hover:text-cyan-400'
                    : 'text-slate-900 group-hover:text-cyan-600'
                }`}
              >
                {p.title}
              </h3>

              <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-500 dark:text-gray-400">
                <Building2 className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                <span className="font-medium truncate">{p.client_name}</span>
              </div>

              {/* Description */}
              {p.description && (
                <p
                  className={`text-xs mt-2.5 line-clamp-2 leading-relaxed ${
                    isDark ? 'text-gray-400' : 'text-slate-600'
                  }`}
                >
                  {p.description}
                </p>
              )}

              {/* Progress Bar with Quick Action */}
              <div className="mt-4 pt-4 border-t border-dashed border-gray-700/40 dark:border-gray-800/80">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span
                    className={`font-medium ${
                      isDark ? 'text-gray-300' : 'text-slate-700'
                    }`}
                  >
                    Progreso General
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onQuickProgress(p, -10)}
                      className="w-5 h-5 rounded bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 flex items-center justify-center text-xs font-bold leading-none"
                      title="-10% progreso"
                    >
                      -
                    </button>
                    <span className="font-mono font-bold text-xs text-cyan-600 dark:text-cyan-400">
                      {p.progress}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onQuickProgress(p, 10)}
                      className="w-5 h-5 rounded bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 flex items-center justify-center text-xs font-bold leading-none"
                      title="+10% progreso"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full transition-all duration-300"
                    style={{ width: `${p.progress}%` }}
                  />
                </div>
              </div>

              {/* Budget & Deadline metrics */}
              <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                <div
                  className={`p-2 rounded-xl border ${
                    isDark
                      ? 'bg-gray-950/40 border-gray-800/60'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <span className="text-[10px] text-gray-400 block">Presupuesto</span>
                  <span
                    className={`font-mono font-bold text-xs ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    ${Number(p.budget || 0).toLocaleString()}{' '}
                    <span className="text-[10px] font-normal text-gray-400">USD</span>
                  </span>
                </div>

                <div
                  className={`p-2 rounded-xl border ${
                    isDark
                      ? 'bg-gray-950/40 border-gray-800/60'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <span className="text-[10px] text-gray-400 block">Entrega</span>
                  <span
                    className={`font-medium text-xs flex items-center gap-1 ${
                      isDark ? 'text-gray-300' : 'text-slate-700'
                    }`}
                  >
                    <Calendar className="w-3 h-3 text-cyan-500" />
                    <span>
                      {p.deadline
                        ? new Date(p.deadline).toLocaleDateString('es-ES', {
                            day: 'numeric',
                            month: 'short',
                          })
                        : 'Sin fecha'}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* Card Actions Footer */}
            <div className="flex items-center justify-between gap-2 mt-5 pt-3 border-t border-gray-200 dark:border-gray-800/80">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpenAiReport(p)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-purple-500/10 text-purple-400 hover:bg-purple-500/20 border border-purple-500/20 flex items-center gap-1.5 transition-all"
                  title="Generar Sprint Update con IA"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Reporte IA</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSharePortal(p)}
                  className="p-1.5 rounded-lg text-cyan-400 hover:bg-cyan-500/10 border border-transparent hover:border-cyan-500/30 transition-all"
                  title="Compartir Portal de Cliente"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpenDetail(p, 'files')}
                  className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                    isDark
                      ? 'text-purple-400 hover:bg-purple-500/10'
                      : 'text-purple-600 hover:bg-purple-50'
                  }`}
                  title="Archivos & Mockups (Storage)"
                >
                  <FolderArchive className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetail(p, 'time')}
                  className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                    isDark
                      ? 'text-cyan-400 hover:bg-cyan-500/10'
                      : 'text-cyan-600 hover:bg-cyan-50'
                  }`}
                  title="Control de Horas (Time Tracking)"
                >
                  <Clock className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetail(p, 'overview')}
                  className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                    isDark
                      ? 'text-gray-300 hover:bg-gray-800'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Ver detalles completos"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(p)}
                  className={`p-1.5 rounded-lg transition-colors ${
                    isDark
                      ? 'text-cyan-400 hover:bg-cyan-500/10'
                      : 'text-cyan-600 hover:bg-cyan-50'
                  }`}
                  title="Editar proyecto"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(p)}
                  className="p-1.5 rounded-lg text-red-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                  title="Eliminar proyecto"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
