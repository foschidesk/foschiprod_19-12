import db from '../supabaseClient'
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from '../supabase'
import { getSessionAccessTokenAsync } from '../adminRole'
import type { NewsletterSubscriber } from './types'

export const newsletterService = {
  async listSubscribers(): Promise<NewsletterSubscriber[]> {
    try {
      const { data, error } = await db
        .from<NewsletterSubscriber>('newsletter_subscribers')
        .select('*')

      if (!error && Array.isArray(data)) {
        return [...(data as NewsletterSubscriber[])].sort((a, b) => {
          const da = new Date(a.subscribed_at || a.created_at || 0).getTime()
          const dbTime = new Date(b.subscribed_at || b.created_at || 0).getTime()
          return dbTime - da
        })
      }

      const token = await getSessionAccessTokenAsync()
      if (!token || !isSupabaseConfigured) return []
      const res = await fetch(`${SUPABASE_URL}/rest/v1/newsletter_subscribers`, {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: SUPABASE_ANON_KEY,
          'Content-Type': 'application/json',
        },
      })
      if (!res.ok) return []
      const raw = await res.json().catch(() => [])
      if (!Array.isArray(raw)) return []
      return [...(raw as NewsletterSubscriber[])].sort((a, b) => {
        const da = new Date(a.subscribed_at || a.created_at || 0).getTime()
        const dbTime = new Date(b.subscribed_at || b.created_at || 0).getTime()
        return dbTime - da
      })
    } catch {
      return []
    }
  },

  async deleteSubscriber(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from('newsletter_subscribers').delete().eq('id', id)
      if (!error) return { success: true }

      const token = await getSessionAccessTokenAsync()
      if (!token || !isSupabaseConfigured) return { success: false, error: 'Sesión administrativa requerida.' }
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/newsletter_subscribers?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: SUPABASE_ANON_KEY,
          },
        },
      )
      if (!res.ok) {
        return { success: false, error: error.message || 'No se pudo eliminar el suscriptor.' }
      }
      return { success: true }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Error al eliminar suscriptor.' }
    }
  },

  async subscribe(
    email: string,
    name?: string,
    honeypot?: string,
    turnstileToken?: string | null
  ): Promise<{ success: boolean; error?: string }> {
    if (honeypot && honeypot.trim().length > 0) {
      return { success: true }
    }

    const cleanEmail = email.trim().toLowerCase().slice(0, 180)
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'Ingresá un email válido.' }
    }

    const payload = {
      email: cleanEmail,
      name: name?.trim().slice(0, 120) || null,
      is_active: true,
    }

    // Enviar exclusivamente vía Serverless /api/public-submit (Turnstile + rate limit distribuido)
    try {
      const apiRes = await fetch('/api/public-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'newsletter',
          ...payload,
          website: honeypot || '',
          turnstileToken: turnstileToken || undefined,
        }),
      })

      if (apiRes.ok) {
        return { success: true }
      }

      const apiErr = await apiRes.json().catch(() => null)
      if (apiRes.status === 429 && !apiErr?.error) {
        const retrySec = Number(apiRes.headers.get('Retry-After') || apiErr?.retryAfterSeconds || 0)
        const mins = retrySec > 0 ? Math.max(1, Math.ceil(retrySec / 60)) : 5
        return {
          success: false,
          error: `Demasiados intentos de suscripción. Probá nuevamente en ${mins} min.`,
        }
      }
      if (apiRes.status === 404 || apiRes.status === 405) {
        return {
          success: false,
          error: 'El servicio seguro de suscripción no está disponible en este momento. Probá nuevamente más tarde.',
        }
      }
      return {
        success: false,
        error: apiErr?.error || 'No pudimos registrar tu suscripción. Probá nuevamente.',
      }
    } catch {
      return {
        success: false,
        error: 'No se pudo conectar con el servidor para validar tu suscripción. Probá nuevamente.',
      }
    }
  },
}
