import { Check, Copy, Eye, Trash2 } from 'lucide-react'
import type { GeneratedArticle } from '../../../services/backend'
import { formatGenerationDate } from './generatedArticlesUtils'

interface GeneratedArticlesTableProps {
  articles: GeneratedArticle[]
  isDark: boolean
  copiedId: string | null
  deleteConfirmId: string | null
  onSelectArticle: (article: GeneratedArticle) => void
  onCopy: (id: string, text: string) => void
  onRequestDelete: (id: string | null) => void
  onConfirmDelete: (id: string) => void
}

export function GeneratedArticlesTable({
  articles,
  isDark,
  copiedId,
  deleteConfirmId,
  onSelectArticle,
  onCopy,
  onRequestDelete,
  onConfirmDelete,
}: GeneratedArticlesTableProps) {
  return (
    <div className={`border rounded-2xl overflow-hidden transition-colors ${
      isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
    }`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className={`font-semibold border-b uppercase tracking-wider text-[11px] ${
            isDark ? 'bg-gray-950/80 text-gray-400 border-gray-800' : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}>
            <tr>
              <th className="py-3 px-4">Estado & Proveedor</th>
              <th className="py-3 px-4">Título / Tema</th>
              <th className="py-3 px-4">Modelo</th>
              <th className="py-3 px-4">Categoría</th>
              <th className="py-3 px-4">Tiempo</th>
              <th className="py-3 px-4">Fecha</th>
              <th className="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className={`divide-y text-xs ${
            isDark ? 'divide-gray-800/60 text-gray-300' : 'divide-slate-200 text-slate-700'
          }`}>
            {articles.map((item) => {
              const isError = item.status === 'error'
              const isGroq = item.ai_provider === 'groq'
              return (
                <tr key={item.id} className={`transition-colors ${
                  isDark ? 'hover:bg-gray-800/40' : 'hover:bg-slate-50'
                }`}>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {isError ? (
                        <span className="w-2 h-2 rounded-full bg-red-500" title="Error" />
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-emerald-500" title="Completado" />
                      )}
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                        isGroq
                          ? isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-800'
                          : isDark ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-800'
                      }`}>
                        {isGroq ? 'Groq' : 'Gemini'}
                      </span>
                    </div>
                  </td>
                  <td
                    className={`py-3 px-4 max-w-xs font-semibold truncate cursor-pointer transition-colors ${
                      isDark ? 'text-white hover:text-cyan-300' : 'text-slate-900 hover:text-cyan-700'
                    }`}
                    onClick={() => onSelectArticle(item)}
                  >
                    {item.title || item.topic || 'Sin título'}
                  </td>
                  <td className={`py-3 px-4 font-mono text-[11px] truncate max-w-[160px] ${
                    isDark ? 'text-gray-400' : 'text-slate-600'
                  }`}>
                    {item.model_used || '-'}
                  </td>
                  <td className={`py-3 px-4 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                    {item.category || '-'}
                  </td>
                  <td className={`py-3 px-4 font-mono whitespace-nowrap ${
                    isDark ? 'text-gray-400' : 'text-slate-500'
                  }`}>
                    {item.generation_time_ms ? `${(item.generation_time_ms / 1000).toFixed(1)}s` : '-'}
                  </td>
                  <td className={`py-3 px-4 whitespace-nowrap text-[11px] ${
                    isDark ? 'text-gray-500' : 'text-slate-500'
                  }`}>
                    {formatGenerationDate(item.created_at)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectArticle(item)}
                        className={`p-1.5 rounded transition-colors ${
                          isDark ? 'text-gray-300 hover:text-cyan-400 hover:bg-gray-800' : 'text-slate-500 hover:text-cyan-700 hover:bg-slate-100'
                        }`}
                        title="Ver detalles"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {!isError && (
                        <button
                          type="button"
                          onClick={() => onCopy(item.id, item.content || '')}
                          className={`p-1.5 rounded transition-colors ${
                            isDark ? 'text-gray-300 hover:text-white hover:bg-gray-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                          title="Copiar texto"
                        >
                          {copiedId === item.id ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                        </button>
                      )}
                      {deleteConfirmId === item.id ? (
                        <div className="inline-flex items-center gap-1 p-1 border rounded-lg bg-red-500/10 border-red-500/30">
                          <button
                            type="button"
                            onClick={() => onConfirmDelete(item.id)}
                            className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-[10px] font-bold"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(null)}
                            className={`px-1.5 py-0.5 text-[10px] ${isDark ? 'text-gray-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onRequestDelete(item.id)}
                          className={`p-1.5 rounded transition-colors ${
                            isDark ? 'text-gray-500 hover:text-red-400 hover:bg-gray-800' : 'text-slate-400 hover:text-red-600 hover:bg-slate-100'
                          }`}
                          title="Eliminar registro"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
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
