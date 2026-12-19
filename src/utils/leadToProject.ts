export interface LeadForProjectConversion {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  service?: string | null
  message?: string | null
  notes?: string | null
}

export interface LeadProjectDraft {
  title: string
  slug: string
  client_name: string
  client_email: string
  category: string
  status: 'planificacion'
  priority: 'baja' | 'media' | 'alta' | 'critica'
  description: string
  notes: string
  source_lead_id: string
}

const SERVICE_TO_CATEGORY: Record<string, string> = {
  ia: 'Inteligencia Artificial',
  automatizacion: 'Inteligencia Artificial',
  ventas: 'Desarrollo Web',
  web: 'Desarrollo Web',
  logistica: 'Mobile App',
  consultoria: 'Consultoría',
  otro: 'Desarrollo Web',
}

const SERVICE_TO_TITLE_PREFIX: Record<string, string> = {
  ia: 'Agente IA',
  automatizacion: 'Automatización',
  ventas: 'App de Ventas',
  web: 'Sitio Web',
  logistica: 'Solución Logística',
  consultoria: 'Consultoría Tech',
  otro: 'Proyecto Digital',
}

export function mapLeadServiceToProjectCategory(service?: string | null): string {
  const key = (service || '').trim().toLowerCase()
  return SERVICE_TO_CATEGORY[key] || 'Desarrollo Web'
}

export function buildProjectSlugFromTitle(title: string, suffix?: string): string {
  const cleanBase = (title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)

  const base = cleanBase || 'proyecto'
  const cleanSuffix = (suffix || Date.now().toString(36)).replace(/[^a-z0-9]/gi, '').toLowerCase()
  return cleanSuffix ? `${base}-${cleanSuffix}` : base
}

export function buildLeadProjectDraft(
  lead: LeadForProjectConversion,
  overrides?: {
    title?: string
    category?: string
    priority?: 'baja' | 'media' | 'alta' | 'critica'
  }
): LeadProjectDraft {
  const serviceKey = (lead.service || '').trim().toLowerCase()
  const cleanClientName = (lead.name || '').trim() || 'Cliente'
  const category = (overrides?.category || '').trim() || mapLeadServiceToProjectCategory(serviceKey)
  const prefix = SERVICE_TO_TITLE_PREFIX[serviceKey] || category
  const defaultTitle = `${prefix} — ${cleanClientName}`
  const title = ((overrides?.title || '').trim() || defaultTitle).slice(0, 140)

  const notesParts = [`Origen: Lead #${lead.id.slice(0, 8)}`]
  const cleanPhone = (lead.phone || '').trim()
  if (cleanPhone) {
    notesParts.push(`Teléfono / WhatsApp: ${cleanPhone}`)
  }
  const cleanNotes = (lead.notes || '').trim()
  if (cleanNotes) {
    notesParts.push(`Notas CRM: ${cleanNotes}`)
  }

  return {
    title,
    slug: buildProjectSlugFromTitle(title, lead.id.slice(0, 8)),
    client_name: cleanClientName.slice(0, 140),
    client_email: (lead.email || '').trim().slice(0, 180),
    category,
    status: 'planificacion',
    priority: overrides?.priority || 'media',
    description: (lead.message || '').trim().slice(0, 4000),
    notes: notesParts.join('\n').slice(0, 4000),
    source_lead_id: lead.id,
  }
}
