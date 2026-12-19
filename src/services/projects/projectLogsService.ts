import db from '../supabaseClient'
import type { CreateProjectLogInput, Project, ProjectLog } from './types'

export const projectLogsService = {
  /**
   * Obtiene todos los logs de horas vinculados a un proyecto
   */
  async getProjectLogs(projectId: string): Promise<ProjectLog[]> {
    try {
      const { data, error } = await db
        .from<ProjectLog>('project_logs')
        .select('*')
        .eq('project_id', projectId)
        .order('log_date', { ascending: false })

      if (error) {
        console.warn('[projectService] Error al obtener registros de horas:', error)
        return []
      }

      return (data as ProjectLog[]) || []
    } catch (err) {
      console.error('[projectService] Excepción en getProjectLogs:', err)
      return []
    }
  },

  /**
   * Registra un nuevo bloque de horas trabajadas para el proyecto
   */
  async createProjectLog(
    input: CreateProjectLogInput
  ): Promise<{ data: ProjectLog | null; error?: string }> {
    try {
      const hours = Math.max(0.1, Number(input.hours_spent) || 1)
      const rate = Math.max(0, Number(input.hourly_rate) || 35)

      const payload = {
        project_id: input.project_id,
        developer_name: input.developer_name.trim(),
        developer_email: input.developer_email?.trim() || null,
        task_title: input.task_title.trim(),
        task_category: input.task_category || 'desarrollo',
        hours_spent: hours,
        hourly_rate: rate,
        log_date: input.log_date || new Date().toISOString().split('T')[0],
        description: input.description?.trim() || null,
        status: input.status || 'completado',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      const { data, error } = await db.from<ProjectLog>('project_logs').insert([payload])

      if (error) {
        return { data: null, error: error.message || 'Error al registrar las horas trabajadas.' }
      }

      const created = Array.isArray(data) ? data[0] : data

      // Opcional: auto-sincronizar el gasto acumulado del proyecto en background
      projectLogsService.syncProjectSpentFromLogs(input.project_id).catch(() => {})

      return { data: created as ProjectLog }
    } catch (err: any) {
      console.error('[projectService] Error al crear log de horas:', err)
      return { data: null, error: err?.message || 'Error al guardar el registro de tiempo.' }
    }
  },

  /**
   * Actualiza un registro existente de horas
   */
  async updateProjectLog(
    id: string,
    projectId: string,
    updates: Partial<CreateProjectLogInput>
  ): Promise<{ data: ProjectLog | null; error?: string }> {
    try {
      const payload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      }
      if (updates.developer_name !== undefined) payload.developer_name = updates.developer_name.trim()
      if (updates.developer_email !== undefined) payload.developer_email = updates.developer_email?.trim() || null
      if (updates.task_title !== undefined) payload.task_title = updates.task_title.trim()
      if (updates.task_category !== undefined) payload.task_category = updates.task_category
      if (updates.log_date !== undefined) payload.log_date = updates.log_date
      if (updates.description !== undefined) payload.description = updates.description?.trim() || null
      if (updates.status !== undefined) payload.status = updates.status

      if (updates.hours_spent !== undefined) {
        payload.hours_spent = Math.max(0.1, Number(updates.hours_spent))
      }
      if (updates.hourly_rate !== undefined) {
        payload.hourly_rate = Math.max(0, Number(updates.hourly_rate))
      }

      const { data, error } = await db
        .from<ProjectLog>('project_logs')
        .update(payload)
        .eq('id', id)
        .select()

      if (error) {
        return { data: null, error: error.message || 'Error al actualizar el registro de horas.' }
      }

      const updated = Array.isArray(data) ? data[0] : data
      projectLogsService.syncProjectSpentFromLogs(projectId).catch(() => {})

      return { data: updated as ProjectLog }
    } catch (err: any) {
      return { data: null, error: err?.message || 'Error de conexión al actualizar horas.' }
    }
  },

  /**
   * Elimina un registro de horas
   */
  async deleteProjectLog(id: string, projectId?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from<ProjectLog>('project_logs').delete().eq('id', id)

      if (error) {
        return { success: false, error: error.message || 'No fue posible eliminar el registro.' }
      }

      if (projectId) {
        projectLogsService.syncProjectSpentFromLogs(projectId).catch(() => {})
      }

      return { success: true }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error al eliminar registro de horas.' }
    }
  },

  /**
   * Recalcula el gasto ejecutado en base a la sumatoria de costos en project_logs
   * y actualiza el campo `spent` del proyecto
   */
  async syncProjectSpentFromLogs(projectId: string): Promise<number> {
    try {
      const logs = await projectLogsService.getProjectLogs(projectId)
      const calculatedSpent = logs.reduce((acc, log) => {
        const itemCost = Number(log.total_cost) || Number(log.hours_spent) * Number(log.hourly_rate) || 0
        return acc + itemCost
      }, 0)

      const roundedSpent = Math.max(0, Math.round(calculatedSpent))
      await db
        .from<Project>('projects')
        .update({ spent: roundedSpent, updated_at: new Date().toISOString() })
        .eq('id', projectId)

      return calculatedSpent
    } catch {
      return 0
    }
  },
}
