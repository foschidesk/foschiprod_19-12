import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildLeadProjectDraft,
  buildProjectSlugFromTitle,
  mapLeadServiceToProjectCategory,
} from './leadToProject'

describe('leadToProject', () => {
  it('maps lead services to expected project categories', () => {
    assert.equal(mapLeadServiceToProjectCategory('ia'), 'Inteligencia Artificial')
    assert.equal(mapLeadServiceToProjectCategory('automatizacion'), 'Inteligencia Artificial')
    assert.equal(mapLeadServiceToProjectCategory('ventas'), 'Desarrollo Web')
    assert.equal(mapLeadServiceToProjectCategory('web'), 'Desarrollo Web')
    assert.equal(mapLeadServiceToProjectCategory('logistica'), 'Mobile App')
    assert.equal(mapLeadServiceToProjectCategory('consultoria'), 'Consultoría')
    assert.equal(mapLeadServiceToProjectCategory('unknown'), 'Desarrollo Web')
    assert.equal(mapLeadServiceToProjectCategory(null), 'Desarrollo Web')
  })

  it('builds sanitized URL-safe project slugs with accents stripped', () => {
    assert.equal(
      buildProjectSlugFromTitle('Automatización IA — Clínica Pérez', 'ab12cd34'),
      'automatizacion-ia-clinica-perez-ab12cd34'
    )
    assert.equal(buildProjectSlugFromTitle('!!!', '99ff'), 'proyecto-99ff')
  })

  it('creates a complete project draft from a contact lead', () => {
    const draft = buildLeadProjectDraft({
      id: '12345678-aaaa-bbbb-cccc-ddddeeeeffff',
      name: '  Acme Corp  ',
      email: '  contacto@acme.test  ',
      phone: '+54 9 11 5555-0000',
      service: 'ia',
      message: 'Necesitamos bot de WhatsApp con IA.',
      notes: 'Presupuesto preliminar confirmado.',
    })

    assert.equal(draft.title, 'Agente IA — Acme Corp')
    assert.equal(draft.category, 'Inteligencia Artificial')
    assert.equal(draft.status, 'planificacion')
    assert.equal(draft.priority, 'media')
    assert.equal(draft.client_name, 'Acme Corp')
    assert.equal(draft.client_email, 'contacto@acme.test')
    assert.equal(draft.source_lead_id, '12345678-aaaa-bbbb-cccc-ddddeeeeffff')
    assert.equal(draft.description, 'Necesitamos bot de WhatsApp con IA.')
    assert.match(draft.notes, /Origen: Lead #12345678/)
    assert.match(draft.notes, /\+54 9 11 5555-0000/)
    assert.match(draft.notes, /Presupuesto preliminar confirmado\./)
    assert.equal(draft.slug, 'agente-ia-acme-corp-12345678')
  })

  it('respects explicit title, category, and priority overrides', () => {
    const draft = buildLeadProjectDraft(
      { id: 'abcdef01-0000-0000-0000-000000000000', name: 'Norte SA', service: 'web' },
      { title: 'Portal Clientes Norte', category: 'E-commerce', priority: 'alta' }
    )
    assert.equal(draft.title, 'Portal Clientes Norte')
    assert.equal(draft.category, 'E-commerce')
    assert.equal(draft.priority, 'alta')
  })
})
