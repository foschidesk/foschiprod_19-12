import {
  Building2,
  Clock,
  Edit3,
  FolderArchive,
  MessageSquare,
  Share2,
  Sparkles,
} from 'lucide-react'
import type { Project, ProjectStatus } from '../../../services/projectService'
import {
  KANBAN_COLUMNS,
  PRIORITY_LABELS,
  type ProjectDetailTab,
} from './projectConfig'

interface ProjectKanbanBoardProps {
  isDark: boolean
  projects: Project[]
  draggingProjectId: string | null
  dragOverCol: ProjectStatus | null
  onSetDraggingProjectId: (id: string | null) => void
  onSetDragOverCol: (status: ProjectStatus | null) => void
  onMoveColumn: (projectId: string, newStatus: ProjectStatus) => void
  onOpenDetail: (project: Project, tab?: ProjectDetailTab) => void
  onOpenAiReport: (project: Project) => void
  onSharePortal: (project: Project) => void
  onEdit: (project: Project) => void
}

export default function ProjectKanbanBoard({
  isDark,
  projects,
  draggingProjectId,
  dragOverCol,
  onSetDraggingProjectId,
  onSetDragOverCol,
  onMoveColumn,
  onOpenDetail,
  onOpenAiReport,
  onSharePortal,
  onEdit,
}: ProjectKanbanBoardProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
      {KANBAN_COLUMNS.map((col) => {
        const colProjects = projects.filter((p) => p.status === col.id)
        const colBudget = colProjects.reduce(
          (acc, curr) => acc + (Number(curr.budget) || 0),
          0
        )
        const isOver = dragOverCol === col.id

        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              e.preventDefault()
              if (dragOverCol !== col.id) onSetDragOverCol(col.id)
            }}
            onDragLeave={() => {
              if (dragOverCol === col.id) onSetDragOverCol(null)
            }}
            onDrop={(e) => {
              e.preventDefault()
              const pId = e.dataTransfer.getData('text/plain') || draggingProjectId
              if (pId) onMoveColumn(pId, col.id)
            }}
            className={`rounded-3xl border p-4 transition-all duration-200 flex flex-col min-h-[500px] ${
              isOver
                ? isDark
                  ? 'border-cyan-500 bg-cyan-950/20 ring-2 ring-cyan-500/30'
                  : 'border-cyan-500 bg-cyan-50/60 ring-2 ring-cyan-500/30'
                : isDark
                ? 'bg-gray-900/50 border-gray-800/90'
                : 'bg-slate-100/70 border-slate-200'
            }`}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-700/30 dark:border-gray-800 mb-3">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    col.id === 'planificacion'
                      ? 'bg-amber-400'
                      : col.id === 'en_progreso'
                      ? 'bg-cyan-400 animate-pulse'
                      : col.id === 'revision'
                      ? 'bg-purple-400'
                      : 'bg-emerald-400'
                  }`}
                />
                <h3
                  className={`text-xs font-bold uppercase tracking-wider ${col.color}`}
                >
                  {col.title}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                  {colProjects.length}
                </span>
              </div>

              <span className="text-[10px] font-mono text-gray-400">
                ${colBudget.toLocaleString()}
              </span>
            </div>

            {/* Column Cards */}
            <div className="space-y-3 flex-1">
              {colProjects.map((p) => {
                const priorityMeta = PRIORITY_LABELS[p.priority] || PRIORITY_LABELS.media
                const isDragging = draggingProjectId === p.id

                return (
                  <div
                    key={p.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', p.id)
                      onSetDraggingProjectId(p.id)
                    }}
                    onDragEnd={() => {
                      onSetDraggingProjectId(null)
                      onSetDragOverCol(null)
                    }}
                    className={`rounded-2xl border p-4 transition-all cursor-grab active:cursor-grabbing hover:shadow-md ${
                      isDragging
                        ? 'opacity-40 scale-95 border-dashed border-cyan-500'
                        : isDark
                        ? 'bg-gray-900 border-gray-800 hover:border-gray-700'
                        : 'bg-white border-slate-200 shadow-xs hover:border-slate-300'
                    }`}
                  >
                    {/* Top: Category & Priority */}
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400 truncate max-w-[130px]">
                        {p.category}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.2 rounded border ${priorityMeta.badgeClass}`}
                      >
                        {priorityMeta.label}
                      </span>
                    </div>

                    {/* Title & Client */}
                    <h4
                      onClick={() => onOpenDetail(p, 'overview')}
                      className={`font-bold text-xs line-clamp-2 cursor-pointer transition-colors ${
                        isDark
                          ? 'text-white hover:text-cyan-400'
                          : 'text-slate-900 hover:text-cyan-600'
                      }`}
                    >
                      {p.title}
                    </h4>

                    <div className="flex items-center gap-1.5 mt-1 text-[11px] text-gray-400">
                      <Building2 className="w-3 h-3 text-cyan-500 shrink-0" />
                      <span className="truncate">{p.client_name}</span>
                    </div>

                    {/* Progress */}
                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[10px] mb-1">
                        <span className="text-gray-400">Progreso</span>
                        <span className="font-mono font-bold text-cyan-500">
                          {p.progress}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full"
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                    </div>

                    {/* Quick action buttons on card */}
                    <div className="flex items-center justify-between gap-1 mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800/80">
                      <div className="flex items-center gap-0.5">
                        {col.id !== 'planificacion' && (
                          <button
                            type="button"
                            onClick={() => {
                              const idx = KANBAN_COLUMNS.findIndex((c) => c.id === col.id)
                              if (idx > 0) onMoveColumn(p.id, KANBAN_COLUMNS[idx - 1].id)
                            }}
                            className="w-5 h-5 rounded hover:bg-gray-200 dark:hover:bg-gray-800 flex items-center justify-center text-gray-400 hover:text-white text-xs"
                            title="Mover a columna anterior"
                          >
                            ←
                          </button>
                        )}
                        {col.id !== 'completado' && (
                          <button
                            type="button"
                            onClick={() => {
                              const idx = KANBAN_COLUMNS.findIndex((c) => c.id === col.id)
                              if (idx < KANBAN_COLUMNS.length - 1) {
                                onMoveColumn(p.id, KANBAN_COLUMNS[idx + 1].id)
                              }
                            }}
                            className="w-5 h-5 rounded hover:bg-gray-200 dark:hover:bg-gray-800 flex items-center justify-center text-gray-400 hover:text-white text-xs"
                            title="Mover a columna siguiente"
                          >
                            →
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(p, 'files')}
                          className="p-1 rounded-md text-purple-400 hover:bg-purple-500/10 transition-colors"
                          title="Archivos y Mockups (Storage)"
                        >
                          <FolderArchive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDetail(p, 'time')}
                          className="p-1 rounded-md text-cyan-400 hover:bg-cyan-500/10 transition-colors"
                          title="Control de Horas (Time Tracking)"
                        >
                          <Clock className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDetail(p, 'feedback')}
                          className="p-1 rounded-md text-amber-400 hover:bg-amber-500/10 transition-colors"
                          title="Feedback y Aprobaciones del Cliente"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenAiReport(p)}
                          className="p-1 rounded-md text-purple-400 hover:bg-purple-500/10 transition-colors"
                          title="Generar Sprint Update con IA"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSharePortal(p)}
                          className="p-1 rounded-md text-cyan-400 hover:bg-cyan-500/10 transition-colors"
                          title="Compartir Portal de Cliente"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(p)}
                          className="p-1 rounded-md text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                          title="Editar"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}

              {colProjects.length === 0 && (
                <div className="py-10 text-center border-2 border-dashed border-gray-700/30 dark:border-gray-800/80 rounded-2xl text-[11px] text-gray-400">
                  Arrastra proyectos aquí
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
