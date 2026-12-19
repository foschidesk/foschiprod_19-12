import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getSupabaseAdminClient, getSupabaseAnonClient } from './_shared.js'
import { buildRssXml, resolveCanonicalSiteUrl, type FeedArticle } from './_feeds.js'

const FEED_LIMIT = 50

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    return res.status(405).send('Method Not Allowed')
  }

  const siteUrl = resolveCanonicalSiteUrl(process.env)
  let articles: FeedArticle[] = []

  try {
    const client = getSupabaseAnonClient() || getSupabaseAdminClient()
    if (client) {
      const { data, error } = await client
        .from('blog_articles')
        .select('slug, title, excerpt, content, category, created_at, updated_at, is_published')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(FEED_LIMIT)

      if (!error && Array.isArray(data)) {
        articles = data as FeedArticle[]
      }
    }
  } catch {
    // Gracefully emit an empty valid RSS channel when DB is unreachable
  }

  const xml = buildRssXml(siteUrl, articles)
  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')

  if (req.method === 'HEAD') {
    return res.status(200).end()
  }
  return res.status(200).send(xml)
}
