// AI Service - Cliente del proxy serverless `/api/ai-proxy` en Vercel (Gemini & Groq)
//
// SECURITY: Las API keys de Gemini/Groq ya NO se guardan en localStorage ni
// viajan desde el navegador. Todas las llamadas pasan por `/api/ai-proxy`, que:
//   1. Valida el JWT de Supabase Auth.
//   2. Verifica el rol de administrador DEL LADO DEL SERVIDOR (RPC verify_admin).
//   3. Usa GEMINI_API_KEY / GROQ_API_KEY del entorno del servidor en Vercel.

import { assertIsProjectAdmin } from './aiAdminGuard'
import { getSessionAccessTokenAsync } from './adminRole'

export type AIProvider = 'gemini' | 'groq'

export interface AIProviderStatus {
  provider: AIProvider
  name: string
  available: boolean
  apiKeyConfigured: boolean
  lastChecked: Date | null
  error: string | null
  model: string
}

export interface GenerateContentParams {
  prompt: string
  systemPrompt?: string
  provider: AIProvider
  model?: string
  temperature?: number
  maxTokens?: number
}

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen'
export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b'
export const PREFERRED_GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
]
const NON_CHAT_GROQ_MODEL_RE = /(whisper|orpheus|prompt-guard|safeguard|tts|stt|guard)/i
const GROQ_MODEL_STORAGE = 'foschidesk_groq_selected_model'
const LEGACY_GROQ_MODEL_STORAGE = 'techbridge_groq_selected_model'

export interface GroqModelItem {
  id: string
  created?: number
  owned_by?: string
  active?: boolean
  context_window?: number
}

export function isChatCapableGroqModel(modelId: string): boolean {
  return !NON_CHAT_GROQ_MODEL_RE.test(modelId)
}

export function pickPreferredGroqModel(models: GroqModelItem[], current?: string): string {
  const chatModels = models.filter((m) => isChatCapableGroqModel(m.id))
  const pool = chatModels.length > 0 ? chatModels : models
  if (current && pool.some((m) => m.id === current)) return current
  for (const preferred of PREFERRED_GROQ_MODELS) {
    if (pool.some((m) => m.id === preferred)) return preferred
  }
  return pool[0]?.id || DEFAULT_GROQ_MODEL
}

// ---------------------------------------------------------------------------
// Preferencias NO sensibles (selección de modelo). Se pueden seguir guardando
// en localStorage porque no contienen credenciales.
// ---------------------------------------------------------------------------

export function getSelectedGroqModel(): string {
  const saved = localStorage.getItem(GROQ_MODEL_STORAGE) || localStorage.getItem(LEGACY_GROQ_MODEL_STORAGE)
  if (saved) {
    localStorage.setItem(GROQ_MODEL_STORAGE, saved)
    localStorage.removeItem(LEGACY_GROQ_MODEL_STORAGE)
    return saved
  }
  return DEFAULT_GROQ_MODEL
}

export function setSelectedGroqModel(modelId: string): void {
  localStorage.setItem(GROQ_MODEL_STORAGE, modelId)
  localStorage.removeItem(LEGACY_GROQ_MODEL_STORAGE)
}

// ---------------------------------------------------------------------------
// Estado de las claves: depende del SERVIDOR (env vars de Vercel),
// no del navegador. Se consultan vía action 'check'.
// ---------------------------------------------------------------------------

export async function hasGeminiKeyConfigured(): Promise<boolean> {
  const res = await checkGeminiAvailability()
  return res.apiKeyConfigured === true
}

export async function hasGroqKeyConfigured(): Promise<boolean> {
  const res = await checkGroqAvailability()
  return res.apiKeyConfigured === true
}

// ---------------------------------------------------------------------------
// Llamada al proxy serverless `/api/ai-proxy` con la sesión de Supabase Auth
// ---------------------------------------------------------------------------

async function callProxy(payload: Record<string, unknown>): Promise<any> {
  const guard = await assertIsProjectAdmin()
  if (!guard.ok) {
    throw new Error(guard.error || 'Acceso denegado.')
  }

  const accessToken = await getSessionAccessTokenAsync()
  if (!accessToken) {
    throw new Error('Sesión expirada. Volvé a iniciar sesión como administrador.')
  }

  const res = await fetch('/api/ai-proxy', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  })

  const rawText = await res.text().catch(() => '')
  let data: any = null
  try {
    data = rawText ? JSON.parse(rawText) : null
  } catch {
    data = null
  }

  if (!res.ok) {
    const trimmedSnippet =
      !data && rawText && !rawText.trimStart().startsWith('<')
        ? `: ${rawText.trim().slice(0, 180)}`
        : ''
    throw new Error(data?.error || `Error ${res.status} en /api/ai-proxy${trimmedSnippet}`)
  }
  if (!data && rawText.trimStart().startsWith('<')) {
    throw new Error('La ruta /api/ai-proxy devolvió HTML en lugar de JSON. Ejecutá `npx vercel dev` o desplegá en Vercel.')
  }
  if (data?.error) {
    throw new Error(data.error)
  }
  return data
}

/**
 * Lista los modelos disponibles de Groq a través del proxy (la clave nunca
 * sale del servidor).
 */
export async function getGroqModels(): Promise<GroqModelItem[]> {
  const data = await callProxy({ action: 'models' })
  const models: GroqModelItem[] = data?.models || []
  return models.sort((a, b) => a.id.localeCompare(b.id))
}

// Check API availability (contra las variables del SERVIDOR en Vercel)
export async function checkGeminiAvailability(): Promise<{
  available: boolean
  apiKeyConfigured?: boolean
  model?: string
  error: string | null
}> {
  try {
    const data = await callProxy({ action: 'check', provider: 'gemini' })
    return {
      available: !!data?.available,
      apiKeyConfigured: data?.apiKeyConfigured === true,
      model: data?.model,
      error: data?.error ?? null,
    }
  } catch (err) {
    return {
      available: false,
      apiKeyConfigured: false,
      error: err instanceof Error ? err.message : 'Error de conexión',
    }
  }
}

export async function checkGroqAvailability(modelOverride?: string): Promise<{
  available: boolean
  apiKeyConfigured?: boolean
  model?: string
  error: string | null
}> {
  try {
    const data = await callProxy({ action: 'check', provider: 'groq', model: modelOverride })
    return {
      available: !!data?.available,
      apiKeyConfigured: data?.apiKeyConfigured === true,
      model: data?.model,
      error: data?.error ?? null,
    }
  } catch (err) {
    return {
      available: false,
      apiKeyConfigured: false,
      error: err instanceof Error ? err.message : 'Error de conexión',
    }
  }
}

// Main generate function -> siempre vía Vercel Serverless `/api/ai-proxy`
export async function generateContent(params: GenerateContentParams): Promise<string> {
  const data = await callProxy({ action: 'generate', params })
  const text = typeof data === 'string' ? data : data?.text
  if (!text) throw new Error('Respuesta vacía del proveedor de IA')
  return text
}

// Blog article generation prompt
export function getBlogGenerationPrompt(topic: string, category: string): string {
  return `Eres un experto en tecnología, inteligencia artificial y negocios digitales.
Genera un artículo de blog completo y profesional en español sobre el tema: "${topic}".

El artículo debe:
- Tener un título atractivo y claro
- Incluir al menos 3-4 subtítulos (##)
- Tener entre 800-1200 palabras
- Incluir ejemplos prácticos y casos de uso reales
- Ser accesible para personas no técnicas
- Incluir una conclusión con llamada a la acción
- Usar formato markdown
- Categoría: ${category}
- Estar orientado a emprendedores y pequeños negocios que quieren usar tecnología

Estructura sugerida:
# Título Principal
(Introducción breve)
## Subtítulo 1
## Subtítulo 2
## Subtítulo 3
## Conclusión

Genera el artículo completo ahora:`
}

export const BLOG_SYSTEM_PROMPT = `Sos un agente de IA especializado en generar contenido de blog para FoschiDesk_,
una consultora de tecnología que ayuda a personas y pequeños negocios a integrarse con nuevas tecnologías,
IA y automatizaciones. Tu tono es cercano, profesional y accesible. Siempre escribís en español.`
