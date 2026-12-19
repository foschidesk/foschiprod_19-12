import db from './supabaseClient'
import projectService from './projectService'
import { blogService, contactService } from './backend'
import {
  normalizeSearchText,
  type AdminGlobalSearchPayload,
} from '../utils/adminSearch'

const EMPTY_PAYLOAD: AdminGlobalSearchPayload = {
  projects: [],
  leads: [],
  articles: [],
}

export const adminSearchService = {
  async searchGlobal(rawQuery: string, limit = 5): Promise<AdminGlobalSearchPayload> {
    const cleanQuery = (rawQuery || '').trim().slice(0, 100)
    if (cleanQuery.length < 2) return EMPTY_PAYLOAD

    const safeLimit = Math.max(1, Math.min(limit, 12))

    try {
      const { data, error } = await db.rpc('search_admin_global', {
        p_query: cleanQuery,
        p_limit: safeLimit,
      })

      if (!error && data && typeof data === 'object') {
        const res = data as Partial<AdminGlobalSearchPayload>
        return {
          projects: Array.isArray(res.projects) ? res.projects : [],
          leads: Array.isArray(res.leads) ? res.leads : [],
          articles: Array.isArray(res.articles) ? res.articles : [],
        }
      }

      const errMsg = (error?.message || '').toLowerCase()
      const missingRpc =
        error?.code === 'PGRST202' ||
        error?.code === '42883' ||
        errMsg.includes('does not exist') ||
        errMsg.includes('could not find the function')

      if (error && !missingRpc) {
        return EMPTY_PAYLOAD
      }
    } catch {
      // Fall through cleanly to client-side fallback
    }

    // Fallback compatible si la migración 021 aún no fue aplicada en Supabase
    try {
      const norm = normalizeSearchText(cleanQuery)
      const [allProjects, allLeads, allArticlesRes] = await Promise.all([
        projectService.getProjects().catch(() => []),
        contactService.getMessages({ search: cleanQuery }).catch(() => []),
        blogService.getAllArticles().catch(() => ({ data: [] })),
      ])

      const projects = allProjects
        .filter((p) =>
          normalizeSearchText(`${p.title} ${p.client_name} ${p.category}`).includes(norm)
        )
        .slice(0, safeLimit)
        .map((p) => ({
          id: p.id,
          title: p.title,
          client_name: p.client_name,
          status: p.status,
          category: p.category,
        }))

      const leads = allLeads.slice(0, safeLimit).map((l) => ({
        id: l.id,
        name: l.name,
        email: l.email,
        service: l.service,
        status: l.status,
      }))

      const articles = (allArticlesRes.data || [])
        .filter((a) =>
          normalizeSearchText(`${a.title} ${a.slug || ''} ${a.category || ''}`).includes(norm)
        )
        .slice(0, safeLimit)
        .map((a) => ({
          id: a.id,
          title: a.title,
          slug: a.slug,
          category: a.category,
          is_published: a.is_published,
        }))

      return { projects, leads, articles }
    } catch {
      return EMPTY_PAYLOAD
    }
  },
}

export default adminSearchService
