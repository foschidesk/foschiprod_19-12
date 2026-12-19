import { createClient } from '@supabase/supabase-js'

// Supabase Backend Configuration
// SECURITY: Nunca hardcodear credenciales aquí. Todas las claves se leen de
// variables de entorno públicas de Vite (VITE_*). Ver .env.example.
// La SERVICE_ROLE_KEY es exclusivamente server-side (Vercel Functions en /api/*).

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}

const SUPABASE_URL = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY || ''
const SITE_URL = (env.VITE_SITE_URL || '').replace(/\/$/, '')

function extractProjectRef(url: string, explicitId?: string): string {
  if (explicitId) return explicitId
  try {
    const { hostname } = new URL(url)
    if (hostname.endsWith('.supabase.co')) {
      return hostname.split('.')[0] || ''
    }
  } catch {
    // URL no configurada o inválida
  }
  return ''
}

const SUPABASE_PROJECT_REF = extractProjectRef(SUPABASE_URL, env.VITE_SUPABASE_PROJECT_ID)
const SUPABASE_DASHBOARD_URL = SUPABASE_PROJECT_REF
  ? `https://supabase.com/dashboard/project/${SUPABASE_PROJECT_REF}`
  : 'https://supabase.com/dashboard'

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

if (!isSupabaseConfigured && typeof console !== 'undefined') {
  console.warn(
    '[supabase] Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY. Define las variables de entorno en .env (ver .env.example).'
  )
}

export const supabase = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_ANON_KEY || 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
)

let cachedAccessToken: string | null = null

if (isSupabaseConfigured && typeof window !== 'undefined') {
  supabase.auth
    .getSession()
    .then(({ data }) => {
      cachedAccessToken = data.session?.access_token ?? null
    })
    .catch(() => {
      cachedAccessToken = null
    })

  supabase.auth.onAuthStateChange((_event, session) => {
    cachedAccessToken = session?.access_token ?? null
  })
}

export function getSessionAccessToken(): string | null {
  return cachedAccessToken
}

export async function getSessionAccessTokenAsync(): Promise<string | null> {
  if (!isSupabaseConfigured) return null
  if (cachedAccessToken) return cachedAccessToken
  try {
    const { data } = await supabase.auth.getSession()
    cachedAccessToken = data.session?.access_token ?? null
    return cachedAccessToken
  } catch {
    return null
  }
}

export {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  SUPABASE_PROJECT_REF,
  SITE_URL,
  SUPABASE_DASHBOARD_URL,
}

export default supabase
