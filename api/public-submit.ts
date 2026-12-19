import type { VercelRequest, VercelResponse } from '@vercel/node'
import {
  applyCorsHeaders,
  checkDistributedRateLimit,
  getClientIp,
  getHeader,
  getSupabaseAdminClient,
  getSupabaseAnonClient,
  hashRateLimitIdentity,
  hashString,
  isAllowedOrigin,
  parseJsonBodyStrict,
  sendJson,
  sendRateLimitExceeded,
  sendValidationError,
  verifyTurnstileToken,
} from './_shared.js'
import { formatZodError, publicSubmitSchema } from './_schemas.js'

const CONTACT_WINDOW_MS = 15 * 60 * 1000
const EMAIL_WINDOW_MS = 60 * 60 * 1000
const NEWSLETTER_WINDOW_MS = 15 * 60 * 1000

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const origin = getHeader(req, 'origin')

  if (!isAllowedOrigin(req, origin)) {
    sendJson(req, res, { error: 'Origen no autorizado.', code: 'FORBIDDEN' }, 403, origin)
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

  const parsedBody = parseJsonBodyStrict(req, 64 * 1024)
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

  const rawBody = 'data' in parsedBody ? parsedBody.data : {}
  // Honeypot check before schema enforcement so bots fail silently
  const honeypot =
    typeof rawBody.website === 'string'
      ? rawBody.website.trim()
      : typeof rawBody.honeypot === 'string'
        ? rawBody.honeypot.trim()
        : ''
  if (honeypot.length > 0) {
    sendJson(req, res, { success: true }, 200, origin)
    return
  }

  const validated = publicSubmitSchema.safeParse(rawBody)
  if (!validated.success) {
    const formatted = formatZodError(validated.error)
    sendValidationError(req, res, formatted.message, formatted.fieldErrors, origin)
    return
  }

  const payload = validated.data
  const clientIp = getClientIp(req)
  const turnstile = await verifyTurnstileToken(payload.turnstileToken, {
    remoteIp: clientIp,
    expectedAction: payload.type,
    req,
  })
  if (!turnstile.success) {
    sendJson(
      req,
      res,
      { error: turnstile.error || 'Verificación anti-bot fallida.', code: 'BOT_CHECK_FAILED' },
      400,
      origin
    )
    return
  }

  const supabase = getSupabaseAdminClient() || getSupabaseAnonClient()
  if (!supabase) {
    sendJson(
      req,
      res,
      { error: 'Servicio de base de datos no configurado en el servidor.', code: 'SERVICE_UNAVAILABLE' },
      503,
      origin
    )
    return
  }

  const ipHash = hashRateLimitIdentity(req, `public_${payload.type}`)

  if (payload.type === 'contact') {
    const cleanName = payload.name
    const cleanEmail = payload.email
    const cleanService = payload.service || 'general'
    const cleanMessage = payload.message
    const cleanPhone = payload.phone || null

    const ipRate = await checkDistributedRateLimit({
      key: `rl:contact:ip:${ipHash}`,
      limit: 5,
      windowMs: CONTACT_WINDOW_MS,
    })
    if (!ipRate.allowed) {
      const mins = Math.max(1, Math.ceil(ipRate.retryAfterSeconds / 60))
      sendRateLimitExceeded(
        req,
        res,
        `Demasiados envíos recientes desde tu conexión. Esperá ${mins} min antes de reintentar.`,
        ipRate.retryAfterSeconds,
        origin
      )
      return
    }

    const emailRate = await checkDistributedRateLimit({
      key: `rl:contact:email:${hashString(cleanEmail)}`,
      limit: 3,
      windowMs: EMAIL_WINDOW_MS,
    })
    if (!emailRate.allowed) {
      const mins = Math.max(1, Math.ceil(emailRate.retryAfterSeconds / 60))
      sendRateLimitExceeded(
        req,
        res,
        `Ya recibimos varias consultas recientes con este correo. Podrás enviar otra en ${mins} min.`,
        emailRate.retryAfterSeconds,
        origin
      )
      return
    }

    const { error } = await supabase.from('contact_messages').insert([
      {
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        service: cleanService,
        message: cleanMessage,
        status: 'new',
        responded: false,
      },
    ])

    if (error) {
      sendJson(req, res, { error: 'No pudimos guardar tu consulta en este momento.', code: 'DB_ERROR' }, 500, origin)
      return
    }

    sendJson(req, res, { success: true }, 200, origin)
    return
  }

  // Newsletter subscription
  const cleanEmail = payload.email
  const cleanName = payload.name || null

  const newsletterRate = await checkDistributedRateLimit({
    key: `rl:newsletter:ip:${ipHash}`,
    limit: 5,
    windowMs: NEWSLETTER_WINDOW_MS,
  })
  if (!newsletterRate.allowed) {
    const mins = Math.max(1, Math.ceil(newsletterRate.retryAfterSeconds / 60))
    sendRateLimitExceeded(
      req,
      res,
      `Demasiados intentos de suscripción. Probá nuevamente en ${mins} min.`,
      newsletterRate.retryAfterSeconds,
      origin
    )
    return
  }

  const { error } = await supabase.from('newsletter_subscribers').insert([
    {
      email: cleanEmail,
      name: cleanName,
      is_active: true,
    },
  ])

  if (error) {
    const msg = String(error.message || '').toLowerCase()
    if (error.code === '23505' || msg.includes('duplicate')) {
      sendJson(req, res, { success: true, alreadySubscribed: true }, 200, origin)
      return
    }
    sendJson(req, res, { error: 'No pudimos registrar tu suscripción. Probá nuevamente.' }, 500, origin)
    return
  }

  sendJson(req, res, { success: true }, 200, origin)
}
