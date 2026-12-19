import type { BlogArticle } from '../../../services/backend'
import { BLOG_CATEGORIES, defaultEmojiForCategory } from '../../../utils/blogEditorial'

export interface ArticleFormState {
  title: string
  slug: string
  excerpt: string
  content: string
  category: string
  tagsInput: string
  image_emoji: string
  read_time: string
  author: string
  is_published: boolean
}

export type BlogFormFieldErrors = Partial<Record<'title' | 'slug' | 'content' | 'category', string>>

export const EMOJI_PRESETS = ['🤖', '⚡', '🌐', '💼', '🛒', '🚚', '📝', '📊', '🚀', '💡']

export function createEmptyBlogForm(): ArticleFormState {
  return {
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    category: BLOG_CATEGORIES[0],
    tagsInput: '',
    image_emoji: defaultEmojiForCategory(BLOG_CATEGORIES[0]),
    read_time: '1 min',
    author: 'Equipo FoschiDesk_',
    is_published: false,
  }
}

export function computeBlogStats(articles: Pick<BlogArticle, 'is_published' | 'views'>[]) {
  const published = articles.filter((a) => a.is_published).length
  const drafts = articles.length - published
  const totalViews = articles.reduce((sum, a) => sum + (Number(a.views) || 0), 0)
  return { total: articles.length, published, drafts, totalViews }
}
