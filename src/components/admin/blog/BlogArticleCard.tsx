import { Edit3, ExternalLink, Eye, EyeOff, Loader2, Trash2 } from 'lucide-react'
import type { BlogArticle } from '../../../services/backend'
import { defaultEmojiForCategory, generateExcerpt } from '../../../utils/blogEditorial'

interface BlogArticleCardProps {
  article: BlogArticle
  isDark: boolean
  cardSurface: string
  isConfirmingDelete: boolean
  isToggling: boolean
  isDeleting: boolean
  onEdit: (article: BlogArticle) => void
  onTogglePublished: (article: BlogArticle) => void
  onRequestDelete: (id: string) => void
  onCancelDelete: () => void
  onConfirmDelete: (article: BlogArticle) => void
}

export function BlogArticleCard({
  article,
  isDark,
  cardSurface,
  isConfirmingDelete,
  isToggling,
  isDeleting,
  onEdit,
  onTogglePublished,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: BlogArticleCardProps) {
  return (
    <article
      className={`p-5 rounded-2xl border flex flex-col justify-between transition-all ${cardSurface} ${
        isDark ? 'hover:border-cyan-500/30' : 'hover:border-cyan-500/50'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl shrink-0" aria-hidden="true">
              {article.image_emoji || defaultEmojiForCategory(article.category)}
            </span>
            <span className={`px-2 py-0.5 rounded-lg text-[11px] font-medium truncate ${
              isDark ? 'bg-cyan-500/10 text-cyan-300' : 'bg-cyan-50 text-cyan-700'
            }`}>
              {article.category}
            </span>
          </div>

          <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold shrink-0 border ${
            article.is_published
              ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
              : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
          }`}>
            {article.is_published ? 'Publicado' : 'Borrador'}
          </span>
        </div>

        <h3 className={`font-bold text-base mb-2 line-clamp-2 ${
          isDark ? 'text-white' : 'text-slate-900'
        }`}>
          {article.title}
        </h3>

        <p className={`text-xs line-clamp-3 leading-relaxed mb-3 ${
          isDark ? 'text-gray-400' : 'text-slate-600'
        }`}>
          {article.excerpt || generateExcerpt(article.content || '', 140)}
        </p>

        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] mb-3 ${
          isDark ? 'text-gray-500' : 'text-slate-400'
        }`}>
          <span className="font-mono truncate max-w-[180px]" title={`/${article.slug}`}>
            /{article.slug}
          </span>
          <span>• {article.read_time || '1 min'}</span>
          <span>• {article.views || 0} vistas</span>
        </div>
      </div>

      {/* Actions */}
      <div className={`pt-3 border-t ${isDark ? 'border-gray-800/80' : 'border-slate-100'}`}>
        {isConfirmingDelete ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-red-500">
              ¿Eliminar permanentemente?
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onCancelDelete}
                disabled={isDeleting}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${
                  isDark
                    ? 'border-gray-700 text-gray-300 hover:bg-gray-800'
                    : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                }`}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => onConfirmDelete(article)}
                disabled={isDeleting}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-red-600 hover:bg-red-500 text-white inline-flex items-center gap-1"
              >
                {isDeleting && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>Eliminar</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEdit(article)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1 transition-colors ${
                  isDark
                    ? 'bg-gray-800/80 border-gray-700 text-gray-200 hover:border-cyan-500/40'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>

              <button
                type="button"
                onClick={() => onTogglePublished(article)}
                disabled={isToggling}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1 transition-colors ${
                  article.is_published
                    ? isDark
                      ? 'border-amber-500/30 text-amber-400 hover:bg-amber-500/10'
                      : 'border-amber-300 text-amber-700 hover:bg-amber-50'
                    : isDark
                    ? 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
                    : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                {isToggling ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : article.is_published ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                <span>{article.is_published ? 'Borrador' : 'Publicar'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              {article.is_published && (
                <a
                  href={`/blog?post=${encodeURIComponent(article.slug)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Abrir artículo público"
                  className={`p-1.5 rounded-lg transition-colors ${
                    isDark ? 'text-gray-400 hover:text-cyan-300 hover:bg-gray-800' : 'text-slate-500 hover:text-cyan-700 hover:bg-slate-100'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => onRequestDelete(article.id)}
                title="Eliminar artículo"
                aria-label={`Eliminar ${article.title}`}
                className={`p-1.5 rounded-lg transition-colors ${
                  isDark ? 'text-gray-400 hover:text-red-400 hover:bg-red-500/10' : 'text-slate-500 hover:text-red-600 hover:bg-red-50'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}
