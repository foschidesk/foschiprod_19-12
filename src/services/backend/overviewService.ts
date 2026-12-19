import db from '../supabaseClient'
import { normalizeAnalyticsSummary } from './analyticsService'
import type { AdminDashboardOverview, AdminDashboardStats } from './types'

export async function initializeDatabase(): Promise<{ success: boolean; message: string }> {
  try {
    // Try to query blog_articles to see if table exists
    const { error } = await db.from('blog_articles').select('id').limit(1)

    if (error) {
      console.log('Database tables not found. Schema needs to be applied via Supabase SQL Editor or CLI.')
      return {
        success: false,
        message: 'Las tablas de la base de datos aún no existen. Ejecutá las migraciones SQL desde el panel de Supabase o con `supabase db push`.',
      }
    }

    return { success: true, message: 'Base de datos conectada correctamente' }
  } catch {
    return {
      success: false,
      message: 'Error de conexión con la base de datos',
    }
  }
}

export const adminOverviewService = {
  async getOverview(days = 30): Promise<AdminDashboardOverview | null> {
    try {
      const { data, error } = await db.rpc('get_admin_dashboard_overview', {
        p_days: days,
      })
      if (error || !data || typeof data !== 'object') return null

      const raw = data as {
        stats?: Partial<Record<keyof AdminDashboardStats, number | string>>
        analytics?: Record<string, unknown>
      }
      const s = raw.stats || {}

      return {
        stats: {
          totalGenerated: Number(s.totalGenerated) || 0,
          completed: Number(s.completed) || 0,
          errors: Number(s.errors) || 0,
          groqCount: Number(s.groqCount) || 0,
          geminiCount: Number(s.geminiCount) || 0,
          avgTimeMs: Number(s.avgTimeMs) || 0,
          blogArticlesCount: Number(s.blogArticlesCount) || 0,
          leadsCount: Number(s.leadsCount) || 0,
          newLeadsCount: Number(s.newLeadsCount) || 0,
          projectsCount: Number(s.projectsCount) || 0,
          newsletterCount: Number(s.newsletterCount) || 0,
        },
        analytics: normalizeAnalyticsSummary(raw.analytics || {}, days),
      }
    } catch (err) {
      console.warn('Admin overview RPC unavailable:', err)
      return null
    }
  },
}
