import type {
  Project,
  ProjectCategory,
  ProjectPriority,
  ProjectStatus,
} from '../../../services/projectService'

export type ProjectDetailTab = 'overview' | 'files' | 'time' | 'feedback'
export type ProjectReportTone = 'ejecutivo' | 'sprint' | 'cliente'
export type ProjectReportProvider = 'groq' | 'gemini'
export type ProjectViewMode = 'kanban' | 'grid' | 'table'

export const CATEGORIES: ProjectCategory[] = [
  'Desarrollo Web',
  'Inteligencia Artificial',
  'Cloud & DevOps',
  'E-commerce',
  'Mobile App',
  'Consultoría',
]

export const KANBAN_COLUMNS: {
  id: ProjectStatus
  title: string
  color: string
  border: string
  bg: string
}[] = [
  {
    id: 'planificacion',
    title: 'Planificación',
    color: 'text-amber-500',
    border: 'border-amber-500/30',
    bg: 'bg-amber-500/5',
  },
  {
    id: 'en_progreso',
    title: 'En Progreso',
    color: 'text-cyan-500',
    border: 'border-cyan-500/30',
    bg: 'bg-cyan-500/5',
  },
  {
    id: 'revision',
    title: 'En Revisión',
    color: 'text-purple-500',
    border: 'border-purple-500/30',
    bg: 'bg-purple-500/5',
  },
  {
    id: 'completado',
    title: 'Completado',
    color: 'text-emerald-500',
    border: 'border-emerald-500/30',
    bg: 'bg-emerald-500/5',
  },
]

export const STATUS_LABELS: Record<
  ProjectStatus,
  { label: string; color: string; bgDark: string; bgLight: string }
> = {
  planificacion: {
    label: 'Planificación',
    color: 'text-amber-500',
    bgDark: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
    bgLight: 'bg-amber-50 border-amber-200 text-amber-700',
  },
  en_progreso: {
    label: 'En Progreso',
    color: 'text-cyan-500',
    bgDark: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
    bgLight: 'bg-cyan-50 border-cyan-200 text-cyan-700',
  },
  revision: {
    label: 'En Revisión',
    color: 'text-purple-500',
    bgDark: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
    bgLight: 'bg-purple-50 border-purple-200 text-purple-700',
  },
  completado: {
    label: 'Completado',
    color: 'text-emerald-500',
    bgDark: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    bgLight: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  },
  pausado: {
    label: 'Pausado',
    color: 'text-gray-400',
    bgDark: 'bg-gray-500/10 border-gray-500/20 text-gray-400',
    bgLight: 'bg-gray-100 border-gray-200 text-gray-700',
  },
}

export const PRIORITY_LABELS: Record<
  ProjectPriority,
  { label: string; badgeClass: string }
> = {
  baja: {
    label: 'Baja',
    badgeClass: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
  },
  media: {
    label: 'Media',
    badgeClass: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  },
  alta: {
    label: 'Alta',
    badgeClass: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  },
  critica: {
    label: 'Crítica',
    badgeClass: 'bg-red-500/10 text-red-400 border-red-500/20 font-bold',
  },
}

/**
 * Returns the public client portal URL using strictly the cryptographic client token.
 * Never falls back to the internal project UUID.
 */
export function getPortalUrl(
  project: Pick<Project, 'client_token'>,
  origin?: string
): string {
  const token = project.client_token?.trim()
  if (!token) return ''
  const resolvedOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '')
  if (!resolvedOrigin) return `/portal/${token}`
  return `${resolvedOrigin.replace(/\/+$/, '')}/portal/${token}`
}

/**
 * Extracts the WhatsApp-friendly short summary block from a generated sprint report.
 */
export function extractWhatsAppText(fullReport: string): string {
  const parts = fullReport.split(/### 💬|💬 Mensaje Listo/i)
  if (parts.length > 1) {
    return parts[1].replace(/^[*\s]+|[*\s]+$/g, '').trim()
  }
  return fullReport.length > 500
    ? `${fullReport.substring(0, 500)}...`
    : fullReport
}

export function buildAiReportPrompt(
  project: Project,
  reportTone: ProjectReportTone,
  reportPeriod: string
): string {
  const toneDescription =
    reportTone === 'ejecutivo'
      ? 'Ejecutivo, formal y de alto nivel'
      : reportTone === 'sprint'
      ? 'Ágil, métrico y orientado a entregas técnicas'
      : 'Cercano, cordial y transparente para el cliente'

  const internalNotesLine =
    reportTone !== 'cliente'
      ? `\n- Notas Internas: ${project.notes || 'Ninguna'}`
      : ''

  return `Actúa como el Director de Proyectos e Ingeniería de FoschiDesk_.
Genera un Reporte Ejecutivo y Sprint Update oficial en español para nuestro cliente:
- Proyecto: "${project.title}"
- Cliente: "${project.client_name}"
- Categoría: ${project.category}
- Estado Actual: ${STATUS_LABELS[project.status]?.label || project.status}
- Prioridad: ${project.priority}
- Progreso Real: ${project.progress}%
- Presupuesto Contratado: $${Number(project.budget || 0).toLocaleString()} USD
- Presupuesto Ejecutado: $${Number(project.spent || 0).toLocaleString()} USD
- Fecha Inicio: ${project.start_date || 'N/A'} | Fecha Entrega: ${project.deadline || 'N/A'}
- Entregables e Hitos: ${project.deliverables?.join(', ') || 'Hitos del sprint'}
- Tecnologías: ${project.technologies?.join(', ') || 'Stack tecnológico'}${internalNotesLine}

Parámetros del informe:
- Tono: ${toneDescription}
- Periodo: ${reportPeriod}

Estructura obligatoria del reporte:
1. 📋 Resumen Ejecutivo de Estado
2. 🚀 Entregables y Logros Alcanzados en el Periodo
3. 📊 Balance de Presupuesto y Cronograma
4. 🎯 Próximos Pasos Prioritarios para el Siguiente Sprint
5. 💬 Mensaje de Resumen Directo (Un texto corto y amigable listo para pegar directamente en WhatsApp o correo electrónico para el cliente).

Genera el reporte profesional con formato markdown limpio y emojis estructurados:`
}

export function buildFallbackSprintReport(
  project: Project,
  reportPeriod: string
): string {
  const deliverablesBlock =
    project.deliverables && project.deliverables.length > 0
      ? project.deliverables
          .map((d) => `- ✅ **${d}**: implementado y validado en entorno de pruebas.`)
          .join('\n')
      : '- Módulos base y arquitectura configurada.'

  const deadlineText = project.deadline
    ? new Date(project.deadline).toLocaleDateString('es-ES')
    : 'En cronograma'

  return `# 🚀 Sprint Update: ${project.title}
**Cliente:** ${project.client_name}  
**Periodo:** ${reportPeriod} | **Estado:** ${STATUS_LABELS[project.status]?.label || project.status} (${project.progress}% completado)

---

### 📋 1. Resumen Ejecutivo
Nos complace compartir el avance del proyecto **${project.title}**. Durante este periodo, el equipo de FoschiDesk_ ha mantenido un ritmo de ejecución constante, alcanzando un progreso global del **${project.progress}%**.

### 🚀 2. Entregables y Logros Alcanzados
${deliverablesBlock}
- Stack validado: ${project.technologies?.join(', ') || 'Tecnologías core'}.

### 📊 3. Balance de Presupuesto y Cronograma
- **Presupuesto Total:** $${Number(project.budget || 0).toLocaleString()} USD
- **Gasto Ejecutado:** $${Number(project.spent || 0).toLocaleString()} USD (Margen saludable)
- **Fecha Estimada de Entrega:** ${deadlineText}

### 🎯 4. Próximos Pasos (Siguiente Sprint)
- Integración continua y pruebas de carga finales.
- Sesión de demostración guiada con el equipo de ${project.client_name}.
- Verificación de seguridad y optimizaciones de despliegue.

---

### 💬 Mensaje Listo para WhatsApp / Email
*Hola ${project.client_name}! Te compartimos el resumen semanal de "${project.title}". Ya alcanzamos el ${project.progress}% de avance con los hitos principales validados. Puedes revisar el portal en tiempo real o coordinar cualquier ajuste. Saludos del equipo de FoschiDesk_!*`
}

export function sanitizeMailtoRecipient(email: string): string {
  return email.trim().replace(/[\r\n?&]/g, '')
}
