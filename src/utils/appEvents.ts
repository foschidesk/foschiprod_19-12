export const APP_EVENTS = {
  ARTICLE_CREATED: 'foschidesk:article-created',
  ARTICLE_UPDATED: 'foschidesk:article-updated',
  ARTICLE_DELETED: 'foschidesk:article-deleted',
  GENERATION_CREATED: 'foschidesk:generation-created',
  GENERATION_DELETED: 'foschidesk:generation-deleted',
  LEAD_CREATED: 'foschidesk:lead-created',
  LEAD_UPDATED: 'foschidesk:lead-updated',
  LEAD_DELETED: 'foschidesk:lead-deleted',
  PROJECT_CREATED: 'foschidesk:project-created',
  SELECT_CONTACT_SERVICE: 'foschidesk:select-contact-service',
  NAVIGATE_CONTACT: 'foschidesk:navigate-contact',
  TOGGLE_MOBILE_NAV: 'foschidesk:toggle-mobile-nav',
} as const

export type AppEventName = (typeof APP_EVENTS)[keyof typeof APP_EVENTS]

export type ContactServiceKey =
  | 'ventas'
  | 'logistica'
  | 'web'
  | 'ia'
  | 'automatizacion'
  | 'consultoria'
  | 'otro'

export interface SelectContactServiceDetail {
  service: ContactServiceKey
  label?: string
  messageHint?: string
}

const PENDING_CONTACT_KEY = 'foschidesk_pending_contact_service'

export function dispatchAppEvent<T = unknown>(eventName: AppEventName, detail?: T): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(eventName, { detail }))
}

export function savePendingContactService(detail?: SelectContactServiceDetail | null): void {
  if (typeof window === 'undefined' || !detail?.service) return
  try {
    window.sessionStorage.setItem(PENDING_CONTACT_KEY, JSON.stringify(detail))
  } catch {
    // Ignore storage failures
  }
}

export function consumePendingContactService(): SelectContactServiceDetail | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(PENDING_CONTACT_KEY)
    if (!raw) return null
    window.sessionStorage.removeItem(PENDING_CONTACT_KEY)
    const parsed = JSON.parse(raw) as SelectContactServiceDetail
    return parsed?.service ? parsed : null
  } catch {
    return null
  }
}

export function goToContactWithService(detail?: SelectContactServiceDetail): void {
  if (detail?.service) {
    savePendingContactService(detail)
  }
  dispatchAppEvent(APP_EVENTS.NAVIGATE_CONTACT, detail)
}
