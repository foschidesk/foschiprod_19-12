import db from './supabaseClient'

export type FeedbackType = 'comentario' | 'aprobacion' | 'solicitud_cambio' | 'pregunta'
export type AuthorType = 'client' | 'team'
export type FeedbackStatus = 'pendiente' | 'revisado' | 'resuelto'

export interface ProjectFeedback {
  id: string
  project_id: string
  author_name: string
  author_email?: string | null
  author_type: AuthorType
  content: string
  feedback_type: FeedbackType
  item_reference?: string | null
  rating?: number | null
  status: FeedbackStatus
  created_at: string
  updated_at: string
}

export type CreateFeedbackInput = {
  project_id: string
  author_name: string
  author_email?: string
  author_type?: AuthorType
  content: string
  feedback_type?: FeedbackType
  item_reference?: string
  rating?: number
  status?: FeedbackStatus
}

export const feedbackService = {
  /**
   * Obtiene todos los comentarios y feedbacks registrados para un proyecto específico
   */
  async getProjectFeedback(projectId: string): Promise<ProjectFeedback[]> {
    try {
      const { data, error } = await db
        .from<ProjectFeedback>('project_feedback')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })

      if (error) {
        console.warn('[feedbackService] Error al obtener feedback:', error)
        return []
      }

      return (data as ProjectFeedback[]) || []
    } catch (err) {
      console.error('[feedbackService] Excepción en getProjectFeedback:', err)
      return []
    }
  },

  /**
   * Registra un nuevo comentario, aprobación o solicitud de cambio
   */
  async createFeedback(
    input: CreateFeedbackInput
  ): Promise<{ data: ProjectFeedback | null; error?: string }> {
    try {
      if (!input.author_name?.trim()) {
        return { data: null, error: 'El nombre es obligatorio.' }
      }
      if (!input.content?.trim()) {
        return { data: null, error: 'El contenido del comentario es obligatorio.' }
      }

      const payload = {
        project_id: input.project_id,
        author_name: input.author_name.trim(),
        author_email: input.author_email?.trim() || null,
        author_type: input.author_type || 'client',
        content: input.content.trim(),
        feedback_type: input.feedback_type || 'comentario',
        item_reference: input.item_reference?.trim() || null,
        rating: input.rating ? Math.min(5, Math.max(1, Number(input.rating))) : null,
        status: input.status || (input.author_type === 'team' ? 'resuelto' : 'pendiente'),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      const { data, error } = await db.from<ProjectFeedback>('project_feedback').insert([payload])

      if (error) {
        return { data: null, error: error.message || 'Error al guardar el comentario en la base de datos.' }
      }

      const created = Array.isArray(data) ? data[0] : data
      return { data: created as ProjectFeedback }
    } catch (err: any) {
      console.error('[feedbackService] Error al crear feedback:', err)
      return { data: null, error: err?.message || 'Error de conexión al enviar el feedback.' }
    }
  },

  /**
   * Obtiene el feedback del proyecto desde el Portal del Cliente validando el token
   */
  async getClientPortalFeedback(token: string): Promise<ProjectFeedback[]> {
    try {
      const cleanToken = (token || '').trim()
      if (!cleanToken) return []

      const { data, error } = await db.rpc('get_client_portal_feedback', {
        p_token: cleanToken,
      })

      if (error || !data) {
        return []
      }

      return Array.isArray(data) ? (data as ProjectFeedback[]) : []
    } catch (err) {
      console.error('[feedbackService] Excepción en getClientPortalFeedback:', err)
      return []
    }
  },

  /**
   * Envía nuevo feedback desde el Portal del Cliente validando el token en el servidor
   */
  async submitClientPortalFeedback(
    token: string,
    input: Omit<CreateFeedbackInput, 'project_id' | 'author_type' | 'status'>
  ): Promise<{ data: ProjectFeedback | null; error?: string }> {
    try {
      const cleanToken = (token || '').trim()
      if (!cleanToken) {
        return { data: null, error: 'Token de portal inválido.' }
      }
      if (!input.author_name?.trim()) {
        return { data: null, error: 'El nombre es obligatorio.' }
      }
      if (!input.content?.trim()) {
        return { data: null, error: 'El contenido del comentario es obligatorio.' }
      }

      const { data, error } = await db.rpc('submit_client_portal_feedback', {
        p_token: cleanToken,
        p_author_name: input.author_name.trim(),
        p_author_email: input.author_email?.trim() || null,
        p_content: input.content.trim(),
        p_feedback_type: input.feedback_type || 'comentario',
        p_item_reference: input.item_reference?.trim() || null,
        p_rating: input.rating ? Math.min(5, Math.max(1, Number(input.rating))) : null,
      })

      if (error) {
        return { data: null, error: error.message || 'Error al guardar el comentario.' }
      }

      const resPayload = (data as any)?.result ?? data
      if (resPayload?.error) {
        return { data: null, error: resPayload.error }
      }

      return { data: (resPayload?.data || null) as ProjectFeedback | null }
    } catch (err: any) {
      console.error('[feedbackService] Error en submitClientPortalFeedback:', err)
      return { data: null, error: err?.message || 'Error de conexión al enviar el feedback.' }
    }
  },

  /**
   * Actualiza el estado del feedback (pendiente, revisado, resuelto)
   */
  async updateFeedbackStatus(
    id: string,
    status: FeedbackStatus
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db
        .from<ProjectFeedback>('project_feedback')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id)

      if (error) {
        return { success: false, error: error.message || 'No fue posible actualizar el estado.' }
      }

      return { success: true }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error al actualizar estado.' }
    }
  },

  /**
   * Elimina un comentario
   */
  async deleteFeedback(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from<ProjectFeedback>('project_feedback').delete().eq('id', id)

      if (error) {
        return { success: false, error: error.message || 'No fue posible eliminar el comentario.' }
      }

      return { success: true }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error de conexión al eliminar.' }
    }
  },
}

export default feedbackService
