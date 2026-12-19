import db from '../supabaseClient'
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from '../supabase'
import { getSessionAccessTokenAsync } from '../adminRole'
import { APP_EVENTS, dispatchAppEvent } from '../../utils/appEvents'
import type { ContactMessage, LeadsCounts, LeadsPaginatedResult } from './types'

export const contactService = {
  /**
   * Consulta paginada y filtrada server-side en PostgreSQL vía RPC get_leads_paginated
   */
  async getPaginatedMessages(params?: {
    status?: string
    service?: string
    search?: string
    page?: number
    pageSize?: number
  }): Promise<LeadsPaginatedResult> {
    const status = params?.status || 'all'
    const service = params?.service || 'all'
    const search = params?.search || ''
    const pageSize = Math.max(1, Math.min(params?.pageSize ?? 10, 100))
    const page = Math.max(1, params?.page ?? 1)
    const offset = (page - 1) * pageSize

    try {
      const { data, error } = await db.rpc('get_leads_paginated', {
        p_status: status,
        p_service: service,
        p_search: search,
        p_limit: pageSize,
        p_offset: offset,
      })

      if (!error && data && typeof data === 'object') {
        const raw = data as {
          items?: ContactMessage[]
          totalFiltered?: number | string
          counts?: Partial<Record<keyof LeadsCounts, number | string>>
        }
        const countsRaw = raw.counts || {}
        return {
          items: Array.isArray(raw.items) ? raw.items : [],
          totalFiltered: Number(raw.totalFiltered) || 0,
          counts: {
            total: Number(countsRaw.total) || 0,
            new: Number(countsRaw.new) || 0,
            contacted: Number(countsRaw.contacted) || 0,
            in_progress: Number(countsRaw.in_progress) || 0,
            converted: Number(countsRaw.converted) || 0,
            archived: Number(countsRaw.archived) || 0,
            responded: Number(countsRaw.responded) || 0,
          },
        }
      }
    } catch (err) {
      console.warn('RPC get_leads_paginated fallback:', err)
    }

    // Fallback seguro si el RPC aún no está disponible
    const all = await contactService.getMessages()
    const q = search.trim().toLowerCase()
    const filtered = all.filter((m) => {
      if (status !== 'all' && m.status !== status) return false
      if (service !== 'all' && m.service?.toLowerCase() !== service.toLowerCase()) return false
      if (!q) return true
      return (
        (m.name || '').toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        (m.service || '').toLowerCase().includes(q) ||
        (m.message || '').toLowerCase().includes(q) ||
        (m.notes || '').toLowerCase().includes(q)
      )
    })

    return {
      items: filtered.slice(offset, offset + pageSize),
      totalFiltered: filtered.length,
      counts: {
        total: all.length,
        new: all.filter((l) => l.status === 'new').length,
        contacted: all.filter((l) => l.status === 'contacted').length,
        in_progress: all.filter((l) => l.status === 'in_progress').length,
        converted: all.filter((l) => l.status === 'converted').length,
        archived: all.filter((l) => l.status === 'archived').length,
        responded: all.filter((l) => Boolean(l.responded)).length,
      },
    }
  },

  /**
   * Obtiene todos los mensajes y leads almacenados en PostgreSQL
   */
  async getMessages(params?: {
    status?: string
    service?: string
    search?: string
  }): Promise<ContactMessage[]> {
    try {
      // 1. Intentar con db client oficial
      const query = db.from<ContactMessage>('contact_messages')
        .select('*')
        .order('created_at', { ascending: false })

      const { data, error } = await query

      let list: ContactMessage[] = []

      if (!error && Array.isArray(data)) {
        list = data as ContactMessage[]
      } else if (isSupabaseConfigured) {
        // Fallback directo a endpoint PostgREST de Supabase (solo si existe JWT de sesión admin)
        try {
          const token = await getSessionAccessTokenAsync()
          if (!token) return []
          const res = await fetch(`${SUPABASE_URL}/rest/v1/contact_messages?order=created_at.desc`, {
            headers: {
              Authorization: `Bearer ${token}`,
              apikey: SUPABASE_ANON_KEY,
              'Content-Type': 'application/json',
            },
          })
          if (res.ok) {
            const raw = await res.json()
            if (Array.isArray(raw)) {
              list = raw as ContactMessage[]
            }
          }
        } catch (fetchErr) {
          console.warn('Fallback fetch leads error:', fetchErr)
        }
      }

      // Aplicar filtros en memoria para máxima agilidad
      if (params?.status && params.status !== 'all') {
        list = list.filter((m) => m.status === params.status)
      }
      if (params?.service && params.service !== 'all') {
        list = list.filter((m) => m.service?.toLowerCase() === params.service?.toLowerCase())
      }
      if (params?.search && params.search.trim()) {
        const q = params.search.trim().toLowerCase()
        list = list.filter((m) =>
          (m.name || '').toLowerCase().includes(q) ||
          (m.email || '').toLowerCase().includes(q) ||
          (m.phone || '').toLowerCase().includes(q) ||
          (m.service || '').toLowerCase().includes(q) ||
          (m.message || '').toLowerCase().includes(q) ||
          (m.notes || '').toLowerCase().includes(q)
        )
      }

      return list
    } catch (err) {
      console.error('Error fetching contact messages:', err)
      return []
    }
  },

  /**
   * Envía un mensaje desde el formulario público de la web
   */
  async submitMessage(params: {
    name: string
    email: string
    phone?: string
    service: string
    message: string
    website?: string
    turnstileToken?: string | null
  }): Promise<{ success: boolean; data?: ContactMessage; error?: string }> {
    // Honeypot anti-bot: si viene completo, simular éxito silencioso sin impactar la DB
    if (params.website && params.website.trim().length > 0) {
      return { success: true }
    }

    const cleanName = params.name.trim().slice(0, 120)
    const cleanEmail = params.email.trim().toLowerCase().slice(0, 180)
    const cleanService = (params.service || 'general').trim().slice(0, 80)
    const cleanMessage = params.message.trim().slice(0, 4000)
    const trimmedPhone = params.phone?.trim().slice(0, 32) || null

    if (cleanName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanMessage.length < 10) {
      return { success: false, error: 'Revisá los datos ingresados antes de enviar.' }
    }

    const payload = {
      name: cleanName,
      email: cleanEmail,
      phone: trimmedPhone,
      service: cleanService,
      message: cleanMessage,
      status: 'new',
      responded: false,
    }

    // Enviar exclusivamente vía Serverless /api/public-submit (Turnstile + rate limit distribuido)
    try {
      const apiRes = await fetch('/api/public-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'contact',
          ...payload,
          website: params.website || '',
          turnstileToken: params.turnstileToken || undefined,
        }),
      })

      if (apiRes.ok) {
        dispatchAppEvent(APP_EVENTS.LEAD_CREATED, payload)
        return { success: true }
      }

      const apiErr = await apiRes.json().catch(() => null)
      if (apiRes.status === 429 && !apiErr?.error) {
        const retrySec = Number(apiRes.headers.get('Retry-After') || apiErr?.retryAfterSeconds || 0)
        const mins = retrySec > 0 ? Math.max(1, Math.ceil(retrySec / 60)) : 5
        return {
          success: false,
          error: `Demasiados envíos recientes. Esperá ${mins} min antes de reintentar.`,
        }
      }
      if (apiRes.status === 404 || apiRes.status === 405) {
        return {
          success: false,
          error: 'El servicio seguro de envíos no está disponible en este momento. Probá nuevamente más tarde.',
        }
      }
      return {
        success: false,
        error: apiErr?.error || 'No pudimos enviar el mensaje. Intentá nuevamente.',
      }
    } catch {
      return {
        success: false,
        error: 'No se pudo conectar con el servidor para validar y enviar tu mensaje. Probá nuevamente.',
      }
    }
  },

  /**
   * Crea un cliente o lead manualmente desde el panel de administración
   */
  async createLead(lead: {
    name: string
    email: string
    phone?: string | null
    service: string
    message: string
    status?: string
    responded?: boolean
    notes?: string | null
  }): Promise<{ success: boolean; data?: ContactMessage; error?: string }> {
    try {
      const payload = {
        name: lead.name.trim(),
        email: lead.email.trim(),
        phone: lead.phone?.trim() || null,
        service: lead.service,
        message: lead.message.trim(),
        status: lead.status || 'new',
        responded: lead.responded ?? false,
        notes: lead.notes?.trim() || null,
      }

      const { data, error } = await db.from<ContactMessage>('contact_messages').insert(payload as any)

      if (error) {
        const token = await getSessionAccessTokenAsync()
        if (!token || !isSupabaseConfigured) return { success: false, error: 'Sesión administrativa requerida.' }
        const res = await fetch(`${SUPABASE_URL}/rest/v1/contact_messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
          body: JSON.stringify([payload]),
        })
        if (!res.ok) {
          return { success: false, error: error.message }
        }
      }

      const created = Array.isArray(data) ? data[0] : (data as unknown as ContactMessage)

      dispatchAppEvent(APP_EVENTS.LEAD_CREATED, created || payload)

      return { success: true, data: created }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Error al crear lead' }
    }
  },

  /**
   * Actualiza los datos o estado de un lead existente
   */
  async updateLead(id: string, updates: Partial<ContactMessage>): Promise<{ success: boolean; error?: string }> {
    try {
      const payload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      }
      if (updates.name !== undefined) payload.name = updates.name.trim()
      if (updates.email !== undefined) payload.email = updates.email.trim()
      if (updates.phone !== undefined) payload.phone = updates.phone?.trim() || null
      if (updates.service !== undefined) payload.service = updates.service
      if (updates.message !== undefined) payload.message = updates.message.trim()
      if (updates.status !== undefined) payload.status = updates.status
      if (updates.responded !== undefined) payload.responded = Boolean(updates.responded)
      if (updates.notes !== undefined) payload.notes = updates.notes?.trim() || null

      const { error } = await db.from('contact_messages').update(payload as any).eq('id', id)

      if (error) {
        const token = await getSessionAccessTokenAsync()
        if (!token || !isSupabaseConfigured) return { success: false, error: 'Sesión administrativa requerida.' }
        const res = await fetch(`${SUPABASE_URL}/rest/v1/contact_messages?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        })
        if (!res.ok) {
          return { success: false, error: error.message }
        }
      }

      dispatchAppEvent(APP_EVENTS.LEAD_UPDATED, { id, updates: payload })

      return { success: true }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Error al actualizar lead' }
    }
  },

  /**
   * Elimina un lead de la base de datos
   */
  async deleteLead(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from('contact_messages').delete().eq('id', id)

      if (error) {
        const token = await getSessionAccessTokenAsync()
        if (!token || !isSupabaseConfigured) return { success: false, error: 'Sesión administrativa requerida.' }
        const res = await fetch(`${SUPABASE_URL}/rest/v1/contact_messages?id=eq.${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
            apikey: SUPABASE_ANON_KEY,
          },
        })
        if (!res.ok) {
          return { success: false, error: error.message }
        }
      }

      dispatchAppEvent(APP_EVENTS.LEAD_DELETED, { id })

      return { success: true }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Error al eliminar lead' }
    }
  },

  /**
   * Cambia rápidamente el estado de respuesta de un lead
   */
  async markAsResponded(id: string, responded: boolean): Promise<{ success: boolean; error?: string }> {
    return contactService.updateLead(id, { responded })
  },

  /**
   * Cambia rápidamente la etapa de contacto / pipeline de un lead
   */
  async updateStatus(id: string, status: string): Promise<{ success: boolean; error?: string }> {
    return contactService.updateLead(id, { status })
  },
}
