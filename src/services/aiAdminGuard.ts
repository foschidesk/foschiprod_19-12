// Guard de administrador para operaciones sensibles (p. ej. uso del proxy de IA).
// IMPORTANTE: esto es UX defensiva, NO una frontera de seguridad real.
// La autoridad es el servidor: `/api/ai-proxy` valida el JWT de Supabase y
// consulta `verify_admin` contra `public.admin_profiles`.

import supabase from './supabase'
import { verifyAdminFromServer } from './adminRole'

export async function assertIsProjectAdmin(): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data, error } = await supabase.auth.getUser()
    if (error || !data?.user) {
      return { ok: false, error: 'No hay una sesión activa. Inicia sesión como administrador.' }
    }
    const role = await verifyAdminFromServer(data.user.id)
    if (!role.isAdmin) {
      return {
        ok: false,
        error: role.checkFailed
          ? 'No fue posible verificar tus permisos de administrador con el servidor. Intenta de nuevo.'
          : 'Esta cuenta no posee permisos de administrador.',
      }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al verificar permisos.' }
  }
}
