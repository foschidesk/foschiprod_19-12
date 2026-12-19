import crypto from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const STATIC_ALLOWED_ORIGINS = new Set([
  'https://foschidesk.vercel.app',
  'https://foschidesk.com',
  'https://www.foschidesk.com',
])

const MEMORY_RL_MAX_KEYS = 2000
const memoryRateLimitBuckets = new Map<string, number[]>()
let warnedMissingUpstash = false

export function isProductionRuntime(): boolean {
  return process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production'
}

export function resetMemoryRateLimitBuckets(): void {
  memoryRateLimitBuckets.clear()
}

export function getMemoryRateLimitBucketCount(): number {
  return memoryRateLimitBuckets.size
}

export function getHeader(req: VercelRequest, name: string): string | null {
  const val = req.headers[name.toLowerCase()]
  if (Array.isArray(val)) return val[0] ?? null
  return typeof val === 'string' ? val : null
}

export function getClientIp(req: VercelRequest): string {
  const vercelIp = getHeader(req, 'x-vercel-forwarded-for')?.split(',')[0]?.trim() || ''
  const cfIp = getHeader(req, 'cf-connecting-ip')?.trim() || ''
  const forwarded = getHeader(req, 'x-forwarded-for')?.split(',')[0]?.trim() || ''
  const realIp = getHeader(req, 'x-real-ip')?.trim() || ''
  const remoteAddr = typeof req.socket?.remoteAddress === 'string' ? req.socket.remoteAddress.trim() : ''
  return vercelIp || cfIp || forwarded || realIp || remoteAddr
}

export function hashRateLimitIdentity(req: VercelRequest, scope: string, fallbackId?: string): string {
  const ip = getClientIp(req)
  const ua = (getHeader(req, 'user-agent') || '').slice(0, 120)
  const raw = ip ? `ip:${ip}` : fallbackId ? `id:${fallbackId}|ua:${ua}` : `ua:${ua || 'anon'}`
  return crypto
    .createHash('sha256')
    .update(`${scope}|${raw}|foschidesk_rl_v2`)
    .digest('hex')
    .slice(0, 24)
}

export function hashString(value: string): string {
  return crypto
    .createHash('sha256')
    .update(`${value.trim().toLowerCase()}|foschidesk_hash_v1`)
    .digest('hex')
    .slice(0, 24)
}

function evictMemoryRateLimitBuckets(cutoff: number, maxKeys: number): void {
  for (const [bucketKey, timestamps] of memoryRateLimitBuckets) {
    const newest = timestamps[timestamps.length - 1]
    if (newest === undefined || newest < cutoff) {
      memoryRateLimitBuckets.delete(bucketKey)
    }
  }
  while (memoryRateLimitBuckets.size >= maxKeys) {
    const oldestKey = memoryRateLimitBuckets.keys().next().value
    if (oldestKey === undefined) break
    memoryRateLimitBuckets.delete(oldestKey)
  }
}

export function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  options?: { maxKeys?: number; now?: number }
): { allowed: boolean; count: number; retryAfterSeconds: number } {
  const now = options?.now ?? Date.now()
  const maxKeys = options?.maxKeys ?? MEMORY_RL_MAX_KEYS
  const cutoff = now - windowMs
  const existing = memoryRateLimitBuckets.get(key) || []
  let firstValid = 0
  while (firstValid < existing.length && existing[firstValid] < cutoff) {
    firstValid += 1
  }
  const fresh = firstValid > 0 ? existing.slice(firstValid) : existing

  if (fresh.length >= limit) {
    // Refresh insertion order to approximate LRU eviction
    memoryRateLimitBuckets.delete(key)
    memoryRateLimitBuckets.set(key, fresh)
    const oldestTs = fresh[0] ?? now
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestTs + windowMs - now) / 1000))
    return { allowed: false, count: fresh.length, retryAfterSeconds }
  }

  if (!memoryRateLimitBuckets.has(key) && memoryRateLimitBuckets.size >= maxKeys) {
    evictMemoryRateLimitBuckets(cutoff, maxKeys)
  } else if (memoryRateLimitBuckets.has(key)) {
    memoryRateLimitBuckets.delete(key)
  }

  fresh.push(now)
  memoryRateLimitBuckets.set(key, fresh)
  return { allowed: true, count: fresh.length, retryAfterSeconds: 0 }
}

/**
 * Distributed rate limiter backed by Upstash Redis REST when configured,
 * with automatic graceful fallback to bounded in-memory sliding window.
 */
export async function checkDistributedRateLimit(options: {
  key: string
  limit: number
  windowMs: number
}): Promise<{ allowed: boolean; count: number; retryAfterSeconds: number; backend: 'upstash' | 'memory' }> {
  const { key, limit, windowMs } = options
  const upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/$/, '')
  const upstashToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim()

  if (upstashUrl && upstashToken) {
    try {
      const ttlSeconds = Math.max(1, Math.ceil(windowMs / 1000))
      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, ttlSeconds, 'NX'],
          ['TTL', key],
        ]),
        signal: AbortSignal.timeout(1800),
      })

      if (res.ok) {
        const data = (await res.json().catch(() => null)) as Array<{ result?: unknown }> | null
        const count = Number(data?.[0]?.result)
        const rawTtl = Number(data?.[2]?.result)
        const retryAfterSeconds =
          Number.isFinite(rawTtl) && rawTtl > 0 ? Math.ceil(rawTtl) : ttlSeconds
        if (Number.isFinite(count) && count >= 1) {
          return {
            allowed: count <= limit,
            count,
            retryAfterSeconds: count <= limit ? 0 : retryAfterSeconds,
            backend: 'upstash',
          }
        }
      }
    } catch {
      // Fall through cleanly to local memory window on transient Redis network errors
    }
  }

  if (!warnedMissingUpstash && isProductionRuntime()) {
    warnedMissingUpstash = true
    console.warn(
      '[rate-limit] Upstash Redis no está configurado en producción; usando ventana en memoria por instancia.'
    )
  }

  const mem = checkMemoryRateLimit(key, limit, windowMs)
  return { ...mem, backend: 'memory' }
}

export function buildAllowedTurnstileHostnames(): Set<string> {
  const configured = (process.env.TURNSTILE_HOSTNAMES || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)

  if (configured.length > 0) {
    return new Set(configured)
  }

  const hosts = new Set<string>(['foschidesk.vercel.app', 'foschidesk.com', 'www.foschidesk.com'])
  const addUrlHost = (rawUrl: string | undefined) => {
    const clean = (rawUrl || '').trim()
    if (!clean) return
    try {
      const normalized = clean.includes('://') ? clean : `https://${clean}`
      const host = new URL(normalized).hostname.toLowerCase()
      if (host) hosts.add(host)
    } catch {
      // Ignore invalid host/origin entries
    }
  }

  addUrlHost(process.env.SITE_URL)
  addUrlHost(process.env.VITE_SITE_URL)
  addUrlHost(process.env.VERCEL_PROJECT_PRODUCTION_URL)
  addUrlHost(process.env.VERCEL_URL)
  for (const item of (process.env.ALLOWED_ORIGINS || '').split(',')) {
    addUrlHost(item)
  }

  if (!isProductionRuntime()) {
    hosts.add('localhost')
    hosts.add('127.0.0.1')
  }

  return hosts
}

/**
 * Verifies a Cloudflare Turnstile token when TURNSTILE_SECRET_KEY (or TURNSTILE_SECRET) is configured.
 * Checks success === true, expected action (when provided), and strict env-based hostname allowlist.
 * Fails closed in production runtimes unless ALLOW_UNCONFIGURED_TURNSTILE_DEV=true outside Vercel prod.
 */
export async function verifyTurnstileToken(
  token: unknown,
  optionsOrIp?: string | { remoteIp?: string; expectedAction?: string; req?: VercelRequest }
): Promise<{ success: boolean; configured: boolean; error?: string }> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET || '').trim()
  if (!secret) {
    const explicitLocalBypass =
      process.env.VERCEL_ENV !== 'production' && process.env.ALLOW_UNCONFIGURED_TURNSTILE_DEV === 'true'
    if (isProductionRuntime() && !explicitLocalBypass) {
      return {
        success: false,
        configured: false,
        error: 'Verificación anti-bot no configurada en el servidor de producción.',
      }
    }
    return { success: true, configured: false }
  }

  const opts = typeof optionsOrIp === 'string' ? { remoteIp: optionsOrIp } : optionsOrIp || {}
  const cleanToken = typeof token === 'string' ? token.trim() : ''
  if (!cleanToken || cleanToken.length < 10 || cleanToken.length > 2048) {
    return {
      success: false,
      configured: true,
      error: 'Completá la verificación anti-bot antes de enviar.',
    }
  }

  try {
    const form = new URLSearchParams()
    form.set('secret', secret)
    form.set('response', cleanToken)
    if (opts.remoteIp) {
      form.set('remoteip', opts.remoteIp)
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
      signal: AbortSignal.timeout(10000),
    })

    if (!res.ok) {
      return {
        success: false,
        configured: true,
        error: 'No se pudo validar el desafío anti-bot. Reintentá en unos segundos.',
      }
    }

    const data = (await res.json().catch(() => null)) as {
      success?: boolean
      action?: string
      hostname?: string
    } | null

    if (!data?.success) {
      return {
        success: false,
        configured: true,
        error: 'Verificación anti-bot inválida o expirada. Intentá nuevamente.',
      }
    }

    if (opts.expectedAction && data.action !== opts.expectedAction) {
      return {
        success: false,
        configured: true,
        error: 'Verificación anti-bot inválida para esta acción. Reintentá.',
      }
    }

    if (data.hostname) {
      const allowedHosts = buildAllowedTurnstileHostnames()
      if (!allowedHosts.has(data.hostname.trim().toLowerCase())) {
        return {
          success: false,
          configured: true,
          error: 'Origen del desafío anti-bot no autorizado.',
        }
      }
    }

    return { success: true, configured: true }
  } catch {
    return {
      success: false,
      configured: true,
      error: 'Tiempo de espera agotado al validar verificación anti-bot.',
    }
  }
}

export function isAllowedOrigin(_req: VercelRequest, origin: string | null): boolean {
  if (!origin) return true

  let parsedOrigin: string
  try {
    parsedOrigin = new URL(origin).origin
  } catch {
    return false
  }
  if (parsedOrigin !== origin) return false

  const extra = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean)

  const siteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || '').trim().replace(/\/$/, '')
  const prodUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim().replace(/^https?:\/\//, '').replace(/\/$/, '')}`
    : ''
  const vercelUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL.trim().replace(/^https?:\/\//, '').replace(/\/$/, '')}`
    : ''

  if (
    STATIC_ALLOWED_ORIGINS.has(parsedOrigin) ||
    extra.includes(parsedOrigin) ||
    (siteUrl && parsedOrigin === siteUrl) ||
    (prodUrl && parsedOrigin === prodUrl) ||
    (vercelUrl && parsedOrigin === vercelUrl)
  ) {
    return true
  }

  if (!isProductionRuntime() && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(parsedOrigin)) {
    return true
  }
  if (/^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9.-]+\.run\.app$/i.test(parsedOrigin)) return true
  return false
}

export function applyCorsHeaders(req: VercelRequest, res: VercelResponse, origin: string | null): void {
  const prodUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim().replace(/^https?:\/\//, '').replace(/\/$/, '')}`
    : ''
  const fallbackOrigin =
    (process.env.SITE_URL || process.env.VITE_SITE_URL || '').trim().replace(/\/$/, '') ||
    prodUrl ||
    'https://foschidesk.com'
  const allowedOrigin = origin && isAllowedOrigin(req, origin) ? origin : fallbackOrigin

  res.setHeader('Allow', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin)
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey')
  res.setHeader('Vary', 'Origin')
}

export function sendJson(
  req: VercelRequest,
  res: VercelResponse,
  payload: unknown,
  status = 200,
  origin: string | null = null
): void {
  applyCorsHeaders(req, res, origin)
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Cache-Control', 'no-store')
  res.status(status).json(payload)
}

export const MAX_JSON_BODY_BYTES = 128 * 1024

export function sendRateLimitExceeded(
  req: VercelRequest,
  res: VercelResponse,
  message: string,
  retryAfterSeconds: number,
  origin: string | null = null
): void {
  const safeRetry = Math.max(1, Math.ceil(retryAfterSeconds || 60))
  res.setHeader('Retry-After', String(safeRetry))
  sendJson(
    req,
    res,
    {
      error: message,
      code: 'RATE_LIMITED',
      retryAfterSeconds: safeRetry,
    },
    429,
    origin
  )
}

export function sendValidationError(
  req: VercelRequest,
  res: VercelResponse,
  message: string,
  fieldErrors?: Record<string, string>,
  origin: string | null = null
): void {
  sendJson(
    req,
    res,
    {
      error: message,
      code: 'INVALID_INPUT',
      ...(fieldErrors && Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
    },
    400,
    origin
  )
}

export function parseJsonBodyStrict(
  req: VercelRequest,
  maxBytes = MAX_JSON_BODY_BYTES
): { ok: true; data: Record<string, any> } | { ok: false; status: 400 | 413; error: string } {
  const contentLengthHeader = Number(getHeader(req, 'content-length') || 0)
  if (Number.isFinite(contentLengthHeader) && contentLengthHeader > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: 'El tamaño de la solicitud supera el límite permitido.',
    }
  }

  if (req.body === undefined || req.body === null) {
    return { ok: true, data: {} }
  }

  if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    try {
      const approxBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8')
      if (approxBytes > maxBytes) {
        return {
          ok: false,
          status: 413,
          error: 'El tamaño de la solicitud supera el límite permitido.',
        }
      }
      return { ok: true, data: req.body as Record<string, any> }
    } catch {
      return { ok: false, status: 400, error: 'Body JSON inválido.' }
    }
  }

  try {
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body)
    if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: 'El tamaño de la solicitud supera el límite permitido.',
      }
    }
    const parsed = raw ? (JSON.parse(raw) as unknown) : {}
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'Se esperaba un objeto JSON.' }
    }
    return { ok: true, data: parsed as Record<string, any> }
  } catch {
    return { ok: false, status: 400, error: 'Body JSON inválido.' }
  }
}

export function parseJsonBody(req: VercelRequest): Record<string, any> | null {
  const res = parseJsonBodyStrict(req)
  return res.ok ? res.data : null
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '')
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
  if (!url || !serviceKey) return null

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

export function getSupabaseAnonClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '')
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim()
  if (!url || !anonKey) return null

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

function extractJwtAal(accessToken: string): string | null {
  try {
    const parts = accessToken.split('.')
    if (parts.length !== 3) return null
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { aal?: unknown }
    return typeof payload?.aal === 'string' ? payload.aal : null
  } catch {
    return null
  }
}

export async function verifyAdminToken(accessToken: string | null): Promise<boolean> {
  if (!accessToken) return false
  const supabaseAdmin = getSupabaseAdminClient()
  if (!supabaseAdmin) return false

  try {
    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(accessToken)
    if (userErr || !userData?.user?.id) return false

    // If the admin has verified MFA factors enrolled, require AAL2 session assurance (fail-closed)
    try {
      const { data: factorsData, error: factorsErr } = await supabaseAdmin.auth.admin.mfa.listFactors({
        userId: userData.user.id,
      })
      if (factorsErr || !factorsData || !Array.isArray(factorsData.factors)) {
        return false
      }
      const hasVerifiedMfa = factorsData.factors.some((f: any) => f?.status === 'verified')
      if (hasVerifiedMfa && extractJwtAal(accessToken) !== 'aal2') {
        return false
      }
    } catch {
      return false
    }

    const { data: isAdminFlag, error: rpcErr } = await supabaseAdmin.rpc('verify_admin', {
      p_user_id: userData.user.id,
    })
    if (rpcErr) return false
    return isAdminFlag === true
  } catch {
    return false
  }
}
