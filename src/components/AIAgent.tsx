import { useState, useEffect } from 'react'
import {
  Bot,
  Sparkles,
  Loader2,
  CheckCircle,
  Zap,
  Brain,
  FileText,
  Settings,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Cpu,
  Database,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react'
import {
  AIProvider,
  AIProviderStatus,
  generateContent,
  getBlogGenerationPrompt,
  BLOG_SYSTEM_PROMPT,
  getGroqModels,
  getSelectedGroqModel,
  setSelectedGroqModel,
  GroqModelItem,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  checkGeminiAvailability,
  checkGroqAvailability,
  isChatCapableGroqModel,
  pickPreferredGroqModel,
} from '../services/aiService'
import { aiGenerationService, BlogArticle } from '../services/backend'
import { useTheme } from '../context/ThemeContext'
import ApiConfig from './ApiConfig'

interface GeneratedArticle {
  id: number
  title: string
  content: string
  provider: AIProvider
  timestamp: Date
  topic: string
}

interface DbSaveState {
  status: 'idle' | 'saving' | 'saved' | 'error'
  message?: string
  blogArticleId?: string
  slug?: string
}

export default function AIAgent({ embedded = false }: { embedded?: boolean } = {}) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [isGenerating, setIsGenerating] = useState(false)
  const [selectedProvider, setSelectedProvider] = useState<AIProvider>('gemini')
  const [topic, setTopic] = useState('')
  const [category, setCategory] = useState('Inteligencia Artificial')
  const [generatedArticle, setGeneratedArticle] = useState<GeneratedArticle | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showConfig, setShowConfig] = useState(false)
  const [providerStatuses, setProviderStatuses] = useState<AIProviderStatus[]>([])
  const [showApiInfo, setShowApiInfo] = useState(false)
  const [copied, setCopied] = useState(false)
  const [dbSaveState, setDbSaveState] = useState<DbSaveState>({ status: 'idle' })

  // Groq models state
  const [groqModels, setGroqModels] = useState<GroqModelItem[]>([])
  const [selectedGroqModel, setGroqModel] = useState<string>(getSelectedGroqModel())
  const [isLoadingGroqModels, setIsLoadingGroqModels] = useState(false)

  // Load Groq models via the server-side proxy (no browser keys involved)
  const loadGroqModels = async (): Promise<string | undefined> => {
    setIsLoadingGroqModels(true)
    try {
      const allModels = await getGroqModels()
      const chatModels = allModels.filter((m) => isChatCapableGroqModel(m.id))
      const displayModels = chatModels.length > 0 ? chatModels : allModels
      setGroqModels(displayModels)

      const current = getSelectedGroqModel()
      const best = pickPreferredGroqModel(displayModels, current)
      if (best !== current) {
        setSelectedGroqModel(best)
      }
      setGroqModel(best)
      return best
    } catch (err) {
      console.warn('Could not load Groq models list:', err)
      return undefined
    } finally {
      setIsLoadingGroqModels(false)
    }
  }

  const refreshProviderStatuses = async (groqModelOverride?: string) => {
    try {
      const [geminiRes, groqRes] = await Promise.all([
        checkGeminiAvailability(),
        checkGroqAvailability(groqModelOverride || getSelectedGroqModel()),
      ])

      if (groqRes.model && groqRes.model !== getSelectedGroqModel()) {
        setSelectedGroqModel(groqRes.model)
        setGroqModel(groqRes.model)
      }

      setProviderStatuses([
        {
          provider: 'gemini',
          name: 'Google Gemini',
          available: geminiRes.available,
          apiKeyConfigured: !!geminiRes.apiKeyConfigured,
          lastChecked: new Date(),
          error: geminiRes.error,
          model: geminiRes.model || DEFAULT_GEMINI_MODEL,
        },
        {
          provider: 'groq',
          name: 'Groq',
          available: groqRes.available,
          apiKeyConfigured: !!groqRes.apiKeyConfigured,
          lastChecked: new Date(),
          error: groqRes.error,
          model: groqRes.model || groqModelOverride || getSelectedGroqModel(),
        },
      ])
    } catch {
      // Ignorar errores transitorios en carga inicial
    }
  }

  useEffect(() => {
    const initProviders = async () => {
      const resolvedGroq = await loadGroqModels().catch(() => undefined)
      await refreshProviderStatuses(resolvedGroq)
    }
    initProviders()
  }, [])

  const handleGroqModelChange = (modelId: string) => {
    setSelectedGroqModel(modelId)
    setGroqModel(modelId)
  }

  const categories = [
    'Inteligencia Artificial',
    'Automatización',
    'Desarrollo Web',
    'Negocios Digitales',
    'E-commerce',
    'Logística',
  ]

  const suggestedTopics = [
    'Cómo un chatbot con IA puede aumentar tus ventas',
    '5 automatizaciones esenciales para tu negocio',
    'Guía para crear tu primera tienda online',
    'Cómo usar IA en tu emprendimiento',
    'Agentes IA para atención al cliente',
    'Tendencias tecnológicas para pequeños negocios',
  ]

  // Check if provider has API key.
  // SECURITY: las claves viven solo en el servidor (funcion ai-proxy).
  // Este flag es cache de la ultima verificacion hecha por ApiConfig via
  // action 'check'; no se leen claves del navegador.
  const hasApiKey = (provider: AIProvider): boolean => {
    const status = providerStatuses.find(s => s.provider === provider)
    return !!(status?.apiKeyConfigured ?? false)
  }

  // Check if provider is available
  const isProviderAvailable = (provider: AIProvider): boolean => {
    const status = providerStatuses.find(s => s.provider === provider)
    return status?.available ?? false
  }

  const handleGenerate = async () => {
    if (!topic.trim()) {
      setError('Por favor ingresá un tema para el artículo')
      return
    }

    if (providerStatuses.length > 0 && !hasApiKey(selectedProvider)) {
      setError(`El proveedor ${selectedProvider === 'gemini' ? 'Gemini' : 'Groq'} no tiene API Key configurada en el servidor. Revisá la sección Configuración de APIs.`)
      setShowConfig(true)
      return
    }

    setIsGenerating(true)
    setError(null)
    setDbSaveState({ status: 'idle' })
    const startTime = Date.now()

    try {
      const prompt = getBlogGenerationPrompt(topic, category)
      const modelUsed = selectedProvider === 'gemini' ? DEFAULT_GEMINI_MODEL : (selectedGroqModel || DEFAULT_GROQ_MODEL)
      const content = await generateContent({
        prompt,
        systemPrompt: BLOG_SYSTEM_PROMPT,
        provider: selectedProvider,
        model: selectedProvider === 'groq' ? modelUsed : undefined,
        temperature: 0.8,
        maxTokens: 4096,
      })

      // Extract title from content (first # heading)
      const titleMatch = content.match(/^#\s+(.+)$/m)
      const title = titleMatch ? titleMatch[1].trim() : topic.trim()

      setGeneratedArticle({
        id: Date.now(),
        title,
        content,
        provider: selectedProvider,
        timestamp: new Date(),
        topic,
      })

      // Auto-save and publish to Supabase PostgreSQL
      setDbSaveState({ status: 'saving', message: 'Guardando en la base de datos de Supabase...' })
      try {
        const saveRes = await aiGenerationService.saveAndPublishGeneratedArticle({
          topic,
          category,
          title,
          content,
          ai_provider: selectedProvider,
          model_used: modelUsed,
          generation_time_ms: Date.now() - startTime,
        })

        if (saveRes.success && saveRes.blogArticle) {
          setDbSaveState({
            status: 'saved',
            blogArticleId: saveRes.blogArticle.id,
            slug: saveRes.blogArticle.slug,
            message: 'Guardado con éxito en Supabase (Tablas generated_articles y blog_articles)'
          })
        } else {
          setDbSaveState({
            status: 'error',
            message: saveRes.error || 'Error al persistir en blog_articles'
          })
        }
      } catch (saveErr) {
        console.error('Error saving to DB:', saveErr)
        setDbSaveState({
          status: 'error',
          message: saveErr instanceof Error ? saveErr.message : 'Error al guardar en la base de datos'
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al generar contenido')
      
      // Log error to database
      try {
        const modelUsed = selectedProvider === 'gemini' ? DEFAULT_GEMINI_MODEL : (selectedGroqModel || DEFAULT_GROQ_MODEL)
        await aiGenerationService.logGeneration({
          topic,
          category,
          content: '',
          ai_provider: selectedProvider,
          model_used: modelUsed,
          status: 'error',
          error_message: err instanceof Error ? err.message : 'Unknown error',
        })
      } catch (logErr) {
        // Silent fail
      }
    } finally {
      setIsGenerating(false)
    }
  }

  const handleManualSaveToDb = async () => {
    if (!generatedArticle) return
    setDbSaveState({ status: 'saving', message: 'Guardando en Supabase...' })

    try {
      const modelUsed = selectedProvider === 'gemini' ? DEFAULT_GEMINI_MODEL : (selectedGroqModel || DEFAULT_GROQ_MODEL)
      const saveRes = await aiGenerationService.saveAndPublishGeneratedArticle({
        topic: generatedArticle.topic,
        category,
        title: generatedArticle.title,
        content: generatedArticle.content,
        ai_provider: generatedArticle.provider,
        model_used: modelUsed,
      })

      if (saveRes.success && saveRes.blogArticle) {
        setDbSaveState({
          status: 'saved',
          blogArticleId: saveRes.blogArticle.id,
          slug: saveRes.blogArticle.slug,
          message: 'Guardado con éxito en Supabase (Tablas generated_articles y blog_articles)'
        })
      } else {
        setDbSaveState({
          status: 'error',
          message: saveRes.error || 'Error al persistir en la base de datos'
        })
      }
    } catch (saveErr) {
      setDbSaveState({
        status: 'error',
        message: saveErr instanceof Error ? saveErr.message : 'Error al guardar en la base de datos'
      })
    }
  }

  const handleCopyContent = () => {
    if (!generatedArticle) return
    navigator.clipboard.writeText(generatedArticle.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleGoToBlog = () => {
    const blogEl = document.getElementById('blog')
    if (blogEl) {
      blogEl.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const handleStatusChange = (statuses: AIProviderStatus[]) => {
    setProviderStatuses(statuses)
  }

  return (
    <section id="ai-agent" className={`${embedded ? 'py-2' : 'py-20'} relative transition-colors ${isDark ? 'text-white' : 'text-slate-900'}`}>
      {!embedded && (
        <div className={`absolute inset-0 transition-colors ${
          isDark ? 'bg-gradient-to-b from-gray-950 via-gray-900/30 to-gray-950' : 'bg-gradient-to-b from-slate-50 via-white to-slate-100'
        }`} />
      )}
      
      <div className={`relative ${embedded ? 'w-full' : 'max-w-5xl mx-auto px-4 sm:px-6 lg:px-8'}`}>
        {/* Section Header */}
        {!embedded && (
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-500/10 border border-purple-500/20 rounded-full mb-4">
              <Bot className="w-4 h-4 text-purple-500" />
              <span className="text-sm text-purple-500 dark:text-purple-300 font-medium">Agente IA Multi-Modelo</span>
            </div>
            <h2 className={`text-3xl sm:text-4xl md:text-5xl font-bold mb-4 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Generá contenido con{' '}
              <span className="bg-gradient-to-r from-purple-500 to-pink-500 bg-clip-text text-transparent">
                Gemini o Groq
              </span>
            </h2>
            <p className={`text-lg max-w-2xl mx-auto ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Elegí tu modelo de IA preferido, ingresá un tema y generá artículos de blog automáticamente.
            </p>
          </div>
        )}

        {/* Provider Selector */}
        <div className="mb-6">
          <div className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-4 p-4 rounded-2xl border transition-colors ${
            isDark ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="flex-1">
              <label className={`text-sm mb-2 block ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>Modelo de IA</label>
              <div className="flex gap-3">
                <button
                  onClick={() => setSelectedProvider('gemini')}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border transition-all ${
                    selectedProvider === 'gemini'
                      ? isDark
                        ? 'bg-blue-500/10 border-blue-500/40 text-blue-300'
                        : 'bg-blue-50 border-blue-400 text-blue-800 font-semibold shadow-xs'
                      : isDark
                        ? 'bg-gray-800/50 border-gray-700 text-gray-400 hover:border-gray-600'
                        : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="text-lg">🔷</span>
                  <span className="font-medium text-sm">Gemini</span>
                  {hasApiKey('gemini') && (
                    <span className={`w-2 h-2 rounded-full ${isProviderAvailable('gemini') ? 'bg-green-400' : 'bg-yellow-400'}`} />
                  )}
                </button>
                <button
                  onClick={() => setSelectedProvider('groq')}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border transition-all ${
                    selectedProvider === 'groq'
                      ? isDark
                        ? 'bg-orange-500/10 border-orange-500/40 text-orange-300'
                        : 'bg-orange-50 border-orange-400 text-orange-800 font-semibold shadow-xs'
                      : isDark
                        ? 'bg-gray-800/50 border-gray-700 text-gray-400 hover:border-gray-600'
                        : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="text-lg">⚡</span>
                  <span className="font-medium text-sm">Groq</span>
                  {hasApiKey('groq') && (
                    <span className={`w-2 h-2 rounded-full ${isProviderAvailable('groq') ? 'bg-green-400' : 'bg-yellow-400'}`} />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="#historial-ia"
                className={`flex items-center gap-1.5 px-3.5 py-3 rounded-xl transition-all text-sm font-medium border ${
                  isDark
                    ? 'bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/30 text-cyan-300 hover:text-white'
                    : 'bg-cyan-50 hover:bg-cyan-100 border-cyan-300 text-cyan-800'
                }`}
                title="Ver dashboard con todos los artículos generados"
              >
                <Database className="w-4 h-4 text-cyan-500" />
                <span className="hidden sm:inline">Historial</span> BD
              </a>

              <button
                onClick={() => setShowConfig(!showConfig)}
                className={`flex items-center gap-2 px-4 py-3 rounded-xl border transition-all ${
                  isDark
                    ? 'bg-gray-800/50 border-gray-700 text-gray-400 hover:text-white hover:border-gray-600'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span className="text-sm">API Keys</span>
                {showConfig ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* API Config Panel */}
        {showConfig && (
          <div className="mb-6 animate-fade-in">
            <ApiConfig
              onStatusChange={handleStatusChange}
              onGroqModelChange={handleGroqModelChange}
            />
          </div>
        )}

        {/* Generation Panel */}
        <div className={`border rounded-2xl overflow-hidden transition-colors ${
          isDark ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          {/* Agent Header */}
          <div className={`p-6 border-b transition-colors ${
            isDark ? 'border-gray-800 bg-gradient-to-r from-purple-500/5 to-pink-500/5' : 'border-slate-200 bg-gradient-to-r from-purple-50/50 via-slate-50 to-pink-50/50'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center shadow-xs ${
                    selectedProvider === 'gemini'
                      ? 'bg-gradient-to-br from-blue-500 to-cyan-600'
                      : 'bg-gradient-to-br from-orange-500 to-red-600'
                  }`}>
                    <Bot className="w-7 h-7 text-white" />
                  </div>
                  <div className={`absolute -top-1 -right-1 w-4 h-4 rounded-full border-2 ${isDark ? 'border-gray-900' : 'border-white'} ${
                    isGenerating ? 'bg-yellow-500 animate-pulse' : 
                    hasApiKey(selectedProvider) ? 'bg-green-500 animate-pulse' : 'bg-gray-400'
                  }`} />
                </div>
                <div>
                  <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {selectedProvider === 'gemini' ? 'Gemini Agent' : 'Groq Agent'}
                  </h3>
                  <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                    {selectedProvider === 'gemini'
                      ? `Google Gemini (${DEFAULT_GEMINI_MODEL})`
                      : `Groq • ${selectedGroqModel}`}
                  </p>
                </div>
              </div>
              <div className="text-right hidden sm:block">
                <p className={`text-sm font-medium ${hasApiKey(selectedProvider) ? 'text-green-500' : isDark ? 'text-gray-500' : 'text-slate-400'}`}>
                  {hasApiKey(selectedProvider) ? '● Conectado' : '○ Sin API Key'}
                </p>
              </div>
            </div>
          </div>

          {/* Input Area */}
          <div className="p-6 space-y-4">
            {/* Groq Model Picker (Inline when Groq is active) */}
            {selectedProvider === 'groq' && hasApiKey('groq') && (
              <div className={`p-4 rounded-xl space-y-2 border ${
                isDark ? 'bg-orange-500/5 border-orange-500/20' : 'bg-orange-50/70 border-orange-200'
              }`}>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-orange-600 dark:text-orange-300 flex items-center gap-1.5 uppercase tracking-wide">
                    <Cpu className="w-4 h-4 text-orange-500" />
                    Modelo de Groq Seleccionado
                  </label>
                  {isLoadingGroqModels ? (
                    <span className="text-xs text-orange-500 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" /> Cargando modelos...
                    </span>
                  ) : (
                    <button
                      onClick={loadGroqModels}
                      className={`text-xs flex items-center gap-1 transition-colors ${
                        isDark ? 'text-gray-400 hover:text-orange-300' : 'text-slate-500 hover:text-orange-600'
                      }`}
                    >
                      Actualizar lista
                    </button>
                  )}
                </div>

                {groqModels.length > 0 ? (
                  <select
                    value={selectedGroqModel}
                    onChange={(e) => handleGroqModelChange(e.target.value)}
                    className={`w-full px-3 py-2 rounded-lg text-sm font-mono border focus:outline-none focus:border-orange-500 transition-colors ${
                      isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    {groqModels.map((m) => (
                      <option key={m.id} value={m.id} className={isDark ? 'bg-gray-900 py-1' : 'bg-white py-1'}>
                        {m.id} {m.owned_by ? `— ${m.owned_by}` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className={`flex items-center justify-between text-xs p-2.5 rounded-lg border ${
                    isDark ? 'bg-gray-900/60 border-gray-800 text-gray-400' : 'bg-white border-slate-200 text-slate-600'
                  }`}>
                    <span className={`font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>{selectedGroqModel}</span>
                    <button
                      onClick={loadGroqModels}
                      className="text-orange-600 dark:text-orange-400 hover:underline font-medium"
                    >
                      Cargar modelos disponibles
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Topic Input */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                Tema del artículo
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ej: Cómo usar IA para automatizar tu negocio"
                className={`w-full px-4 py-3 rounded-xl border focus:outline-none transition-colors ${
                  isDark
                    ? 'bg-gray-800/50 border-gray-700 text-white placeholder-gray-500 focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/50'
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-purple-500 focus:bg-white focus:ring-1 focus:ring-purple-500/50'
                }`}
              />
            </div>

            {/* Category */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`w-full px-4 py-3 rounded-xl border focus:outline-none transition-colors ${
                  isDark
                    ? 'bg-gray-800/50 border-gray-700 text-white focus:border-purple-500/50'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-purple-500 focus:bg-white'
                }`}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat} className={isDark ? 'bg-gray-900 text-white' : 'bg-white text-slate-900'}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Suggested Topics */}
            <div>
              <p className={`text-xs mb-2 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>Temas sugeridos:</p>
              <div className="flex flex-wrap gap-2">
                {suggestedTopics.map((suggested) => (
                  <button
                    key={suggested}
                    onClick={() => setTopic(suggested)}
                    className={`px-3 py-1.5 rounded-full text-xs transition-all border ${
                      isDark
                        ? 'bg-gray-800/50 border-gray-700 text-gray-400 hover:border-purple-500/30 hover:text-purple-300'
                        : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-600 hover:text-purple-700'
                    }`}
                  >
                    {suggested}
                  </button>
                ))}
              </div>
            </div>

            {/* Generate Button */}
            <button
              onClick={handleGenerate}
              disabled={isGenerating || !hasApiKey(selectedProvider)}
              className={`w-full py-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all ${
                isGenerating || !hasApiKey(selectedProvider)
                  ? isDark ? 'bg-gray-800 text-gray-500 cursor-not-allowed' : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : selectedProvider === 'gemini'
                  ? 'bg-gradient-to-r from-blue-500 to-cyan-600 text-white hover:shadow-lg hover:shadow-blue-500/25 hover:scale-[1.01]'
                  : 'bg-gradient-to-r from-orange-500 to-red-600 text-white hover:shadow-lg hover:shadow-orange-500/25 hover:scale-[1.01]'
              }`}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generando artículo...
                </>
              ) : !hasApiKey(selectedProvider) ? (
                <>
                  <AlertTriangle className="w-5 h-5" />
                  Configurá la API Key primero
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Generar Artículo con {selectedProvider === 'gemini' ? 'Gemini' : 'Groq'}
                </>
              )}
            </button>

            {/* Error */}
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <p className="text-red-600 dark:text-red-300 text-sm">{error}</p>
              </div>
            )}
          </div>

          {/* Generation Progress */}
          {isGenerating && (
            <div className="px-6 pb-6">
              <div className={`p-4 rounded-xl border space-y-3 ${
                isDark ? 'bg-gray-800/30 border-gray-700' : 'bg-slate-50 border-slate-200'
              }`}>
                <p className={`text-sm font-medium ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  Procesando con {selectedProvider === 'gemini' ? `Gemini (${DEFAULT_GEMINI_MODEL})` : 'Groq'}:
                </p>
                {[
                  { icon: Brain, text: 'Analizando tema y contexto...' },
                  { icon: FileText, text: 'Generando contenido del artículo...' },
                  { icon: Zap, text: 'Optimizando formato y estructura...' },
                ].map((step, i) => (
                  <div key={i} className="flex items-center gap-3 animate-pulse">
                    <div className="w-8 h-8 bg-purple-500/10 rounded-lg flex items-center justify-center">
                      <step.icon className="w-4 h-4 text-purple-500" />
                    </div>
                    <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>{step.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Generated Article Preview */}
          {generatedArticle && !isGenerating && (
            <div className={`p-6 border-t ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle className="w-5 h-5 text-green-500" />
                <span className="text-green-600 dark:text-green-400 font-medium text-sm">¡Artículo generado exitosamente!</span>
                <span className={`text-xs ml-auto ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                  por {generatedArticle.provider === 'gemini' ? '🔷 Gemini' : '⚡ Groq'} •{' '}
                  {generatedArticle.timestamp.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              
              <div className={`p-4 rounded-xl max-h-96 overflow-y-auto border ${
                isDark ? 'bg-gray-800/30 border-gray-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}>
                <h4 className={`text-lg font-bold mb-3 ${isDark ? 'text-white' : 'text-slate-900'}`}>{generatedArticle.title}</h4>
                <div className={`prose text-sm max-w-none ${isDark ? 'prose-invert' : ''}`}>
                  {generatedArticle.content.split('\n').map((line, i) => {
                    if (line.startsWith('# ')) return <h1 key={i} className={`text-2xl font-bold mt-4 mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>{line.slice(2)}</h1>
                    if (line.startsWith('## ')) return <h2 key={i} className={`text-xl font-bold mt-4 mb-2 ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`}>{line.slice(3)}</h2>
                    if (line.startsWith('### ')) return <h3 key={i} className={`text-lg font-bold mt-3 mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>{line.slice(4)}</h3>
                    if (line.startsWith('- ')) return <li key={i} className={`ml-4 list-disc ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>{line.slice(2)}</li>
                    if (line.startsWith('**') && line.endsWith('**')) return <p key={i} className={`font-semibold mt-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>{line.slice(2, -2)}</p>
                    if (line.trim() === '') return <br key={i} />
                    return <p key={i} className={`leading-relaxed ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>{line}</p>
                  })}
                </div>
              </div>

              {/* Database Persistence Status & Action Buttons */}
              <div className={`mt-4 pt-4 border-t space-y-3 ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
                {dbSaveState.status === 'saving' && (
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-600 dark:text-blue-300 text-xs">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0 text-blue-500" />
                    <span>Guardando y publicando en Supabase PostgreSQL...</span>
                  </div>
                )}

                {dbSaveState.status === 'saved' && (
                  <div className="p-3.5 bg-green-500/10 border border-green-500/30 rounded-xl space-y-1.5">
                    <div className="flex items-center gap-2 text-green-600 dark:text-green-400 text-xs font-semibold">
                      <Database className="w-4 h-4 text-green-500" />
                      <span>¡Guardado con éxito en Supabase PostgreSQL!</span>
                    </div>
                    <p className="text-[11px] text-green-700 dark:text-green-300/80">
                      ✓ Registrado en la tabla <code className={`px-1 py-0.5 rounded font-mono ${isDark ? 'text-white bg-green-950/60' : 'text-green-900 bg-green-100'}`}>generated_articles</code>
                      {' '}y publicado en <code className={`px-1 py-0.5 rounded font-mono ${isDark ? 'text-white bg-green-950/60' : 'text-green-900 bg-green-100'}`}>blog_articles</code>.
                    </p>
                  </div>
                )}

                {dbSaveState.status === 'error' && (
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl space-y-2">
                    <div className="flex items-start gap-2 text-red-600 dark:text-red-300 text-xs">
                      <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span>{dbSaveState.message || 'Error al persistir en la base de datos'}</span>
                    </div>
                    <button
                      onClick={handleManualSaveToDb}
                      className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-lg text-xs font-medium text-red-700 dark:text-red-200 flex items-center gap-1.5 transition-colors"
                    >
                      <Database className="w-3.5 h-3.5" />
                      Reintentar Guardar en Base de Datos
                    </button>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyContent}
                      className={`px-3 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-1.5 border ${
                        isDark
                          ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-200'
                          : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
                      }`}
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
                      <span>{copied ? '¡Copiado!' : 'Copiar Texto'}</span>
                    </button>

                    {dbSaveState.status !== 'saved' && dbSaveState.status !== 'saving' && (
                      <button
                        onClick={handleManualSaveToDb}
                        className="px-3 py-1.5 bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 rounded-lg text-xs text-cyan-700 dark:text-cyan-300 font-semibold transition-colors flex items-center gap-1.5"
                      >
                        <Database className="w-3.5 h-3.5" />
                        Guardar en BD
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href="#historial-ia"
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium shadow-xs flex items-center gap-1.5 transition-all border ${
                        isDark
                          ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-cyan-300'
                          : 'bg-white hover:bg-slate-100 border-slate-300 text-cyan-700'
                      }`}
                    >
                      <Database className="w-3.5 h-3.5 text-cyan-500" />
                      <span>Ver en Historial</span>
                    </a>

                    <button
                      onClick={handleGoToBlog}
                      className="px-3.5 py-1.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-lg text-xs font-medium text-white shadow-sm flex items-center gap-1.5 transition-all"
                    >
                      <span>Ver en el Blog</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* API Info Toggle */}
        <div className="mt-6 text-center">
          <button
            onClick={() => setShowApiInfo(!showApiInfo)}
            className={`transition-colors text-sm underline ${isDark ? 'text-gray-400 hover:text-cyan-400' : 'text-slate-500 hover:text-cyan-700'}`}
          >
            {showApiInfo ? 'Ocultar' : 'Ver'} información sobre las APIs
          </button>
        </div>

        {showApiInfo && (
          <div className={`mt-4 p-6 rounded-2xl border transition-colors ${
            isDark ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className={`font-bold mb-3 flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  🔷 Google Gemini API
                </h4>
                <ul className={`space-y-2 text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  <li>• Modelo: {DEFAULT_GEMINI_MODEL}</li>
                  <li>• API Key gratuita en Google AI Studio</li>
                  <li>• Excelente para contenido creativo</li>
                  <li>• Soporta contexto largo</li>
                  <li>• Rate limit generoso en plan gratuito</li>
                </ul>
              </div>
              <div>
                <h4 className={`font-bold mb-3 flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  ⚡ Groq API
                </h4>
                <ul className={`space-y-2 text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  <li>• Modelos: Selección dinámica desde GroqCloud (Llama 3.3, Mixtral, etc.)</li>
                  <li>• API Key gratuita en console.groq.com</li>
                  <li>• Inferencia ultra-rápida (LPU)</li>
                  <li>• Excelente para razonamiento y respuestas instantáneas</li>
                  <li>• Compatible con formato OpenAI</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
