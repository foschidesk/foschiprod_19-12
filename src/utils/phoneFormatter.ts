/**
 * Utility to format and mask phone numbers in real-time as the user types.
 * Supports:
 * - Argentina mobile / WhatsApp numbers: +54 9 XX XXXX-XXXX or local XX XXXX-XXXX
 * - US / North America: +1 (XXX) XXX-XXXX
 * - General international format with leading +: +XX XXX XXX XXXX
 * - Local numbers starting with 0: (0XX) XXXX-XXXX
 */

export function formatPhoneNumber(rawValue: string): string {
  if (!rawValue) return ''

  const trimmed = rawValue.trimStart()
  const hasLeadingPlus = trimmed.startsWith('+')
  // Strip all non-digit characters
  const digits = rawValue.replace(/\D/g, '')

  // If user only typed '+', keep '+'
  if (!digits) {
    return hasLeadingPlus ? '+' : ''
  }

  // If user typed '+' or started with '54' (Argentina country code)
  if (hasLeadingPlus || digits.startsWith('54')) {
    const d = digits.slice(0, 15) // Max E.164 standard is 15 digits

    // If starts with 54 (Argentina)
    if (d.startsWith('54')) {
      const afterCountry = d.slice(2)
      if (!afterCountry) return '+54'

      // Check if it has the '9' mobile prefix (standard for WhatsApp in Argentina)
      if (afterCountry.startsWith('9')) {
        const rest = afterCountry.slice(1)
        if (!rest) return '+54 9'
        if (rest.length <= 2) return `+54 9 ${rest}`
        if (rest.length <= 6) return `+54 9 ${rest.slice(0, 2)} ${rest.slice(2)}`
        return `+54 9 ${rest.slice(0, 2)} ${rest.slice(2, 6)}-${rest.slice(6)}`
      } else {
        // Direct without 9
        if (afterCountry.length <= 2) return `+54 ${afterCountry}`
        if (afterCountry.length <= 6) return `+54 ${afterCountry.slice(0, 2)} ${afterCountry.slice(2)}`
        return `+54 ${afterCountry.slice(0, 2)} ${afterCountry.slice(2, 6)}-${afterCountry.slice(6)}`
      }
    }

    // If starts with 1 (US / Canada: +1 (XXX) XXX-XXXX)
    if (d.startsWith('1')) {
      const rest = d.slice(1)
      if (!rest) return '+1'
      if (rest.length <= 3) return `+1 (${rest}`
      if (rest.length <= 6) return `+1 (${rest.slice(0, 3)}) ${rest.slice(3)}`
      return `+1 (${rest.slice(0, 3)}) ${rest.slice(3, 6)}-${rest.slice(6)}`
    }

    // General international numbers with '+'
    if (d.length <= 2) return `+${d}`
    if (d.length <= 5) return `+${d.slice(0, 2)} ${d.slice(2)}`
    if (d.length <= 8) return `+${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`
    if (d.length <= 12) return `+${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`
    return `+${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8, 12)}`
  }

  // Local formats without '+' (capped at 12 digits)
  const localDigits = digits.slice(0, 12)

  // Starting with 0 (e.g., area code starting with 0 like (011) 1234-5678)
  if (localDigits.startsWith('0')) {
    if (localDigits.length <= 3) return `(${localDigits}`
    if (localDigits.length <= 7) return `(${localDigits.slice(0, 3)}) ${localDigits.slice(3)}`
    return `(${localDigits.slice(0, 3)}) ${localDigits.slice(3, 7)}-${localDigits.slice(7)}`
  }

  // Standard national 10-digit number (e.g. 11 1234-5678)
  if (localDigits.length <= 2) return localDigits
  if (localDigits.length <= 6) return `${localDigits.slice(0, 2)} ${localDigits.slice(2)}`
  return `${localDigits.slice(0, 2)} ${localDigits.slice(2, 6)}-${localDigits.slice(6)}`
}

/**
 * Calculates new cursor position after masking to prevent cursor jumping
 */
export function getMaskedCursorPosition(
  formatted: string,
  digitsBeforeCursor: number,
  fallbackPos: number
): number {
  if (digitsBeforeCursor <= 0) return fallbackPos

  let count = 0
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i])) {
      count++
    }
    if (count === digitsBeforeCursor) {
      return i + 1
    }
  }

  return formatted.length
}
