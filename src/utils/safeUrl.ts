const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g

/**
 * Validates and normalizes external URLs so only explicit http:// or https://
 * destinations are accepted. Rejects javascript:, data:, vbscript:, file:,
 * protocol-relative (//), and malformed URLs.
 */
export function sanitizeHttpUrl(rawUrl?: string | null): string | null {
  if (typeof rawUrl !== 'string') return null
  const cleaned = rawUrl.replace(CONTROL_CHARS_RE, '').trim()
  if (!cleaned) return null

  try {
    const parsed = new URL(cleaned)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}
