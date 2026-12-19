import type { VercelRequest, VercelResponse } from '@vercel/node'
import {
  applyCorsHeaders,
  checkDistributedRateLimit,
  getHeader,
  getSupabaseAdminClient,
  hashRateLimitIdentity,
  isAllowedOrigin,
  parseJsonBodyStrict,
  sendJson,
  sendRateLimitExceeded,
  sendValidationError,
  verifyAdminToken,
} from './_shared.js'
import { formatZodError, portalFilesBodySchema, PORTAL_TOKEN_REGEX } from './_schemas.js'

const BUCKET_NAME = 'project-files'
const DEFAULT_TTL_SECONDS = 3600
const MAX_KEYS_PER_REQUEST = 50
const PORTAL_RL_WINDOW_MS = 10 * 60 * 1000
const PORTAL_RL_MAX_REQUESTS = 30

const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/

export function isSafeStorageKey(key: string): boolean {
  if (!key || typeof key !== 'string') return false
  if (key.length > 512) return false
  if (key !== key.trim()) return false
  if (CONTROL_CHAR_RE.test(key)) return false

  let decoded = key
  for (let pass = 0; pass < 2; pass += 1) {
    try {
      const next = decodeURIComponent(decoded)
      if (next === decoded) break
      decoded = next
    } catch {
      return false
    }
  }

  for (const candidate of [key, decoded]) {
    if (CONTROL_CHAR_RE.test(candidate)) return false
    if (candidate.startsWith('/') || candidate.includes('\\') || candidate.includes('//')) return false
    if (candidate.includes('..')) return false
  }

  return true
}

function isBucketObjectReference(fileKey: string, fileUrl: string): boolean {
  if (!fileKey) return false
  if (!fileUrl) return true
  if (fileUrl.includes(`/storage/v1/object/`) || fileUrl.includes(`/buckets/${BUCKET_NAME}/`)) {
    return true
  }
  if (!/^https?:\/\//i.test(fileUrl)) return true
  return false
}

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

  const supabaseAdmin = getSupabaseAdminClient()
  if (!supabaseAdmin) {
    sendJson(
      req,
      res,
      { error: 'Configuracion de servidor incompleta para firmar archivos.', code: 'SERVICE_UNAVAILABLE' },
      500,
      origin
    )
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
  const validated = portalFilesBodySchema.safeParse(rawBody)
  if (!validated.success) {
    const formatted = formatZodError(validated.error)
    sendValidationError(req, res, formatted.message, formatted.fieldErrors, origin)
    return
  }

  const body = validated.data
  const requestedTtl = Number(body.expiresIn)
  const expiresIn =
    Number.isFinite(requestedTtl) && requestedTtl >= 60
      ? Math.min(Math.floor(requestedTtl), 3600)
      : DEFAULT_TTL_SECONDS

  // MODO 1: Portal Publico de Cliente (validado por client_token vigente via RPC)
  const portalToken = body.token || ''
  if (portalToken) {
    if (!PORTAL_TOKEN_REGEX.test(portalToken)) {
      sendJson(req, res, { error: 'Token de portal inválido.', code: 'FORBIDDEN' }, 403, origin)
      return
    }

    const portalIpHash = hashRateLimitIdentity(req, 'portal_files')
    const rate = await checkDistributedRateLimit({
      key: `rl:portal:${portalIpHash}`,
      limit: PORTAL_RL_MAX_REQUESTS,
      windowMs: PORTAL_RL_WINDOW_MS,
    })
    if (!rate.allowed) {
      const mins = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60))
      sendRateLimitExceeded(
        req,
        res,
        `Demasiadas solicitudes al portal. Esperá ${mins} min.`,
        rate.retryAfterSeconds,
        origin
      )
      return
    }

    try {
      const { data: files, error: rpcErr } = await supabaseAdmin.rpc('get_client_portal_files', {
        p_token: portalToken,
      })

      if (rpcErr) {
        sendJson(req, res, { error: 'No fue posible validar los archivos del portal.' }, 403, origin)
        return
      }

      if (!Array.isArray(files)) {
        sendJson(req, res, { signedUrls: {}, files: [] }, 200, origin)
        return
      }

      const signedUrls: Record<string, string> = {}
      const enrichedFiles = await Promise.all(
        files.slice(0, MAX_KEYS_PER_REQUEST).map(async (f: any) => {
          if (f?.file_key && isSafeStorageKey(f.file_key) && isBucketObjectReference(f.file_key, String(f.file_url || ''))) {
            const { data: signedData } = await supabaseAdmin.storage
              .from(BUCKET_NAME)
              .createSignedUrl(f.file_key, expiresIn)
            if (signedData?.signedUrl) {
              signedUrls[f.file_key] = signedData.signedUrl
              return { ...f, file_url: signedData.signedUrl }
            }
          }
          const rawUrl = typeof f?.file_url === 'string' ? f.file_url.trim() : ''
          return {
            ...f,
            file_url: /^https?:\/\//i.test(rawUrl) ? rawUrl : null,
          }
        })
      )

      sendJson(req, res, { signedUrls, files: enrichedFiles, expiresIn }, 200, origin)
    } catch {
      sendJson(req, res, { error: 'Error al firmar archivos del portal.' }, 500, origin)
    }
    return
  }

  // MODO 2: Panel Administrativo (requiere JWT valido + rol admin)
  const authHeader = getHeader(req, 'authorization') || ''
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null

  if (!(await verifyAdminToken(accessToken))) {
    sendJson(
      req,
      res,
      { error: 'Acceso denegado: se requiere sesion de administrador o token de portal valido.' },
      403,
      origin
    )
    return
  }

  const rawKeys = Array.isArray(body.fileKeys) ? body.fileKeys : []
  const candidateKeys: string[] = Array.from(
    new Set(
      rawKeys
        .filter((k: unknown): k is string => typeof k === 'string' && isSafeStorageKey(k.trim()))
        .map((k: string) => k.trim())
        .slice(0, MAX_KEYS_PER_REQUEST)
    )
  )

  if (candidateKeys.length === 0) {
    sendJson(req, res, { signedUrls: {}, expiresIn }, 200, origin)
    return
  }

  const { data: registeredRows, error: dbErr } = await supabaseAdmin
    .from('project_files')
    .select('file_key')
    .in('file_key', candidateKeys)

  if (dbErr || !Array.isArray(registeredRows)) {
    sendJson(req, res, { error: 'No fue posible validar las referencias de archivos.' }, 500, origin)
    return
  }

  const registeredKeys = new Set(
    registeredRows
      .map((row: any) => (typeof row?.file_key === 'string' ? row.file_key.trim() : ''))
      .filter((k) => k && isSafeStorageKey(k))
  )
  const fileKeys = candidateKeys.filter((k) => registeredKeys.has(k))

  const signedUrls: Record<string, string> = {}
  await Promise.all(
    fileKeys.map(async (key) => {
      const { data: signedData } = await supabaseAdmin.storage
        .from(BUCKET_NAME)
        .createSignedUrl(key, expiresIn)
      if (signedData?.signedUrl) {
        signedUrls[key] = signedData.signedUrl
      }
    })
  )

  sendJson(req, res, { signedUrls, expiresIn }, 200, origin)
}
