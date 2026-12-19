import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildRssXml,
  buildSitemapXml,
  escapeXml,
  normalizeOrigin,
  resolveCanonicalSiteUrl,
  sanitizeSlug,
} from '../api/_feeds'

describe('SEO feeds builder', () => {
  it('escapes XML special characters and strips control bytes', () => {
    assert.equal(
      escapeXml(`<script>&"'test\u0000</script>`),
      '&lt;script&gt;&amp;&quot;&apos;test&lt;/script&gt;'
    )
  })

  it('normalizes origins and rejects invalid schemes', () => {
    assert.equal(normalizeOrigin('foschidesk.com/'), 'https://foschidesk.com')
    assert.equal(normalizeOrigin('https://example.org/sub/path'), 'https://example.org')
    assert.equal(normalizeOrigin('javascript:alert(1)'), null)
    assert.equal(
      resolveCanonicalSiteUrl({ SITE_URL: 'https://custom.example', VITE_SITE_URL: 'https://old.example' }),
      'https://custom.example'
    )
  })

  it('validates slugs strictly', () => {
    assert.equal(sanitizeSlug('mi-post-ia-2026'), 'mi-post-ia-2026')
    assert.equal(sanitizeSlug('../etc/passwd'), null)
    assert.equal(sanitizeSlug('post<script>'), null)
    assert.equal(sanitizeSlug(''), null)
  })

  it('builds dynamic sitemap XML with published posts and falls back to seeds when empty', () => {
    const emptyXml = buildSitemapXml('https://example.com', [])
    assert.match(emptyXml, /<loc>https:\/\/example\.com\/<\/loc>/)
    assert.match(emptyXml, /chatbot-ia-aumentar-ventas/)

    const dynamicXml = buildSitemapXml('https://example.com', [
      {
        slug: 'nuevo-articulo-ia',
        title: 'Nuevo Artículo',
        updated_at: '2026-12-10T12:00:00Z',
        is_published: true,
      },
      {
        slug: 'borrador-secreto',
        title: 'No debe aparecer',
        is_published: false,
      },
      {
        slug: '../../bad',
        title: 'Slug inválido',
        is_published: true,
      },
    ])
    assert.match(dynamicXml, /<loc>https:\/\/example\.com\/blog\?post=nuevo-articulo-ia<\/loc>/)
    assert.match(dynamicXml, /<lastmod>2026-12-10<\/lastmod>/)
    assert.equal(dynamicXml.includes('borrador-secreto'), false)
    assert.equal(dynamicXml.includes('../../bad'), false)
    assert.equal(dynamicXml.includes('chatbot-ia-aumentar-ventas'), false)
  })

  it('builds escaped RSS 2.0 XML with RFC 822 dates and filters drafts', () => {
    const rss = buildRssXml('https://example.com', [
      {
        slug: 'guia-ia',
        title: 'Guía <IA> & Automatización',
        excerpt: 'Resumen con "comillas" & <tags>',
        category: 'IA',
        created_at: '2026-12-15T10:30:00Z',
        is_published: true,
      },
      {
        slug: 'draft-hidden',
        title: 'Borrador',
        is_published: false,
      },
    ])

    assert.match(rss, /<title>Guía &lt;IA&gt; &amp; Automatización<\/title>/)
    assert.match(rss, /<description>Resumen con &quot;comillas&quot; &amp; &lt;tags&gt;<\/description>/)
    assert.match(rss, /<pubDate>Tue, 15 Dec 2026 10:30:00 GMT<\/pubDate>/)
    assert.match(rss, /<atom:link href="https:\/\/example\.com\/rss\.xml" rel="self" type="application\/rss\+xml" \/>/)
    assert.equal(rss.includes('draft-hidden'), false)
  })
})
