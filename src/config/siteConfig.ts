const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}

const rawWhatsappDigits = (env.VITE_WHATSAPP_NUMBER || '5491122334455').replace(/\D/g, '')

function normalizeSiteUrl(raw?: string): string {
  const clean = (raw || '').trim().replace(/\/+$/, '')
  if (!clean) return ''
  try {
    const parsed = new URL(clean)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin
    }
  } catch {
    // Ignore malformed VITE_SITE_URL values
  }
  return ''
}

export const SITE_CONTACT = {
  brandName: env.VITE_COMPANY_NAME || 'FoschiDesk_',
  siteUrl: normalizeSiteUrl(env.VITE_SITE_URL),
  email: env.VITE_CONTACT_EMAIL || 'hola@foschidesk.com',
  whatsappNumber: rawWhatsappDigits || '5491122334455',
  whatsappDisplay: env.VITE_WHATSAPP_DISPLAY || '+54 9 11 2233-4455',
  coverage: '100% Remoto · Atención Hispanoamérica y España',
  defaultWhatsappMessage:
    '¡Hola FoschiDesk_! Me interesa saber más sobre sus servicios de tecnología e Inteligencia Artificial.',
} as const

export function buildWhatsAppUrl(customMessage?: string): string {
  const text = encodeURIComponent(customMessage || SITE_CONTACT.defaultWhatsappMessage)
  return `https://wa.me/${SITE_CONTACT.whatsappNumber}?text=${text}`
}

export function buildMailtoUrl(subject?: string): string {
  if (!subject) return `mailto:${SITE_CONTACT.email}`
  return `mailto:${SITE_CONTACT.email}?subject=${encodeURIComponent(subject)}`
}
