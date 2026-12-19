import db from '../supabaseClient'
import { APP_EVENTS, dispatchAppEvent } from '../../utils/appEvents'
import {
  defaultEmojiForCategory,
  estimateReadTime,
  formatBlogSaveError,
  generateExcerpt,
  slugifyBlogTitle,
} from '../../utils/blogEditorial'
import type { BlogArticle } from './types'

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

      // Ensure unique slug with short cryptographic hash when auto-generated from title
      const uniqueBytes = new Uint8Array(3)
      crypto.getRandomValues(uniqueBytes)
      const uniqueSuffix = Array.from(uniqueBytes, (b) => b.toString(16).padStart(2, '0')).join('')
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
    return blogService.updateArticle(id, { is_published: isPublished })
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
