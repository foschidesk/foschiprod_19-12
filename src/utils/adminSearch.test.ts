import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  ADMIN_QUICK_COMMANDS,
  buildGlobalSearchResults,
  filterAdminCommands,
  normalizeSearchText,
} from './adminSearch'

describe('adminSearch utilities', () => {
  it('normalizes accents, case, and outer whitespace', () => {
    assert.equal(normalizeSearchText('  Configuración APIs  '), 'configuracion apis')
    assert.equal(normalizeSearchText('Árbol Técnico'), 'arbol tecnico')
    assert.equal(normalizeSearchText(null), '')
  })

  it('returns all commands when query is blank', () => {
    assert.equal(filterAdminCommands('').length, ADMIN_QUICK_COMMANDS.length)
    assert.equal(filterAdminCommands('   ').length, ADMIN_QUICK_COMMANDS.length)
  })

  it('matches commands across multiple accent-insensitive tokens', () => {
    const matches = filterAdminCommands('articulos seo')
    assert.equal(matches.length, 1)
    assert.equal(matches[0].targetTab, 'blog')

    const apiMatches = filterAdminCommands('configuracion llaves')
    assert.equal(apiMatches.length, 1)
    assert.equal(apiMatches[0].targetTab, 'apiconfig')

    const emptyMatches = filterAdminCommands('zzznonexistent')
    assert.equal(emptyMatches.length, 0)
  })

  it('maps projects, leads, and articles while skipping incomplete rows', () => {
    const items = buildGlobalSearchResults({
      projects: [
        {
          id: 'p1',
          title: 'Plataforma IoT',
          client_name: 'AgroTech',
          category: 'Cloud & DevOps',
          status: 'en_progreso',
        },
        {
          id: '',
          title: 'Inválido sin ID',
        },
      ],
      leads: [
        {
          id: 'l1',
          name: 'Ana Pérez',
          email: 'ana@ejemplo.com',
          service: 'Desarrollo Web',
          status: 'converted',
        },
        {
          id: 'l2',
          name: '',
        },
      ],
      articles: [
        {
          id: 10,
          title: 'Guía de IA',
          slug: 'guia-ia',
          category: 'IA',
          is_published: false,
        },
        {
          id: 11,
          title: 'SEO Técnico',
          slug: 'seo-tecnico',
          category: 'Web',
          is_published: true,
        },
      ],
    })

    assert.equal(items.length, 4)

    assert.equal(items[0].id, 'project-p1')
    assert.equal(items[0].group, 'project')
    assert.equal(items[0].badge, 'En Progreso')
    assert.equal(items[0].targetTab, 'projects')

    assert.equal(items[1].id, 'lead-l1')
    assert.equal(items[1].group, 'lead')
    assert.equal(items[1].badge, 'Convertido')
    assert.equal(items[1].targetTab, 'leads')

    assert.equal(items[2].id, 'article-10')
    assert.equal(items[2].group, 'article')
    assert.equal(items[2].badge, 'Borrador')
    assert.equal(items[2].targetTab, 'blog')

    assert.equal(items[3].id, 'article-11')
    assert.equal(items[3].badge, 'Publicado')
  })
})
