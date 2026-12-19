import { useRef, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { Loader2, Save, Sparkles, Tag, X } from 'lucide-react'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import type { BlogArticle } from '../../../services/backend'
import { defaultEmojiForCategory, generateExcerpt } from '../../../utils/blogEditorial'
import { EMOJI_PRESETS, type ArticleFormState, type BlogFormFieldErrors } from './blogTypes'
import { MarkdownPreview } from './MarkdownPreview'

interface BlogArticleModalProps {
  open: boolean
  isDark: boolean
  inputClasses: string
  editingArticle: BlogArticle | null
  form: ArticleFormState
  setForm: Dispatch<SetStateAction<ArticleFormState>>
  fieldErrors: BlogFormFieldErrors
  setFieldErrors: Dispatch<SetStateAction<BlogFormFieldErrors>>
  availableCategories: string[]
  editorTab: 'write' | 'preview'
  setEditorTab: Dispatch<SetStateAction<'write' | 'preview'>>
  setSlugTouched: (touched: boolean) => void
  saving: boolean
  onTitleChange: (value: string) => void
  onContentChange: (value: string) => void
  onSubmit: (e: FormEvent) => void
  onClose: () => void
}

export function BlogArticleModal({
  open,
  isDark,
  inputClasses,
  editingArticle,
  form,
  setForm,
  fieldErrors,
  setFieldErrors,
  availableCategories,
  editorTab,
  setEditorTab,
  setSlugTouched,
  saving,
  onTitleChange,
  onContentChange,
  onSubmit,
  onClose,
}: BlogArticleModalProps) {
  const modalRef = useRef<HTMLDivElement | null>(null)
  useAccessibleModal(open, modalRef, onClose)

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/65 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="blog-editor-title"
        className={`w-full max-w-4xl max-h-[92dvh] rounded-2xl border flex flex-col overflow-hidden shadow-2xl ${
          isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Modal Header */}
        <div className={`shrink-0 px-4 sm:px-5 py-3.5 sm:py-4 border-b flex items-center justify-between gap-3 ${
          isDark ? 'border-gray-800' : 'border-slate-200'
        }`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-5 h-5 text-cyan-500 shrink-0" />
            <h3 id="blog-editor-title" className="text-base sm:text-lg font-bold truncate">
              {editingArticle ? 'Editar Artículo' : 'Nuevo Artículo del Blog'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar editor"
            className={`p-1.5 rounded-lg transition-colors shrink-0 ${
              isDark ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                Título *
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder="Ej: Cómo automatizar la atención por WhatsApp en tu PyME"
                className={inputClasses}
              />
              {fieldErrors.title && <p className="text-xs text-red-500 mt-1">{fieldErrors.title}</p>}
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                Slug (URL) *
              </label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true)
                  setForm((prev) => ({ ...prev, slug: e.target.value }))
                  if (fieldErrors.slug) setFieldErrors((prev) => ({ ...prev, slug: undefined }))
                }}
                placeholder="como-automatizar-whatsapp-pyme"
                className={`${inputClasses} font-mono text-xs`}
              />
              {fieldErrors.slug && <p className="text-xs text-red-500 mt-1">{fieldErrors.slug}</p>}
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                Categoría *
              </label>
              <select
                value={form.category}
                onChange={(e) => {
                  const nextCat = e.target.value
                  setForm((prev) => ({
                    ...prev,
                    category: nextCat,
                    image_emoji: editingArticle ? prev.image_emoji : defaultEmojiForCategory(nextCat),
                  }))
                }}
                className={inputClasses}
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && <p className="text-xs text-red-500 mt-1">{fieldErrors.category}</p>}
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                Autor
              </label>
              <input
                type="text"
                value={form.author}
                onChange={(e) => setForm((prev) => ({ ...prev, author: e.target.value }))}
                placeholder="Equipo FoschiDesk_"
                className={inputClasses}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Lectura
                </label>
                <input
                  type="text"
                  value={form.read_time}
                  onChange={(e) => setForm((prev) => ({ ...prev, read_time: e.target.value }))}
                  placeholder="4 min"
                  className={inputClasses}
                />
              </div>
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Emoji
                </label>
                <input
                  type="text"
                  value={form.image_emoji}
                  onChange={(e) => setForm((prev) => ({ ...prev, image_emoji: e.target.value.slice(0, 4) }))}
                  className={`${inputClasses} text-center text-base`}
                />
              </div>
            </div>

            <div className="md:col-span-2 flex flex-wrap items-center gap-1.5">
              <span className={`text-[11px] mr-1 ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
                Emojis rápidos:
              </span>
              {EMOJI_PRESETS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, image_emoji: em }))}
                  className={`w-8 h-8 rounded-lg border text-sm transition-colors ${
                    form.image_emoji === em
                      ? 'border-cyan-500 bg-cyan-500/15'
                      : isDark
                      ? 'border-gray-800 hover:bg-gray-800'
                      : 'border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>

            <div className="md:col-span-2">
              <label className={`block text-xs font-semibold mb-1.5 flex items-center gap-1 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                <Tag className="w-3.5 h-3.5 text-cyan-500" />
                <span>Tags (separados por coma)</span>
              </label>
              <input
                type="text"
                value={form.tagsInput}
                onChange={(e) => setForm((prev) => ({ ...prev, tagsInput: e.target.value }))}
                placeholder="IA, WhatsApp, Automatización, PyMEs"
                className={inputClasses}
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className={`block text-xs font-semibold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Resumen / Extracto SEO
                </label>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, excerpt: generateExcerpt(prev.content, 160) }))}
                  className="text-[11px] text-cyan-500 hover:underline font-medium"
                >
                  Autogenerar desde contenido
                </button>
              </div>
              <textarea
                rows={2}
                value={form.excerpt}
                onChange={(e) => setForm((prev) => ({ ...prev, excerpt: e.target.value }))}
                placeholder="Si lo dejás vacío, se genera automáticamente desde el contenido."
                className={inputClasses}
              />
            </div>

            {/* Markdown Editor + Safe Preview */}
            <div className="md:col-span-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className={`text-xs font-semibold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Contenido (Markdown) *
                </label>
                <div className={`inline-flex rounded-lg border p-0.5 ${
                  isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-100 border-slate-200'
                }`}>
                  <button
                    type="button"
                    onClick={() => setEditorTab('write')}
                    className={`px-3 py-1 rounded-md text-xs font-medium ${
                      editorTab === 'write'
                        ? isDark
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'bg-white text-cyan-700 shadow-xs'
                        : isDark
                        ? 'text-gray-400'
                        : 'text-slate-600'
                    }`}
                  >
                    Escribir
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('preview')}
                    className={`px-3 py-1 rounded-md text-xs font-medium ${
                      editorTab === 'preview'
                        ? isDark
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'bg-white text-cyan-700 shadow-xs'
                        : isDark
                        ? 'text-gray-400'
                        : 'text-slate-600'
                    }`}
                  >
                    Vista Previa
                  </button>
                </div>
              </div>

              {editorTab === 'write' ? (
                <textarea
                  rows={11}
                  value={form.content}
                  onChange={(e) => onContentChange(e.target.value)}
                  placeholder={'## Introducción\nEscribí tu artículo en Markdown usando **negritas**, *cursivas*, listas (- item) y subtítulos (## / ###).'}
                  className={`${inputClasses} font-mono text-xs leading-relaxed`}
                />
              ) : (
                <div className={`min-h-[220px] max-h-[320px] overflow-y-auto p-4 rounded-xl border ${
                  isDark ? 'bg-gray-950/70 border-gray-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <MarkdownPreview content={form.content} title={form.title} isDark={isDark} />
                </div>
              )}
              {fieldErrors.content && <p className="text-xs text-red-500 mt-1">{fieldErrors.content}</p>}
            </div>
          </div>

          {/* Publish toggle */}
          <div className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div>
              <p className="text-xs font-semibold">Estado de publicación</p>
              <p className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                {form.is_published
                  ? 'Visible inmediatamente para visitantes en /blog.'
                  : 'Guardado como borrador privado solo visible en este panel.'}
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold select-none">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm((prev) => ({ ...prev, is_published: e.target.checked }))}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span>{form.is_published ? 'Publicar ahora' : 'Guardar como borrador'}</span>
            </label>
          </div>

          {/* Footer Buttons */}
          <div className={`pt-3 border-t flex flex-wrap items-center justify-end gap-2 ${
            isDark ? 'border-gray-800' : 'border-slate-200'
          }`}>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                isDark
                  ? 'border-gray-700 text-gray-300 hover:bg-gray-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-60 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 shadow-md shadow-cyan-500/20"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>
                {editingArticle
                  ? 'Guardar Cambios'
                  : form.is_published
                  ? 'Crear y Publicar'
                  : 'Guardar Borrador'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
