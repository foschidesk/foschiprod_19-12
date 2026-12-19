import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Plus,
  Search,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  ExternalLink,
  RefreshCw,
  Loader2,
  X,
  Save,
  FileText,
  Sparkles,
  CheckCircle2,
  Clock,
  Tag,
  AlertCircle,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'
import { useAccessibleModal } from '../../hooks/useAccessibleModal'
import { blogService, type BlogArticle } from '../../services/backend'
import { APP_EVENTS } from '../../utils/appEvents'
import {
  BLOG_CATEGORIES,
  defaultEmojiForCategory,
  estimateReadTime,
  generateExcerpt,
  parseTagsInput,
  slugifyBlogTitle,
  validateBlogArticleInput,
} from '../../utils/blogEditorial'

interface BlogManagerProps {
  onTotalCountChange?: (count: number) => void
  onOpenPublicBlog?: () => void
}

interface ArticleFormState {
  title: string
  slug: string
  excerpt: string
  content: string
  category: string
  tagsInput: string
  image_emoji: string
  read_time: string
  author: string
  is_published: boolean
}

const EMOJI_PRESETS = ['🤖', '⚡', '🌐', '💼', '🛒', '🚚', '📝', '📊', '🚀', '💡']

function createEmptyForm(): ArticleFormState {
  return {
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    category: BLOG_CATEGORIES[0],
    tagsInput: '',
    image_emoji: defaultEmojiForCategory(BLOG_CATEGORIES[0]),
    read_time: '1 min',
    author: 'Equipo FoschiDesk_',
    is_published: false,
  }
}

function renderInlineMarkdown(text: string, isDark: boolean) {
  const parts = text.split(/(\*\*[^*]+\*\*)/)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
          {part.slice(2, -2)}
        </strong>
      )
    }
    const italicParts = part.split(/(\*[^*]+\*)/)
    return italicParts.map((ip, j) => {
      if (ip.startsWith('*') && ip.endsWith('*') && ip.length > 2 && !ip.startsWith('**')) {
        return (
          <em key={`${i}-${j}`} className={isDark ? 'text-cyan-300' : 'text-cyan-700'}>
            {ip.slice(1, -1)}
          </em>
        )
      }
      return <span key={`${i}-${j}`}>{ip}</span>
    })
  })
}

function MarkdownPreview({ content, title, isDark }: { content: string; title: string; isDark: boolean }) {
  if (!content.trim()) {
    return (
      <div className={`py-10 text-center text-xs ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
        Escribí contenido en la pestaña «Escribir» para previsualizar el artículo.
      </div>
    )
  }

  const lines = content.split('\n')
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {title.trim() && (
        <h1 className={`text-xl font-bold pb-2 border-b ${isDark ? 'text-white border-gray-800' : 'text-slate-900 border-slate-200'}`}>
          {title}
        </h1>
      )}
      {lines.map((line, index) => {
        if (line.startsWith('### ')) {
          return (
            <h3 key={index} className={`text-base font-bold pt-3 ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`}>
              {line.slice(4)}
            </h3>
          )
        }
        if (line.startsWith('## ')) {
          return (
            <h2 key={index} className={`text-lg font-bold pt-4 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {line.slice(3)}
            </h2>
          )
        }
        if (line.startsWith('# ')) {
          if (line.slice(2).trim().toLowerCase() === title.trim().toLowerCase()) {
            return null
          }
          return (
            <h2 key={index} className={`text-xl font-bold pt-4 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {line.slice(2)}
            </h2>
          )
        }
        if (line.startsWith('- ')) {
          return (
            <li key={index} className={`ml-5 list-disc ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
              {renderInlineMarkdown(line.slice(2), isDark)}
            </li>
          )
        }
        if (/^\d+\.\s/.test(line)) {
          return (
            <p key={index} className={`pl-1 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
              {renderInlineMarkdown(line, isDark)}
            </p>
          )
        }
        if (line.trim() === '') {
          return <div key={index} className="h-1.5" aria-hidden="true" />
        }
        return (
          <p key={index} className={isDark ? 'text-gray-300' : 'text-slate-700'}>
            {renderInlineMarkdown(line, isDark)}
          </p>
        )
      })}
    </div>
  )
}

export default function BlogManager({ onTotalCountChange, onOpenPublicBlog }: BlogManagerProps) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const toast = useToast()

  const [articles, setArticles] = useState<BlogArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingArticle, setEditingArticle] = useState<BlogArticle | null>(null)
  const [form, setForm] = useState<ArticleFormState>(createEmptyForm)
  const [slugTouched, setSlugTouched] = useState(false)
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write')
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'title' | 'slug' | 'content' | 'category', string>>>({})
  const [saving, setSaving] = useState(false)

  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const modalRef = useRef<HTMLDivElement | null>(null)

  const closeModal = useCallback(() => {
    if (saving) return
    setModalOpen(false)
    setEditingArticle(null)
    setFieldErrors({})
  }, [saving])

  useAccessibleModal(modalOpen, modalRef, closeModal)

  const loadArticles = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    const { data, error } = await blogService.getAllArticles()
    if (error) {
      setErrorMsg(error)
    } else {
      setArticles(data)
      onTotalCountChange?.(data.length)
    }
    setLoading(false)
  }, [onTotalCountChange])

  useEffect(() => {
    loadArticles()
  }, [loadArticles])

  useEffect(() => {
    const sync = () => {
      loadArticles()
    }
    window.addEventListener(APP_EVENTS.ARTICLE_CREATED, sync)
    window.addEventListener(APP_EVENTS.ARTICLE_UPDATED, sync)
    window.addEventListener(APP_EVENTS.ARTICLE_DELETED, sync)
    return () => {
      window.removeEventListener(APP_EVENTS.ARTICLE_CREATED, sync)
      window.removeEventListener(APP_EVENTS.ARTICLE_UPDATED, sync)
      window.removeEventListener(APP_EVENTS.ARTICLE_DELETED, sync)
    }
  }, [loadArticles])

  const stats = useMemo(() => {
    const published = articles.filter((a) => a.is_published).length
    const drafts = articles.length - published
    const totalViews = articles.reduce((sum, a) => sum + (Number(a.views) || 0), 0)
    return { total: articles.length, published, drafts, totalViews }
  }, [articles])

  const availableCategories = useMemo(() => {
    const set = new Set<string>(BLOG_CATEGORIES)
    for (const a of articles) {
      if (a.category) set.add(a.category)
    }
    return Array.from(set)
  }, [articles])

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return articles.filter((article) => {
      if (statusFilter === 'published' && !article.is_published) return false
      if (statusFilter === 'draft' && article.is_published) return false
      if (categoryFilter !== 'all' && article.category !== categoryFilter) return false
      if (!q) return true
      return (
        (article.title || '').toLowerCase().includes(q) ||
        (article.slug || '').toLowerCase().includes(q) ||
        (article.excerpt || '').toLowerCase().includes(q) ||
        (article.category || '').toLowerCase().includes(q) ||
        (article.tags || []).some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [articles, searchQuery, categoryFilter, statusFilter])

  const openCreateModal = () => {
    setEditingArticle(null)
    setForm(createEmptyForm())
    setSlugTouched(false)
    setEditorTab('write')
    setFieldErrors({})
    setModalOpen(true)
  }

  const openEditModal = (article: BlogArticle) => {
    setEditingArticle(article)
    setForm({
      title: article.title || '',
      slug: article.slug || '',
      excerpt: article.excerpt || '',
      content: article.content || '',
      category: article.category || BLOG_CATEGORIES[0],
      tagsInput: Array.isArray(article.tags) ? article.tags.join(', ') : '',
      image_emoji: article.image_emoji || defaultEmojiForCategory(article.category),
      read_time: article.read_time || estimateReadTime(article.content || ''),
      author: article.author || 'Equipo FoschiDesk_',
      is_published: Boolean(article.is_published),
    })
    setSlugTouched(true)
    setEditorTab('write')
    setFieldErrors({})
    setModalOpen(true)
  }

  const handleTitleChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: !editingArticle && !slugTouched ? slugifyBlogTitle(value, '') : prev.slug,
    }))
    if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }))
  }

  const handleContentChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      content: value,
      read_time: estimateReadTime(value),
    }))
    if (fieldErrors.content) setFieldErrors((prev) => ({ ...prev, content: undefined }))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const validation = validateBlogArticleInput({
      title: form.title,
      slug: form.slug || form.title,
      content: form.content,
      category: form.category,
    })

    if (!validation.valid) {
      setFieldErrors(validation.errors)
      toast.error('Revisá los campos obligatorios antes de guardar.')
      return
    }

    setSaving(true)
    setFieldErrors({})

    const parsedTags = parseTagsInput(form.tagsInput)
    const normalizedSlug = slugifyBlogTitle(form.slug || form.title)
    const normalizedExcerpt = form.excerpt.trim() || generateExcerpt(form.content, 160)
    const normalizedReadTime = form.read_time.trim() || estimateReadTime(form.content)

    const payload = {
      title: form.title.trim(),
      slug: normalizedSlug,
      excerpt: normalizedExcerpt,
      content: form.content,
      category: form.category.trim(),
      tags: parsedTags.length > 0 ? parsedTags : [form.category.trim()],
      image_emoji: form.image_emoji.trim() || defaultEmojiForCategory(form.category),
      read_time: normalizedReadTime,
      author: form.author.trim() || 'Equipo FoschiDesk_',
      is_published: form.is_published,
    }

    try {
      if (editingArticle) {
        const res = await blogService.updateArticle(editingArticle.id, payload)
        if (res.error) {
          toast.error(res.error)
          return
        }
        toast.success(
          payload.is_published ? 'Artículo actualizado y publicado.' : 'Cambios guardados como borrador.'
        )
      } else {
        const res = await blogService.createArticle({
          ...payload,
          ai_provider: 'manual',
        })
        if (res.error || !res.data) {
          toast.error(res.error || 'No se pudo crear el artículo.')
          return
        }
        toast.success(
          payload.is_published ? 'Artículo creado y publicado en el blog.' : 'Borrador creado correctamente.'
        )
      }
      setModalOpen(false)
      setEditingArticle(null)
    } finally {
      setSaving(false)
    }
  }

  const handleTogglePublished = async (article: BlogArticle) => {
    setTogglingId(article.id)
    const nextState = !article.is_published
    try {
      const res = await blogService.togglePublished(article.id, nextState)
      if (res.error) {
        toast.error(res.error)
        return
      }
      toast.success(nextState ? 'Artículo publicado en el blog.' : 'Artículo pasado a borrador.')
    } finally {
      setTogglingId(null)
    }
  }

  const handleDelete = async (article: BlogArticle) => {
    setDeletingId(article.id)
    try {
      const res = await blogService.deleteArticle(article.id)
      if (!res.success) {
        toast.error(res.error || 'No se pudo eliminar el artículo.')
        return
      }
      setConfirmDeleteId(null)
      toast.success('Artículo eliminado.')
    } finally {
      setDeletingId(null)
    }
  }

  const cardSurface = isDark
    ? 'bg-gray-900/60 border-gray-800'
    : 'bg-white border-slate-200 shadow-xs'
  const inputClasses = `w-full px-3.5 py-2.5 rounded-xl border text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${
    isDark
      ? 'bg-gray-950/70 border-gray-700 text-white placeholder-gray-500'
      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
  }`

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b ${
        isDark ? 'border-gray-800' : 'border-slate-200'
      }`}>
        <div>
          <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}>
            <BookOpen className="w-6 h-6 text-emerald-500" />
            <span>Gestión Editorial del Blog</span>
          </h2>
          <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            Creá, editá, guardá borradores, publicá y eliminá artículos de <code className="text-emerald-600 dark:text-emerald-300 font-mono">blog_articles</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadArticles}
            disabled={loading}
            className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 ${
              isDark
                ? 'bg-gray-900 hover:bg-gray-800 border-gray-700 text-gray-300'
                : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>

          {onOpenPublicBlog && (
            <button
              type="button"
              onClick={onOpenPublicBlog}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                isDark
                  ? 'bg-gray-900 hover:bg-gray-800 border-gray-700 text-cyan-300 hover:text-white'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-cyan-700 shadow-xs'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5 text-cyan-500" />
              <span>Ver Blog Público</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl text-xs font-semibold text-white transition-all flex items-center gap-1.5 shadow-md shadow-cyan-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Artículo</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total Artículos', value: stats.total, icon: FileText, color: 'text-cyan-500' },
          { label: 'Publicados', value: stats.published, icon: CheckCircle2, color: 'text-emerald-500' },
          { label: 'Borradores', value: stats.drafts, icon: Clock, color: 'text-amber-500' },
          { label: 'Vistas Totales', value: stats.totalViews, icon: Eye, color: 'text-blue-500' },
        ].map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className={`p-4 rounded-2xl border ${cardSurface}`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className={`text-[11px] uppercase tracking-wider font-semibold ${
                  isDark ? 'text-gray-400' : 'text-slate-500'
                }`}>
                  {kpi.label}
                </span>
                <Icon className={`w-4 h-4 ${kpi.color}`} />
              </div>
              <p className={`text-2xl font-bold tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {kpi.value}
              </p>
            </div>
          )
        })}
      </div>

      {/* Search & Filters */}
      <div className={`p-4 rounded-2xl border flex flex-col md:flex-row gap-3 ${cardSurface}`}>
        <div className="relative flex-1">
          <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
            isDark ? 'text-gray-500' : 'text-slate-400'
          }`} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por título, slug, categoría o tag..."
            className={`${inputClasses} pl-10`}
            aria-label="Buscar artículos del blog"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={`${inputClasses} md:w-52`}
          aria-label="Filtrar por categoría"
        >
          <option value="all">Todas las categorías</option>
          {availableCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <div className={`inline-flex rounded-xl border p-1 ${
          isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-100 border-slate-200'
        }`}>
          {([
            { id: 'all', label: 'Todos' },
            { id: 'published', label: 'Publicados' },
            { id: 'draft', label: 'Borradores' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === opt.id
                  ? isDark
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'bg-white text-cyan-700 shadow-xs'
                  : isDark
                  ? 'text-gray-400 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="p-4 rounded-2xl border border-red-500/30 bg-red-500/10 text-red-500 text-xs sm:text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Articles List */}
      {loading ? (
        <div className={`rounded-2xl border py-16 flex flex-col items-center justify-center gap-3 ${cardSurface}`}>
          <Loader2 className="w-6 h-6 text-cyan-500 animate-spin" />
          <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
            Cargando artículos...
          </span>
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className={`rounded-2xl border py-14 px-6 text-center space-y-3 ${cardSurface}`}>
          <BookOpen className={`w-8 h-8 mx-auto ${isDark ? 'text-gray-600' : 'text-slate-400'}`} />
          <h3 className={`text-base font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {articles.length === 0 ? 'Todavía no hay artículos creados' : 'Ningún artículo coincide con el filtro'}
          </h3>
          <p className={`text-xs max-w-md mx-auto ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
            {articles.length === 0
              ? 'Podés redactar tu primer artículo manualmente o publicarlo desde la pestaña «Generador IA».'
              : 'Probá limpiando la búsqueda o cambiando la categoría y el estado.'}
          </p>
          {articles.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-2 px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Crear primer artículo</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredArticles.map((article) => {
            const isConfirmingDelete = confirmDeleteId === article.id
            const isToggling = togglingId === article.id
            const isDeleting = deletingId === article.id

            return (
              <article
                key={article.id}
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
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-red-500">
                        ¿Eliminar permanentemente?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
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
                          onClick={() => handleDelete(article)}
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
                          onClick={() => openEditModal(article)}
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
                          onClick={() => handleTogglePublished(article)}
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
                          onClick={() => setConfirmDeleteId(article.id)}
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
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/65 backdrop-blur-xs"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal()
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
                onClick={closeModal}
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
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                    Título *
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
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
                  <div className="flex items-center justify-between mb-1.5">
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
                  <div className="flex items-center justify-between">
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
                      onChange={(e) => handleContentChange(e.target.value)}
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
                  onClick={closeModal}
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
      )}
    </div>
  )
}
