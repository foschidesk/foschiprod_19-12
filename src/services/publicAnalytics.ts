// Cliente ligero sin SDK pesado para analítica pública, demo IA pública y probe DB.
// Evita cargar @supabase/supabase-js en el arranque inicial de la landing.

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}
const BASE_URL = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const ANON_KEY = env.VITE_SUPABASE_ANON_KEY || ''

export function getPublicSessionId(): string {
  const SESSION_KEY = 'foschidesk_session_id'
  const LEGACY_KEY = 'techbridge_session_id'
  try {
    let sessionId = sessionStorage.getItem(SESSION_KEY) || sessionStorage.getItem(LEGACY_KEY)
    if (!sessionId) {
      sessionId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    }
    sessionStorage.setItem(SESSION_KEY, sessionId)
    sessionStorage.removeItem(LEGACY_KEY)
    return sessionId
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }
}

async function sendPublicAnalyticsRecord(payload: {
  page: string
  event_type: string
  session_id: string
  user_agent?: string
  referrer?: string
  metadata?: Record<string, unknown>
}): Promise<void> {
  if (typeof window === 'undefined' || !BASE_URL || !ANON_KEY) return
  try {
    await fetch(`${BASE_URL}/rest/v1/site_analytics`, {
      method: 'POST',
      keepalive: true,
      headers: {
        Authorization: `Bearer ${ANON_KEY}`,
        apikey: ANON_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify([payload]),
    })
  } catch {
    // Non-blocking: analytics never interrupts user flows
  }
}

export const publicAnalytics = {
  async trackPageView(page: string, metadata?: Record<string, unknown>): Promise<void> {
    if (typeof window === 'undefined') return
    try {
      const dedupeKey = `foschidesk_pv_${page}`
      const lastTracked = Number(sessionStorage.getItem(dedupeKey) || '0')
      const now = Date.now()
      if (lastTracked && now - lastTracked < 30 * 60 * 1000) {
        return
      }
      sessionStorage.setItem(dedupeKey, String(now))
    } catch {
      // Ignore sessionStorage restrictions
    }

    await sendPublicAnalyticsRecord({
      page,
      event_type: 'page_view',
      session_id: getPublicSessionId(),
      user_agent: navigator.userAgent?.slice(0, 240) || '',
      referrer: document.referrer ? document.referrer.slice(0, 280) : '',
      metadata: metadata || {},
    })
  },

  async trackEvent(eventType: string, page: string, metadata?: Record<string, unknown>): Promise<void> {
    if (typeof window === 'undefined') return
    const cleanType = (eventType || '').trim().slice(0, 80)
    const cleanPage = (page || '/').trim().slice(0, 240)
    if (!cleanType) return

    try {
      const countKey = 'foschidesk_evt_count'
      const lastKey = `foschidesk_evt_${cleanType}_${cleanPage}`
      const now = Date.now()
      const currentCount = Number(sessionStorage.getItem(countKey) || '0')
      const lastTime = Number(sessionStorage.getItem(lastKey) || '0')
      if (currentCount >= 40 || (lastTime && now - lastTime < 1500)) {
        return
      }
      sessionStorage.setItem(countKey, String(currentCount + 1))
      sessionStorage.setItem(lastKey, String(now))
    } catch {
      // Ignore sessionStorage restrictions
    }

    await sendPublicAnalyticsRecord({
      page: cleanPage,
      event_type: cleanType,
      session_id: getPublicSessionId(),
      user_agent: navigator.userAgent?.slice(0, 240) || '',
      metadata: metadata || {},
    })
  },
}

export async function checkPublicDatabaseReady(): Promise<boolean> {
  if (!BASE_URL || !ANON_KEY) return false
  try {
    const res = await fetch(`${BASE_URL}/rest/v1/blog_articles?select=id&limit=1`, {
      headers: {
        Authorization: `Bearer ${ANON_KEY}`,
        apikey: ANON_KEY,
      },
    })
    return res.ok
  } catch {
    return false
  }
}

export interface PublicBlogPreviewItem {
  id: string
  slug: string
  title: string
  excerpt?: string
  content: string
  category?: string
  read_time?: string
  created_at?: string
}

export async function fetchPublicBlogPreview(limit = 3): Promise<PublicBlogPreviewItem[]> {
  if (!BASE_URL || !ANON_KEY) return []
  const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(limit) || 3)))
  try {
    const res = await fetch(
      `${BASE_URL}/rest/v1/blog_articles?select=id,slug,title,excerpt,content,category,read_time,created_at&is_published=eq.true&order=created_at.desc&limit=${safeLimit}`,
      {
        headers: {
          Authorization: `Bearer ${ANON_KEY}`,
          apikey: ANON_KEY,
        },
      },
    )
    if (!res.ok) return []
    const rows = await res.json().catch(() => [])
    return Array.isArray(rows) ? (rows as PublicBlogPreviewItem[]) : []
  } catch {
    return []
  }
}

export async function runPublicAiDemo(
  prompt: string,
  lang: 'es' | 'en' = 'es',
  options?: { turnstileToken?: string | null; website?: string }
): Promise<{ text: string; live: boolean; provider?: string }> {
  const cleanPrompt = prompt.trim().slice(0, 220)
  if (!cleanPrompt) {
    throw new Error(lang === 'en' ? 'Please enter a prompt' : 'Ingresá una consulta')
  }

  const sessionId = getPublicSessionId()
  const res = await fetch('/api/ai-proxy', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'public-demo',
      prompt: cleanPrompt,
      lang,
      sessionId,
      turnstileToken: options?.turnstileToken || undefined,
      website: options?.website || '',
    }),
  })

  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.text) {
    if (res.status === 429) {
      const retryHdr = Number(res.headers.get('Retry-After') || data?.retryAfterSeconds || 0)
      const waitMins = retryHdr > 0 ? Math.max(1, Math.ceil(retryHdr / 60)) : null
      const defaultRateMsg =
        lang === 'en'
          ? waitMins
            ? `Rate limit reached. Please try again in ${waitMins} min.`
            : 'Rate limit reached. Please try again in a few minutes.'
          : waitMins
            ? `Límite temporal alcanzado. Esperá ${waitMins} min antes de reintentar.`
            : 'Límite temporal alcanzado. Esperá unos minutos.'
      throw new Error(data?.error || defaultRateMsg)
    }
    const fallbackError = lang === 'en' ? 'Could not retrieve live response' : 'No se pudo obtener respuesta en vivo'
    throw new Error(data?.error || fallbackError)
  }

  return {
    text: String(data.text),
    live: true,
    provider: typeof data.provider === 'string' ? data.provider : 'IA',
  }
}
