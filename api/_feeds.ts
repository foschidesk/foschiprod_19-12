export interface FeedArticle {
  slug?: string | null
  title?: string | null
  excerpt?: string | null
  content?: string | null
  category?: string | null
  created_at?: string | null
  updated_at?: string | null
  is_published?: boolean | null
}

export interface StaticSitemapRoute {
  path: string
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
  priority: string
}

export const DEFAULT_SITE_URL = 'https://foschidesk.com'

export const STATIC_SITEMAP_ROUTES: StaticSitemapRoute[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/blog', changefreq: 'weekly', priority: '0.9' },
  { path: '/servicios', changefreq: 'monthly', priority: '0.8' },
  { path: '/demo-ia', changefreq: 'monthly', priority: '0.8' },
  { path: '/planes', changefreq: 'monthly', priority: '0.8' },
  { path: '/nosotros', changefreq: 'monthly', priority: '0.7' },
  { path: '/contacto', changefreq: 'monthly', priority: '0.7' },
]

export const DEFAULT_SEED_POST_SLUGS = [
  'chatbot-ia-aumentar-ventas',
  '5-automatizaciones-pequeno-negocio',
  'por-que-web-profesional',
  'guia-practica-prompts-empresarios',
]

const XML_CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,120}$/i

export function escapeXml(value: unknown): string {
  const clean = String(value ?? '').replace(XML_CONTROL_CHARS_RE, '')
  return clean
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export function normalizeOrigin(raw?: string | null): string | null {
  const clean = (raw || '').trim().replace(/\/+$/, '')
  if (!clean) return null
  try {
    const withProto = clean.includes('://') ? clean : `https://${clean}`
    const parsed = new URL(withProto)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin
    }
  } catch {
    return null
  }
  return null
}

export function resolveCanonicalSiteUrl(
  env: Record<string, string | undefined> = typeof process !== 'undefined' ? process.env : {}
): string {
  return (
    normalizeOrigin(env.SITE_URL) ||
    normalizeOrigin(env.VITE_SITE_URL) ||
    normalizeOrigin(env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeOrigin(env.VERCEL_URL) ||
    DEFAULT_SITE_URL
  )
}

export function sanitizeSlug(raw?: string | null): string | null {
  const clean = (raw || '').trim()
  if (!clean || !SAFE_SLUG_RE.test(clean)) return null
  return clean
}

function toIsoDate(raw?: string | null): string | null {
  if (!raw) return null
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10)
}

function toRfc822Date(raw?: string | null): string | null {
  if (!raw) return null
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toUTCString()
}

function stripMarkdownSnippet(markdown?: string | null, maxLength = 260): string {
  const plain = (markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (plain.length <= maxLength) return plain
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`
}

export function buildSitemapXml(siteUrl: string, articles: FeedArticle[] = []): string {
  const origin = normalizeOrigin(siteUrl) || DEFAULT_SITE_URL
  const seenUrls = new Set<string>()
  const entries: string[] = []

  const pushEntry = (loc: string, changefreq: string, priority: string, lastmod?: string | null) => {
    if (seenUrls.has(loc)) return
    seenUrls.add(loc)
    entries.push(
      [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>` : null,
        `    <changefreq>${escapeXml(changefreq)}</changefreq>`,
        `    <priority>${escapeXml(priority)}</priority>`,
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n')
    )
  }

  for (const route of STATIC_SITEMAP_ROUTES) {
    pushEntry(`${origin}${route.path}`, route.changefreq, route.priority)
  }

  let dynamicCount = 0
  for (const article of articles) {
    if (article.is_published === false) continue
    const slug = sanitizeSlug(article.slug)
    if (!slug) continue
    const lastmod = toIsoDate(article.updated_at || article.created_at)
    pushEntry(`${origin}/blog?post=${encodeURIComponent(slug)}`, 'monthly', '0.7', lastmod)
    dynamicCount += 1
  }

  if (dynamicCount === 0) {
    for (const slug of DEFAULT_SEED_POST_SLUGS) {
      pushEntry(`${origin}/blog?post=${encodeURIComponent(slug)}`, 'monthly', '0.7')
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`
}

export function buildRssXml(siteUrl: string, articles: FeedArticle[] = []): string {
  const origin = normalizeOrigin(siteUrl) || DEFAULT_SITE_URL
  const channelTitle = 'FoschiDesk_ — Blog de Tecnología, IA y Automatización'
  const channelDescription =
    'Artículos prácticos sobre inteligencia artificial, automatización, desarrollo web y crecimiento digital.'

  const validArticles = articles.filter(
    (a) => a.is_published !== false && sanitizeSlug(a.slug) && (a.title || '').trim().length > 0
  )

  const latestDate = validArticles
    .map((a) => toRfc822Date(a.updated_at || a.created_at))
    .find(Boolean)

  const itemsXml = validArticles
    .map((article) => {
      const slug = sanitizeSlug(article.slug)!
      const link = `${origin}/blog?post=${encodeURIComponent(slug)}`
      const title = (article.title || '').trim()
      const description =
        (article.excerpt || '').trim() || stripMarkdownSnippet(article.content) || title
      const pubDate = toRfc822Date(article.updated_at || article.created_at)
      const category = (article.category || '').trim()

      return [
        '    <item>',
        `      <title>${escapeXml(title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <description>${escapeXml(description)}</description>`,
        category ? `      <category>${escapeXml(category)}</category>` : null,
        pubDate ? `      <pubDate>${escapeXml(pubDate)}</pubDate>` : null,
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(channelTitle)}</title>`,
    `    <link>${escapeXml(`${origin}/blog`)}</link>`,
    `    <description>${escapeXml(channelDescription)}</description>`,
    '    <language>es</language>',
    `    <atom:link href="${escapeXml(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    latestDate ? `    <lastBuildDate>${escapeXml(latestDate)}</lastBuildDate>` : null,
    itemsXml || null,
    '  </channel>',
    '</rss>',
    '',
  ]
    .filter((line) => line !== null)
    .join('\n')
}
