import db from '../supabaseClient'
import { sanitizeHttpUrl } from '../../utils/safeUrl'
import { buildLeadProjectDraft, type LeadForProjectConversion } from '../../utils/leadToProject'
import { APP_EVENTS, dispatchAppEvent } from '../../utils/appEvents'
import type { CreateProjectInput, Project, ProjectPriority, ProjectStatus } from './types'

export const projectCoreService = {
  /**
   * Obtiene todos los proyectos almacenados en PostgreSQL ordenados por fecha de creación
   */
  async getProjects(filters?: { status?: string; category?: string }): Promise<Project[]> {
    try {
      let query = db.from<Project>('projects').select('*')

      if (filters?.status && filters.status !== 'all') {
        query = (query as any).eq('status', filters.status)
      }

      if (filters?.category && filters.category !== 'all') {
        query = (query as any).eq('category', filters.category)
      }

      const { data, error } = await (query as any).order('created_at', { ascending: false })

      if (error) {
        console.warn('[projectService] Error al obtener proyectos:', error)
        return []
      }

      return (data as Project[]) || []
    } catch (err) {
      console.error('[projectService] Excepción en getProjects:', err)
      return []
    }
  },

  /**
   * Obtiene un proyecto por su ID
   */
  async getProjectById(id: string): Promise<Project | null> {
    try {
      const { data, error } = await db
        .from<Project>('projects')
        .select('*')
        .eq('id', id)
        .limit(1)

      if (error || !data || (data as Project[]).length === 0) {
        return null
      }

      return (data as Project[])[0]
    } catch (err) {
      console.error('[projectService] Error en getProjectById:', err)
      return null
    }
  },

  /**
   * Crea un nuevo proyecto en PostgreSQL
   */
  async createProject(input: CreateProjectInput): Promise<{ data: Project | null; error?: string }> {
    try {
      const slug =
        input.slug ||
        input.title
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') + `-${Date.now().toString(36)}`

      const rawRepoUrl = input.repository_url?.trim() || ''
      const safeRepoUrl = rawRepoUrl ? sanitizeHttpUrl(rawRepoUrl) : null
      if (rawRepoUrl && !safeRepoUrl) {
        return { data: null, error: 'URL de repositorio inválida. Solo se permiten enlaces http:// o https://.' }
      }

      const rawLiveUrl = input.live_url?.trim() || ''
      const safeLiveUrl = rawLiveUrl ? sanitizeHttpUrl(rawLiveUrl) : null
      if (rawLiveUrl && !safeLiveUrl) {
        return { data: null, error: 'URL de producción/demo inválida. Solo se permiten enlaces http:// o https://.' }
      }

      const payload = {
        title: input.title.trim(),
        slug,
        client_name: input.client_name.trim(),
        client_email: input.client_email?.trim() || null,
        category: input.category || 'Desarrollo Web',
        status: input.status || 'planificacion',
        priority: input.priority || 'media',
        budget: Number(input.budget) || 0,
        spent: Number(input.spent) || 0,
        progress: Math.min(100, Math.max(0, Number(input.progress) || 0)),
        start_date: input.start_date || null,
        deadline: input.deadline || null,
        description: input.description?.trim() || null,
        deliverables: input.deliverables || [],
        technologies: input.technologies || [],
        repository_url: safeRepoUrl,
        live_url: safeLiveUrl,
        notes: input.notes?.trim() || null,
        ...(input.source_lead_id ? { source_lead_id: input.source_lead_id } : {}),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      const { data, error } = await db.from<Project>('projects').insert([payload])

      if (error) {
        return { data: null, error: error.message || 'Error al crear el proyecto en la base de datos.' }
      }

      const created = Array.isArray(data) ? data[0] : data
      dispatchAppEvent(APP_EVENTS.PROJECT_CREATED, created)
      return { data: created as Project }
    } catch (err: any) {
      console.error('[projectService] Error al crear proyecto:', err)
      return { data: null, error: err?.message || 'Error de conexión al crear el proyecto.' }
    }
  },

  /**
   * Convierte un lead en un proyecto en un clic usando el RPC atómico
   * `convert_lead_to_project` (migración 020) con fallback compatible si aún no se aplicó.
   */
  async convertLeadToProject(
    lead: LeadForProjectConversion,
    overrides?: { title?: string; category?: string; priority?: ProjectPriority }
  ): Promise<{
    data: Project | null
    alreadyExisted?: boolean
    usedFallback?: boolean
    error?: string
  }> {
    const draft = buildLeadProjectDraft(lead, overrides)

    try {
      const { data, error } = await db.rpc('convert_lead_to_project', {
        p_lead_id: lead.id,
        p_title: draft.title,
        p_category: draft.category,
        p_priority: draft.priority,
      })

      if (!error && data && typeof data === 'object') {
        const res = data as { project?: Project; already_existed?: boolean; error?: string }
        if (res.error) {
          return { data: null, error: res.error }
        }
        if (res.project?.id) {
          dispatchAppEvent(APP_EVENTS.PROJECT_CREATED, res.project)
          dispatchAppEvent(APP_EVENTS.LEAD_UPDATED, { id: lead.id, status: 'converted' })
          return { data: res.project, alreadyExisted: Boolean(res.already_existed) }
        }
      }

      const errMsg = (error?.message || '').toLowerCase()
      const missingRpc =
        error?.code === 'PGRST202' ||
        error?.code === '42883' ||
        errMsg.includes('does not exist') ||
        errMsg.includes('could not find the function')

      if (error && !missingRpc) {
        return { data: null, error: error.message || 'No se pudo convertir el lead en proyecto.' }
      }

      // Fallback compatible si la migración 020 aún no fue aplicada en Supabase
      try {
        const { data: existingRows, error: lookupErr } = await db
          .from<Project>('projects')
          .select('*')
          .eq('source_lead_id', lead.id)
          .limit(1)
        if (!lookupErr && Array.isArray(existingRows) && existingRows.length > 0 && existingRows[0]?.id) {
          await db
            .from('contact_messages')
            .update({ status: 'converted', responded: true, updated_at: new Date().toISOString() })
            .eq('id', lead.id)
          dispatchAppEvent(APP_EVENTS.LEAD_UPDATED, { id: lead.id, status: 'converted' })
          return { data: existingRows[0], alreadyExisted: true, usedFallback: true }
        }
      } catch {
        // Ignorar si la columna source_lead_id aún no existe en este entorno
      }

      const baseDraftInput: CreateProjectInput = {
        title: draft.title,
        slug: draft.slug,
        client_name: draft.client_name,
        client_email: draft.client_email || undefined,
        category: draft.category,
        status: draft.status,
        priority: draft.priority,
        description: draft.description || undefined,
        notes: draft.notes || undefined,
        source_lead_id: lead.id,
      }

      let createdRes = await projectCoreService.createProject(baseDraftInput)
      if (
        createdRes.error &&
        /source_lead_id/i.test(createdRes.error) &&
        /(column|does not exist|schema cache)/i.test(createdRes.error)
      ) {
        const { source_lead_id: _omit, ...legacyInput } = baseDraftInput
        createdRes = await projectCoreService.createProject(legacyInput)
      }

      if (createdRes.error || !createdRes.data) {
        return { data: null, error: createdRes.error || 'No se pudo crear el proyecto desde el lead.' }
      }

      await db
        .from('contact_messages')
        .update({ status: 'converted', responded: true, updated_at: new Date().toISOString() })
        .eq('id', lead.id)

      dispatchAppEvent(APP_EVENTS.LEAD_UPDATED, { id: lead.id, status: 'converted' })
      return { data: createdRes.data, alreadyExisted: false, usedFallback: true }
    } catch (err: any) {
      console.error('[projectService] Error al convertir lead a proyecto:', err)
      return { data: null, error: err?.message || 'Error de conexión al convertir el lead.' }
    }
  },

  /**
   * Actualiza un proyecto existente en PostgreSQL
   */
  async updateProject(
    id: string,
    updates: Partial<CreateProjectInput>
  ): Promise<{ data: Project | null; error?: string }> {
    try {
      const payload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      }
      if (updates.title !== undefined) payload.title = updates.title.trim()
      if (updates.client_name !== undefined) payload.client_name = updates.client_name.trim()
      if (updates.client_email !== undefined) payload.client_email = updates.client_email?.trim() || null
      if (updates.category !== undefined) payload.category = updates.category
      if (updates.status !== undefined) payload.status = updates.status
      if (updates.priority !== undefined) payload.priority = updates.priority
      if (updates.start_date !== undefined) payload.start_date = updates.start_date || null
      if (updates.deadline !== undefined) payload.deadline = updates.deadline || null
      if (updates.description !== undefined) payload.description = updates.description?.trim() || null
      if (updates.deliverables !== undefined) payload.deliverables = updates.deliverables
      if (updates.technologies !== undefined) payload.technologies = updates.technologies
      if (updates.notes !== undefined) payload.notes = updates.notes?.trim() || null

      if (updates.repository_url !== undefined) {
        const rawRepo = (updates.repository_url || '').trim()
        if (!rawRepo) {
          payload.repository_url = null
        } else {
          const safeRepo = sanitizeHttpUrl(rawRepo)
          if (!safeRepo) {
            return { data: null, error: 'URL de repositorio inválida. Solo se permiten enlaces http:// o https://.' }
          }
          payload.repository_url = safeRepo
        }
      }
      if (updates.live_url !== undefined) {
        const rawLive = (updates.live_url || '').trim()
        if (!rawLive) {
          payload.live_url = null
        } else {
          const safeLive = sanitizeHttpUrl(rawLive)
          if (!safeLive) {
            return { data: null, error: 'URL de producción/demo inválida. Solo se permiten enlaces http:// o https://.' }
          }
          payload.live_url = safeLive
        }
      }

      if (updates.progress !== undefined) {
        payload.progress = Math.min(100, Math.max(0, Number(updates.progress)))
      }
      if (updates.budget !== undefined) {
        payload.budget = Number(updates.budget)
      }
      if (updates.spent !== undefined) {
        payload.spent = Number(updates.spent)
      }

      const { data, error } = await db
        .from<Project>('projects')
        .update(payload)
        .eq('id', id)
        .select()

      if (error) {
        return { data: null, error: error.message || 'Error al actualizar el proyecto.' }
      }

      const updated = Array.isArray(data) ? data[0] : data
      return { data: updated as Project }
    } catch (err: any) {
      console.error('[projectService] Error al actualizar proyecto:', err)
      return { data: null, error: err?.message || 'Error de conexión al actualizar el proyecto.' }
    }
  },

  /**
   * Elimina un proyecto de PostgreSQL
   */
  async deleteProject(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from<Project>('projects').delete().eq('id', id)

      if (error) {
        return { success: false, error: error.message || 'No fue posible eliminar el proyecto.' }
      }

      return { success: true }
    } catch (err: any) {
      console.error('[projectService] Error al eliminar proyecto:', err)
      return { success: false, error: err?.message || 'Error de conexión al eliminar el proyecto.' }
    }
  },

  /**
   * Actualización rápida de progreso y estado
   */
  async updateProgress(id: string, progress: number, newStatus?: ProjectStatus): Promise<boolean> {
    try {
      const payload: Record<string, any> = {
        progress: Math.min(100, Math.max(0, progress)),
        updated_at: new Date().toISOString(),
      }

      if (newStatus) {
        payload.status = newStatus
      } else if (progress === 100) {
        payload.status = 'completado'
      }

      const { error } = await db.from<Project>('projects').update(payload).eq('id', id)
      return !error
    } catch {
      return false
    }
  },

  /**
   * Obtiene un proyecto de forma segura a través de su token público de cliente (Client Portal)
   * mediante RPC SECURITY DEFINER que omite costos y notas internas.
   */
  async getProjectByToken(token: string): Promise<Project | null> {
    try {
      const cleanToken = (token || '').trim()
      if (!cleanToken) return null

      const { data, error } = await db.rpc('get_client_portal_project', {
        p_token: cleanToken,
      })

      if (error || !data) {
        return null
      }

      const resolved = (data as any)?.result ?? (data as any)?.data ?? data
      if (!resolved || typeof resolved !== 'object' || !resolved.id) {
        return null
      }

      return resolved as Project
    } catch (err) {
      console.error('[projectService] Error al obtener proyecto por token:', err)
      return null
    }
  },

  /**
   * Regenera un nuevo token criptográfico de cliente con expiración a 90 días para revocar accesos previos
   */
  async regenerateClientToken(id: string): Promise<{ token: string; expiresAt: string } | null> {
    try {
      const randomBytes = new Uint8Array(24)
      crypto.getRandomValues(randomBytes)
      const newToken = Array.from(randomBytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
      const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString()

      const { error } = await db
        .from<Project>('projects')
        .update({
          client_token: newToken,
          client_token_expires_at: expiresAt,
          updated_at: new Date().toISOString(),
        } as any)
        .eq('id', id)

      if (error) return null
      return { token: newToken, expiresAt }
    } catch {
      return null
    }
  },
}
