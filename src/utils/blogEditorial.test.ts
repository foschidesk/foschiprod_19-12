import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  slugifyBlogTitle,
  estimateReadTime,
  generateExcerpt,
  parseTagsInput,
  defaultEmojiForCategory,
  validateBlogArticleInput,
  formatBlogSaveError,
} from './blogEditorial'

describe('blogEditorial helpers', () => {
  it('slugifyBlogTitle normalizes Spanish accents, punctuation, and whitespace', () => {
    assert.equal(
      slugifyBlogTitle('¿Cómo usar IA & Automatización en tu PyME? (2026)!'),
      'como-usar-ia-automatizacion-en-tu-pyme-2026'
    )
    assert.equal(slugifyBlogTitle('   ---   '), 'articulo')
    assert.equal(slugifyBlogTitle('', 'fallback-slug'), 'fallback-slug')
  })

  it('estimateReadTime rounds words per minute with 1 min floor', () => {
    assert.equal(estimateReadTime(''), '1 min')
    assert.equal(estimateReadTime('Hola mundo'), '1 min')
    const words400 = Array.from({ length: 400 }, () => 'palabra').join(' ')
    assert.equal(estimateReadTime(words400), '2 min')
    const words590 = Array.from({ length: 590 }, () => 'palabra').join(' ')
    assert.equal(estimateReadTime(words590), '3 min')
  })

  it('generateExcerpt strips Markdown headings, code fences, and links cleanly', () => {
    const md = [
      '# Título principal',
      'Este artículo explica **cómo automatizar** [tu negocio](https://foschidesk.com) con `webhooks`.',
      '```ts\nconst hidden = true\n```',
      'Segunda oración con detalles útiles para equipos comerciales.',
    ].join('\n')

    const excerpt = generateExcerpt(md, 160)
    assert.ok(!excerpt.includes('#'))
    assert.ok(!excerpt.includes('**'))
    assert.ok(!excerpt.includes('https://'))
    assert.ok(!excerpt.includes('const hidden'))
    assert.ok(excerpt.includes('cómo automatizar tu negocio con webhooks.'))
    assert.equal(generateExcerpt('# Solo heading\n'), '')
  })

  it('parseTagsInput trims, deduplicates case-insensitively, and caps count', () => {
    assert.deepEqual(
      parseTagsInput(' IA , chatbots, ia , Automatización , , WhatsApp '),
      ['IA', 'chatbots', 'Automatización', 'WhatsApp']
    )
    assert.equal(
      parseTagsInput('t1,t2,t3,t4,t5,t6,t7,t8,t9,t10,t11,t12').length,
      10
    )
  })

  it('defaultEmojiForCategory maps known categories and falls back cleanly', () => {
    assert.equal(defaultEmojiForCategory('Inteligencia Artificial'), '🤖')
    assert.equal(defaultEmojiForCategory('Automatización'), '⚡')
    assert.equal(defaultEmojiForCategory('Desarrollo Web'), '🌐')
    assert.equal(defaultEmojiForCategory('E-commerce'), '🛒')
    assert.equal(defaultEmojiForCategory('Logística'), '🚚')
    assert.equal(defaultEmojiForCategory('Negocios Digitales'), '💼')
    assert.equal(defaultEmojiForCategory('Otro tema'), '📝')
  })

  it('validateBlogArticleInput accepts valid drafts and reports missing fields', () => {
    const ok = validateBlogArticleInput({
      title: 'Guía rápida de automatización',
      slug: 'guia-rapida-automatizacion',
      content: 'Contenido completo con más de veinte caracteres para pasar la validación.',
      category: 'Automatización',
    })
    assert.equal(ok.valid, true)
    assert.deepEqual(ok.errors, {})

    const bad = validateBlogArticleInput({
      title: 'Hi',
      slug: '!!!',
      content: 'Muy corto',
      category: '',
    })
    assert.equal(bad.valid, false)
    assert.ok(bad.errors.title)
    assert.ok(bad.errors.slug)
    assert.ok(bad.errors.content)
    assert.ok(bad.errors.category)
  })

  it('formatBlogSaveError translates duplicate slug Postgres error', () => {
    assert.match(
      formatBlogSaveError('duplicate key value violates unique constraint "blog_articles_slug_key"'),
      /ya existe otro artículo con ese slug/i
    )
    assert.equal(formatBlogSaveError('Timeout de red'), 'Timeout de red')
  })
})
