import db from './supabaseClient'
import supabase, { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './supabase'
import { getSessionAccessTokenAsync } from './adminRole'
import { publicAnalytics } from './publicAnalytics'
import { APP_EVENTS, dispatchAppEvent } from '../utils/appEvents'
import { isTurnstileEnabled } from '../components/TurnstileWidget'
import {
  defaultEmojiForCategory,
  estimateReadTime,
  formatBlogSaveError,
  generateExcerpt,
  slugifyBlogTitle,
} from '../utils/blogEditorial'

// ============================================
// TYPES
// ============================================
export interface BlogArticle {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  category: string
  tags: string[]
  image_emoji: string
  read_time: string
  author: string
  ai_provider: string
  is_published: boolean
  views: number
  created_at: string
  updated_at: string
}

export interface GeneratedArticle {
  id: string
  topic: string
  category: string
  title: string | null
  content: string
  ai_provider: string
  model_used: string | null
  tokens_used: number | null
  generation_time_ms: number | null
  status: string
  error_message: string | null
  created_at: string
}

export interface ContactMessage {
  id: string
  name: string
  email: string
  phone?: string | null
  service: string
  message: string
  status: 'new' | 'contacted' | 'in_progress' | 'converted' | 'archived' | string
  responded: boolean
  notes?: string | null
  created_at: string
  updated_at: string
}

// ============================================
// BLOG SERVICE
// ============================================
export const blogService = {
  async getArticles(category?: string): Promise<BlogArticle[]> {
    const { data, error } = await db.from<BlogArticle>('blog_articles')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: false })

    if (error) {
      console.warn('Blog fetch error, using fallback:', error.message)
      return []
    }

    let articles = (data as BlogArticle[]) || []
    if (category && category !== 'Todos') {
      articles = articles.filter(a => a.category === category)
    }
    return articles
  },

  async getAllArticles(): Promise<{ data: BlogArticle[]; error?: string }> {
    try {
      const { data, error } = await db.from<BlogArticle>('blog_articles')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) {
        return { data: [], error: error.message }
      }
      return { data: (data as BlogArticle[]) || [] }
    } catch (err) {
      return { data: [], error: err instanceof Error ? err.message : 'Error al cargar artículos' }
    }
  },

  async getArticleBySlug(slug: string): Promise<BlogArticle | null> {
    const { data, error } = await db.from<BlogArticle>('blog_articles')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .single()

    if (error) return null
    return data as BlogArticle
  },

  async createArticle(article: Partial<BlogArticle>): Promise<{ data: BlogArticle | null; error?: string }> {
    try {
      const rawTitle = article.title?.trim() || 'Artículo generado por IA'
      const customSlug = article.slug?.trim()
      const baseSlug = slugifyBlogTitle(customSlug || rawTitle)

      // Ensure unique slug with short hash when auto-generated from title
      const uniqueSuffix = Math.random().toString(36).substring(2, 7)
      const slug = customSlug ? baseSlug : `${baseSlug}-${uniqueSuffix}`

      const content = article.content || ''
      const cleanExcerpt = article.excerpt?.trim() || generateExcerpt(content, 160)
      const readTime = article.read_time?.trim() || estimateReadTime(content)
      const category = article.category?.trim() || 'Inteligencia Artificial'

      const payload = {
        title: rawTitle,
        slug,
        excerpt: cleanExcerpt,
        content,
        category,
        tags: article.tags && article.tags.length > 0 ? article.tags : ['IA', category, 'Innovación'],
        image_emoji: article.image_emoji?.trim() || defaultEmojiForCategory(category),
        read_time: readTime,
        author: article.author?.trim() || 'FoschiDesk_ AI Agent',
        ai_provider: article.ai_provider || 'gemini',
        is_published: article.is_published !== false,
        views: 0,
      }

      const { data, error } = await db.from<BlogArticle>('blog_articles').insert(payload as any)

      if (error) {
        console.error('Create article database error:', error.message)
        return { data: null, error: formatBlogSaveError(error.message) }
      }

      const createdArticle = Array.isArray(data) ? (data[0] as BlogArticle) : (data as BlogArticle)

      // Notify other components via browser event
      dispatchAppEvent(APP_EVENTS.ARTICLE_CREATED, createdArticle)

      return { data: createdArticle }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar artículo'
      console.error('Create article exception:', msg)
      return { data: null, error: formatBlogSaveError(msg) }
    }
  },

  async updateArticle(
    id: string,
    updates: Partial<Pick<BlogArticle, 'title' | 'slug' | 'excerpt' | 'content' | 'category' | 'tags' | 'image_emoji' | 'read_time' | 'author' | 'is_published'>>
  ): Promise<{ data: BlogArticle | null; error?: string }> {
    try {
      const payload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      }

      if (updates.title !== undefined) payload.title = updates.title.trim()
      if (updates.slug !== undefined) payload.slug = slugifyBlogTitle(updates.slug)
      if (updates.excerpt !== undefined) payload.excerpt = updates.excerpt.trim()
      if (updates.content !== undefined) payload.content = updates.content
      if (updates.category !== undefined) payload.category = updates.category.trim()
      if (updates.tags !== undefined) payload.tags = updates.tags
      if (updates.image_emoji !== undefined) payload.image_emoji = updates.image_emoji.trim() || '📝'
      if (updates.read_time !== undefined) payload.read_time = updates.read_time.trim()
      if (updates.author !== undefined) payload.author = updates.author.trim() || 'Equipo FoschiDesk_'
      if (updates.is_published !== undefined) payload.is_published = Boolean(updates.is_published)

      const { data, error } = await db
        .from<BlogArticle>('blog_articles')
        .update(payload as any)
        .eq('id', id)

      if (error) {
        return { data: null, error: formatBlogSaveError(error.message) }
      }

      const updatedArticle = Array.isArray(data) ? (data[0] as BlogArticle) : (data as BlogArticle | null)
      dispatchAppEvent(APP_EVENTS.ARTICLE_UPDATED, updatedArticle || { id, ...payload })

      return { data: updatedArticle }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al actualizar artículo'
      return { data: null, error: formatBlogSaveError(msg) }
    }
  },

  async togglePublished(id: string, isPublished: boolean): Promise<{ data: BlogArticle | null; error?: string }> {
    return this.updateArticle(id, { is_published: isPublished })
  },

  async deleteArticle(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from('blog_articles').delete().eq('id', id)
      if (error) {
        return { success: false, error: error.message }
      }
      dispatchAppEvent(APP_EVENTS.ARTICLE_DELETED, { id })
      return { success: true }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Error al eliminar artículo' }
    }
  },
}

// ============================================
// AI GENERATION SERVICE
// ============================================
export const aiGenerationService = {
  async logGeneration(params: {
    topic: string
    category: string
    title?: string
    content: string
    ai_provider: string
    model_used?: string
    tokens_used?: number
    generation_time_ms?: number
    status?: string
    error_message?: string
  }): Promise<{ success: boolean; data?: GeneratedArticle; error?: string }> {
    try {
      const payload = {
        topic: params.topic,
        category: params.category,
        title: params.title || null,
        content: params.content,
        ai_provider: params.ai_provider,
        model_used: params.model_used || null,
        tokens_used: params.tokens_used || null,
        generation_time_ms: params.generation_time_ms || null,
        status: params.status || 'completed',
        error_message: params.error_message || null,
      }

      const { data, error } = await db.from<GeneratedArticle>('generated_articles').insert(payload as any)

      if (error) {
        console.warn('Failed to log generation to database:', error.message)
        return { success: false, error: error.message }
      }

      const record = Array.isArray(data) ? (data[0] as GeneratedArticle) : (data as GeneratedArticle)
      
      dispatchAppEvent(APP_EVENTS.GENERATION_CREATED, record)

      return { success: true, data: record }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al registrar generación'
      return { success: false, error: msg }
    }
  },

  /**
   * Guarda de forma completa un artículo generado tanto en generated_articles como en blog_articles
   */
  async saveAndPublishGeneratedArticle(params: {
    topic: string
    category: string
    title: string
    content: string
    ai_provider: string
    model_used?: string
    generation_time_ms?: number
  }): Promise<{
    success: boolean
    blogArticle: BlogArticle | null
    generatedLog: GeneratedArticle | null
    error?: string
  }> {
    // 1. Guardar log en generated_articles
    const logResult = await this.logGeneration({
      topic: params.topic,
      category: params.category,
      title: params.title,
      content: params.content,
      ai_provider: params.ai_provider,
      model_used: params.model_used,
      generation_time_ms: params.generation_time_ms,
      status: 'completed',
    })

    // 2. Guardar y publicar en blog_articles
    const blogResult = await blogService.createArticle({
      title: params.title,
      content: params.content,
      category: params.category,
      ai_provider: params.ai_provider,
      is_published: true,
    })

    if (!blogResult.data) {
      return {
        success: false,
        blogArticle: null,
        generatedLog: logResult.data || null,
        error: blogResult.error || 'No se pudo guardar el artículo en la tabla blog_articles',
      }
    }

    return {
      success: true,
      blogArticle: blogResult.data,
      generatedLog: logResult.data || null,
    }
  },

  async getHistory(limit = 100): Promise<GeneratedArticle[]> {
    try {
      const { data, error } = await db.from<GeneratedArticle>('generated_articles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit)

      if (error) {
        console.warn('Error fetching generated articles history:', error.message)
        return []
      }
      return (data as GeneratedArticle[]) || []
    } catch (err) {
      console.warn('Exception fetching history:', err)
      return []
    }
  },

  async deleteGeneration(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from('generated_articles').delete().eq('id', id)
      if (error) {
        return { success: false, error: error.message }
      }
      dispatchAppEvent(APP_EVENTS.GENERATION_DELETED, { id })
      return { success: true }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Error al eliminar artículo' }
    }
  },

  async publishToBlogFromHistory(item: GeneratedArticle): Promise<{ success: boolean; error?: string; blogArticle?: BlogArticle | null }> {
    try {
      const res = await blogService.createArticle({
        title: item.title || item.topic,
        content: item.content,
        category: item.category,
        ai_provider: item.ai_provider,
        is_published: true,
      })
      if (!res.data) {
        return { success: false, error: res.error || 'No se pudo publicar en el blog' }
      }
      return { success: true, blogArticle: res.data }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Error al publicar' }
    }
  },
}

// ============================================
// CONTACT SERVICE
// ============================================
export interface LeadsCounts {
  total: number
  new: number
  contacted: number
  in_progress: number
  converted: number
  archived: number
  responded: number
}

export interface LeadsPaginatedResult {
  items: ContactMessage[]
  totalFiltered: number
  counts: LeadsCounts
}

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
    const all = await this.getMessages()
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

    const turnstileSiteKey = isTurnstileEnabled

    // Intentar primero vía Serverless /api/public-submit (Turnstile + rate limit distribuido)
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

      if (apiRes.status !== 404 && apiRes.status !== 405) {
        const apiErr = await apiRes.json().catch(() => null)
        if (apiRes.status === 429 && !apiErr?.error) {
          const retrySec = Number(apiRes.headers.get('Retry-After') || apiErr?.retryAfterSeconds || 0)
          const mins = retrySec > 0 ? Math.max(1, Math.ceil(retrySec / 60)) : 5
          return {
            success: false,
            error: `Demasiados envíos recientes. Esperá ${mins} min antes de reintentar.`,
          }
        }
        return {
          success: false,
          error: apiErr?.error || 'No pudimos enviar el mensaje. Intentá nuevamente.',
        }
      }
    } catch {
      if (turnstileSiteKey) {
        return {
          success: false,
          error: 'No se pudo conectar con el servicio de validación anti-bot. Probá nuevamente.',
        }
      }
    }

    // Fallback directo en vista previa local Vite (solo si Turnstile no está habilitado)
    if (turnstileSiteKey) {
      return { success: false, error: 'Endpoint de validación anti-bot no disponible.' }
    }

    try {
      // Sin .select() porque el rol anon tiene INSERT pero no SELECT bajo RLS
      const { error } = await supabase.from('contact_messages').insert([payload])

      if (error) {
        if (!isSupabaseConfigured) {
          return { success: false, error: error.message }
        }
        const res = await fetch(`${SUPABASE_URL}/rest/v1/contact_messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            apikey: SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          },
          body: JSON.stringify([payload]),
        })

        if (!res.ok) {
          const errText = await res.text()
          return { success: false, error: errText || error.message }
        }
      }

      dispatchAppEvent(APP_EVENTS.LEAD_CREATED, payload)

      return { success: true }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al enviar mensaje'
      return { success: false, error: msg }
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
    return this.updateLead(id, { responded })
  },

  /**
   * Cambia rápidamente la etapa de contacto / pipeline de un lead
   */
  async updateStatus(id: string, status: string): Promise<{ success: boolean; error?: string }> {
    return this.updateLead(id, { status })
  },
}

// ============================================
// NEWSLETTER SERVICE
// ============================================
export interface NewsletterSubscriber {
  id: string
  email: string
  name?: string | null
  is_active: boolean
  subscribed_at?: string | null
  created_at?: string | null
}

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
  ): Promise<{ success: boolean; alreadySubscribed?: boolean; error?: string }> {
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

    const turnstileSiteKey = isTurnstileEnabled

    // Intentar primero vía Serverless /api/public-submit (Turnstile + rate limit distribuido)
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
        const okData = await apiRes.json().catch(() => null)
        return {
          success: true,
          alreadySubscribed: Boolean(okData?.alreadySubscribed),
        }
      }

      if (apiRes.status !== 404 && apiRes.status !== 405) {
        const apiErr = await apiRes.json().catch(() => null)
        if (apiRes.status === 429 && !apiErr?.error) {
          const retrySec = Number(apiRes.headers.get('Retry-After') || apiErr?.retryAfterSeconds || 0)
          const mins = retrySec > 0 ? Math.max(1, Math.ceil(retrySec / 60)) : 5
          return {
            success: false,
            error: `Demasiados intentos de suscripción. Probá nuevamente en ${mins} min.`,
          }
        }
        return {
          success: false,
          error: apiErr?.error || 'No pudimos registrar tu suscripción. Probá nuevamente.',
        }
      }
    } catch {
      if (turnstileSiteKey) {
        return {
          success: false,
          error: 'No se pudo conectar con el servicio de validación anti-bot. Probá nuevamente.',
        }
      }
    }

    if (turnstileSiteKey) {
      return { success: false, error: 'Endpoint de validación anti-bot no disponible.' }
    }

    try {
      if (!isSupabaseConfigured) {
        return { success: false, error: 'Supabase no está configurado.' }
      }
      const res = await fetch(`${SUPABASE_URL}/rest/v1/newsletter_subscribers`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          apikey: SUPABASE_ANON_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify([payload]),
      })

      if (res.ok) {
        return { success: true }
      }

      const text = await res.text()
      if (res.status === 409 || text.includes('23505') || text.toLowerCase().includes('duplicate')) {
        return { success: true, alreadySubscribed: true }
      }

      return { success: false, error: 'No pudimos registrar tu suscripción. Probá nuevamente.' }
    } catch {
      return { success: false, error: 'Error de conexión al suscribirte.' }
    }
  },
}

// ============================================
// ANALYTICS SERVICE
// ============================================
export interface SiteAnalyticsRecord {
  id: string
  page: string
  event_type: string
  session_id: string | null
  user_agent?: string | null
  referrer?: string | null
  metadata?: Record<string, unknown> | null
  created_at: string
}

export interface AnalyticsSummary {
  days: number
  totalPageViews: number
  uniqueSessions: number
  totalInteractions: number
  leadsSubmitted: number
  whatsappClicks: number
  demoInteractions: number
  serviceClicks: number
  conversionRate: number
  topEvents: { eventType: string; label: string; count: number }[]
  topTargets: { label: string; count: number }[]
  dailyTrend: { date: string; label: string; views: number; interactions: number; leads: number }[]
}

const EVENT_LABELS: Record<string, string> = {
  page_view: 'Vista de página',
  contact_submit: 'Formulario enviado',
  whatsapp_click: 'Clic en WhatsApp',
  email_click: 'Clic en Email',
  service_card_click: 'Clic en Servicio (Bento)',
  hero_scenario_switch: 'Cambio escenario Hero',
  hero_implement_click: 'CTA Implementar flujo (Hero)',
  demo_tab_view: 'Tab Demo IA',
  demo_sample_select: 'Ejemplo chat WhatsApp IA',
  demo_live_prompt: 'Consulta en vivo en Demo IA',
  demo_pipeline_run: 'Simulación flujo leads',
  demo_cta_click: 'CTA desde Demo IA',
  case_study_cta: 'CTA desde Caso de Estudio',
  plan_billing_toggle: 'Cambio modalidad plan',
  plan_select: 'Selección de plan',
  cta_click: 'Clic en CTA diagnóstico',
  blog_article_open: 'Lectura de artículo',
  blog_post_share: 'Artículo compartido',
  blog_post_bookmark: 'Artículo guardado',
  newsletter_subscribe: 'Suscripción a newsletter',
}

function buildEmptyTrend(): AnalyticsSummary['dailyTrend'] {
  const emptyTrend: AnalyticsSummary['dailyTrend'] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const iso = d.toISOString().slice(0, 10)
    emptyTrend.push({
      date: iso,
      label: d.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' }),
      views: 0,
      interactions: 0,
      leads: 0,
    })
  }
  return emptyTrend
}

function buildEmptySummary(days: number): AnalyticsSummary {
  return {
    days,
    totalPageViews: 0,
    uniqueSessions: 0,
    totalInteractions: 0,
    leadsSubmitted: 0,
    whatsappClicks: 0,
    demoInteractions: 0,
    serviceClicks: 0,
    conversionRate: 0,
    topEvents: [],
    topTargets: [],
    dailyTrend: buildEmptyTrend(),
  }
}

function formatIsoDayLabel(isoDate: string, fallback?: string): string {
  if (!isoDate) return fallback || ''
  const parsed = new Date(`${isoDate}T12:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return fallback || isoDate
  return parsed.toLocaleDateString('es-AR', { day: '2-digit', month: 'short', timeZone: 'UTC' })
}

function normalizeAnalyticsSummary(raw: Record<string, unknown>, days: number): AnalyticsSummary {
  const topEventsRaw = Array.isArray(raw.topEvents) ? raw.topEvents : []
  const topTargetsRaw = Array.isArray(raw.topTargets) ? raw.topTargets : []
  const dailyTrendRaw = Array.isArray(raw.dailyTrend) ? raw.dailyTrend : []

  return {
    days: Number(raw.days) || days,
    totalPageViews: Number(raw.totalPageViews) || 0,
    uniqueSessions: Number(raw.uniqueSessions) || 0,
    totalInteractions: Number(raw.totalInteractions) || 0,
    leadsSubmitted: Number(raw.leadsSubmitted) || 0,
    whatsappClicks: Number(raw.whatsappClicks) || 0,
    demoInteractions: Number(raw.demoInteractions) || 0,
    serviceClicks: Number(raw.serviceClicks) || 0,
    conversionRate: Number(raw.conversionRate) || 0,
    topEvents: topEventsRaw.map((item) => {
      const ev = item as { eventType?: string; label?: string; count?: number | string }
      const eventType = String(ev.eventType || 'unknown')
      return {
        eventType,
        label: EVENT_LABELS[eventType] || ev.label || eventType,
        count: Number(ev.count) || 0,
      }
    }),
    topTargets: topTargetsRaw.map((item) => {
      const target = item as { label?: string; count?: number | string }
      return {
        label: String(target.label || ''),
        count: Number(target.count) || 0,
      }
    }),
    dailyTrend:
      dailyTrendRaw.length > 0
        ? dailyTrendRaw.map((item) => {
            const d = item as {
              date?: string
              label?: string
              views?: number | string
              interactions?: number | string
              leads?: number | string
            }
            const iso = String(d.date || '')
            return {
              date: iso,
              label: formatIsoDayLabel(iso, d.label),
              views: Number(d.views) || 0,
              interactions: Number(d.interactions) || 0,
              leads: Number(d.leads) || 0,
            }
          })
        : buildEmptyTrend(),
  }
}

export const analyticsService = {
  trackPageView(page: string, metadata?: Record<string, unknown>): Promise<void> {
    return publicAnalytics.trackPageView(page, metadata)
  },

  trackEvent(eventType: string, page: string, metadata?: Record<string, unknown>): Promise<void> {
    return publicAnalytics.trackEvent(eventType, page, metadata)
  },

  async getSummary(days = 30): Promise<AnalyticsSummary> {
    const empty = buildEmptySummary(days)

    try {
      // 1. Vía rápida server-side: agregación completa en PostgreSQL
      const { data: rpcData, error: rpcError } = await db.rpc('get_analytics_summary', {
        p_days: days,
      })

      if (!rpcError && rpcData && typeof rpcData === 'object') {
        return normalizeAnalyticsSummary(rpcData as Record<string, unknown>, days)
      }
    } catch (rpcErr) {
      console.warn('Analytics RPC unavailable, falling back to direct query:', rpcErr)
    }

    try {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
      const token = await getSessionAccessTokenAsync()

      let rows: SiteAnalyticsRecord[] = []
      const { data, error } = await db
        .from<SiteAnalyticsRecord>('site_analytics')
        .select('id,page,event_type,session_id,metadata,created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1500)

      if (!error && Array.isArray(data)) {
        rows = data as SiteAnalyticsRecord[]
      } else if (token && isSupabaseConfigured) {
        const res = await fetch(
          `${SUPABASE_URL}/rest/v1/site_analytics?select=id,page,event_type,session_id,metadata,created_at&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc&limit=1500`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              apikey: SUPABASE_ANON_KEY,
              'Content-Type': 'application/json',
            },
          }
        )
        if (res.ok) {
          const raw = await res.json()
          if (Array.isArray(raw)) rows = raw as SiteAnalyticsRecord[]
        }
      }

      if (rows.length === 0) return empty

      const sessionSet = new Set<string>()
      const eventCounts = new Map<string, number>()
      const targetCounts = new Map<string, number>()
      const trendMap = new Map(empty.dailyTrend.map((d) => [d.date, { ...d }]))

      let totalPageViews = 0
      let totalInteractions = 0
      let leadsSubmitted = 0
      let whatsappClicks = 0
      let demoInteractions = 0
      let serviceClicks = 0

      for (const row of rows) {
        if (row.session_id) sessionSet.add(row.session_id)

        const ev = row.event_type || 'unknown'
        eventCounts.set(ev, (eventCounts.get(ev) || 0) + 1)

        const dayKey = (row.created_at || '').slice(0, 10)
        const trendDay = trendMap.get(dayKey)

        if (ev === 'page_view') {
          totalPageViews += 1
          if (trendDay) trendDay.views += 1
        } else {
          totalInteractions += 1
          if (trendDay) trendDay.interactions += 1
        }

        if (ev === 'contact_submit') {
          leadsSubmitted += 1
          if (trendDay) trendDay.leads += 1
        } else if (ev === 'whatsapp_click') {
          whatsappClicks += 1
        } else if (
          ev === 'demo_tab_view' ||
          ev === 'demo_sample_select' ||
          ev === 'demo_live_prompt' ||
          ev === 'demo_pipeline_run' ||
          ev === 'demo_cta_click'
        ) {
          demoInteractions += 1
        } else if (
          ev === 'service_card_click' ||
          ev === 'hero_implement_click' ||
          ev === 'plan_select'
        ) {
          serviceClicks += 1
        }

        const meta = (row.metadata || {}) as Record<string, unknown>
        const targetLabel =
          (typeof meta.label === 'string' && meta.label) ||
          (typeof meta.plan === 'string' && `Plan ${meta.plan}`) ||
          (typeof meta.service === 'string' && `Servicio: ${meta.service}`) ||
          (typeof meta.tab === 'string' && `Demo: ${meta.tab}`) ||
          (typeof meta.source === 'string' && `Origen: ${meta.source}`) ||
          null

        if (targetLabel && ev !== 'page_view') {
          targetCounts.set(targetLabel, (targetCounts.get(targetLabel) || 0) + 1)
        }
      }

      const uniqueSessions = sessionSet.size || (totalPageViews > 0 ? totalPageViews : 0)
      const conversionRate =
        uniqueSessions > 0 ? Number(((leadsSubmitted / uniqueSessions) * 100).toFixed(1)) : 0

      const topEvents = Array.from(eventCounts.entries())
        .filter(([ev]) => ev !== 'page_view')
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([eventType, count]) => ({
          eventType,
          label: EVENT_LABELS[eventType] || eventType,
          count,
        }))

      const topTargets = Array.from(targetCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([label, count]) => ({ label, count }))

      return {
        days,
        totalPageViews,
        uniqueSessions,
        totalInteractions,
        leadsSubmitted,
        whatsappClicks,
        demoInteractions,
        serviceClicks,
        conversionRate,
        topEvents,
        topTargets,
        dailyTrend: Array.from(trendMap.values()),
      }
    } catch (err) {
      console.warn('Error loading analytics summary:', err)
      return empty
    }
  },
}

// ============================================
// DATABASE INITIALIZATION
// ============================================
export async function initializeDatabase(): Promise<{ success: boolean; message: string }> {
  try {
    // Try to query blog_articles to see if table exists
    const { error } = await db.from('blog_articles').select('id').limit(1)
    
    if (error) {
      console.log('Database tables not found. Schema needs to be applied via Supabase SQL Editor or CLI.')
      return {
        success: false,
        message: 'Las tablas de la base de datos aún no existen. Ejecutá las migraciones SQL desde el panel de Supabase o con `supabase db push`.'
      }
    }
    
    return { success: true, message: 'Base de datos conectada correctamente' }
  } catch (err) {
    return { 
      success: false, 
      message: 'Error de conexión con la base de datos' 
    }
  }
}

export interface AdminDashboardStats {
  totalGenerated: number
  completed: number
  errors: number
  groqCount: number
  geminiCount: number
  avgTimeMs: number
  blogArticlesCount: number
  leadsCount: number
  newLeadsCount: number
  projectsCount: number
  newsletterCount: number
}

export interface AdminDashboardOverview {
  stats: AdminDashboardStats
  analytics: AnalyticsSummary
}

export const adminOverviewService = {
  async getOverview(days = 30): Promise<AdminDashboardOverview | null> {
    try {
      const { data, error } = await db.rpc('get_admin_dashboard_overview', {
        p_days: days,
      })
      if (error || !data || typeof data !== 'object') return null

      const raw = data as {
        stats?: Partial<Record<keyof AdminDashboardStats, number | string>>
        analytics?: Record<string, unknown>
      }
      const s = raw.stats || {}

      return {
        stats: {
          totalGenerated: Number(s.totalGenerated) || 0,
          completed: Number(s.completed) || 0,
          errors: Number(s.errors) || 0,
          groqCount: Number(s.groqCount) || 0,
          geminiCount: Number(s.geminiCount) || 0,
          avgTimeMs: Number(s.avgTimeMs) || 0,
          blogArticlesCount: Number(s.blogArticlesCount) || 0,
          leadsCount: Number(s.leadsCount) || 0,
          newLeadsCount: Number(s.newLeadsCount) || 0,
          projectsCount: Number(s.projectsCount) || 0,
          newsletterCount: Number(s.newsletterCount) || 0,
        },
        analytics: normalizeAnalyticsSummary(raw.analytics || {}, days),
      }
    } catch (err) {
      console.warn('Admin overview RPC unavailable:', err)
      return null
    }
  },
}

export { projectService } from './projectService'
export type { Project, ProjectStatus, ProjectPriority, ProjectCategory, CreateProjectInput } from './projectService'

