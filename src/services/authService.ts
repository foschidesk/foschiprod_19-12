import supabase, { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './supabase'
import db from './supabaseClient'
import { validateStrongPassword } from '../utils/passwordPolicy'

export interface PasswordResetResponse {
  success: boolean
  message?: string
  expiresAt?: string
  error?: string
}

export interface PasswordResetConfirmResponse {
  success: boolean
  message?: string
  error?: string
}

export interface AdminAuditLog {
  id: string
  admin_email: string
  event_type: string
  status: string
  details: Record<string, unknown>
  ip_address?: string
  created_at: string
}

function formatSupabaseCaptchaError(message?: string, fallback?: string): string {
  const msg = message || fallback || 'Error de autenticación.'
  if (msg.toLowerCase().includes('captcha')) {
    return 'Supabase Auth tiene activa la protección CAPTCHA. Configurá VITE_TURNSTILE_SITE_KEY en el frontend o desactivá "Enable Captcha protection" en Supabase → Authentication → Attack Protection.'
  }
  return msg
}

export const authService = {
  /**
   * Solicita el restablecimiento de contraseña para un usuario con rol de Administrador.
   * Valida en PostgreSQL que la cuenta exista y tenga privilegios de admin (con rate-limit),
   * registra la auditoría y envía el código OTP por correo vía Supabase Auth.
   * Nunca retorna códigos secretos al cliente.
   */
  async requestPasswordReset(email: string, captchaToken?: string | null): Promise<PasswordResetResponse> {
    const cleanEmail = (email || '').trim().toLowerCase()
    if (!cleanEmail) {
      return { success: false, error: 'Por favor ingresa tu correo de administrador.' }
    }

    if (!isSupabaseConfigured) {
      return { success: false, error: 'Supabase Auth no está configurado.' }
    }

    try {
      // 1. Validar permisos admin, rate-limiting y registrar auditoría en PostgreSQL
      const rpcUrl = `${SUPABASE_URL}/rest/v1/rpc/request_admin_password_reset`
      const rpcRes = await fetch(rpcUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ p_email: cleanEmail }),
      })

      const rpcData = await rpcRes.json().catch(() => null)

      if (!rpcRes.ok || !rpcData || rpcData.success === false) {
        return {
          success: false,
          error: rpcData?.error || 'No fue posible iniciar el restablecimiento de clave. Verifica tu correo.',
        }
      }

      // 2. Enviar correo de recuperación (con token OTP) vía Supabase Auth
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined
      const cleanCaptcha = (captchaToken || '').trim()
      const mailRes = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo,
        ...(cleanCaptcha ? { captchaToken: cleanCaptcha } : {}),
      })
      if (mailRes.error) {
        console.warn('Supabase reset email dispatch error:', mailRes.error)
        return {
          success: false,
          error: formatSupabaseCaptchaError(
            mailRes.error.message,
            'No se pudo enviar el correo de recuperación en este momento.'
          ),
        }
      }

      return {
        success: true,
        message:
          rpcData.message ||
          'Si el correo pertenece a un administrador autorizado, recibirás las instrucciones en tu bandeja de entrada.',
        expiresAt: rpcData.expires_at,
      }
    } catch (err: any) {
      console.error('Error in requestPasswordReset:', err)
      return {
        success: false,
        error: err?.message || 'Error de conexión con el servicio de autenticación.',
      }
    }
  },

  /**
   * Valida el código OTP de recuperación emitido por Supabase Auth,
   * aplica la nueva contraseña y registra el evento en admin_audit_logs.
   */
  async confirmPasswordReset(params: {
    email: string
    code: string
    newPassword: string
    captchaToken?: string | null
  }): Promise<PasswordResetConfirmResponse> {
    const cleanEmail = (params.email || '').trim().toLowerCase()
    const cleanCode = (params.code || '').trim()
    const cleanPassword = (params.newPassword || '').trim()
    const cleanCaptcha = (params.captchaToken || '').trim()

    if (!cleanEmail) {
      return { success: false, error: 'El correo electrónico es requerido.' }
    }
    if (!cleanCode || cleanCode.length < 4) {
      return { success: false, error: 'Por favor ingresa un código de verificación válido.' }
    }
    const pwdCheck = validateStrongPassword(params.newPassword || '')
    if (!pwdCheck.valid) {
      return {
        success: false,
        error: pwdCheck.error || 'La nueva contraseña no cumple con los requisitos de seguridad.',
      }
    }

    try {
      // 1. Verificar código OTP de recuperación en Supabase Auth
      const verifyRes = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanCode,
        type: 'recovery',
        ...(cleanCaptcha ? { options: { captchaToken: cleanCaptcha } } : {}),
      })

      if (verifyRes.error || !verifyRes.data?.session) {
        return {
          success: false,
          error: formatSupabaseCaptchaError(
            verifyRes.error?.message,
            'Código incorrecto o expirado. Por favor solicita uno nuevo.'
          ),
        }
      }

      // 2. Actualizar contraseña de la sesión de recuperación
      const updateRes = await supabase.auth.updateUser({
        password: cleanPassword,
      })

      if (updateRes.error) {
        await supabase.auth.signOut().catch(() => {})
        return {
          success: false,
          error: updateRes.error.message || 'No fue posible actualizar la contraseña.',
        }
      }

      // 3. Registrar evento completado en auditoría mientras la sesión de recuperación sigue autenticada (best-effort)
      if (isSupabaseConfigured) {
        try {
          await supabase.rpc('log_admin_password_reset_event', {
            p_email: cleanEmail,
            p_method: 'supabase_otp',
          })
        } catch {
          // Best-effort audit logging
        }
      }

      // Cerrar la sesión temporal de recuperación para que el admin inicie sesión limpiamente
      await supabase.auth.signOut().catch(() => {})

      return {
        success: true,
        message: '¡Contraseña restablecida exitosamente! Ya puedes iniciar sesión.',
      }
    } catch (err: any) {
      console.error('Error in confirmPasswordReset:', err)
      return {
        success: false,
        error: err?.message || 'Error al comunicarse con el servidor de autenticación.',
      }
    }
  },

  /**
   * Obtiene registros de auditoría de seguridad para el panel de administración
   */
  async getAuditLogs(limit = 20): Promise<AdminAuditLog[]> {
    try {
      const { data, error } = await db
        .from<AdminAuditLog>('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit)

      if (error) {
        console.warn('Error fetching audit logs:', error)
        return []
      }
      return (data as AdminAuditLog[]) || []
    } catch (e) {
      console.warn('Exception in getAuditLogs:', e)
      return []
    }
  },
}

export default authService
