import db from '../supabaseClient'
import { APP_EVENTS, dispatchAppEvent } from '../../utils/appEvents'
import { blogService } from './blogService'
import type { BlogArticle, GeneratedArticle } from './types'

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
    const logResult = await aiGenerationService.logGeneration({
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
