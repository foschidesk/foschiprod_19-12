import { useRef, useState } from 'react'
import { AlertTriangle, Check, CheckCircle2, Clock, Copy, Cpu, Download, ExternalLink, X, XCircle } from 'lucide-react'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import type { GeneratedArticle } from '../../../services/backend'
import { formatGenerationDate } from './generatedArticlesUtils'

interface GeneratedArticleDetailModalProps {
  article: GeneratedArticle | null
  isDark: boolean
  isPublishing: boolean
  onClose: () => void
  onDownload: (article: GeneratedArticle) => void
  onPublishToBlog: (article: GeneratedArticle) => void
}

export function GeneratedArticleDetailModal({
  article,
  isDark,
  isPublishing,
  onClose,
  onDownload,
  onPublishToBlog,
}: GeneratedArticleDetailModalProps) {
  const [modalCopied, setModalCopied] = useState(false)
  const modalRef = useRef<HTMLDivElement | null>(null)
  useAccessibleModal(Boolean(article), modalRef, onClose)

  if (!article) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={article.title || article.topic}
        className={`border rounded-3xl w-full max-w-3xl max-h-[92dvh] flex flex-col shadow-2xl relative overflow-hidden transition-colors ${
          isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className={`shrink-0 p-4 sm:p-6 border-b flex items-start justify-between gap-3 ${
          isDark ? 'border-gray-800 bg-gray-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
                article.ai_provider === 'groq'
                  ? isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-800'
                  : isDark ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-800'
              }`}>
                <Cpu className="w-3.5 h-3.5" />
                {article.ai_provider === 'groq' ? 'Groq AI' : 'Google Gemini'}
              </span>

              {article.status === 'completed' ? (
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium border ${
                  isDark ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Completado
                </span>
              ) : (
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium border ${
                  isDark ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-red-50 border-red-200 text-red-700'
                }`}>
                  <XCircle className="w-3.5 h-3.5" />
                  Error
                </span>
              )}

              <span className={`text-xs flex items-center gap-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                <Clock className="w-3.5 h-3.5 text-gray-500" />
                {formatGenerationDate(article.created_at)}
              </span>
            </div>

            <h3 className={`text-xl sm:text-2xl font-bold leading-snug break-words ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}>
              {article.title || article.topic}
            </h3>

            {article.topic && article.topic !== article.title && (
              <p className={`text-xs break-words ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                <span className={`font-semibold ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>Tema solicitado:</span> {article.topic}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className={`p-2 rounded-full transition-colors shrink-0 ${
              isDark
                ? 'text-gray-400 hover:text-white bg-gray-800/80 hover:bg-gray-800'
                : 'text-slate-400 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
            }`}
            title="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Technical Metadata Row */}
        <div className={`px-4 sm:px-6 py-2.5 border-b flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono ${
          isDark ? 'bg-gray-950 border-gray-800 text-gray-400' : 'bg-slate-100/70 border-slate-200 text-slate-600'
        }`}>
          <div>
            <span className={`font-sans ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>Modelo: </span>
            <span className="text-cyan-500 font-semibold">{article.model_used || 'N/A'}</span>
          </div>
          <div>
            <span className={`font-sans ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>Categoría: </span>
            <span className={`font-semibold ${isDark ? 'text-gray-200' : 'text-slate-800'}`}>{article.category || 'General'}</span>
          </div>
          {article.generation_time_ms && (
            <div>
              <span className={`font-sans ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>Tiempo: </span>
              <span className="text-amber-500 font-semibold">
                {(article.generation_time_ms / 1000).toFixed(2)}s ({article.generation_time_ms} ms)
              </span>
            </div>
          )}
          <div className="min-w-0">
            <span className={`font-sans ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>ID BD: </span>
            <span className="text-gray-400 text-[10px] break-all">{article.id}</span>
          </div>
        </div>

        {/* Modal Body: Article Content */}
        <div className={`p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 text-sm leading-relaxed break-words ${
          isDark ? 'text-gray-300' : 'text-slate-700'
        }`}>
          {article.status === 'error' ? (
            <div className={`p-4 border rounded-2xl space-y-2 ${
              isDark ? 'bg-red-950/40 border-red-900' : 'bg-red-50 border-red-200'
            }`}>
              <div className="flex items-center gap-2 text-red-500 font-semibold text-sm">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                <span>Error al generar contenido</span>
              </div>
              <pre className={`p-3 rounded-xl text-xs font-mono whitespace-pre-wrap break-words border ${
                isDark ? 'bg-black/50 border-red-900/60 text-red-200' : 'bg-white border-red-200 text-red-700'
              }`}>
                {article.error_message || 'Ocurrió un error inesperado durante la inferencia con el proveedor.'}
              </pre>
            </div>
          ) : (
            <div className="space-y-3">
              {article.content?.split('\n\n').map((paragraph, idx) => {
                if (paragraph.startsWith('# ')) {
                  return (
                    <h1 key={idx} className={`text-2xl font-bold pb-2 border-b ${
                      isDark ? 'text-white border-gray-800' : 'text-slate-900 border-slate-200'
                    }`}>
                      {paragraph.replace('# ', '')}
                    </h1>
                  )
                }
                if (paragraph.startsWith('## ')) {
                  return <h2 key={idx} className="text-lg font-bold text-cyan-600 dark:text-cyan-400 mt-4">{paragraph.replace('## ', '')}</h2>
                }
                if (paragraph.startsWith('### ')) {
                  return (
                    <h3 key={idx} className={`text-base font-semibold mt-3 ${
                      isDark ? 'text-white' : 'text-slate-900'
                    }`}>
                      {paragraph.replace('### ', '')}
                    </h3>
                  )
                }
                if (paragraph.startsWith('- ') || paragraph.startsWith('* ')) {
                  return (
                    <ul key={idx} className={`list-disc pl-5 space-y-1 ${
                      isDark ? 'text-gray-300' : 'text-slate-700'
                    }`}>
                      {paragraph.split('\n').map((item, itemIdx) => (
                        <li key={itemIdx}>{item.replace(/^[-*]\s+/, '')}</li>
                      ))}
                    </ul>
                  )
                }
                return (
                  <p key={idx} className={`leading-relaxed ${
                    isDark ? 'text-gray-300' : 'text-slate-700'
                  }`}>
                    {paragraph}
                  </p>
                )
              })}
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className={`shrink-0 p-4 sm:p-5 border-t flex flex-wrap items-center justify-between gap-3 ${
          isDark ? 'border-gray-800 bg-gray-950/80' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(article.content || '')
                setModalCopied(true)
                setTimeout(() => setModalCopied(false), 2000)
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 border ${
                isDark
                  ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
              }`}
            >
              {modalCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{modalCopied ? '¡Copiado!' : 'Copiar Contenido'}</span>
            </button>

            <button
              type="button"
              onClick={() => onDownload(article)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 border ${
                isDark
                  ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
              }`}
            >
              <Download className="w-3.5 h-3.5 text-blue-500" />
              <span>Descargar .md</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {article.status === 'completed' && (
              <button
                type="button"
                onClick={() => onPublishToBlog(article)}
                disabled={isPublishing}
                className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-medium rounded-xl text-xs shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isPublishing ? 'Publicando...' : 'Publicar en Blog'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors border ${
                isDark
                  ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-300'
                  : 'bg-slate-200 hover:bg-slate-300 border-slate-300 text-slate-700'
              }`}
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
