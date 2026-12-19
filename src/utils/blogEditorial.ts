export const BLOG_CATEGORIES = [
  'Inteligencia Artificial',
  'Automatización',
  'Desarrollo Web',
  'Negocios Digitales',
  'E-commerce',
  'Logística',
  'General',
] as const

export interface BlogArticleDraftInput {
  title: string
  slug: string
  excerpt?: string
  content: string
  category: string
  tags?: string[]
  image_emoji?: string
  read_time?: string
  author?: string
  is_published?: boolean
}

export interface BlogValidationResult {
  valid: boolean
  errors: Partial<Record<'title' | 'slug' | 'content' | 'category', string>>
}

/**
 * Generates a URL-safe lowercase slug stripping accents and punctuation.
 */
export function slugifyBlogTitle(raw: string, fallback = 'articulo'): string {
  const cleaned = (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '')
    .slice(0, 96)
    .replace(/-+$/g, '')

  return cleaned || fallback
}

/**
 * Estimates reading time in minutes (minimum 1 min) using 200 words/min.
 */
export function estimateReadTime(content: string): string {
  const wordCount = (content || '').trim().split(/\s+/).filter(Boolean).length
  const minutes = Math.max(1, Math.round(wordCount / 200))
  return `${minutes} min`
}

/**
 * Builds a clean plain-text excerpt from Markdown content when not manually provided.
 */
export function generateExcerpt(content: string, maxLength = 160): string {
  const plain = (content || '')
    .replace(/^#{1,6}\s+.*/gm, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~>-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!plain) return ''
  if (plain.length <= maxLength) return plain
  return `${plain.slice(0, maxLength).trimEnd()}...`
}

/**
 * Parses comma-separated tags into a deduplicated, trimmed array (max 10 tags).
 */
export function parseTagsInput(raw: string, maxTags = 10): string[] {
  const seen = new Set<string>()
  const result: string[] = []

  for (const part of (raw || '').split(',')) {
    const clean = part.trim().slice(0, 40)
    if (!clean) continue
    const key = clean.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(clean)
    if (result.length >= maxTags) break
  }

  return result
}

/**
 * Chooses a sensible default emoji for a given blog category.
 */
export function defaultEmojiForCategory(category?: string): string {
  const value = (category || '').toLowerCase()
  if (value.includes('inteligencia') || value.includes('ia')) return '🤖'
  if (value.includes('auto')) return '⚡'
  if (value.includes('web')) return '🌐'
  if (value.includes('e-commerce') || value.includes('ecommerce') || value.includes('tienda')) return '🛒'
  if (value.includes('log')) return '🚚'
  if (value.includes('negocio') || value.includes('venta')) return '💼'
  return '📝'
}

/**
 * Validates required editorial fields before creating or updating a blog article.
 */
export function validateBlogArticleInput(input: BlogArticleDraftInput): BlogValidationResult {
  const errors: BlogValidationResult['errors'] = {}

  const title = (input.title || '').trim()
  const slug = slugifyBlogTitle(input.slug || '', '')
  const content = (input.content || '').trim()
  const category = (input.category || '').trim()

  if (title.length < 3) {
    errors.title = 'El título debe tener al menos 3 caracteres.'
  } else if (title.length > 180) {
    errors.title = 'El título no puede superar los 180 caracteres.'
  }

  if (!slug) {
    errors.slug = 'Ingresá un slug válido (solo letras minúsculas, números y guiones).'
  } else if (slug.length < 2) {
    errors.slug = 'El slug debe tener al menos 2 caracteres.'
  }

  if (content.length < 20) {
    errors.content = 'El contenido debe tener al menos 20 caracteres.'
  }

  if (!category) {
    errors.category = 'Seleccioná una categoría.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

/**
 * Normalizes a friendly database error message for slug uniqueness conflicts.
 */
export function formatBlogSaveError(rawError?: string): string {
  if (!rawError) return 'No se pudo guardar el artículo.'
  const lower = rawError.toLowerCase()
  if (lower.includes('23505') || lower.includes('duplicate key') || lower.includes('blog_articles_slug_key')) {
    return 'Ya existe otro artículo con ese slug. Cambiá el slug e intentá nuevamente.'
  }
  return rawError
}
