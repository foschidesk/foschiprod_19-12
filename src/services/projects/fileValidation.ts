export const MAX_PROJECT_FILE_SIZE_BYTES = 25 * 1024 * 1024 // 25 MB
export const ALLOWED_FILE_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'webp', 'gif',
  'pdf', 'txt', 'md', 'csv', 'json',
  'zip', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'fig', 'sketch',
])
export const BLOCKED_FILE_EXTENSIONS = new Set([
  'html', 'htm', 'svg', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx',
  'exe', 'bat', 'cmd', 'sh', 'ps1', 'php', 'py', 'rb', 'pl',
  'dll', 'msi', 'vbs', 'jar', 'scr', 'com', 'apk', 'dmg',
])
export const PROJECT_FILE_ACCEPT =
  '.png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.md,.csv,.json,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.fig,.sketch'

export function validateProjectFile(file: File): { valid: boolean; error?: string } {
  if (!file) {
    return { valid: false, error: 'No se seleccionó ningún archivo.' }
  }
  if (file.size <= 0) {
    return { valid: false, error: 'El archivo está vacío (0 bytes).' }
  }
  if (file.size > MAX_PROJECT_FILE_SIZE_BYTES) {
    return { valid: false, error: 'El archivo supera el límite máximo permitido de 25 MB.' }
  }

  const parts = (file.name || '').toLowerCase().split('.')
  const ext = parts.length > 1 ? parts.pop() || '' : ''

  if (BLOCKED_FILE_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Por seguridad, no se permiten archivos de tipo ".${ext}" (scripts, HTML o ejecutables).`,
    }
  }

  if (!ext || !ALLOWED_FILE_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Formato ".${ext || 'desconocido'}" no permitido. Usa PNG, JPG, WebP, GIF, PDF, ZIP, Office, JSON, CSV, MD, FIG o Sketch.`,
    }
  }

  return { valid: true }
}

const BINARY_MAGIC_CHECK_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf', 'zip', 'docx', 'xlsx', 'pptx'])

export async function validateProjectFileSignature(file: File): Promise<{ valid: boolean; error?: string }> {
  const baseCheck = validateProjectFile(file)
  if (!baseCheck.valid) return baseCheck

  const ext = (file.name.split('.').pop() || '').toLowerCase()
  try {
    const headerBuf = await file.slice(0, 64).arrayBuffer()
    const bytes = new Uint8Array(headerBuf)
    const leadingText = new TextDecoder('utf-8', { fatal: false }).decode(bytes).trim().toLowerCase()

    if (
      leadingText.startsWith('<!doctype') ||
      leadingText.startsWith('<html') ||
      leadingText.startsWith('<svg') ||
      leadingText.startsWith('<script')
    ) {
      return {
        valid: false,
        error: 'Por seguridad, el contenido del archivo parece HTML/SVG/Script y fue bloqueado.',
      }
    }

    if (!BINARY_MAGIC_CHECK_EXTS.has(ext) || bytes.length < 4) {
      return { valid: true }
    }

    const matches = (sig: number[]) => sig.every((b, i) => bytes[i] === b)

    if (ext === 'png' && !matches([0x89, 0x50, 0x4e, 0x47])) {
      return { valid: false, error: 'El archivo .png no tiene una firma binaria PNG válida.' }
    }
    if ((ext === 'jpg' || ext === 'jpeg') && !matches([0xff, 0xd8, 0xff])) {
      return { valid: false, error: 'El archivo JPG/JPEG no tiene una firma JPEG válida.' }
    }
    if (ext === 'gif' && !matches([0x47, 0x49, 0x46, 0x38])) {
      return { valid: false, error: 'El archivo GIF no tiene una firma GIF válida.' }
    }
    if (
      ext === 'webp' &&
      !(
        matches([0x52, 0x49, 0x46, 0x46]) &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      )
    ) {
      return { valid: false, error: 'El archivo WebP no tiene una firma WebP válida.' }
    }
    if (ext === 'pdf' && !matches([0x25, 0x50, 0x44, 0x46])) {
      return { valid: false, error: 'El archivo PDF no tiene una cabecera %PDF válida.' }
    }
    if (
      (ext === 'zip' || ext === 'docx' || ext === 'xlsx' || ext === 'pptx') &&
      !matches([0x50, 0x4b])
    ) {
      return { valid: false, error: `El archivo .${ext} no coincide con la estructura ZIP/OOXML esperada.` }
    }

    return { valid: true }
  } catch {
    return {
      valid: false,
      error: 'No fue posible validar la integridad del archivo seleccionado.',
    }
  }
}
