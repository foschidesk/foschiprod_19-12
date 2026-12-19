import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'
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
import { BlogArticleCard } from './blog/BlogArticleCard'
import { BlogArticleModal } from './blog/BlogArticleModal'
import {
  computeBlogStats,
  createEmptyBlogForm,
  type ArticleFormState,
  type BlogFormFieldErrors,
} from './blog/blogTypes'

interface BlogManagerProps {
  onTotalCountChange?: (count: number) => void
  onOpenPublicBlog?: () => void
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
  const [form, setForm] = useState<ArticleFormState>(createEmptyBlogForm)
  const [slugTouched, setSlugTouched] = useState(false)
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write')
  const [fieldErrors, setFieldErrors] = useState<BlogFormFieldErrors>({})
  const [saving, setSaving] = useState(false)

  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const closeModal = useCallback(() => {
    if (saving) return
    setModalOpen(false)
    setEditingArticle(null)
    setFieldErrors({})
  }, [saving])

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

  const stats = useMemo(() => computeBlogStats(articles), [articles])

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
    setForm(createEmptyBlogForm())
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

  const handleSave = async (e: FormEvent) => {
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
          {filteredArticles.map((article) => (
            <BlogArticleCard
              key={article.id}
              article={article}
              isDark={isDark}
              cardSurface={cardSurface}
              isConfirmingDelete={confirmDeleteId === article.id}
              isToggling={togglingId === article.id}
              isDeleting={deletingId === article.id}
              onEdit={openEditModal}
              onTogglePublished={handleTogglePublished}
              onRequestDelete={setConfirmDeleteId}
              onCancelDelete={() => setConfirmDeleteId(null)}
              onConfirmDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <BlogArticleModal
        open={modalOpen}
        isDark={isDark}
        inputClasses={inputClasses}
        editingArticle={editingArticle}
        form={form}
        setForm={setForm}
        fieldErrors={fieldErrors}
        setFieldErrors={setFieldErrors}
        availableCategories={availableCategories}
        editorTab={editorTab}
        setEditorTab={setEditorTab}
        setSlugTouched={setSlugTouched}
        saving={saving}
        onTitleChange={handleTitleChange}
        onContentChange={handleContentChange}
        onSubmit={handleSave}
        onClose={closeModal}
      />
    </div>
  )
}
