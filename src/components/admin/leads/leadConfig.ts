export type LeadStatusType = 'new' | 'contacted' | 'in_progress' | 'converted' | 'archived'

export interface LeadFormState {
  name: string
  email: string
  phone: string
  service: string
  message: string
  status: LeadStatusType
  responded: boolean
  notes: string
}

export const INITIAL_LEAD_FORM_STATE: LeadFormState = {
  name: '',
  email: '',
  phone: '',
  service: 'ia',
  message: '',
  status: 'new',
  responded: false,
  notes: '',
}

export const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  new: {
    label: 'Nuevo',
    bg: 'bg-emerald-500/10',
    text: 'text-emerald-500 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  contacted: {
    label: 'Contactado',
    bg: 'bg-blue-500/10',
    text: 'text-blue-500 dark:text-blue-400',
    border: 'border-blue-500/30',
    dot: 'bg-blue-500',
  },
  in_progress: {
    label: 'En Progreso',
    bg: 'bg-amber-500/10',
    text: 'text-amber-500 dark:text-amber-400',
    border: 'border-amber-500/30',
    dot: 'bg-amber-500',
  },
  converted: {
    label: 'Convertido',
    bg: 'bg-purple-500/10',
    text: 'text-purple-500 dark:text-purple-400',
    border: 'border-purple-500/30',
    dot: 'bg-purple-500',
  },
  archived: {
    label: 'Archivado',
    bg: 'bg-gray-500/10',
    text: 'text-gray-500 dark:text-gray-400',
    border: 'border-gray-500/30',
    dot: 'bg-gray-400',
  },
}

export const SERVICE_LABELS: Record<string, string> = {
  ventas: 'App de Ventas',
  logistica: 'Solución Logística',
  web: 'Página Web',
  ia: 'Agente IA / Chatbot',
  automatizacion: 'Automatización',
  consultoria: 'Consultoría / Formación',
  otro: 'Otro requerimiento',
}

export function getWhatsAppLink(phone?: string | null, name?: string): string | null {
  if (!phone) return null
  const cleanDigits = phone.replace(/[^\d]/g, '')
  if (cleanDigits.length < 8) return null
  const greeting = encodeURIComponent(
    `Hola ${name || ''}, me pongo en contacto desde FoschiDesk_ respecto a tu consulta en nuestro sitio web.`
  )
  return `https://wa.me/${cleanDigits}?text=${greeting}`
}
