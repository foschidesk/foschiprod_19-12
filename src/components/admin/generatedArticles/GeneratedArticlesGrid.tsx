import { Check, CheckCircle2, Clock, Copy, Cpu, Download, Eye, Trash2, XCircle } from 'lucide-react'
import type { GeneratedArticle } from '../../../services/backend'
import { formatGenerationDate } from './generatedArticlesUtils'

interface GeneratedArticlesGridProps {
  articles: GeneratedArticle[]
  isDark: boolean
  copiedId: string | null
  deleteConfirmId: string | null
  onSelectArticle: (article: GeneratedArticle) => void
  onCopy: (id: string, text: string) => void
  onDownload: (article: GeneratedArticle) => void
  onRequestDelete: (id: string | null) => void
  onConfirmDelete: (id: string) => void
}

export function GeneratedArticlesGrid({
  articles,
  isDark,
  copiedId,
  deleteConfirmId,
  onSelectArticle,
  onCopy,
  onDownload,
  onRequestDelete,
  onConfirmDelete,
}: GeneratedArticlesGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {articles.map((item) => {
        const isError = item.status === 'error'
        const isGroq = item.ai_provider === 'groq'
        const displayTitle = item.title || item.topic || 'Sin título'

        return (
          <div
            key={item.id}
            className={`border rounded-2xl p-5 flex flex-col justify-between transition-all group hover:shadow-lg ${
              isDark
                ? isError
                  ? 'bg-gray-900/60 border-red-900/40 hover:border-red-500/40'
                  : 'bg-gray-900/60 border-gray-800 hover:border-cyan-500/40'
                : isError
                  ? 'bg-white border-red-200 hover:border-red-400 shadow-xs'
                  : 'bg-white border-slate-200 hover:border-cyan-400 shadow-xs'
            }`}
          >
            <div>
              {/* Header Chips */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                    isGroq
                      ? isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-800'
                      : isDark ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-800'
                  }`}>
                    <Cpu className="w-3 h-3" />
                    {isGroq ? 'Groq' : 'Gemini'}
                  </span>

                  {isError ? (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                      isDark ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-red-50 border-red-200 text-red-700'
                    }`}>
                      <XCircle className="w-3 h-3" />
                      Error
                    </span>
                  ) : (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                      isDark ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    }`}>
                      <CheckCircle2 className="w-3 h-3" />
                      Completado
                    </span>
                  )}
                </div>

                <span className={`text-[11px] whitespace-nowrap ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
                  {formatGenerationDate(item.created_at)}
                </span>
              </div>

              {/* Title */}
              <h3
                onClick={() => onSelectArticle(item)}
                className={`text-base font-bold transition-colors line-clamp-2 cursor-pointer mb-2 ${
                  isDark ? 'text-white hover:text-cyan-300' : 'text-slate-900 hover:text-cyan-700'
                }`}
                title={displayTitle}
              >
                {displayTitle}
              </h3>

              {/* Model & Category */}
              <div className="flex flex-wrap items-center gap-2 mb-3 text-[11px]">
                {item.model_used && (
                  <span className={`px-2 py-0.5 border rounded font-mono truncate max-w-[200px] ${
                    isDark ? 'bg-gray-950 border-gray-800 text-gray-400' : 'bg-slate-100 border-slate-200 text-slate-700'
                  }`} title={item.model_used}>
                    {item.model_used}
                  </span>
                )}
                {item.category && (
                  <span className={`px-2 py-0.5 rounded font-medium ${
                    isDark ? 'bg-gray-800/80 text-gray-300' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {item.category}
                  </span>
                )}
                {item.generation_time_ms ? (
                  <span className={`flex items-center gap-1 font-mono ${
                    isDark ? 'text-gray-400' : 'text-slate-500'
                  }`}>
                    <Clock className="w-3 h-3 text-cyan-500" />
                    {(item.generation_time_ms / 1000).toFixed(1)}s
                  </span>
                ) : null}
              </div>

              {/* Excerpt / Error snippet */}
              {isError ? (
                <div className={`p-3 rounded-xl text-xs line-clamp-3 font-mono border ${
                  isDark ? 'bg-red-950/30 border-red-900/40 text-red-300' : 'bg-red-50 border-red-200 text-red-700'
                }`}>
                  {item.error_message || 'Fallo de inferencia o rate limit excedido.'}
                </div>
              ) : (
                <p className={`text-xs line-clamp-3 leading-relaxed mb-4 ${
                  isDark ? 'text-gray-400' : 'text-slate-600'
                }`}>
                  {item.content?.replace(/#+\s+/g, '').replace(/[*_`]/g, '').trim()}
                </p>
              )}
            </div>

            {/* Actions Footer */}
            <div className={`pt-4 border-t flex flex-wrap items-center justify-between gap-2 text-xs ${
              isDark ? 'border-gray-800/80' : 'border-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => onSelectArticle(item)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors font-medium border ${
                  isDark
                    ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-200'
                    : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700 shadow-xs'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-cyan-500" />
                <span>Ver Detalles</span>
              </button>

              <div className="flex items-center gap-1">
                {!isError && (
                  <>
                    <button
                      type="button"
                      onClick={() => onCopy(item.id, item.content || '')}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        isDark
                          ? 'text-gray-400 hover:text-white bg-gray-950 hover:bg-gray-800 border-gray-800'
                          : 'text-slate-500 hover:text-slate-900 bg-white hover:bg-slate-50 border-slate-300 shadow-xs'
                      }`}
                      title="Copiar texto"
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownload(item)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        isDark
                          ? 'text-gray-400 hover:text-white bg-gray-950 hover:bg-gray-800 border-gray-800'
                          : 'text-slate-500 hover:text-slate-900 bg-white hover:bg-slate-50 border-slate-300 shadow-xs'
                      }`}
                      title="Descargar archivo Markdown (.md)"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-500" />
                    </button>
                  </>
                )}

                {deleteConfirmId === item.id ? (
                  <div className="flex items-center gap-1 p-1 border rounded-lg bg-red-500/10 border-red-500/30">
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
                    className={`p-1.5 rounded-lg border transition-colors ${
                      isDark
                        ? 'text-gray-500 hover:text-red-400 bg-gray-950 hover:bg-gray-800 border-gray-800'
                        : 'text-slate-400 hover:text-red-600 bg-white hover:bg-slate-50 border-slate-300 shadow-xs'
                    }`}
                    title="Eliminar de la base de datos"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
