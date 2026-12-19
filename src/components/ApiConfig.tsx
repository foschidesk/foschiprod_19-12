import { useState, useEffect } from 'react'
import { Key, CheckCircle, XCircle, AlertCircle, Loader2, ExternalLink, Cpu, RefreshCw } from 'lucide-react'
import {
  AIProviderStatus,
  checkGeminiAvailability,
  checkGroqAvailability,
  getGroqModels,
  getSelectedGroqModel,
  setSelectedGroqModel,
  GroqModelItem,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  isChatCapableGroqModel,
  pickPreferredGroqModel,
} from '../services/aiService'
import { useTheme } from '../context/ThemeContext'

interface ApiConfigProps {
  onStatusChange: (statuses: AIProviderStatus[]) => void
  onGroqModelChange?: (modelId: string) => void
}

// SECURITY: Las API Keys de Gemini/Groq ya NO se ingresan ni almacenan en el
// navegador. Viven como variables de entorno del servidor en Vercel (/api/ai-proxy).
// Esta pantalla solo muestra el estado del servidor y permite elegir modelo de Groq.
export default function ApiConfig({ onStatusChange, onGroqModelChange }: ApiConfigProps) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [checking, setChecking] = useState(false)

  // Groq models state
  const [groqModels, setGroqModels] = useState<GroqModelItem[]>([])
  const [selectedGroqModelId, setSelectedGroqModelId] = useState<string>(getSelectedGroqModel())
  const [loadingModels, setLoadingModels] = useState(false)
  const [modelsError, setModelsError] = useState<string | null>(null)

  const [statuses, setStatuses] = useState<AIProviderStatus[]>([
    {
      provider: 'gemini',
      name: 'Google Gemini',
      available: false,
      apiKeyConfigured: false,
      lastChecked: null,
      error: null,
      model: DEFAULT_GEMINI_MODEL,
    },
    {
      provider: 'groq',
      name: 'Groq',
      available: false,
      apiKeyConfigured: false,
      lastChecked: null,
      error: null,
      model: getSelectedGroqModel(),
    },
  ])

  const fetchModels = async (): Promise<string | undefined> => {
    setLoadingModels(true)
    setModelsError(null)
    try {
      const allModels = await getGroqModels()
      const chatModels = allModels.filter((m) => isChatCapableGroqModel(m.id))
      const displayModels = chatModels.length > 0 ? chatModels : allModels
      setGroqModels(displayModels)

      const current = getSelectedGroqModel()
      const bestModel = pickPreferredGroqModel(displayModels, current)
      if (bestModel !== current) {
        setSelectedGroqModel(bestModel)
        if (onGroqModelChange) onGroqModelChange(bestModel)
      }
      setSelectedGroqModelId(bestModel)
      return bestModel
    } catch (err) {
      console.warn('Error fetching Groq models:', err)
      setModelsError(err instanceof Error ? err.message : 'Error al obtener modelos')
      return undefined
    } finally {
      setLoadingModels(false)
    }
  }

  useEffect(() => {
    const init = async () => {
      const resolvedModel = await fetchModels()
      await checkAllApis(resolvedModel)
    }
    init()
  }, [])

  const checkAllApis = async (overrideGroqModel?: string) => {
    setChecking(true)
    const newStatuses: AIProviderStatus[] = []

    // Gemini (estado del SERVIDOR via ai-proxy)
    const geminiRes = await checkGeminiAvailability()
    newStatuses.push({
      provider: 'gemini',
      name: 'Google Gemini',
      available: geminiRes.available,
      apiKeyConfigured: !!geminiRes.apiKeyConfigured,
      lastChecked: new Date(),
      error: geminiRes.error,
      model: geminiRes.model || DEFAULT_GEMINI_MODEL,
    })

    // Groq
    const groqModelToUse = overrideGroqModel || selectedGroqModelId || DEFAULT_GROQ_MODEL
    const groqRes = await checkGroqAvailability(groqModelToUse)
    if (groqRes.model && groqRes.model !== selectedGroqModelId) {
      setSelectedGroqModel(groqRes.model)
      setSelectedGroqModelId(groqRes.model)
      if (onGroqModelChange) onGroqModelChange(groqRes.model)
    }
    newStatuses.push({
      provider: 'groq',
      name: 'Groq',
      available: groqRes.available,
      apiKeyConfigured: !!groqRes.apiKeyConfigured,
      lastChecked: new Date(),
      error: groqRes.error,
      model: groqRes.model || groqModelToUse,
    })

    setStatuses(newStatuses)
    onStatusChange(newStatuses)
    setChecking(false)
  }

  const handleSelectGroqModel = (modelId: string) => {
    setSelectedGroqModel(modelId)
    setSelectedGroqModelId(modelId)
    setStatuses(prev => prev.map(s => s.provider === 'groq' ? { ...s, model: modelId } : s))
    if (onGroqModelChange) {
      onGroqModelChange(modelId)
    }
    checkAllApis(modelId)
  }

  return (
    <div className={`border rounded-2xl p-6 transition-colors ${
      isDark ? 'bg-gray-900/50 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-xs'
    }`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-amber-500/20 to-orange-500/20 rounded-xl flex items-center justify-center shrink-0">
            <Key className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Configuración de APIs</h3>
            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Estado de los proveedores de IA (claves gestionadas en el servidor)</p>
          </div>
        </div>
        <button
          onClick={() => checkAllApis()}
          disabled={checking}
          className={`px-4 py-2 rounded-xl text-sm transition-all flex items-center gap-2 border self-start sm:self-auto ${
            isDark
              ? 'bg-gray-800 border-gray-700 text-gray-300 hover:border-cyan-500/30 hover:text-cyan-300'
              : 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700 hover:text-cyan-700 shadow-xs'
          }`}
        >
          {checking ? <Loader2 className="w-4 h-4 animate-spin text-cyan-500" /> : <RefreshCw className="w-4 h-4 text-cyan-500" />}
          <span>{checking ? 'Verificando...' : 'Verificar APIs'}</span>
        </button>
      </div>

      <div className={`mb-6 p-4 rounded-xl border text-sm leading-relaxed ${
        isDark ? 'bg-cyan-500/5 border-cyan-500/20 text-cyan-200' : 'bg-cyan-50 border-cyan-200 text-cyan-900'
      }`}>
        <strong>Seguridad:</strong> las API Keys de Gemini y Groq ya no se guardan en este navegador.
        Se configuran como variables de entorno privadas del servidor en Vercel para la ruta{' '}
        <code>/api/ai-proxy</code> y todas las llamadas de IA pasan por ella con verificación de rol
        administrador del lado del servidor. Para cambiarlas, actualizá las Environment Variables
        en Vercel y redeployá el proyecto.
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Gemini Status */}
        <div className={`p-4 rounded-xl border transition-colors ${
          isDark ? 'bg-gray-800/30 border-gray-700' : 'bg-slate-50/70 border-slate-200 shadow-xs'
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center text-lg">
                🔷
              </div>
              <div>
                <p className={`font-semibold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>Google Gemini</p>
                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>{statuses[0].model}</p>
              </div>
            </div>
            <StatusBadge status={statuses[0]} isDark={isDark} />
          </div>
          <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
            Clave configurada en el servidor: {statuses[0].apiKeyConfigured ? 'Sí' : 'No'}
          </p>
          {statuses[0].error && !statuses[0].available && (
            <p className="text-xs text-red-400 mt-1">{statuses[0].error}</p>
          )}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center gap-1 text-xs mt-2 transition-colors ${
              isDark ? 'text-gray-500 hover:text-blue-400' : 'text-slate-500 hover:text-blue-600'
            }`}
          >
            <ExternalLink className="w-3 h-3" /> Obtener una API Key de Gemini
          </a>
        </div>

        {/* Groq Status + Model selection */}
        <div className={`p-4 rounded-xl border transition-colors ${
          isDark ? 'bg-gray-800/30 border-gray-700' : 'bg-slate-50/70 border-slate-200 shadow-xs'
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-orange-500/10 rounded-lg flex items-center justify-center text-lg">
                ⚡
              </div>
              <div>
                <p className={`font-semibold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>Groq</p>
                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>{statuses[1].model}</p>
              </div>
            </div>
            <StatusBadge status={statuses[1]} isDark={isDark} />
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={`text-xs font-semibold ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  Modelo de Groq
                </label>
                <button
                  onClick={fetchModels}
                  disabled={loadingModels}
                  className={`flex items-center gap-1 text-xs transition-colors ${
                    isDark ? 'text-gray-500 hover:text-orange-400' : 'text-slate-500 hover:text-orange-600'
                  }`}
                >
                  {loadingModels ? <Loader2 className="w-3 h-3 animate-spin" /> : <Cpu className="w-3 h-3" />}
                  <span>{loadingModels ? 'Cargando...' : 'Recargar modelos'}</span>
                </button>
              </div>
              {groqModels.length > 0 ? (
                <select
                  value={selectedGroqModelId}
                  onChange={(e) => handleSelectGroqModel(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg text-sm border focus:outline-none transition-colors ${
                    isDark
                      ? 'bg-gray-900/50 border-gray-700 text-white focus:border-orange-500/50'
                      : 'bg-white border-slate-300 text-slate-900 focus:border-orange-500'
                  }`}
                >
                  {groqModels.map((m) => (
                    <option key={m.id} value={m.id}>{m.id}</option>
                  ))}
                </select>
              ) : (
                <p className={`text-xs italic ${isDark ? 'text-gray-600' : 'text-slate-400'}`}>
                  {modelsError ? `No se pudieron cargar los modelos: ${modelsError}` : 'Sin modelos disponibles (verificá la clave privada de Groq en el servidor).'}
                </p>
              )}
            </div>
            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
              Clave configurada en el servidor: {statuses[1].apiKeyConfigured ? 'Sí' : 'No'}
            </p>
            {statuses[1].error && !statuses[1].available && (
              <p className="text-xs text-red-400">{statuses[1].error}</p>
            )}
            <a
              href="https://console.groq.com/keys"
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-1 text-xs transition-colors ${
                isDark ? 'text-gray-500 hover:text-orange-400' : 'text-slate-500 hover:text-orange-600'
              }`}
            >
              <ExternalLink className="w-3 h-3" /> Console Groq (para el administrador del servidor)
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ status, isDark }: { status: AIProviderStatus; isDark: boolean }) {
  if (status.available) {
    return (
      <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
        isDark ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-green-50 text-green-700 border border-green-200'
      }`}>
        <CheckCircle className="w-3 h-3" /> Operativa
      </span>
    )
  }
  if (status.error && !status.apiKeyConfigured) {
    return (
      <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
        isDark ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-red-50 text-red-700 border border-red-200'
      }`}>
        <XCircle className="w-3 h-3" /> Sin clave (servidor)
      </span>
    )
  }
  return (
    <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
      isDark ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-amber-50 text-amber-700 border border-amber-200'
    }`}>
      <AlertCircle className="w-3 h-3" /> No disponible
    </span>
  )
}
