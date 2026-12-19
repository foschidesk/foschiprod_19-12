import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bot, Database, Download, LayoutGrid, List, RefreshCw, Search, X } from 'lucide-react'
import { aiGenerationService, type GeneratedArticle } from '../services/backend'
import { useTheme } from '../context/ThemeContext'
import { APP_EVENTS } from '../utils/appEvents'
import { GeneratedArticleDetailModal } from './admin/generatedArticles/GeneratedArticleDetailModal'
import { GeneratedArticlesGrid } from './admin/generatedArticles/GeneratedArticlesGrid'
import { GeneratedArticleStats } from './admin/generatedArticles/GeneratedArticleStats'
import { GeneratedArticlesTable } from './admin/generatedArticles/GeneratedArticlesTable'
import {
  buildArticleMarkdown,
  computeGeneratedArticlesStats,
  filterAndSortGeneratedArticles,
} from './admin/generatedArticles/generatedArticlesUtils'

export default function GeneratedArticlesDashboard() {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [articles, setArticles] = useState<GeneratedArticle[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedProvider, setSelectedProvider] = useState<'all' | 'gemini' | 'groq'>('all')
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'completed' | 'error'>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'time'>('newest')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')

  // Modal state
  const [activeArticle, setActiveArticle] = useState<GeneratedArticle | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [isPublishing, setIsPublishing] = useState(false)
  const [publishFeedback, setPublishFeedback] = useState<{ id: string; success: boolean; message: string } | null>(null)

  const loadHistory = useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await aiGenerationService.getHistory(150)
      setArticles(data)
    } catch (err) {
      console.error('Failed to load generated articles:', err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadHistory()

    const handleSync = () => loadHistory()
    window.addEventListener(APP_EVENTS.GENERATION_CREATED, handleSync)
    window.addEventListener(APP_EVENTS.GENERATION_DELETED, handleSync)

    return () => {
      window.removeEventListener(APP_EVENTS.GENERATION_CREATED, handleSync)
      window.removeEventListener(APP_EVENTS.GENERATION_DELETED, handleSync)
    }
  }, [loadHistory])

  const handleDelete = async (id: string) => {
    try {
      const res = await aiGenerationService.deleteGeneration(id)
      if (res.success) {
        setArticles((prev) => prev.filter((item) => item.id !== id))
        if (activeArticle?.id === id) {
          setActiveArticle(null)
        }
      } else {
        setPublishFeedback({
          id,
          success: false,
          message: 'Error al eliminar: ' + (res.error || 'Desconocido'),
        })
        setTimeout(() => setPublishFeedback(null), 4000)
      }
    } catch (err) {
      console.error('Delete error:', err)
      setPublishFeedback({
        id,
        success: false,
        message: 'Error de conexión al eliminar el registro.',
      })
      setTimeout(() => setPublishFeedback(null), 4000)
    } finally {
      setDeleteConfirmId(null)
    }
  }

  const handlePublishToBlog = async (item: GeneratedArticle) => {
    if (!item.content) return
    setIsPublishing(true)
    setPublishFeedback(null)

    try {
      const res = await aiGenerationService.saveAndPublishGeneratedArticle({
        topic: item.topic,
        category: item.category || 'Inteligencia Artificial',
        title: item.title || item.topic,
        content: item.content,
        ai_provider: item.ai_provider,
        model_used: item.model_used || 'default',
      })

      if (res.success) {
        setPublishFeedback({
          id: item.id,
          success: true,
          message: '¡Publicado con éxito en blog_articles!',
        })
      } else {
        setPublishFeedback({
          id: item.id,
          success: false,
          message: res.error || 'Error al publicar',
        })
      }
    } catch (err) {
      setPublishFeedback({
        id: item.id,
        success: false,
        message: err instanceof Error ? err.message : 'Error al conectar',
      })
    } finally {
      setIsPublishing(false)
      setTimeout(() => setPublishFeedback(null), 4000)
    }
  }

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleExportJSON = () => {
    const jsonStr = JSON.stringify(filteredArticles, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `articulos_ia_${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDownload = (item: GeneratedArticle) => {
    const content = buildArticleMarkdown(item)
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(item.title || item.topic || 'articulo').toLowerCase().replace(/\s+/g, '_')}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const filteredArticles = useMemo(
    () =>
      filterAndSortGeneratedArticles(articles, {
        searchQuery,
        provider: selectedProvider,
        status: selectedStatus,
        category: selectedCategory,
        sortBy,
      }),
    [articles, searchQuery, selectedProvider, selectedStatus, selectedCategory, sortBy]
  )

  const stats = useMemo(() => computeGeneratedArticlesStats(articles), [articles])

  const availableCategories = useMemo(() => {
    const set = new Set<string>()
    articles.forEach((a) => {
      if (a.category) set.add(a.category)
    })
    return Array.from(set)
  }, [articles])

  return (
    <section
      id="historial-ia"
      className={`py-12 relative overflow-hidden transition-colors ${
        isDark ? 'bg-gray-950 text-white' : 'bg-transparent text-slate-900'
      }`}
    >
      {isDark && (
        <>
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-cyan-500/5 blur-[140px] pointer-events-none rounded-full" />
          <div className="absolute bottom-10 right-10 w-[450px] h-[300px] bg-blue-600/5 blur-[120px] pointer-events-none rounded-full" />
        </>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full mb-3 text-xs font-semibold border ${
              isDark
                ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400'
                : 'bg-cyan-50 border-cyan-200 text-cyan-800'
            }`}>
              <Database className="w-3.5 h-3.5 text-cyan-500" />
              <span>Base de Datos Supabase · PostgreSQL</span>
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
            </div>
            <h2 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}>
              Dashboard de <span className="bg-gradient-to-r from-cyan-500 via-teal-500 to-blue-600 bg-clip-text text-transparent">Historial IA</span>
            </h2>
            <p className={`mt-2 text-xs sm:text-sm max-w-2xl leading-relaxed ${
              isDark ? 'text-gray-400' : 'text-slate-600'
            }`}>
              Registro histórico y auditoría de artículos generados con modelos de Google Gemini y Groq. Consulta tiempos de inferencia, tokens, modelos y contenidos almacenados.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => loadHistory()}
              disabled={isLoading}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all shadow-xs border disabled:opacity-50 ${
                isDark
                  ? 'bg-gray-900 hover:bg-gray-800 border-gray-800 hover:border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700'
              }`}
              title="Recargar artículos desde la base de datos"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-500 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Cargando...' : 'Sincronizar BD'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportJSON}
              disabled={filteredArticles.length === 0}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all shadow-xs border disabled:opacity-40 ${
                isDark
                  ? 'bg-gray-900 hover:bg-gray-800 border-gray-800 hover:border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700'
              }`}
              title="Descargar historial en formato JSON"
            >
              <Download className="w-3.5 h-3.5 text-blue-500" />
              <span>Exportar JSON</span>
            </button>
          </div>
        </div>

        <GeneratedArticleStats stats={stats} isDark={isDark} />

        {/* Filters, Search & Controls Bar */}
        <div className={`p-4 rounded-2xl border mb-6 space-y-4 transition-colors ${
          isDark
            ? 'bg-gray-900/80 border-gray-800 backdrop-blur-sm'
            : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1">
              <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                isDark ? 'text-gray-400' : 'text-slate-400'
              }`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por tema, título, modelo o contenido..."
                className={`w-full pl-10 pr-9 py-2.5 rounded-xl text-xs sm:text-sm outline-none transition-all border ${
                  isDark
                    ? 'bg-gray-950/80 border-gray-800 text-gray-200 placeholder-gray-500 focus:border-cyan-500'
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className={`absolute right-3 top-1/2 -translate-y-1/2 ${
                    isDark ? 'text-gray-500 hover:text-gray-300' : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className={`flex items-center gap-1.5 p-1 rounded-xl self-end md:self-auto border ${
              isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-100 border-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors ${
                  viewMode === 'grid'
                    ? isDark
                      ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                      : 'bg-white text-cyan-700 font-semibold shadow-xs'
                    : isDark
                      ? 'text-gray-400 hover:text-gray-200'
                      : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Vista de cuadrícula"
              >
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden sm:inline">Cuadrícula</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-colors ${
                  viewMode === 'table'
                    ? isDark
                      ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                      : 'bg-white text-cyan-700 font-semibold shadow-xs'
                    : isDark
                      ? 'text-gray-400 hover:text-gray-200'
                      : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Vista de tabla"
              >
                <List className="w-4 h-4" />
                <span className="hidden sm:inline">Tabla</span>
              </button>
            </div>
          </div>

          <div className={`flex flex-wrap items-center justify-between gap-3 pt-3 border-t text-xs ${
            isDark ? 'border-gray-800/80 text-gray-400' : 'border-slate-200 text-slate-600'
          }`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Proveedor:</span>
              {(['all', 'groq', 'gemini'] as const).map((prov) => {
                const label =
                  prov === 'all'
                    ? `Todos (${articles.length})`
                    : prov === 'groq'
                      ? `Groq (${stats.groqCount})`
                      : `Gemini (${stats.geminiCount})`
                const activeClass =
                  prov === 'groq'
                    ? isDark
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 font-medium'
                      : 'bg-amber-50 border-amber-300 text-amber-800 font-semibold shadow-xs'
                    : prov === 'gemini'
                      ? isDark
                        ? 'bg-blue-500/20 border-blue-500/40 text-blue-300 font-medium'
                        : 'bg-blue-50 border-blue-300 text-blue-800 font-semibold shadow-xs'
                      : isDark
                        ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300 font-medium'
                        : 'bg-cyan-50 border-cyan-300 text-cyan-800 font-semibold shadow-xs'

                return (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setSelectedProvider(prov)}
                    className={`px-2.5 py-1 rounded-lg border transition-all ${
                      selectedProvider === prov
                        ? activeClass
                        : isDark
                          ? 'bg-gray-950/60 border-gray-800 text-gray-400 hover:border-gray-700'
                          : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}

              <span className={isDark ? 'text-gray-700 mx-1' : 'text-slate-300 mx-1'}>|</span>

              <span className={`font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Estado:</span>
              {([
                { id: 'all', label: 'Todos' },
                { id: 'completed', label: '✓ Exitosos' },
                { id: 'error', label: '✕ Errores' },
              ] as const).map((opt) => {
                const activeClass =
                  opt.id === 'completed'
                    ? isDark
                      ? 'bg-green-500/20 border-green-500/40 text-green-300 font-medium'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold shadow-xs'
                    : opt.id === 'error'
                      ? isDark
                        ? 'bg-red-500/20 border-red-500/40 text-red-300 font-medium'
                        : 'bg-red-50 border-red-300 text-red-800 font-semibold shadow-xs'
                      : isDark
                        ? 'bg-gray-800 border-gray-700 text-gray-200 font-medium'
                        : 'bg-slate-200 border-slate-300 text-slate-800 font-semibold'

                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedStatus(opt.id)}
                    className={`px-2.5 py-1 rounded-lg border transition-all ${
                      selectedStatus === opt.id
                        ? activeClass
                        : isDark
                          ? 'bg-gray-950/60 border-gray-800 text-gray-400 hover:border-gray-700'
                          : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {availableCategories.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className={`font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Categoría:</span>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className={`rounded-lg px-2.5 py-1 text-xs outline-none border focus:border-cyan-500 transition-colors ${
                      isDark
                        ? 'bg-gray-950 border-gray-800 text-gray-300'
                        : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    <option value="all">Todas ({availableCategories.length})</option>
                    {availableCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <span className={`font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Ordenar:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'time')}
                  className={`rounded-lg px-2.5 py-1 text-xs outline-none border focus:border-cyan-500 transition-colors ${
                    isDark
                      ? 'bg-gray-950 border-gray-800 text-gray-300'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  <option value="newest">Más recientes</option>
                  <option value="oldest">Más antiguos</option>
                  <option value="time">Mayor tiempo</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Articles Count & Feedback */}
        <div className={`flex flex-wrap items-center justify-between gap-2 mb-4 text-xs px-1 ${
          isDark ? 'text-gray-400' : 'text-slate-500'
        }`}>
          <span>
            Mostrando <strong className={isDark ? 'text-white' : 'text-slate-900'}>{filteredArticles.length}</strong> de {articles.length} artículos registrados
          </span>
          {publishFeedback && (
            <span className={`px-2.5 py-1 rounded-md text-xs font-medium animate-fade-in ${
              publishFeedback.success
                ? isDark ? 'bg-green-500/20 text-green-300 border border-green-500/30' : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                : isDark ? 'bg-red-500/20 text-red-300 border border-red-500/30' : 'bg-red-50 text-red-800 border-red-300'
            }`}>
              {publishFeedback.message}
            </span>
          )}
        </div>

        {/* Content */}
        {isLoading && articles.length === 0 ? (
          <div className={`py-20 text-center rounded-2xl border ${
            isDark ? 'bg-gray-900/30 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <RefreshCw className="w-8 h-8 text-cyan-500 animate-spin mx-auto mb-3" />
            <p className={`font-medium text-sm ${isDark ? 'text-gray-300' : 'text-slate-800'}`}>Consultando base de datos de Supabase...</p>
            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>Extrayendo historial de la tabla generated_articles</p>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className={`py-16 text-center rounded-2xl border px-4 ${
            isDark ? 'bg-gray-900/30 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <Bot className={`w-12 h-12 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-slate-300'}`} />
            <h3 className={`text-lg font-bold ${isDark ? 'text-gray-300' : 'text-slate-800'}`}>No se encontraron artículos</h3>
            <p className={`text-sm max-w-md mx-auto mt-1 mb-5 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
              {searchQuery || selectedProvider !== 'all' || selectedStatus !== 'all'
                ? 'No hay registros que coincidan con los filtros seleccionados. Intenta restablecer los filtros de búsqueda.'
                : 'Aún no se han registrado generaciones en la base de datos. Utiliza el Agente de IA para generar tu primer artículo.'}
            </p>
            {(searchQuery || selectedProvider !== 'all' || selectedStatus !== 'all' || selectedCategory !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedProvider('all')
                  setSelectedStatus('all')
                  setSelectedCategory('all')
                }}
                className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-gray-800 hover:bg-gray-700 text-gray-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
              >
                Limpiar Filtros
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <GeneratedArticlesGrid
            articles={filteredArticles}
            isDark={isDark}
            copiedId={copiedId}
            deleteConfirmId={deleteConfirmId}
            onSelectArticle={setActiveArticle}
            onCopy={handleCopy}
            onDownload={handleDownload}
            onRequestDelete={setDeleteConfirmId}
            onConfirmDelete={handleDelete}
          />
        ) : (
          <GeneratedArticlesTable
            articles={filteredArticles}
            isDark={isDark}
            copiedId={copiedId}
            deleteConfirmId={deleteConfirmId}
            onSelectArticle={setActiveArticle}
            onCopy={handleCopy}
            onRequestDelete={setDeleteConfirmId}
            onConfirmDelete={handleDelete}
          />
        )}
      </div>

      <GeneratedArticleDetailModal
        article={activeArticle}
        isDark={isDark}
        isPublishing={isPublishing}
        onClose={() => setActiveArticle(null)}
        onDownload={handleDownload}
        onPublishToBlog={handlePublishToBlog}
      />
    </section>
  )
}
