import {
  Clock,
  Edit3,
  Eye,
  FolderArchive,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type { Project } from '../../../services/projectService'
import { STATUS_LABELS, type ProjectDetailTab } from './projectConfig'

interface ProjectTableViewProps {
  isDark: boolean
  projects: Project[]
  onOpenDetail: (project: Project, tab?: ProjectDetailTab) => void
  onOpenAiReport: (project: Project) => void
  onSharePortal: (project: Project) => void
  onEdit: (project: Project) => void
  onDelete: (project: Project) => void
}

export default function ProjectTableView({
  isDark,
  projects,
  onOpenDetail,
  onOpenAiReport,
  onSharePortal,
  onEdit,
  onDelete,
}: ProjectTableViewProps) {
  return (
    <div
      className={`rounded-3xl border overflow-hidden transition-all ${
        isDark
          ? 'bg-gray-900/80 border-gray-800'
          : 'bg-white border-slate-200 shadow-sm'
      }`}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr
              className={`border-b text-[11px] font-semibold uppercase tracking-wider ${
                isDark
                  ? 'border-gray-800 bg-gray-950/60 text-gray-400'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <th className="py-3.5 px-6">Proyecto</th>
              <th className="py-3.5 px-4">Cliente</th>
              <th className="py-3.5 px-4">Categoría</th>
              <th className="py-3.5 px-4">Estado</th>
              <th className="py-3.5 px-4">Progreso</th>
              <th className="py-3.5 px-4">Presupuesto</th>
              <th className="py-3.5 px-4">Entrega</th>
              <th className="py-3.5 px-6 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800/40 dark:divide-gray-800 text-xs">
            {projects.map((p) => {
              const statusMeta = STATUS_LABELS[p.status] || STATUS_LABELS.planificacion
              return (
                <tr
                  key={p.id}
                  className={`transition-colors ${
                    isDark ? 'hover:bg-gray-800/40' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="py-4 px-6 font-semibold">
                    <span
                      onClick={() => onOpenDetail(p, 'overview')}
                      className="hover:underline cursor-pointer flex items-center gap-1.5"
                    >
                      {p.title}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-gray-400">
                    <span className="font-medium text-slate-700 dark:text-gray-300">
                      {p.client_name}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {p.category}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        isDark ? statusMeta.bgDark : statusMeta.bgLight
                      }`}
                    >
                      {statusMeta.label}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-2 w-28">
                      <div className="flex-1 h-1.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                        <div
                          className="h-full bg-cyan-500 rounded-full"
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] font-bold text-cyan-500">
                        {p.progress}%
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-4 font-mono font-medium">
                    ${Number(p.budget || 0).toLocaleString()} USD
                  </td>
                  <td className="py-4 px-4 text-gray-400">
                    {p.deadline
                      ? new Date(p.deadline).toLocaleDateString('es-ES', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '—'}
                  </td>
                  <td className="py-4 px-6 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenAiReport(p)}
                        className="p-1.5 rounded-lg text-purple-400 hover:bg-purple-500/10"
                        title="Reporte IA"
                      >
                        <Sparkles className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSharePortal(p)}
                        className="p-1.5 rounded-lg text-cyan-400 hover:bg-cyan-500/10"
                        title="Portal de Cliente"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(p, 'files')}
                        className="p-1.5 rounded-lg text-purple-400 hover:bg-purple-500/10"
                        title="Archivos & Mockups (Storage)"
                      >
                        <FolderArchive className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(p, 'time')}
                        className="p-1.5 rounded-lg text-cyan-400 hover:bg-cyan-500/10"
                        title="Control de Horas (Time Tracking)"
                      >
                        <Clock className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(p, 'overview')}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-cyan-400 hover:bg-cyan-500/10"
                        title="Ver detalles"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(p)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-cyan-400 hover:bg-cyan-500/10"
                        title="Editar"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(p)}
                        className="p-1.5 rounded-lg text-red-400 hover:text-red-500 hover:bg-red-500/10"
                        title="Eliminar"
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
    </div>
  )
}
