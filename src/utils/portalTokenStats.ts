export interface PortalTokenProject {
  client_token?: string | null
  client_token_expires_at?: string | null
}

export interface PortalTokenStats {
  active: number
  expiringSoon: number
  expired: number
  legacyNoExpiry: number
  missing: number
}

export const PORTAL_TOKEN_EXPIRING_SOON_MS = 14 * 24 * 60 * 60 * 1000

/**
 * Clasifica el estado de vigencia de los tokens de portal de cliente.
 * Los tokens sin fecha de expiración (o con fecha inválida) se separan en
 * `legacyNoExpiry` para evitar mostrarlos falsamente como "Vigentes".
 */
export function computePortalTokenStats(
  projects: readonly PortalTokenProject[],
  nowMs: number = Date.now(),
  expiringSoonMs: number = PORTAL_TOKEN_EXPIRING_SOON_MS
): PortalTokenStats {
  let active = 0
  let expiringSoon = 0
  let expired = 0
  let legacyNoExpiry = 0
  let missing = 0

  for (const project of projects) {
    const token = typeof project.client_token === 'string' ? project.client_token.trim() : ''
    if (!token) {
      missing += 1
      continue
    }

    const rawExpiry =
      typeof project.client_token_expires_at === 'string'
        ? project.client_token_expires_at.trim()
        : ''
    if (!rawExpiry) {
      legacyNoExpiry += 1
      continue
    }

    const expMs = new Date(rawExpiry).getTime()
    if (!Number.isFinite(expMs)) {
      legacyNoExpiry += 1
      continue
    }

    if (expMs <= nowMs) {
      expired += 1
    } else if (expMs - nowMs <= expiringSoonMs) {
      expiringSoon += 1
    } else {
      active += 1
    }
  }

  return { active, expiringSoon, expired, legacyNoExpiry, missing }
}
