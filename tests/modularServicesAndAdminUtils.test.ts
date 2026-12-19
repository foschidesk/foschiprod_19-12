import { describe, expect, it } from 'bun:test'
import {
  buildEmptySummary,
  formatIsoDayLabel,
  normalizeAnalyticsSummary,
} from '../src/services/backend/analyticsService'
import { computeBlogStats, createEmptyBlogForm } from '../src/components/admin/blog/blogTypes'
import { computePreviewGridAlpha } from '../src/components/admin/appearance/appearanceConfig'
import {
  buildArticleMarkdown,
  computeGeneratedArticlesStats,
  filterAndSortGeneratedArticles,
} from '../src/components/admin/generatedArticles/generatedArticlesUtils'
import { projectService, validateProjectFileSignature } from '../src/services/projectService'
import * as backendBarrel from '../src/services/backend'
import type { GeneratedArticle } from '../src/services/backend'

describe('backend barrel & modular services', () => {
  it('re-exports all domain services cleanly from backend.ts barrel', () => {
    expect(typeof backendBarrel.blogService.getArticles).toBe('function')
    expect(typeof backendBarrel.aiGenerationService.getHistory).toBe('function')
    expect(typeof backendBarrel.contactService.submitMessage).toBe('function')
    expect(typeof backendBarrel.newsletterService.subscribe).toBe('function')
    expect(typeof backendBarrel.analyticsService.getSummary).toBe('function')
    expect(typeof backendBarrel.adminOverviewService.getOverview).toBe('function')
    expect(typeof backendBarrel.initializeDatabase).toBe('function')
    expect(typeof backendBarrel.projectService.getProjects).toBe('function')
  })

  it('exposes all composed methods on projectService barrel', () => {
    expect(typeof projectService.getProjects).toBe('function')
    expect(typeof projectService.convertLeadToProject).toBe('function')
    expect(typeof projectService.getClientPortalFiles).toBe('function')
    expect(typeof projectService.uploadProjectFile).toBe('function')
    expect(typeof projectService.createProjectLog).toBe('function')
    expect(typeof projectService.syncProjectSpentFromLogs).toBe('function')
    expect(typeof validateProjectFileSignature).toBe('function')
  })
})

describe('analyticsService pure helpers', () => {
  it('builds a 7-day empty summary with zeroed counters', () => {
    const summary = buildEmptySummary(14)
    expect(summary.days).toBe(14)
    expect(summary.totalPageViews).toBe(0)
    expect(summary.conversionRate).toBe(0)
    expect(summary.dailyTrend.length).toBe(7)
    expect(summary.dailyTrend.every((d) => d.views === 0 && d.leads === 0)).toBe(true)
  })

  it('formats ISO day labels safely and falls back when invalid', () => {
    expect(formatIsoDayLabel('', 'hoy')).toBe('hoy')
    expect(formatIsoDayLabel('not-a-date', 'fallback')).toBe('fallback')
    const formatted = formatIsoDayLabel('2025-05-15')
    expect(formatted.length).toBeGreaterThan(2)
    expect(formatted).toContain('15')
  })

  it('normalizes RPC summary payloads with stringified numbers and known event labels', () => {
    const normalized = normalizeAnalyticsSummary(
      {
        days: '30',
        totalPageViews: '120',
        uniqueSessions: '40',
        leadsSubmitted: '4',
        conversionRate: '10',
        topEvents: [{ eventType: 'whatsapp_click', count: '12' }],
        topTargets: [{ label: 'Plan PyME', count: '7' }],
        dailyTrend: [{ date: '2025-05-15', views: '15', interactions: '8', leads: '1' }],
      },
      7
    )

    expect(normalized.days).toBe(30)
    expect(normalized.totalPageViews).toBe(120)
    expect(normalized.uniqueSessions).toBe(40)
    expect(normalized.leadsSubmitted).toBe(4)
    expect(normalized.conversionRate).toBe(10)
    expect(normalized.topEvents[0]).toEqual({
      eventType: 'whatsapp_click',
      label: 'Clic en WhatsApp',
      count: 12,
    })
    expect(normalized.topTargets[0]).toEqual({ label: 'Plan PyME', count: 7 })
    expect(normalized.dailyTrend[0].views).toBe(15)
    expect(normalized.dailyTrend[0].interactions).toBe(8)
    expect(normalized.dailyTrend[0].leads).toBe(1)
  })
})

describe('admin blog & appearance helpers', () => {
  it('computes blog KPI totals accurately', () => {
    const stats = computeBlogStats([
      { is_published: true, views: 10 },
      { is_published: true, views: 25 },
      { is_published: false, views: 3 },
    ])
    expect(stats).toEqual({ total: 3, published: 2, drafts: 1, totalViews: 38 })
  })

  it('creates empty blog form with sensible defaults', () => {
    const form = createEmptyBlogForm()
    expect(form.is_published).toBe(false)
    expect(form.title).toBe('')
    expect(form.category.length).toBeGreaterThan(0)
  })

  it('computes grid pattern alpha for all modes', () => {
    expect(computePreviewGridAlpha('hidden')).toBe(0)
    expect(computePreviewGridAlpha('subtle')).toBe(0.055)
    expect(computePreviewGridAlpha('vivid')).toBe(0.14)
  })
})

describe('generatedArticlesUtils pure helpers', () => {
  const sample: GeneratedArticle[] = [
    {
      id: '1',
      topic: 'Bots de WhatsApp',
      category: 'Inteligencia Artificial',
      title: 'Cómo escalar atención',
      content: 'Contenido IA',
      ai_provider: 'gemini',
      model_used: 'gemini-2.5-flash',
      tokens_used: 500,
      generation_time_ms: 1200,
      status: 'completed',
      error_message: null,
      created_at: '2025-05-01T10:00:00Z',
    },
    {
      id: '2',
      topic: 'Automatización CRM',
      category: 'Automatización',
      title: null,
      content: '',
      ai_provider: 'groq',
      model_used: 'llama-3',
      tokens_used: null,
      generation_time_ms: 3000,
      status: 'error',
      error_message: 'timeout',
      created_at: '2025-05-02T10:00:00Z',
    },
  ]

  it('computes stats including success rate and average time', () => {
    expect(computeGeneratedArticlesStats(sample)).toEqual({
      total: 2,
      completed: 1,
      failed: 1,
      geminiCount: 1,
      groqCount: 1,
      avgTimeMs: 2100,
      successRate: 50,
    })
  })

  it('filters by provider/status/query and sorts by time', () => {
    const filtered = filterAndSortGeneratedArticles(sample, {
      searchQuery: 'whatsapp',
      provider: 'gemini',
      status: 'completed',
      category: 'all',
      sortBy: 'newest',
    })
    expect(filtered.map((a) => a.id)).toEqual(['1'])

    const byTime = filterAndSortGeneratedArticles(sample, {
      searchQuery: '',
      provider: 'all',
      status: 'all',
      category: 'all',
      sortBy: 'time',
    })
    expect(byTime.map((a) => a.id)).toEqual(['2', '1'])
  })

  it('builds downloadable markdown with header metadata', () => {
    const md = buildArticleMarkdown(sample[0])
    expect(md).toContain('# Cómo escalar atención')
    expect(md).toContain('gemini (gemini-2.5-flash)')
    expect(md).toContain('Contenido IA')
  })
})
