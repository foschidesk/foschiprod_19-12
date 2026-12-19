import type { AdminTab } from '../context/AuthContext'

export type AdminSearchGroup = 'navigation' | 'project' | 'lead' | 'article'

export interface AdminCommandItem {
  id: string
  group: AdminSearchGroup
  title: string
  subtitle: string
  badge?: string
  keywords?: string[]
  targetTab?: AdminTab
  action?: 'open-public-blog' | 'open-public-site'
  entityId?: string
}

export interface AdminSearchProjectRow {
  id: string
  title: string
  client_name?: string | null
  status?: string | null
  category?: string | null
}

export interface AdminSearchLeadRow {
  id: string
  name: string
  email?: string | null
  service?: string | null
  status?: string | null
}

export interface AdminSearchArticleRow {
  id: string | number
  title: string
  slug?: string | null
  category?: string | null
  is_published?: boolean | null
}

export interface AdminGlobalSearchPayload {
  projects: AdminSearchProjectRow[]
  leads: AdminSearchLeadRow[]
  articles: AdminSearchArticleRow[]
}

const PROJECT_STATUS_ES: Record<string, string> = {
  planificacion: 'Planificación',
  en_progreso: 'En Progreso',
  revision: 'En Revisión',
  completado: 'Completado',
  pausado: 'Pausado',
}

const LEAD_STATUS_ES: Record<string, string> = {
  new: 'Nuevo',
  contacted: 'Contactado',
  in_progress: 'En Progreso',
  converted: 'Convertido',
  archived: 'Archivado',
}

export const ADMIN_QUICK_COMMANDS: AdminCommandItem[] = [
  {
    id: 'nav-overview',
    group: 'navigation',
    title: 'Resumen General',
    subtitle: 'KPIs, analítica de conversión y actividad reciente',
    targetTab: 'overview',
    keywords: ['inicio', 'dashboard', 'metricas', 'kpi', 'home'],
  },
  {
    id: 'nav-projects',
    group: 'navigation',
    title: 'Proyectos',
    subtitle: 'Tablero Kanban, entregas, horas y portal cliente',
    targetTab: 'projects',
    keywords: ['kanban', 'clientes', 'entregables', 'sprint', 'portal'],
  },
  {
    id: 'nav-leads',
    group: 'navigation',
    title: 'Clientes y Leads',
    subtitle: 'Mensajes de contacto, seguimiento CRM y conversión',
    targetTab: 'leads',
    keywords: ['prospectos', 'contactos', 'crm', 'whatsapp', 'mensajes'],
  },
  {
    id: 'nav-blog',
    group: 'navigation',
    title: 'Artículos en Blog',
    subtitle: 'Crear, editar, publicar borradores y eliminar posts',
    targetTab: 'blog',
    keywords: ['posts', 'seo', 'editorial', 'markdown', 'publicaciones'],
  },
  {
    id: 'nav-generator',
    group: 'navigation',
    title: 'Generador de IA',
    subtitle: 'Redactar nuevos artículos con Gemini o Groq',
    badge: 'IA',
    targetTab: 'generator',
    keywords: ['gemini', 'groq', 'ai', 'crear', 'redactar', 'nuevo'],
  },
  {
    id: 'nav-history',
    group: 'navigation',
    title: 'Historial de IA',
    subtitle: 'Auditoría de generaciones guardadas en PostgreSQL',
    targetTab: 'history',
    keywords: ['logs', 'auditoria', 'generaciones'],
  },
  {
    id: 'nav-newsletter',
    group: 'navigation',
    title: 'Newsletter',
    subtitle: 'Suscriptores captados y exportación CSV',
    targetTab: 'newsletter',
    keywords: ['emails', 'suscriptores', 'correo', 'csv'],
  },
  {
    id: 'nav-users',
    group: 'navigation',
    title: 'Gestión de Usuarios',
    subtitle: 'Roles, permisos de administrador y seguridad',
    targetTab: 'users',
    keywords: ['roles', 'admin', 'permisos', 'cuentas', 'mfa'],
  },
  {
    id: 'nav-appearance',
    group: 'navigation',
    title: 'Apariencia y Estilos',
    subtitle: 'Paleta de colores, tema, tipografía y retícula',
    targetTab: 'appearance',
    keywords: ['tema', 'colores', 'dark', 'light', 'estilos'],
  },
  {
    id: 'nav-database',
    group: 'navigation',
    title: 'Base de Datos',
    subtitle: 'Estado de conexión Supabase PostgreSQL y tablas',
    targetTab: 'database',
    keywords: ['supabase', 'postgres', 'sql', 'migraciones'],
  },
  {
    id: 'nav-apiconfig',
    group: 'navigation',
    title: 'Configuración APIs',
    subtitle: 'Modelos preferidos de Gemini/Groq y estado del proxy',
    targetTab: 'apiconfig',
    keywords: ['llaves', 'modelos', 'turnstile', 'proxy'],
  },
  {
    id: 'act-public-blog',
    group: 'navigation',
    title: 'Ver Blog Público',
    subtitle: 'Abrir la vista de lectores en /blog',
    action: 'open-public-blog',
    keywords: ['publico', 'lectores', 'rss'],
  },
  {
    id: 'act-public-site',
    group: 'navigation',
    title: 'Ver Sitio Web Público',
    subtitle: 'Ir a la página principal en /',
    action: 'open-public-site',
    keywords: ['landing', 'web', 'inicio'],
  },
]

export function normalizeSearchText(raw?: string | null): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function filterAdminCommands(
  query: string,
  commands: AdminCommandItem[] = ADMIN_QUICK_COMMANDS
): AdminCommandItem[] {
  const norm = normalizeSearchText(query)
  if (!norm) return commands

  const tokens = norm.split(/\s+/).filter(Boolean)
  return commands.filter((cmd) => {
    const haystack = normalizeSearchText(
      [cmd.title, cmd.subtitle, cmd.badge || '', ...(cmd.keywords || [])].join(' ')
    )
    return tokens.every((token) => haystack.includes(token))
  })
}

export function buildGlobalSearchResults(
  payload: AdminGlobalSearchPayload
): AdminCommandItem[] {
  const results: AdminCommandItem[] = []

  for (const project of payload.projects || []) {
    if (!project?.id || !project?.title) continue
    results.push({
      id: `project-${project.id}`,
      group: 'project',
      entityId: project.id,
      title: project.title,
      subtitle: [project.client_name, project.category].filter(Boolean).join(' · ') || 'Proyecto',
      badge: PROJECT_STATUS_ES[project.status || ''] || project.status || undefined,
      targetTab: 'projects',
    })
  }

  for (const lead of payload.leads || []) {
    if (!lead?.id || !lead?.name) continue
    results.push({
      id: `lead-${lead.id}`,
      group: 'lead',
      entityId: lead.id,
      title: lead.name,
      subtitle: [lead.email, lead.service].filter(Boolean).join(' · ') || 'Lead',
      badge: LEAD_STATUS_ES[lead.status || ''] || lead.status || undefined,
      targetTab: 'leads',
    })
  }

  for (const article of payload.articles || []) {
    if (!article?.id || !article?.title) continue
    results.push({
      id: `article-${article.id}`,
      group: 'article',
      entityId: String(article.id),
      title: article.title,
      subtitle: [article.category, article.slug].filter(Boolean).join(' · ') || 'Artículo',
      badge: article.is_published === false ? 'Borrador' : 'Publicado',
      targetTab: 'blog',
    })
  }

  return results
}
