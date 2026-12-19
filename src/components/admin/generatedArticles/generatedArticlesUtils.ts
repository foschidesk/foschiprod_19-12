import type { GeneratedArticle } from '../../../services/backend'

export interface GeneratedArticlesStats {
  total: number
  completed: number
  failed: number
  geminiCount: number
  groqCount: number
  avgTimeMs: number
  successRate: number
}

export interface GeneratedArticlesFilterOptions {
  searchQuery: string
  provider: 'all' | 'gemini' | 'groq'
  status: 'all' | 'completed' | 'error'
  category: string
  sortBy: 'newest' | 'oldest' | 'time'
}

export function formatGenerationDate(isoString: string): string {
  try {
    const d = new Date(isoString)
    return d.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return isoString
  }
}

export function computeGeneratedArticlesStats(articles: GeneratedArticle[]): GeneratedArticlesStats {
  const total = articles.length
  const completed = articles.filter((a) => a.status === 'completed').length
  const failed = articles.filter((a) => a.status === 'error').length
  const geminiCount = articles.filter((a) => a.ai_provider === 'gemini').length
  const groqCount = articles.filter((a) => a.ai_provider === 'groq').length

  const itemsWithTime = articles.filter((a) => a.generation_time_ms && a.generation_time_ms > 0)
  const avgTimeMs =
    itemsWithTime.length > 0
      ? Math.round(
          itemsWithTime.reduce((acc, curr) => acc + (curr.generation_time_ms || 0), 0) / itemsWithTime.length
        )
      : 0

  const successRate = total > 0 ? Math.round((completed / total) * 100) : 0

  return { total, completed, failed, geminiCount, groqCount, avgTimeMs, successRate }
}

export function filterAndSortGeneratedArticles(
  articles: GeneratedArticle[],
  options: GeneratedArticlesFilterOptions
): GeneratedArticle[] {
  const q = options.searchQuery.trim().toLowerCase()
  return articles
    .filter((item) => {
      if (q) {
        const matchTitle = (item.title || '').toLowerCase().includes(q)
        const matchTopic = (item.topic || '').toLowerCase().includes(q)
        const matchContent = (item.content || '').toLowerCase().includes(q)
        const matchModel = (item.model_used || '').toLowerCase().includes(q)
        const matchProvider = (item.ai_provider || '').toLowerCase().includes(q)
        const matchCategory = (item.category || '').toLowerCase().includes(q)
        if (!matchTitle && !matchTopic && !matchContent && !matchModel && !matchProvider && !matchCategory) {
          return false
        }
      }

      if (options.provider !== 'all' && item.ai_provider !== options.provider) {
        return false
      }

      if (options.status !== 'all' && item.status !== options.status) {
        return false
      }

      if (options.category !== 'all' && item.category !== options.category) {
        return false
      }

      return true
    })
    .sort((a, b) => {
      if (options.sortBy === 'newest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      }
      if (options.sortBy === 'oldest') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      }
      if (options.sortBy === 'time') {
        return (b.generation_time_ms || 0) - (a.generation_time_ms || 0)
      }
      return 0
    })
}

export function buildArticleMarkdown(item: GeneratedArticle): string {
  return (
    `# ${item.title || item.topic}\n\n` +
    `> Generado con: ${item.ai_provider} (${item.model_used || 'default'}) el ${formatGenerationDate(item.created_at)}\n\n` +
    `${item.content || ''}`
  )
}
