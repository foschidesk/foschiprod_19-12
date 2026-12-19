// Verificación del rol de administrador DEL LADO DEL SERVIDOR.
//
// La fuente autoritativa es PostgreSQL (`public.admin_profiles` consultable
// mediante la RPC `verify_admin` definida en las migraciones 003/004/010/015).

import supabase, {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  isSupabaseConfigured,
  getSessionAccessToken,
  getSessionAccessTokenAsync,
} from './supabase'

export { getSessionAccessToken, getSessionAccessTokenAsync }

interface RoleCheckResult {
  isAdmin: boolean
  /** true si la verificación server-side falló (red/indefinido), no el rol */
  checkFailed?: boolean
  error?: string
}

const asBool = (v: unknown): boolean | undefined =>
  typeof v === 'boolean' ? v : typeof v === 'string' && /^(true|false)$/.test(v) ? v === 'true' : undefined

/**
 * Pregunta al servidor si el usuario autenticado es administrador.
 * NUNCA confía en localStorage ni en claims manipulables del cliente.
 */
export async function verifyAdminFromServer(userId: string): Promise<RoleCheckResult> {
  if (!userId) return { isAdmin: false, checkFailed: true, error: 'Sin id de usuario' }
  if (!isSupabaseConfigured) {
    return { isAdmin: false, checkFailed: true, error: 'Supabase no está configurado' }
  }

  const accessToken = await getSessionAccessTokenAsync()
  if (!accessToken) {
    return { isAdmin: false, checkFailed: false, error: 'No hay una sesión activa.' }
  }

  // 1) RPC verify_admin() vía PostgREST de Supabase
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${accessToken}`,
    }

    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/verify_admin`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ p_user_id: userId }),
    })

    if (res.ok) {
      const data = await res.json()
      const flag = asBool((data as any)?.result ?? (data as any)?.data ?? data)
      if (flag !== undefined) {
        return { isAdmin: flag }
      }
    } else {
      console.warn(`[adminRole] RPC verify_admin respondió ${res.status}, probando fallback`)
    }
  } catch (err) {
    console.warn('[adminRole] RPC verify_admin falló vía fetch, probando fallback SDK', err)
  }

  // 2) Fallback vía SDK RPC
  try {
    const { data, error } = await supabase.rpc('verify_admin', { p_user_id: userId })
    const flag = asBool(data)
    if (!error && flag !== undefined) {
      return { isAdmin: flag }
    }
  } catch (err) {
    console.warn('[adminRole] SDK rpc verify_admin falló', err)
  }

  // 3) Fallback: lectura directa de admin_profiles por user_id solo si ya cumple AAL2 cuando hay MFA activo
  try {
    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aalData?.currentLevel === 'aal1' && aalData?.nextLevel === 'aal2') {
      return { isAdmin: false }
    }

    const { data, error } = await supabase
      .from('admin_profiles')
      .select('is_project_admin')
      .eq('user_id', userId)
      .limit(1)

    if (!error && Array.isArray(data) && data.length > 0) {
      const flag = asBool((data[0] as { is_project_admin?: unknown })?.is_project_admin)
      if (flag !== undefined) return { isAdmin: flag }
    }
  } catch (err) {
    console.warn('[adminRole] Fallback admin_profiles falló', err)
  }

  return { isAdmin: false, checkFailed: true, error: 'El servidor no pudo confirmar el rol' }
}
