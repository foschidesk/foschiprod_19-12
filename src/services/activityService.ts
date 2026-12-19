import db from './supabaseClient'
import { Project, ProjectFile, ProjectLog } from './projectService'
import { ProjectFeedback } from './feedbackService'

export type ActivityType = 'project' | 'file' | 'time_log' | 'feedback'

export interface ActivityItem {
  id: string
  type: ActivityType
  title: string
  subtitle: string
  description?: string | null
  timestamp: string
  projectId: string
  projectTitle: string
  clientName?: string
  authorName: string
  authorEmail?: string | null
  badge: {
    label: string
    color: string
    border: string
    bg: string
  }
  metadata: {
    status?: string
    progress?: number
    budget?: number
    spent?: number
    category?: string
    fileName?: string
    fileUrl?: string
    fileSize?: number
    fileType?: string | null
    fileCategory?: string
    hoursSpent?: number
    hourlyRate?: number
    totalCost?: number
    taskCategory?: string
    feedbackType?: string
    rating?: number | null
  }
}

export interface ActivitySummaryMetrics {
  totalEvents: number
  recentProjectsCount: number
  recentFilesCount: number
  recentLogsCount: number
  recentFeedbackCount: number
  recentHoursTotal: number
  recentCostTotal: number
  lastUpdated: Date
}

export const activityService = {
  /**
   * Obtiene y combina en un stream unificado las actividades recientes de proyectos,
   * archivos subidos a Storage, registros de horas trabajadas y feedback de clientes.
   */
  async getActivityStream(limit: number = 25): Promise<{
    items: ActivityItem[]
    metrics: ActivitySummaryMetrics
  }> {
    try {
      // Realizamos consultas paralelas a las 4 tablas de PostgreSQL
      const [projectsRes, filesRes, logsRes, feedbackRes] = await Promise.all([
        db.from<Project>('projects').select('*').order('updated_at', { ascending: false }).limit(15),
        db.from<ProjectFile>('project_files').select('*').order('created_at', { ascending: false }).limit(20),
        db.from<ProjectLog>('project_logs').select('*').order('created_at', { ascending: false }).limit(25),
        db.from<ProjectFeedback>('project_feedback').select('*').order('created_at', { ascending: false }).limit(20),
      ])

      const projects = (projectsRes.data as Project[]) || []
      const files = (filesRes.data as ProjectFile[]) || []
      const logs = (logsRes.data as ProjectLog[]) || []
      const feedbacks = (feedbackRes.data as ProjectFeedback[]) || []

      // Mapa rápido de proyectos para resolver nombres de proyecto
      const projectMap = new Map<string, Project>()
      projects.forEach((p) => projectMap.set(p.id, p))

      const stream: ActivityItem[] = []

      // 1. Mapear actualizaciones de Proyectos
      projects.forEach((p) => {
        const isCompleted = p.status === 'completado'
        const isRevision = p.status === 'revision'
        const isNew = p.created_at && Math.abs(new Date(p.updated_at || p.created_at).getTime() - new Date(p.created_at).getTime()) < 60000

        let badgeLabel = 'En Progreso'
        let badgeColor = 'text-cyan-400'
        let badgeBorder = 'border-cyan-500/30'
        let badgeBg = 'bg-cyan-500/10'

        if (isCompleted) {
          badgeLabel = 'Completado'
          badgeColor = 'text-emerald-400'
          badgeBorder = 'border-emerald-500/30'
          badgeBg = 'bg-emerald-500/10'
        } else if (isRevision) {
          badgeLabel = 'En Revisión'
          badgeColor = 'text-purple-400'
          badgeBorder = 'border-purple-500/30'
          badgeBg = 'bg-purple-500/10'
        } else if (p.status === 'planificacion') {
          badgeLabel = 'Planificación'
          badgeColor = 'text-amber-400'
          badgeBorder = 'border-amber-500/30'
          badgeBg = 'bg-amber-500/10'
        }

        stream.push({
          id: `proj-${p.id}-${p.updated_at || p.created_at}`,
          type: 'project',
          title: isNew ? `Nuevo proyecto: "${p.title}"` : `Actualización: "${p.title}"`,
          subtitle: `Cliente: ${p.client_name} • Progreso: ${p.progress}%`,
          description: p.description || `Proyecto clasificado en ${p.category} con presupuesto de $${Number(p.budget || 0).toLocaleString()} USD.`,
          timestamp: p.updated_at || p.created_at,
          projectId: p.id,
          projectTitle: p.title,
          clientName: p.client_name,
          authorName: 'FoschiDesk_ PM',
          badge: {
            label: isNew ? 'Nuevo Proyecto' : badgeLabel,
            color: badgeColor,
            border: badgeBorder,
            bg: badgeBg,
          },
          metadata: {
            status: p.status,
            progress: p.progress,
            budget: p.budget,
            spent: p.spent,
            category: p.category,
          },
        })
      })

      // 2. Mapear Archivos y Mockups subidos a Storage
      files.forEach((f) => {
        const parentProj = projectMap.get(f.project_id)
        const projName = parentProj ? parentProj.title : 'Proyecto FoschiDesk_'

        const catMap: Record<string, { label: string; color: string; border: string; bg: string }> = {
          mockup: { label: 'Mockup UI', color: 'text-purple-400', border: 'border-purple-500/30', bg: 'bg-purple-500/10' },
          manual: { label: 'Manual PDF', color: 'text-amber-400', border: 'border-amber-500/30', bg: 'bg-amber-500/10' },
          entregable: { label: 'Entregable', color: 'text-emerald-400', border: 'border-emerald-500/30', bg: 'bg-emerald-500/10' },
          captura: { label: 'Captura', color: 'text-cyan-400', border: 'border-cyan-500/30', bg: 'bg-cyan-500/10' },
          documento: { label: 'Documento', color: 'text-blue-400', border: 'border-blue-500/30', bg: 'bg-blue-500/10' },
        }

        const badgeInfo = catMap[f.category || 'otro'] || {
          label: 'Archivo',
          color: 'text-gray-400',
          border: 'border-gray-500/30',
          bg: 'bg-gray-500/10',
        }

        const sizeKb = f.file_size ? `${(f.file_size / 1024).toFixed(1)} KB` : 'Almacenado'

        stream.push({
          id: `file-${f.id}`,
          type: 'file',
          title: `Archivo adjuntado: "${f.name}"`,
          subtitle: `En: ${projName} • Tamaño: ${sizeKb}`,
          description: f.description || `Subido a Supabase Storage por ${f.uploaded_by || 'Equipo'}`,
          timestamp: f.created_at,
          projectId: f.project_id,
          projectTitle: projName,
          clientName: parentProj?.client_name,
          authorName: f.uploaded_by || 'FoschiDesk_ Team',
          badge: badgeInfo,
          metadata: {
            fileName: f.name,
            fileUrl: f.file_url,
            fileSize: f.file_size,
            fileType: f.file_type,
            fileCategory: f.category,
          },
        })
      })

      // 3. Mapear Registros de Horas (Time Tracking)
      logs.forEach((l) => {
        const parentProj = projectMap.get(l.project_id)
        const projName = parentProj ? parentProj.title : 'Proyecto FoschiDesk_'
        const cost = Number(l.total_cost) || (Number(l.hours_spent) * Number(l.hourly_rate))

        stream.push({
          id: `log-${l.id}`,
          type: 'time_log',
          title: `${l.developer_name} registró ${l.hours_spent}h`,
          subtitle: `En: ${projName} • Costo: $${cost.toFixed(2)} USD`,
          description: l.task_title + (l.description ? ` — ${l.description}` : ''),
          timestamp: l.created_at || (l.log_date ? `${l.log_date}T12:00:00Z` : new Date().toISOString()),
          projectId: l.project_id,
          projectTitle: projName,
          clientName: parentProj?.client_name,
          authorName: l.developer_name,
          authorEmail: l.developer_email,
          badge: {
            label: `${l.hours_spent}h (${l.task_category || 'tarea'})`,
            color: 'text-cyan-400',
            border: 'border-cyan-500/30',
            bg: 'bg-cyan-500/10',
          },
          metadata: {
            hoursSpent: l.hours_spent,
            hourlyRate: l.hourly_rate,
            totalCost: cost,
            taskCategory: l.task_category,
          },
        })
      })

      // 4. Mapear Feedback del Cliente y Revisiones
      feedbacks.forEach((fb) => {
        const parentProj = projectMap.get(fb.project_id)
        const projName = parentProj ? parentProj.title : 'Proyecto FoschiDesk_'

        let badgeLabel = 'Comentario'
        let badgeColor = 'text-indigo-400'
        let badgeBorder = 'border-indigo-500/30'
        let badgeBg = 'bg-indigo-500/10'

        if (fb.feedback_type === 'aprobacion') {
          badgeLabel = 'Hito Aprobado'
          badgeColor = 'text-emerald-400'
          badgeBorder = 'border-emerald-500/30'
          badgeBg = 'bg-emerald-500/10'
        } else if (fb.feedback_type === 'solicitud_cambio') {
          badgeLabel = 'Solicitud Cambio'
          badgeColor = 'text-amber-400'
          badgeBorder = 'border-amber-500/30'
          badgeBg = 'bg-amber-500/10'
        } else if (fb.feedback_type === 'pregunta') {
          badgeLabel = 'Consulta'
          badgeColor = 'text-cyan-400'
          badgeBorder = 'border-cyan-500/30'
          badgeBg = 'bg-cyan-500/10'
        }

        const isTeam = fb.author_type === 'team'
        const titleText =
          fb.feedback_type === 'aprobacion'
            ? `${fb.author_name} aprobó entrega en "${projName}"`
            : fb.feedback_type === 'solicitud_cambio'
            ? `${fb.author_name} solicitó un ajuste en "${projName}"`
            : isTeam
            ? `Respuesta del equipo en "${projName}"`
            : `Feedback de ${fb.author_name} en "${projName}"`

        stream.push({
          id: `fb-${fb.id}`,
          type: 'feedback',
          title: titleText,
          subtitle: `${isTeam ? 'Equipo FoschiDesk_' : 'Cliente'} • Ref: ${fb.item_reference || 'General'}`,
          description: fb.content,
          timestamp: fb.created_at,
          projectId: fb.project_id,
          projectTitle: projName,
          clientName: parentProj?.client_name,
          authorName: fb.author_name,
          authorEmail: fb.author_email,
          badge: {
            label: fb.rating ? `${badgeLabel} (${fb.rating}★)` : badgeLabel,
            color: badgeColor,
            border: badgeBorder,
            bg: badgeBg,
          },
          metadata: {
            feedbackType: fb.feedback_type,
            rating: fb.rating,
            status: fb.status,
          },
        })
      })

      // Ordenar por timestamp descendente
      stream.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

      // Limitar cantidad
      const finalItems = stream.slice(0, limit)

      // Métricas de resumen
      const recentHoursTotal = logs.reduce((acc, l) => acc + (Number(l.hours_spent) || 0), 0)
      const recentCostTotal = logs.reduce((acc, l) => {
        const cost = Number(l.total_cost) || (Number(l.hours_spent) * Number(l.hourly_rate)) || 0
        return acc + cost
      }, 0)

      const metrics: ActivitySummaryMetrics = {
        totalEvents: stream.length,
        recentProjectsCount: projects.length,
        recentFilesCount: files.length,
        recentLogsCount: logs.length,
        recentFeedbackCount: feedbacks.length,
        recentHoursTotal,
        recentCostTotal,
        lastUpdated: new Date(),
      }

      return {
        items: finalItems,
        metrics,
      }
    } catch (err) {
      console.error('[activityService] Error al obtener el stream de actividad:', err)
      return {
        items: [],
        metrics: {
          totalEvents: 0,
          recentProjectsCount: 0,
          recentFilesCount: 0,
          recentLogsCount: 0,
          recentFeedbackCount: 0,
          recentHoursTotal: 0,
          recentCostTotal: 0,
          lastUpdated: new Date(),
        },
      }
    }
  },
}

export default activityService
