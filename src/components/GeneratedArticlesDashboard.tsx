import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Database,
  Bot,
  Sparkles,
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  Cpu,
  Download,
  Copy,
  Check,
  Trash2,
  ExternalLink,
  ChevronRight,
  LayoutGrid,
  List,
  AlertTriangle,
  Eye,
  X,
  Share2,
  FileText,
  Activity,
  Zap,
} from 'lucide-react'
import { aiGenerationService, GeneratedArticle, BlogArticle } from '../services/backend'
import { useTheme } from '../context/ThemeContext'
import { APP_EVENTS } from '../utils/appEvents'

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
  const [modalCopied, setModalCopied] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const [publishFeedback, setPublishFeedback] = useState<{ id: string; success: boolean; message: string } | null>(null)

  // Fetch articles from database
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

    // Listen for new generations or deletions dispatched elsewhere
    const handleNewGen = () => loadHistory()
    const handleDeleted = () => loadHistory()

    window.addEventListener(APP_EVENTS.GENERATION_CREATED, handleNewGen)
    window.addEventListener(APP_EVENTS.GENERATION_DELETED, handleDeleted)

    return () => {
      window.removeEventListener(APP_EVENTS.GENERATION_CREATED, handleNewGen)
      window.removeEventListener(APP_EVENTS.GENERATION_DELETED, handleDeleted)
    }
  }, [loadHistory])

  // Delete article handler
  const handleDelete = async (id: string) => {
    try {
      const res = await aiGenerationService.deleteGeneration(id)
      if (res.success) {
        setArticles(prev => prev.filter(item => item.id !== id))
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

  // Publish to blog handler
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
          message: '¡Publicado con éxito en blog_articles!'
        })
      } else {
        setPublishFeedback({
          id: item.id,
          success: false,
          message: res.error || 'Error al publicar'
        })
      }
    } catch (err) {
      setPublishFeedback({
        id: item.id,
        success: false,
        message: err instanceof Error ? err.message : 'Error al conectar'
      })
    } finally {
      setIsPublishing(false)
      setTimeout(() => setPublishFeedback(null), 4000)
    }
  }

  // Copy content helper
  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  // Export JSON helper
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

  // Download single markdown
  const handleDownload = (item: GeneratedArticle) => {
    const content = `# ${item.title || item.topic}\n\n` +
      `> Generado con: ${item.ai_provider} (${item.model_used || 'default'}) el ${formatDate(item.created_at)}\n\n` +
      `${item.content || ''}`
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(item.title || item.topic || 'articulo').toLowerCase().replace(/\s+/g, '_')}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Filtered & Sorted Articles
  const filteredArticles = useMemo(() => {
    return articles
      .filter((item) => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase()
          const matchTitle = (item.title || '').toLowerCase().includes(q)
          const matchTopic = (item.topic || '').toLowerCase().includes(q)
          const matchContent = (item.content || '').toLowerCase().includes(q)
          const matchModel = (item.model_used || '').toLowerCase().includes(q)
          const matchProvider = (item.ai_provider || '').toLowerCase().includes(q)
          const matchCategory = (item.category || '').toLowerCase().includes(q)
          if (!matchTitle && !matchTopic && !matchContent && !matchModel && !matchProvider && !matchCategory) {
            return false
          }
        }

        // Provider filter
        if (selectedProvider !== 'all' && item.ai_provider !== selectedProvider) {
          return false
        }

        // Status filter
        if (selectedStatus !== 'all' && item.status !== selectedStatus) {
          return false
        }

        // Category filter
        if (selectedCategory !== 'all' && item.category !== selectedCategory) {
          return false
        }

        return true
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        }
        if (sortBy === 'oldest') {
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        }
        if (sortBy === 'time') {
          return (b.generation_time_ms || 0) - (a.generation_time_ms || 0)
        }
        return 0
      })
  }, [articles, searchQuery, selectedProvider, selectedStatus, selectedCategory, sortBy])

  // KPIs
  const stats = useMemo(() => {
    const total = articles.length
    const completed = articles.filter(a => a.status === 'completed').length
    const failed = articles.filter(a => a.status === 'error').length
    const geminiCount = articles.filter(a => a.ai_provider === 'gemini').length
    const groqCount = articles.filter(a => a.ai_provider === 'groq').length
    
    // Average time for items with generation_time_ms
    const itemsWithTime = articles.filter(a => a.generation_time_ms && a.generation_time_ms > 0)
    const avgTimeMs = itemsWithTime.length > 0
      ? Math.round(itemsWithTime.reduce((acc, curr) => acc + (curr.generation_time_ms || 0), 0) / itemsWithTime.length)
      : 0

    const successRate = total > 0 ? Math.round((completed / total) * 100) : 0

    return { total, completed, failed, geminiCount, groqCount, avgTimeMs, successRate }
  }, [articles])

  // Available categories list
  const availableCategories = useMemo(() => {
    const set = new Set<string>()
    articles.forEach(a => {
      if (a.category) set.add(a.category)
    })
    return Array.from(set)
  }, [articles])

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString)
      return d.toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return isoString
    }
  }

  return (
    <section id="historial-ia" className={`py-12 relative overflow-hidden transition-colors ${
      isDark ? 'bg-gray-950 text-white' : 'bg-transparent text-slate-900'
    }`}>
      {/* Background ambient lighting for dark mode */}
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

          <div className="flex items-center gap-3">
            <button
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

        {/* Top KPI Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Card 1: Total */}
          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-cyan-500/30'
              : 'bg-white border-slate-200 shadow-xs hover:border-cyan-400'
          }`}>
            <div className={`flex items-center justify-between mb-2 ${
              isDark ? 'text-gray-400' : 'text-slate-500'
            }`}>
              <span className="text-xs font-medium uppercase tracking-wider">Total Generados</span>
              <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center text-cyan-500">
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl sm:text-3xl font-bold ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}>{stats.total}</span>
              <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>en PostgreSQL</span>
            </div>
            <div className={`mt-2 text-[11px] flex items-center gap-1.5 ${
              isDark ? 'text-gray-400' : 'text-slate-500'
            }`}>
              <span className="inline-block w-2 h-2 rounded-full bg-cyan-500" />
              <span>{stats.successRate}% tasa de completitud</span>
            </div>
          </div>

          {/* Card 2: Status breakdown */}
          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-green-500/30'
              : 'bg-white border-slate-200 shadow-xs hover:border-emerald-400'
          }`}>
            <div className={`flex items-center justify-between mb-2 ${
              isDark ? 'text-gray-400' : 'text-slate-500'
            }`}>
              <span className="text-xs font-medium uppercase tracking-wider">Completados vs Error</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl sm:text-3xl font-bold text-emerald-500">{stats.completed}</span>
              <span className="text-sm font-semibold text-red-500">/ {stats.failed} err</span>
            </div>
            <div className={`mt-2 text-[11px] flex items-center gap-2 ${
              isDark ? 'text-gray-400' : 'text-slate-500'
            }`}>
              <span className="text-emerald-500 font-medium">✓ {stats.completed} exitosos</span>
              <span>•</span>
              <span className="text-red-500 font-medium">✕ {stats.failed} fallidos</span>
            </div>
          </div>

          {/* Card 3: Providers */}
          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-amber-500/30'
              : 'bg-white border-slate-200 shadow-xs hover:border-amber-400'
          }`}>
            <div className={`flex items-center justify-between mb-2 ${
              isDark ? 'text-gray-400' : 'text-slate-500'
            }`}>
              <span className="text-xs font-medium uppercase tracking-wider">Por Proveedor</span>
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500">
                <Cpu className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-bold text-amber-500">{stats.groqCount}</span>
              <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Groq</span>
              <span className={isDark ? 'text-gray-600' : 'text-slate-300'}>|</span>
              <span className="text-2xl sm:text-3xl font-bold text-blue-500">{stats.geminiCount}</span>
              <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Gemini</span>
            </div>
            <div className={`mt-2 text-[11px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Modelos ultrarrápidos y multimodales
            </div>
          </div>

          {/* Card 4: Avg Time */}
          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-blue-500/30'
              : 'bg-white border-slate-200 shadow-xs hover:border-blue-400'
          }`}>
            <div className={`flex items-center justify-between mb-2 ${
              isDark ? 'text-gray-400' : 'text-slate-500'
            }`}>
              <span className="text-xs font-medium uppercase tracking-wider">Tiempo Promedio</span>
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500">
                <Zap className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl sm:text-3xl font-bold font-mono ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}>
                {stats.avgTimeMs > 0 ? `${(stats.avgTimeMs / 1000).toFixed(1)}s` : 'N/D'}
              </span>
              <span className={`text-xs font-mono ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>{stats.avgTimeMs > 0 ? `${stats.avgTimeMs} ms` : ''}</span>
            </div>
            <div className={`mt-2 text-[11px] flex items-center gap-1 ${
              isDark ? 'text-gray-400' : 'text-slate-500'
            }`}>
              <Clock className="w-3 h-3 text-blue-500" />
              <span>Inferencia y transferencia a BD</span>
            </div>
          </div>
        </div>

        {/* Filters, Search & Controls Bar */}
        <div className={`p-4 rounded-2xl border mb-6 space-y-4 transition-colors ${
          isDark
            ? 'bg-gray-900/80 border-gray-800 backdrop-blur-sm'
            : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            {/* Search Input */}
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
                  onClick={() => setSearchQuery('')}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 ${
                    isDark ? 'text-gray-500 hover:text-gray-300' : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* View Mode Toggle */}
            <div className={`flex items-center gap-1.5 p-1 rounded-xl self-end md:self-auto border ${
              isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-100 border-slate-200'
            }`}>
              <button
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

          {/* Filter Pills */}
          <div className={`flex flex-wrap items-center justify-between gap-3 pt-3 border-t text-xs ${
            isDark ? 'border-gray-800/80 text-gray-400' : 'border-slate-200 text-slate-600'
          }`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Proveedor:</span>
              <button
                onClick={() => setSelectedProvider('all')}
                className={`px-2.5 py-1 rounded-lg border transition-all ${
                  selectedProvider === 'all'
                    ? isDark
                      ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300 font-medium'
                      : 'bg-cyan-50 border-cyan-300 text-cyan-800 font-semibold shadow-xs'
                    : isDark
                      ? 'bg-gray-950/60 border-gray-800 text-gray-400 hover:border-gray-700'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Todos ({articles.length})
              </button>
              <button
                onClick={() => setSelectedProvider('groq')}
                className={`px-2.5 py-1 rounded-lg border transition-all ${
                  selectedProvider === 'groq'
                    ? isDark
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 font-medium'
                      : 'bg-amber-50 border-amber-300 text-amber-800 font-semibold shadow-xs'
                    : isDark
                      ? 'bg-gray-950/60 border-gray-800 text-gray-400 hover:border-gray-700'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Groq ({stats.groqCount})
              </button>
              <button
                onClick={() => setSelectedProvider('gemini')}
                className={`px-2.5 py-1 rounded-lg border transition-all ${
                  selectedProvider === 'gemini'
                    ? isDark
                      ? 'bg-blue-500/20 border-blue-500/40 text-blue-300 font-medium'
                      : 'bg-blue-50 border-blue-300 text-blue-800 font-semibold shadow-xs'
                    : isDark
                      ? 'bg-gray-950/60 border-gray-800 text-gray-400 hover:border-gray-700'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Gemini ({stats.geminiCount})
              </button>

              <span className={isDark ? 'text-gray-700 mx-1' : 'text-slate-300 mx-1'}>|</span>

              <span className={`font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Estado:</span>
              <button
                onClick={() => setSelectedStatus('all')}
                className={`px-2.5 py-1 rounded-lg border transition-all ${
                  selectedStatus === 'all'
                    ? isDark
                      ? 'bg-gray-800 border-gray-700 text-gray-200 font-medium'
                      : 'bg-slate-200 border-slate-300 text-slate-800 font-semibold'
                    : isDark
                      ? 'bg-gray-950/60 border-gray-800 text-gray-400 hover:border-gray-700'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setSelectedStatus('completed')}
                className={`px-2.5 py-1 rounded-lg border transition-all ${
                  selectedStatus === 'completed'
                    ? isDark
                      ? 'bg-green-500/20 border-green-500/40 text-green-300 font-medium'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold shadow-xs'
                    : isDark
                      ? 'bg-gray-950/60 border-gray-800 text-gray-400 hover:border-gray-700'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                ✓ Exitosos
              </button>
              <button
                onClick={() => setSelectedStatus('error')}
                className={`px-2.5 py-1 rounded-lg border transition-all ${
                  selectedStatus === 'error'
                    ? isDark
                      ? 'bg-red-500/20 border-red-500/40 text-red-300 font-medium'
                      : 'bg-red-50 border-red-300 text-red-800 font-semibold shadow-xs'
                    : isDark
                      ? 'bg-gray-950/60 border-gray-800 text-gray-400 hover:border-gray-700'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                ✕ Errores
              </button>
            </div>

            <div className="flex items-center gap-3">
              {/* Category dropdown */}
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

              {/* Sort by */}
              <div className="flex items-center gap-1.5">
                <span className={`font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Ordenar:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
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
        <div className={`flex items-center justify-between mb-4 text-xs px-1 ${
          isDark ? 'text-gray-400' : 'text-slate-500'
        }`}>
          <span>
            Mostrando <strong className={isDark ? 'text-white' : 'text-slate-900'}>{filteredArticles.length}</strong> de {articles.length} artículos registrados
          </span>
          {publishFeedback && (
            <span className={`px-2.5 py-1 rounded-md text-xs font-medium animate-fade-in ${
              publishFeedback.success
                ? isDark ? 'bg-green-500/20 text-green-300 border border-green-500/30' : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                : isDark ? 'bg-red-500/20 text-red-300 border border-red-500/30' : 'bg-red-50 text-red-800 border border-red-300'
            }`}>
              {publishFeedback.message}
            </span>
          )}
        </div>

        {/* Loading State */}
        {isLoading && articles.length === 0 ? (
          <div className={`py-20 text-center rounded-2xl border ${
            isDark ? 'bg-gray-900/30 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <RefreshCw className="w-8 h-8 text-cyan-500 animate-spin mx-auto mb-3" />
            <p className={`font-medium text-sm ${isDark ? 'text-gray-300' : 'text-slate-800'}`}>Consultando base de datos de Supabase...</p>
            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>Extrayendo historial de la tabla generated_articles</p>
          </div>
        ) : filteredArticles.length === 0 ? (
          /* Empty State */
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
          /* GRID VIEW */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredArticles.map((item) => {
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
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Provider Badge */}
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                          isGroq
                            ? isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-800'
                            : isDark ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-800'
                        }`}>
                          <Cpu className="w-3 h-3" />
                          {isGroq ? 'Groq' : 'Gemini'}
                        </span>

                        {/* Status Badge */}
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

                      {/* Time & Date */}
                      <span className={`text-[11px] whitespace-nowrap ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
                        {formatDate(item.created_at)}
                      </span>
                    </div>

                    {/* Title */}
                    <h3
                      onClick={() => setActiveArticle(item)}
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
                  <div className={`pt-4 border-t flex items-center justify-between gap-2 text-xs ${
                    isDark ? 'border-gray-800/80' : 'border-slate-200'
                  }`}>
                    <button
                      onClick={() => setActiveArticle(item)}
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
                            onClick={() => handleCopy(item.id, item.content || '')}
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
                            onClick={() => handleDownload(item)}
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
                            onClick={() => handleDelete(item.id)}
                            className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-[10px] font-bold"
                          >
                            Confirmar
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(null)}
                            className={`px-1.5 py-0.5 text-[10px] ${isDark ? 'text-gray-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirmId(item.id)}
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
        ) : (
          /* TABLE VIEW */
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
                  {filteredArticles.map((item) => {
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
                          onClick={() => setActiveArticle(item)}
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
                          {formatDate(item.created_at)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setActiveArticle(item)}
                              className={`p-1.5 rounded transition-colors ${
                                isDark ? 'text-gray-300 hover:text-cyan-400 hover:bg-gray-800' : 'text-slate-500 hover:text-cyan-700 hover:bg-slate-100'
                              }`}
                              title="Ver detalles"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {!isError && (
                              <button
                                onClick={() => handleCopy(item.id, item.content || '')}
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
                                  onClick={() => handleDelete(item.id)}
                                  className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-[10px] font-bold"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmId(null)}
                                  className={`px-1.5 py-0.5 text-[10px] ${isDark ? 'text-gray-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(item.id)}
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
        )}

      </div>

      {/* FULL ARTICLE DETAIL MODAL */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setActiveArticle(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeArticle.title || activeArticle.topic}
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
                    activeArticle.ai_provider === 'groq'
                      ? isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-800'
                      : isDark ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-800'
                  }`}>
                    <Cpu className="w-3.5 h-3.5" />
                    {activeArticle.ai_provider === 'groq' ? 'Groq AI' : 'Google Gemini'}
                  </span>

                  {activeArticle.status === 'completed' ? (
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
                    {formatDate(activeArticle.created_at)}
                  </span>
                </div>

                <h3 className={`text-xl sm:text-2xl font-bold leading-snug ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}>
                  {activeArticle.title || activeArticle.topic}
                </h3>

                {activeArticle.topic && activeArticle.topic !== activeArticle.title && (
                  <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                    <span className={`font-semibold ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>Tema solicitado:</span> {activeArticle.topic}
                  </p>
                )}
              </div>

              <button
                onClick={() => setActiveArticle(null)}
                className={`p-2 rounded-full transition-colors ${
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
            <div className={`px-6 py-2.5 border-b flex flex-wrap items-center gap-4 text-xs font-mono ${
              isDark ? 'bg-gray-950 border-gray-800 text-gray-400' : 'bg-slate-100/70 border-slate-200 text-slate-600'
            }`}>
              <div>
                <span className={`font-sans ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>Modelo: </span>
                <span className="text-cyan-500 font-semibold">{activeArticle.model_used || 'N/A'}</span>
              </div>
              <div>
                <span className={`font-sans ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>Categoría: </span>
                <span className={`font-semibold ${isDark ? 'text-gray-200' : 'text-slate-800'}`}>{activeArticle.category || 'General'}</span>
              </div>
              {activeArticle.generation_time_ms && (
                <div>
                  <span className={`font-sans ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>Tiempo: </span>
                  <span className="text-amber-500 font-semibold">{(activeArticle.generation_time_ms / 1000).toFixed(2)}s ({activeArticle.generation_time_ms} ms)</span>
                </div>
              )}
              <div className="min-w-0">
                <span className={`font-sans ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>ID BD: </span>
                <span className="text-gray-400 text-[10px] break-all">{activeArticle.id}</span>
              </div>
            </div>

            {/* Modal Body: Article Content */}
            <div className={`p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 text-sm leading-relaxed break-words ${
              isDark ? 'text-gray-300' : 'text-slate-700'
            }`}>
              {activeArticle.status === 'error' ? (
                <div className={`p-4 border rounded-2xl space-y-2 ${
                  isDark ? 'bg-red-950/40 border-red-900' : 'bg-red-50 border-red-200'
                }`}>
                  <div className="flex items-center gap-2 text-red-500 font-semibold text-sm">
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                    <span>Error al generar contenido</span>
                  </div>
                  <pre className={`p-3 rounded-xl text-xs font-mono whitespace-pre-wrap border ${
                    isDark ? 'bg-black/50 border-red-900/60 text-red-200' : 'bg-white border-red-200 text-red-700'
                  }`}>
                    {activeArticle.error_message || 'Ocurrió un error inesperado durante la inferencia con el proveedor.'}
                  </pre>
                </div>
              ) : (
                <div className="space-y-3">
                  {activeArticle.content?.split('\n\n').map((paragraph, idx) => {
                    if (paragraph.startsWith('# ')) {
                      return <h1 key={idx} className={`text-2xl font-bold pb-2 border-b ${
                        isDark ? 'text-white border-gray-800' : 'text-slate-900 border-slate-200'
                      }`}>{paragraph.replace('# ', '')}</h1>
                    }
                    if (paragraph.startsWith('## ')) {
                      return <h2 key={idx} className="text-lg font-bold text-cyan-600 dark:text-cyan-400 mt-4">{paragraph.replace('## ', '')}</h2>
                    }
                    if (paragraph.startsWith('### ')) {
                      return <h3 key={idx} className={`text-base font-semibold mt-3 ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}>{paragraph.replace('### ', '')}</h3>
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
                    return <p key={idx} className={`leading-relaxed ${
                      isDark ? 'text-gray-300' : 'text-slate-700'
                    }`}>{paragraph}</p>
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className={`p-4 sm:p-5 border-t flex flex-wrap items-center justify-between gap-3 ${
              isDark ? 'border-gray-800 bg-gray-950/80' : 'border-slate-200 bg-slate-50'
            }`}>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(activeArticle.content || '')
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
                  onClick={() => handleDownload(activeArticle)}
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

              <div className="flex items-center gap-2">
                {activeArticle.status === 'completed' && (
                  <button
                    onClick={() => handlePublishToBlog(activeArticle)}
                    disabled={isPublishing}
                    className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-medium rounded-xl text-xs shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isPublishing ? 'Publicando...' : 'Publicar en Blog'}</span>
                  </button>
                )}

                <button
                  onClick={() => setActiveArticle(null)}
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
      )}
    </section>
  )
}
