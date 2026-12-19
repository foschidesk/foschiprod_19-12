import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './supabase'
import { getSessionAccessTokenAsync } from './adminRole'

export interface ManagedUser {
  id: string
  email: string
  name: string
  is_project_admin: boolean
  email_verified: boolean
  created_at: string
  updated_at?: string
}

export interface ToggleAdminResult {
  success: boolean
  user_id?: string
  email?: string
  is_project_admin?: boolean
  message?: string
  error?: string
}

export const userService = {
  /**
   * Obtiene la lista completa de usuarios registrados desde auth.users + public.admin_profiles
   * mediante la función RPC list_all_users.
   */
  async listUsers(): Promise<{ data: ManagedUser[]; error?: string }> {
    if (!isSupabaseConfigured) {
      return { data: [], error: 'Supabase no está configurado.' }
    }

    try {
      const accessToken = await getSessionAccessTokenAsync()
      if (!accessToken) {
        return { data: [], error: 'Sesión expirada. Volvé a iniciar sesión como administrador.' }
      }
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      }

      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/list_all_users`, {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      })

      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        return { data: [], error: `Error ${res.status} al consultar usuarios: ${errText}` }
      }

      const data = await res.json()
      if (Array.isArray(data)) {
        return { data: data as ManagedUser[] }
      }

      return { data: [] }
    } catch (err: any) {
      console.error('[userService] Error al listar usuarios:', err)
      return { data: [], error: err?.message || 'Error de conexión al cargar la lista de usuarios.' }
    }
  },

  /**
   * Otorga o revoca permisos de administrador a un usuario objetivo.
   * La función RPC toggle_user_admin_role previene despojar al último admin para evitar bloqueos.
   */
  async toggleAdminRole(targetUserId: string, makeAdmin: boolean): Promise<ToggleAdminResult> {
    if (!isSupabaseConfigured) {
      return { success: false, error: 'Supabase no está configurado.' }
    }

    try {
      const accessToken = await getSessionAccessTokenAsync()
      if (!accessToken) {
        return { success: false, error: 'Sesión expirada. Volvé a iniciar sesión como administrador.' }
      }
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
      }

      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/toggle_user_admin_role`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          p_target_user_id: targetUserId,
          p_is_admin: makeAdmin,
        }),
      })

      const data = await res.json().catch(() => null)

      if (!res.ok || !data) {
        return {
          success: false,
          error: data?.error || data?.message || `Error ${res.status} al modificar permisos del usuario.`,
        }
      }

      if (data.success === false) {
        return {
          success: false,
          error: data.error || 'No se pudo actualizar el rol del usuario.',
        }
      }

      return {
        success: true,
        user_id: data.user_id,
        email: data.email,
        is_project_admin: data.is_project_admin,
        message: data.message,
      }
    } catch (err: any) {
      console.error('[userService] Error al cambiar rol de usuario:', err)
      return {
        success: false,
        error: err?.message || 'Error de conexión al actualizar permisos.',
      }
    }
  },
}

export default userService
