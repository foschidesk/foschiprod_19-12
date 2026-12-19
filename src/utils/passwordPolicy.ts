export interface PasswordPolicyResult {
  valid: boolean
  checks: {
    minLength: boolean
    uppercase: boolean
    lowercase: boolean
    number: boolean
    symbol: boolean
    noEdgeSpaces: boolean
  }
  error?: string
}

export const MIN_ADMIN_PASSWORD_LENGTH = 10

export function validateStrongPassword(password: string): PasswordPolicyResult {
  const raw = password || ''
  const checks = {
    minLength: raw.length >= MIN_ADMIN_PASSWORD_LENGTH,
    uppercase: /[A-Z]/.test(raw),
    lowercase: /[a-z]/.test(raw),
    number: /[0-9]/.test(raw),
    symbol: /[^A-Za-z0-9\s]/.test(raw),
    noEdgeSpaces: raw === raw.trim() && raw.length > 0,
  }

  const valid = Object.values(checks).every(Boolean)
  if (valid) {
    return { valid: true, checks }
  }

  let error = `La contraseña debe tener al menos ${MIN_ADMIN_PASSWORD_LENGTH} caracteres`
  if (!checks.noEdgeSpaces) {
    error = 'La contraseña no puede empezar ni terminar con espacios.'
  } else if (!checks.minLength) {
    error = `La contraseña debe tener al menos ${MIN_ADMIN_PASSWORD_LENGTH} caracteres.`
  } else if (!checks.uppercase || !checks.lowercase || !checks.number || !checks.symbol) {
    error = 'Incluye mayúsculas, minúsculas, al menos un número y un símbolo (ej. !@#$%).'
  }

  return { valid: false, checks, error }
}
