import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildAiReportPrompt,
  buildFallbackSprintReport,
  extractWhatsAppText,
  getPortalUrl,
  sanitizeMailtoRecipient,
} from '../src/components/admin/projects/projectConfig'
import type { Project } from '../src/services/projectService'

const sampleProject: Project = {
  id: '00000000-0000-4000-8000-000000000099',
  title: 'Portal Analítico Cloud',
  client_name: 'Norte Logistics',
  client_email: 'equipo@norte.example',
  category: 'Cloud & DevOps',
  status: 'en_progreso',
  priority: 'alta',
  budget: 15000,
  spent: 6000,
  progress: 65,
  start_date: '2026-11-01',
  deadline: '2026-12-30',
  description: 'Panel en tiempo real de envíos y métricas.',
  technologies: ['React', 'PostgreSQL'],
  deliverables: ['Dashboard KPI', 'API de Tracking'],
  notes: 'Nota privada interna del equipo',
  client_token: 'tok_abc123secure',
  created_at: '2026-11-01T10:00:00Z',
}

describe('projectConfig helpers', () => {
  it('builds portal URL strictly from client_token and never falls back to UUID', () => {
    assert.equal(
      getPortalUrl({ client_token: 'tok_abc123secure' }, 'https://foschidesk.example/'),
      'https://foschidesk.example/portal/tok_abc123secure'
    )
    assert.equal(
      getPortalUrl({ client_token: '' }, 'https://foschidesk.example'),
      ''
    )
    assert.equal(
      getPortalUrl({ client_token: undefined }, 'https://foschidesk.example'),
      ''
    )
  })

  it('extracts WhatsApp friendly summary section when present and truncates long fallbacks', () => {
    const report = 'Intro larga\n### 💬 Mensaje Listo para WhatsApp / Email\n*Hola cliente, avanzamos 65%!*'
    assert.match(extractWhatsAppText(report), /^Mensaje Listo|^Hola cliente|avanzamos 65%!/)
    assert.equal(extractWhatsAppText(report).includes('Intro larga'), false)

    const plainLong = 'A'.repeat(600)
    const truncated = extractWhatsAppText(plainLong)
    assert.equal(truncated.length, 503)
    assert.equal(truncated.endsWith('...'), true)
  })

  it('omits internal notes when building client-facing AI report prompt', () => {
    const clientPrompt = buildAiReportPrompt(sampleProject, 'cliente', 'Sprint 4')
    assert.equal(clientPrompt.includes('Nota privada interna del equipo'), false)

    const execPrompt = buildAiReportPrompt(sampleProject, 'ejecutivo', 'Sprint 4')
    assert.equal(execPrompt.includes('Nota privada interna del equipo'), true)
  })

  it('builds structured fallback sprint report with deliverables and progress', () => {
    const report = buildFallbackSprintReport(sampleProject, 'Sprint Semanal #4')
    assert.match(report, /Portal Analítico Cloud/)
    assert.match(report, /Norte Logistics/)
    assert.match(report, /Dashboard KPI/)
    assert.match(report, /API de Tracking/)
    assert.match(report, /65%/)
    assert.match(report, /### 💬 Mensaje Listo para WhatsApp/)
  })

  it('sanitizes mailto recipient against header/query injection', () => {
    assert.equal(
      sanitizeMailtoRecipient('  user@example.com\r\n?bcc=evil@x.com&subject=hi '),
      'user@example.combcc=evil@x.comsubject=hi'
    )
  })
})
