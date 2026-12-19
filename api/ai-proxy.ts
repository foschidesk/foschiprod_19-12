import type { VercelRequest, VercelResponse } from '@vercel/node'
import { GoogleGenAI, ThinkingLevel } from '@google/genai'
import {
  applyCorsHeaders,
  checkDistributedRateLimit,
  getClientIp,
  getHeader,
  getSupabaseAdminClient,
  hashRateLimitIdentity,
  isAllowedOrigin,
  parseJsonBodyStrict,
  sendJson,
  sendRateLimitExceeded,
  sendValidationError,
  verifyAdminToken,
  verifyTurnstileToken,
} from './_shared.js'
import {
  aiCheckSchema,
  aiGenerateSchema,
  aiPublicDemoSchema,
  formatZodError,
} from './_schemas.js'

interface ChatParams {
  provider: 'gemini' | 'groq'
  prompt: string
  systemPrompt?: string
  model?: string
  temperature?: number
  maxTokens?: number
  disableThinking?: boolean
}

const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen'
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b'
const PREFERRED_GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
]
const NON_CHAT_GROQ_MODEL_RE = /(whisper|orpheus|prompt-guard|safeguard|tts|stt|guard)/i
const MAX_PROMPT_CHARS = 24000
const MAX_SYSTEM_PROMPT_CHARS = 4000
const MAX_GENERATIONS_PER_10_MIN = 30
const MAX_PUBLIC_DEMO_PROMPT_CHARS = 220
const MAX_PUBLIC_DEMO_PER_CLIENT_10_MIN = 5
const MAX_PUBLIC_DEMO_GLOBAL_10_MIN = 60
const MODEL_NAME_PATTERN = /^[a-zA-Z0-9._:/-]{2,80}$/
const SESSION_ID_PATTERN = /^[a-zA-Z0-9._-]{8,64}$/

const PUBLIC_DEMO_SYSTEM_PROMPT_ES =
  'Sos el asistente comercial demo de FoschiDesk_ (agencia argentina especializada en automatización con IA, chatbots de WhatsApp, desarrollo web y sistemas a medida). Respondé en español rioplatense claro, cercano y profesional en máximo 3 oraciones cortas (menos de 65 palabras). Explicá brevemente qué proceso concreto se automatizaría para el rubro o caso planteado e invitá a agendar un diagnóstico gratuito. No inventes precios ni prometas integraciones imposibles.'

const PUBLIC_DEMO_SYSTEM_PROMPT_EN =
  'You are the interactive commercial demo assistant for FoschiDesk_ (a tech consulting studio specializing in AI automation, WhatsApp agents, high-speed web apps, and custom business systems). Reply strictly in clear, concise, friendly business English in at most 3 short sentences (under 65 words). Briefly explain what concrete workflow would be automated for the visitor’s industry or scenario and invite them to book a free diagnosis call. Do not invent pricing or impossible integrations.'

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, num))
}

function sanitizeModelName(model: unknown, fallback: string): string {
  if (typeof model !== 'string') return fallback
  const trimmed = model.trim()
  if (!trimmed || !MODEL_NAME_PATTERN.test(trimmed)) return fallback
  return trimmed
}

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000

function toSafeUpstreamError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : ''
  const lower = msg.toLowerCase()
  if (!msg) return fallback
  if (lower.includes('api key') || lower.includes('401') || lower.includes('permission') || lower.includes('unauthorized')) {
    return 'Credencial de proveedor de IA inválida o sin permisos.'
  }
  if (lower.includes('quota') || lower.includes('429') || lower.includes('rate limit')) {
    return 'Límite temporal del proveedor de IA alcanzado. Intenta nuevamente en unos minutos.'
  }
  if (msg.length > 180 || msg.includes('{') || msg.includes('\n')) {
    return fallback
  }
  return msg
}

function computeClientHash(req: VercelRequest, sessionIdRaw?: unknown): string {
  const sessionId =
    typeof sessionIdRaw === 'string' && SESSION_ID_PATTERN.test(sessionIdRaw.trim())
      ? sessionIdRaw.trim()
      : undefined
  return hashRateLimitIdentity(req, 'ai_proxy', sessionId)
}

const MAX_ADMIN_META_PER_10_MIN = 20

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey })
}

async function checkRateLimit(): Promise<{ allowed: boolean; recentCount: number; retryAfterSeconds: number }> {
  const now = Date.now()
  const distCheck = await checkDistributedRateLimit({
    key: 'rl:ai_proxy:admin_gen',
    limit: MAX_GENERATIONS_PER_10_MIN,
    windowMs: RATE_LIMIT_WINDOW_MS,
  })
  if (!distCheck.allowed) {
    return {
      allowed: false,
      recentCount: distCheck.count,
      retryAfterSeconds: distCheck.retryAfterSeconds || 60,
    }
  }

  const supabaseAdmin = getSupabaseAdminClient()
  if (!supabaseAdmin) return { allowed: distCheck.allowed, recentCount: distCheck.count, retryAfterSeconds: 0 }

  try {
    const tenMinAgo = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString()
    const { data, error } = await supabaseAdmin
      .from('ai_api_logs')
      .select('id')
      .eq('request_type', 'generation')
      .gte('created_at', tenMinAgo)
      .limit(MAX_GENERATIONS_PER_10_MIN + 1)

    if (error || !Array.isArray(data)) {
      return { allowed: distCheck.allowed, recentCount: distCheck.count, retryAfterSeconds: 0 }
    }
    const allowed = data.length < MAX_GENERATIONS_PER_10_MIN
    return {
      allowed,
      recentCount: data.length,
      retryAfterSeconds: allowed ? 0 : 120,
    }
  } catch {
    return { allowed: distCheck.allowed, recentCount: distCheck.count, retryAfterSeconds: 0 }
  }
}

async function checkPublicDemoRateLimit(
  clientHash: string
): Promise<{ allowed: boolean; reason?: 'client' | 'global'; retryAfterSeconds: number }> {
  const now = Date.now()
  const globalCheck = await checkDistributedRateLimit({
    key: 'rl:ai_proxy:public_demo:global',
    limit: MAX_PUBLIC_DEMO_GLOBAL_10_MIN,
    windowMs: RATE_LIMIT_WINDOW_MS,
  })
  if (!globalCheck.allowed) {
    return {
      allowed: false,
      reason: 'global',
      retryAfterSeconds: globalCheck.retryAfterSeconds || 120,
    }
  }

  const clientCheck = await checkDistributedRateLimit({
    key: `rl:ai_proxy:public_demo:client:${clientHash}`,
    limit: MAX_PUBLIC_DEMO_PER_CLIENT_10_MIN,
    windowMs: RATE_LIMIT_WINDOW_MS,
  })
  if (!clientCheck.allowed) {
    return {
      allowed: false,
      reason: 'client',
      retryAfterSeconds: clientCheck.retryAfterSeconds || 120,
    }
  }

  const supabaseAdmin = getSupabaseAdminClient()
  if (!supabaseAdmin) return { allowed: true, retryAfterSeconds: 0 }

  try {
    const tenMinAgo = new Date(now - RATE_LIMIT_WINDOW_MS).toISOString()
    const { data, error } = await supabaseAdmin
      .from('ai_api_logs')
      .select('client_hash')
      .eq('request_type', 'public_demo')
      .gte('created_at', tenMinAgo)
      .limit(MAX_PUBLIC_DEMO_GLOBAL_10_MIN + 1)

    if (error || !Array.isArray(data)) return { allowed: true, retryAfterSeconds: 0 }
    if (data.length >= MAX_PUBLIC_DEMO_GLOBAL_10_MIN) {
      return { allowed: false, reason: 'global', retryAfterSeconds: 180 }
    }

    const clientCount = data.filter((r: any) => r?.client_hash === clientHash).length
    if (clientCount >= MAX_PUBLIC_DEMO_PER_CLIENT_10_MIN) {
      return { allowed: false, reason: 'client', retryAfterSeconds: 180 }
    }

    return { allowed: true, retryAfterSeconds: 0 }
  } catch {
    return { allowed: true, retryAfterSeconds: 0 }
  }
}

async function logAiUsage(entry: {
  provider: string
  model: string
  requestType: string
  success: boolean
  errorMessage?: string
  responseTimeMs: number
  clientHash?: string
}): Promise<void> {
  const supabaseAdmin = getSupabaseAdminClient()
  if (!supabaseAdmin) return

  try {
    await supabaseAdmin.from('ai_api_logs').insert([
      {
        provider: entry.provider,
        model: entry.model,
        endpoint: 'api/ai-proxy',
        request_type: entry.requestType,
        success: entry.success,
        error_message: entry.errorMessage ? entry.errorMessage.slice(0, 500) : null,
        response_time_ms: entry.responseTimeMs,
        client_hash: entry.clientHash || null,
      },
    ])
  } catch {
    // Best-effort logging
  }
}

async function callGemini(params: ChatParams, key: string): Promise<{ text: string; model: string }> {
  const model = sanitizeModelName(params.model, DEFAULT_GEMINI_MODEL)
  const ai = createGeminiClient(key)

  const config: Record<string, unknown> = {}
  if (params.systemPrompt) {
    config.systemInstruction = params.systemPrompt
  }

  const isGemini4 = model.startsWith('gemini-4-')
  if (!isGemini4) {
    config.temperature = clampNumber(params.temperature, 0, 1.5, 0.8)
    config.maxOutputTokens = Math.floor(clampNumber(params.maxTokens, 64, 8192, 4096))
  } else if (params.disableThinking) {
    config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW }
  }

  const response = await ai.models.generateContent({
    model,
    contents: params.prompt,
    config,
  })

  const text = response.text
  if (!text) throw new Error('Respuesta vacia de Gemini')
  return { text, model }
}

function isGroqChatModel(modelId: string): boolean {
  return !NON_CHAT_GROQ_MODEL_RE.test(modelId)
}

async function fetchGroqModelIds(
  key: string
): Promise<{ ok: boolean; status: number; ids: string[]; error?: string }> {
  const res = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(10000),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      ids: [],
      error: res.status === 401 ? 'API Key de Groq inválida' : `Error de Groq (${res.status})`,
    }
  }
  const ids = Array.isArray(data?.data)
    ? data.data.map((m: any) => String(m?.id || '')).filter(Boolean)
    : []
  return { ok: true, status: 200, ids }
}

function pickBestGroqChatModel(ids: string[], preferred?: string): string {
  const chatIds = ids.filter(isGroqChatModel)
  const pool = chatIds.length > 0 ? chatIds : ids
  if (preferred && pool.includes(preferred)) return preferred
  for (const candidate of PREFERRED_GROQ_MODELS) {
    if (pool.includes(candidate)) return candidate
  }
  return pool[0] || DEFAULT_GROQ_MODEL
}

async function callGroqChat(params: ChatParams, key: string): Promise<{ text: string; model: string }> {
  let model = sanitizeModelName(params.model, DEFAULT_GROQ_MODEL)
  const temperature = clampNumber(params.temperature, 0, 1.5, 0.7)
  const maxTokens = Math.floor(clampNumber(params.maxTokens, 64, 8192, 1500))

  const messages: Array<{ role: string; content: string }> = []
  if (params.systemPrompt) messages.push({ role: 'system', content: params.systemPrompt })
  messages.push({ role: 'user', content: params.prompt })

  const runCompletion = async (targetModel: string) => {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: targetModel,
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
      signal: AbortSignal.timeout(35000),
    })
    const body = await res.json().catch(() => null)
    return { res, body }
  }

  let { res, body } = await runCompletion(model)

  if (!res.ok && (res.status === 404 || body?.error?.code === 'model_not_found')) {
    const available = await fetchGroqModelIds(key)
    if (available.ok && available.ids.length > 0) {
      const fallbackModel = pickBestGroqChatModel(available.ids)
      if (fallbackModel && fallbackModel !== model) {
        model = fallbackModel
        ;({ res, body } = await runCompletion(model))
      }
    }
  }

  if (!res.ok) {
    throw new Error(body?.error?.message || `Error de Groq API: ${res.status}`)
  }
  const text = body?.choices?.[0]?.message?.content
  if (!text) throw new Error('Respuesta vacia de Groq')
  return { text, model }
}

async function handleModels(
  req: VercelRequest,
  res: VercelResponse,
  accessToken: string | null,
  origin: string | null
): Promise<void> {
  if (!getSupabaseAdminClient()) {
    sendJson(
      req,
      res,
      { models: [], error: 'Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el servidor (Vercel).' },
      503,
      origin
    )
    return
  }
  if (!(await verifyAdminToken(accessToken))) {
    sendJson(req, res, { error: 'Acceso denegado: se requiere rol de administrador.' }, 403, origin)
    return
  }

  const metaRate = await checkDistributedRateLimit({
    key: `rl:ai_proxy:admin_meta:${computeClientHash(req)}`,
    limit: MAX_ADMIN_META_PER_10_MIN,
    windowMs: RATE_LIMIT_WINDOW_MS,
  })
  if (!metaRate.allowed) {
    const waitMins = Math.max(1, Math.ceil(metaRate.retryAfterSeconds / 60))
    sendRateLimitExceeded(
      req,
      res,
      `Demasiadas consultas de modelos. Esperá ${waitMins} min.`,
      metaRate.retryAfterSeconds,
      origin
    )
    return
  }

  const key = (process.env.GROQ_API_KEY || '').trim()
  if (!key) {
    sendJson(req, res, { models: [], apiKeyConfigured: false, error: 'GROQ_API_KEY no configurada en el servidor.' }, 200, origin)
    return
  }

  const upstream = await fetch('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(10000),
  })
  if (!upstream.ok) {
    const errData = await upstream.json().catch(() => null)
    const safeError = toSafeUpstreamError(
      new Error(typeof errData?.error?.message === 'string' ? errData.error.message : ''),
      `Error listando modelos (${upstream.status}).`
    )
    sendJson(req, res, { error: safeError }, 502, origin)
    return
  }
  const data = await upstream.json()
  const models = (data?.data || []).sort((a: any, b: any) => a.id.localeCompare(b.id))
  sendJson(req, res, { models }, 200, origin)
}

async function handleCheck(
  req: VercelRequest,
  res: VercelResponse,
  provider: string,
  accessToken: string | null,
  origin: string | null,
  requestedModel?: string
): Promise<void> {
  if (!getSupabaseAdminClient()) {
    sendJson(
      req,
      res,
      { available: false, error: 'Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el servidor (Vercel).' },
      503,
      origin
    )
    return
  }
  if (!(await verifyAdminToken(accessToken))) {
    sendJson(req, res, { available: false, error: 'Acceso denegado: se requiere rol de administrador.' }, 403, origin)
    return
  }
  if (provider !== 'gemini' && provider !== 'groq') {
    sendJson(req, res, { available: false, error: 'Proveedor no soportado.' }, 400, origin)
    return
  }

  const metaRate = await checkDistributedRateLimit({
    key: `rl:ai_proxy:admin_meta:${computeClientHash(req)}`,
    limit: MAX_ADMIN_META_PER_10_MIN,
    windowMs: RATE_LIMIT_WINDOW_MS,
  })
  if (!metaRate.allowed) {
    const waitMins = Math.max(1, Math.ceil(metaRate.retryAfterSeconds / 60))
    sendRateLimitExceeded(
      req,
      res,
      `Demasiadas comprobaciones de proveedor. Esperá ${waitMins} min.`,
      metaRate.retryAfterSeconds,
      origin
    )
    return
  }

  if (provider === 'gemini') {
    const key = (process.env.GEMINI_API_KEY || '').trim()
    if (!key) {
      sendJson(req, res, { available: false, apiKeyConfigured: false, error: 'GEMINI_API_KEY no configurada en el servidor.' }, 200, origin)
      return
    }
    try {
      const ai = createGeminiClient(key)
      const checkRes = await ai.models.generateContent({
        model: DEFAULT_GEMINI_MODEL,
        contents: 'Hi',
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
      const ok = Boolean(checkRes.text)
      sendJson(
        req,
        res,
        {
          available: ok,
          apiKeyConfigured: true,
          model: DEFAULT_GEMINI_MODEL,
          error: ok ? null : 'Respuesta vacía de Gemini',
        },
        200,
        origin
      )
      return
    } catch (err) {
      sendJson(
        req,
        res,
        {
          available: false,
          apiKeyConfigured: true,
          model: DEFAULT_GEMINI_MODEL,
          error: toSafeUpstreamError(err, 'Error de conexión con Gemini.'),
        },
        200,
        origin
      )
      return
    }
  }

  const key = (process.env.GROQ_API_KEY || '').trim()
  if (!key) {
    sendJson(req, res, { available: false, apiKeyConfigured: false, error: 'GROQ_API_KEY no configurada en el servidor.' }, 200, origin)
    return
  }

  try {
    const modelList = await fetchGroqModelIds(key)
    if (!modelList.ok) {
      sendJson(
        req,
        res,
        {
          available: false,
          apiKeyConfigured: true,
          error: modelList.error || `Error ${modelList.status}`,
        },
        200,
        origin
      )
      return
    }

    const activeModel = pickBestGroqChatModel(modelList.ids, requestedModel)
    const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: activeModel, messages: [{ role: 'user', content: 'Hi' }], max_tokens: 5 }),
      signal: AbortSignal.timeout(15000),
    })
    if (upstream.ok) {
      sendJson(req, res, { available: true, apiKeyConfigured: true, model: activeModel, error: null }, 200, origin)
      return
    }
    const errData = await upstream.json().catch(() => null)
    const safeErr =
      upstream.status === 401
        ? 'API Key de Groq inválida'
        : toSafeUpstreamError(
            new Error(typeof errData?.error?.message === 'string' ? errData.error.message : ''),
            `Error de Groq (${upstream.status}).`
          )
    sendJson(
      req,
      res,
      {
        available: false,
        apiKeyConfigured: true,
        model: activeModel,
        error: safeErr,
      },
      200,
      origin
    )
  } catch {
    sendJson(req, res, { available: false, apiKeyConfigured: true, error: 'Error de conexion con Groq' }, 200, origin)
  }
}

async function handlePublicDemo(
  req: VercelRequest,
  res: VercelResponse,
  body: Record<string, any>,
  origin: string | null
): Promise<void> {
  const lang = body?.lang === 'en' ? 'en' : 'es'

  // Honeypot check: avoid burning LLM quota on automated submissions
  const honeypot = typeof body?.website === 'string' ? body.website.trim() : ''
  if (honeypot.length > 0) {
    sendJson(
      req,
      res,
      {
        text:
          lang === 'en'
            ? 'Thanks for testing our demo! Book a free diagnosis call to explore automation for your business.'
            : '¡Gracias por probar la demo! Agendá un diagnóstico gratuito para evaluar automatizaciones para tu negocio.',
        provider: 'Preview',
      },
      200,
      origin
    )
    return
  }

  const rawPrompt = typeof body?.prompt === 'string' ? body.prompt.trim() : ''
  if (!rawPrompt) {
    sendJson(
      req,
      res,
      {
        error:
          lang === 'en'
            ? 'Write a short question to test the assistant.'
            : 'Escribí una consulta breve para probar el asistente.',
      },
      400,
      origin
    )
    return
  }

  const turnstile = await verifyTurnstileToken(body?.turnstileToken, {
    remoteIp: getClientIp(req),
    expectedAction: 'ai_demo',
    req,
  })
  if (!turnstile.success) {
    sendJson(
      req,
      res,
      {
        error:
          turnstile.error ||
          (lang === 'en'
            ? 'Please complete the anti-bot check before running the live demo.'
            : 'Completá la verificación anti-bot antes de ejecutar la demo en vivo.'),
      },
      400,
      origin
    )
    return
  }

  const prompt = rawPrompt.slice(0, MAX_PUBLIC_DEMO_PROMPT_CHARS)
  const clientHash = computeClientHash(req, body?.sessionId)
  const rate = await checkPublicDemoRateLimit(clientHash)

  if (!rate.allowed) {
    const waitMins = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60))
    const msg =
      lang === 'en'
        ? rate.reason === 'client'
          ? `You reached your session limit on the live demo. Try again in ${waitMins} min.`
          : `High traffic on the live demo right now. Please try again in ${waitMins} min.`
        : rate.reason === 'client'
          ? `Alcanzaste el límite de consultas por sesión en la demo. Probá nuevamente en ${waitMins} min.`
          : `Muchas consultas simultáneas en la demo. Probá nuevamente en ${waitMins} min.`
    sendRateLimitExceeded(req, res, msg, rate.retryAfterSeconds, origin)
    return
  }

  const geminiKey = (process.env.GEMINI_API_KEY || '').trim()
  const groqKey = (process.env.GROQ_API_KEY || '').trim()
  if (!geminiKey && !groqKey) {
    sendJson(
      req,
      res,
      { error: lang === 'en' ? 'Live demo temporarily unavailable.' : 'Demo en vivo no disponible temporalmente.' },
      503,
      origin
    )
    return
  }

  const systemPrompt = lang === 'en' ? PUBLIC_DEMO_SYSTEM_PROMPT_EN : PUBLIC_DEMO_SYSTEM_PROMPT_ES
  const startedAt = Date.now()

  if (geminiKey) {
    try {
      const result = await callGemini(
        {
          provider: 'gemini',
          prompt,
          systemPrompt,
          model: DEFAULT_GEMINI_MODEL,
          disableThinking: true,
        },
        geminiKey
      )
      await logAiUsage({
        provider: 'gemini',
        model: result.model,
        requestType: 'public_demo',
        success: true,
        responseTimeMs: Date.now() - startedAt,
        clientHash,
      })
      sendJson(req, res, { text: result.text, provider: 'Gemini' }, 200, origin)
      return
    } catch {
      // Fall back cleanly to Groq when configured
    }
  }

  if (groqKey) {
    try {
      const result = await callGroqChat(
        {
          provider: 'groq',
          prompt,
          systemPrompt,
          model: 'llama-3.1-8b-instant',
          temperature: 0.65,
          maxTokens: 220,
        },
        groqKey
      )
      await logAiUsage({
        provider: 'groq',
        model: result.model,
        requestType: 'public_demo',
        success: true,
        responseTimeMs: Date.now() - startedAt,
        clientHash,
      })
      sendJson(req, res, { text: result.text, provider: 'Groq' }, 200, origin)
      return
    } catch (err) {
      const errMsg = toSafeUpstreamError(err, 'No fue posible generar la respuesta de demo.')
      await logAiUsage({
        provider: 'groq',
        model: 'llama-3.1-8b-instant',
        requestType: 'public_demo',
        success: false,
        errorMessage: err instanceof Error ? err.message : errMsg,
        responseTimeMs: Date.now() - startedAt,
        clientHash,
      })
      sendJson(req, res, { error: errMsg }, 502, origin)
      return
    }
  }

  sendJson(req, res, { error: 'No fue posible generar la respuesta de demo.' }, 502, origin)
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const origin = getHeader(req, 'origin')

  if (!isAllowedOrigin(req, origin)) {
    sendJson(req, res, { error: 'Origen no autorizado.' }, 403, origin)
    return
  }

  if (req.method === 'OPTIONS') {
    applyCorsHeaders(req, res, origin)
    res.status(204).end()
    return
  }

  if (req.method !== 'POST') {
    sendJson(req, res, { error: 'Metodo no permitido', code: 'METHOD_NOT_ALLOWED' }, 405, origin)
    return
  }

  const parsedBody = parseJsonBodyStrict(req, 128 * 1024)
  if (!parsedBody.ok || 'error' in parsedBody) {
    const errStatus = 'status' in parsedBody ? parsedBody.status : 400
    const errMsg = 'error' in parsedBody ? parsedBody.error : 'Body JSON inválido.'
    sendJson(
      req,
      res,
      { error: errMsg, code: errStatus === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_JSON' },
      errStatus,
      origin
    )
    return
  }

  const body = 'data' in parsedBody ? parsedBody.data : {}
  const authHeader = getHeader(req, 'authorization') || ''
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  const action = body.action || 'generate'

  try {
    if (action === 'public-demo') {
      const parsedDemo = aiPublicDemoSchema.safeParse(body)
      if (!parsedDemo.success) {
        const formatted = formatZodError(parsedDemo.error)
        sendValidationError(req, res, formatted.message, formatted.fieldErrors, origin)
        return
      }
      await handlePublicDemo(req, res, parsedDemo.data, origin)
      return
    }
    if (action === 'models') {
      await handleModels(req, res, accessToken, origin)
      return
    }
    if (action === 'check') {
      const parsedCheck = aiCheckSchema.safeParse(body)
      if (!parsedCheck.success) {
        const formatted = formatZodError(parsedCheck.error)
        sendValidationError(req, res, formatted.message, formatted.fieldErrors, origin)
        return
      }
      await handleCheck(req, res, parsedCheck.data.provider, accessToken, origin, parsedCheck.data.model)
      return
    }

    if (action !== 'generate') {
      sendJson(req, res, { error: 'Accion no soportada.', code: 'INVALID_INPUT' }, 400, origin)
      return
    }

    if (!getSupabaseAdminClient()) {
      sendJson(
        req,
        res,
        { error: 'Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el servidor (Vercel).', code: 'SERVICE_UNAVAILABLE' },
        503,
        origin
      )
      return
    }
    if (!(await verifyAdminToken(accessToken))) {
      sendJson(req, res, { error: 'Acceso denegado: se requiere rol de administrador.', code: 'FORBIDDEN' }, 403, origin)
      return
    }

    const parsedGen = aiGenerateSchema.safeParse(body)
    if (!parsedGen.success) {
      const formatted = formatZodError(parsedGen.error)
      sendValidationError(req, res, formatted.message, formatted.fieldErrors, origin)
      return
    }

    const validatedParams = parsedGen.data.params
    const provider = validatedParams.provider
    const prompt = validatedParams.prompt
    const systemPrompt = validatedParams.systemPrompt

    const rate = await checkRateLimit()
    if (!rate.allowed) {
      const waitMins = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60))
      sendRateLimitExceeded(
        req,
        res,
        `Límite temporal de generaciones alcanzado. Esperá ${waitMins} min antes de continuar.`,
        rate.retryAfterSeconds,
        origin
      )
      return
    }

    const params: ChatParams = {
      provider,
      prompt,
      systemPrompt,
      model: validatedParams.model,
      temperature: validatedParams.temperature,
      maxTokens: validatedParams.maxTokens,
    }

    const geminiKey = (process.env.GEMINI_API_KEY || '').trim()
    const groqKey = (process.env.GROQ_API_KEY || '').trim()

    const startedAt = Date.now()
    const clientHash = computeClientHash(req)
    let usedModel = provider === 'gemini' ? DEFAULT_GEMINI_MODEL : DEFAULT_GROQ_MODEL

    try {
      let result: { text: string; model: string }
      if (provider === 'gemini') {
        if (!geminiKey) {
          sendJson(req, res, { error: 'GEMINI_API_KEY no configurada en el servidor.' }, 503, origin)
          return
        }
        result = await callGemini(params, geminiKey)
      } else {
        if (!groqKey) {
          sendJson(req, res, { error: 'GROQ_API_KEY no configurada en el servidor.' }, 503, origin)
          return
        }
        result = await callGroqChat(params, groqKey)
      }

      usedModel = result.model
      await logAiUsage({
        provider,
        model: usedModel,
        requestType: 'generation',
        success: true,
        responseTimeMs: Date.now() - startedAt,
        clientHash,
      })
      sendJson(req, res, { text: result.text }, 200, origin)
    } catch (genErr) {
      const rawMsg = genErr instanceof Error ? genErr.message : 'Error interno de generacion'
      const safeMsg = toSafeUpstreamError(genErr, 'Error al procesar la solicitud con el proveedor de IA.')
      await logAiUsage({
        provider,
        model: usedModel,
        requestType: 'generation',
        success: false,
        errorMessage: rawMsg,
        responseTimeMs: Date.now() - startedAt,
        clientHash,
      })
      sendJson(req, res, { error: safeMsg }, 502, origin)
    }
  } catch {
    sendJson(req, res, { error: 'Error interno del servidor' }, 500, origin)
  }
}
