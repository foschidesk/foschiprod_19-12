import db from '../supabaseClient'
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from '../supabase'
import { getSessionAccessTokenAsync } from '../adminRole'
import { publicAnalytics } from '../publicAnalytics'
import type { AnalyticsSummary, SiteAnalyticsRecord } from './types'

export const EVENT_LABELS: Record<string, string> = {
  page_view: 'Vista de página',
  contact_submit: 'Formulario enviado',
  whatsapp_click: 'Clic en WhatsApp',
  email_click: 'Clic en Email',
  service_card_click: 'Clic en Servicio (Bento)',
  hero_scenario_switch: 'Cambio escenario Hero',
  hero_implement_click: 'CTA Implementar flujo (Hero)',
  demo_tab_view: 'Tab Demo IA',
  demo_sample_select: 'Ejemplo chat WhatsApp IA',
  demo_live_prompt: 'Consulta en vivo en Demo IA',
  demo_pipeline_run: 'Simulación flujo leads',
  demo_cta_click: 'CTA desde Demo IA',
  case_study_cta: 'CTA desde Caso de Estudio',
  plan_billing_toggle: 'Cambio modalidad plan',
  plan_select: 'Selección de plan',
  cta_click: 'Clic en CTA diagnóstico',
  blog_article_open: 'Lectura de artículo',
  blog_post_share: 'Artículo compartido',
  blog_post_bookmark: 'Artículo guardado',
  newsletter_subscribe: 'Suscripción a newsletter',
}

export function buildEmptyTrend(): AnalyticsSummary['dailyTrend'] {
  const emptyTrend: AnalyticsSummary['dailyTrend'] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const iso = d.toISOString().slice(0, 10)
    emptyTrend.push({
      date: iso,
      label: d.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' }),
      views: 0,
      interactions: 0,
      leads: 0,
    })
  }
  return emptyTrend
}

export function buildEmptySummary(days: number): AnalyticsSummary {
  return {
    days,
    totalPageViews: 0,
    uniqueSessions: 0,
    totalInteractions: 0,
    leadsSubmitted: 0,
    whatsappClicks: 0,
    demoInteractions: 0,
    serviceClicks: 0,
    conversionRate: 0,
    topEvents: [],
    topTargets: [],
    dailyTrend: buildEmptyTrend(),
  }
}

export function formatIsoDayLabel(isoDate: string, fallback?: string): string {
  if (!isoDate) return fallback || ''
  const parsed = new Date(`${isoDate}T12:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return fallback || isoDate
  return parsed.toLocaleDateString('es-AR', { day: '2-digit', month: 'short', timeZone: 'UTC' })
}

export function normalizeAnalyticsSummary(raw: Record<string, unknown>, days: number): AnalyticsSummary {
  const topEventsRaw = Array.isArray(raw.topEvents) ? raw.topEvents : []
  const topTargetsRaw = Array.isArray(raw.topTargets) ? raw.topTargets : []
  const dailyTrendRaw = Array.isArray(raw.dailyTrend) ? raw.dailyTrend : []

  return {
    days: Number(raw.days) || days,
    totalPageViews: Number(raw.totalPageViews) || 0,
    uniqueSessions: Number(raw.uniqueSessions) || 0,
    totalInteractions: Number(raw.totalInteractions) || 0,
    leadsSubmitted: Number(raw.leadsSubmitted) || 0,
    whatsappClicks: Number(raw.whatsappClicks) || 0,
    demoInteractions: Number(raw.demoInteractions) || 0,
    serviceClicks: Number(raw.serviceClicks) || 0,
    conversionRate: Number(raw.conversionRate) || 0,
    topEvents: topEventsRaw.map((item) => {
      const ev = item as { eventType?: string; label?: string; count?: number | string }
      const eventType = String(ev.eventType || 'unknown')
      return {
        eventType,
        label: EVENT_LABELS[eventType] || ev.label || eventType,
        count: Number(ev.count) || 0,
      }
    }),
    topTargets: topTargetsRaw.map((item) => {
      const target = item as { label?: string; count?: number | string }
      return {
        label: String(target.label || ''),
        count: Number(target.count) || 0,
      }
    }),
    dailyTrend:
      dailyTrendRaw.length > 0
        ? dailyTrendRaw.map((item) => {
            const d = item as {
              date?: string
              label?: string
              views?: number | string
              interactions?: number | string
              leads?: number | string
            }
            const iso = String(d.date || '')
            return {
              date: iso,
              label: formatIsoDayLabel(iso, d.label),
              views: Number(d.views) || 0,
              interactions: Number(d.interactions) || 0,
              leads: Number(d.leads) || 0,
            }
          })
        : buildEmptyTrend(),
  }
}

export const analyticsService = {
  trackPageView(page: string, metadata?: Record<string, unknown>): Promise<void> {
    return publicAnalytics.trackPageView(page, metadata)
  },

  trackEvent(eventType: string, page: string, metadata?: Record<string, unknown>): Promise<void> {
    return publicAnalytics.trackEvent(eventType, page, metadata)
  },

  async getSummary(days = 30): Promise<AnalyticsSummary> {
    const empty = buildEmptySummary(days)

    try {
      // 1. Vía rápida server-side: agregación completa en PostgreSQL
      const { data: rpcData, error: rpcError } = await db.rpc('get_analytics_summary', {
        p_days: days,
      })

      if (!rpcError && rpcData && typeof rpcData === 'object') {
        return normalizeAnalyticsSummary(rpcData as Record<string, unknown>, days)
      }
    } catch (rpcErr) {
      console.warn('Analytics RPC unavailable, falling back to direct query:', rpcErr)
    }

    try {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
      const token = await getSessionAccessTokenAsync()

      let rows: SiteAnalyticsRecord[] = []
      const { data, error } = await db
        .from<SiteAnalyticsRecord>('site_analytics')
        .select('id,page,event_type,session_id,metadata,created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(1500)

      if (!error && Array.isArray(data)) {
        rows = data as SiteAnalyticsRecord[]
      } else if (token && isSupabaseConfigured) {
        const res = await fetch(
          `${SUPABASE_URL}/rest/v1/site_analytics?select=id,page,event_type,session_id,metadata,created_at&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc&limit=1500`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              apikey: SUPABASE_ANON_KEY,
              'Content-Type': 'application/json',
            },
          }
        )
        if (res.ok) {
          const raw = await res.json()
          if (Array.isArray(raw)) rows = raw as SiteAnalyticsRecord[]
        }
      }

      if (rows.length === 0) return empty

      const sessionSet = new Set<string>()
      const eventCounts = new Map<string, number>()
      const targetCounts = new Map<string, number>()
      const trendMap = new Map(empty.dailyTrend.map((d) => [d.date, { ...d }]))

      let totalPageViews = 0
      let totalInteractions = 0
      let leadsSubmitted = 0
      let whatsappClicks = 0
      let demoInteractions = 0
      let serviceClicks = 0

      for (const row of rows) {
        if (row.session_id) sessionSet.add(row.session_id)

        const ev = row.event_type || 'unknown'
        eventCounts.set(ev, (eventCounts.get(ev) || 0) + 1)

        const dayKey = (row.created_at || '').slice(0, 10)
        const trendDay = trendMap.get(dayKey)

        if (ev === 'page_view') {
          totalPageViews += 1
          if (trendDay) trendDay.views += 1
        } else {
          totalInteractions += 1
          if (trendDay) trendDay.interactions += 1
        }

        if (ev === 'contact_submit') {
          leadsSubmitted += 1
          if (trendDay) trendDay.leads += 1
        } else if (ev === 'whatsapp_click') {
          whatsappClicks += 1
        } else if (
          ev === 'demo_tab_view' ||
          ev === 'demo_sample_select' ||
          ev === 'demo_live_prompt' ||
          ev === 'demo_pipeline_run' ||
          ev === 'demo_cta_click'
        ) {
          demoInteractions += 1
        } else if (
          ev === 'service_card_click' ||
          ev === 'hero_implement_click' ||
          ev === 'plan_select'
        ) {
          serviceClicks += 1
        }

        const meta = (row.metadata || {}) as Record<string, unknown>
        const targetLabel =
          (typeof meta.label === 'string' && meta.label) ||
          (typeof meta.plan === 'string' && `Plan ${meta.plan}`) ||
          (typeof meta.service === 'string' && `Servicio: ${meta.service}`) ||
          (typeof meta.tab === 'string' && `Demo: ${meta.tab}`) ||
          (typeof meta.source === 'string' && `Origen: ${meta.source}`) ||
          null

        if (targetLabel && ev !== 'page_view') {
          targetCounts.set(targetLabel, (targetCounts.get(targetLabel) || 0) + 1)
        }
      }

      const uniqueSessions = sessionSet.size || (totalPageViews > 0 ? totalPageViews : 0)
      const conversionRate =
        uniqueSessions > 0 ? Number(((leadsSubmitted / uniqueSessions) * 100).toFixed(1)) : 0

      const topEvents = Array.from(eventCounts.entries())
        .filter(([ev]) => ev !== 'page_view')
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([eventType, count]) => ({
          eventType,
          label: EVENT_LABELS[eventType] || eventType,
          count,
        }))

      const topTargets = Array.from(targetCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([label, count]) => ({ label, count }))

      return {
        days,
        totalPageViews,
        uniqueSessions,
        totalInteractions,
        leadsSubmitted,
        whatsappClicks,
        demoInteractions,
        serviceClicks,
        conversionRate,
        topEvents,
        topTargets,
        dailyTrend: Array.from(trendMap.values()),
      }
    } catch (err) {
      console.warn('Error loading analytics summary:', err)
      return empty
    }
  },
}
