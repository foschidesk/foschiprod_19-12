import { z } from 'zod'

export const PORTAL_TOKEN_REGEX = /^[A-Za-z0-9_-]{16,128}$/
export const MODEL_NAME_REGEX = /^[a-zA-Z0-9._:/-]{2,80}$/
export const SESSION_ID_REGEX = /^[a-zA-Z0-9._-]{8,64}$/

const trimmedString = (max: number) => z.string().trim().max(max)

// ============================================
// /api/public-submit
// ============================================
export const publicContactSubmitSchema = z.object({
  type: z.literal('contact'),
  name: z
    .string({ error: 'Ingresá tu nombre.' })
    .trim()
    .min(2, 'Ingresá tu nombre (mínimo 2 caracteres).')
    .max(120, 'El nombre no puede superar los 120 caracteres.'),
  email: z
    .string({ error: 'Ingresá un email válido.' })
    .trim()
    .toLowerCase()
    .max(180, 'El email es demasiado largo.')
    .email('Ingresá un email válido.'),
  phone: z.string().trim().max(32).nullable().optional(),
  service: z.string().trim().max(80).optional(),
  message: z
    .string({ error: 'Contanos brevemente sobre tu proyecto.' })
    .trim()
    .min(10, 'Contanos al menos 10 caracteres sobre tu necesidad.')
    .max(4000, 'El mensaje no puede superar los 4000 caracteres.'),
  website: z.string().max(200).optional(),
  honeypot: z.string().max(200).optional(),
  turnstileToken: z.string().max(2048).nullable().optional(),
})

export const publicNewsletterSubmitSchema = z.object({
  type: z.literal('newsletter'),
  email: z
    .string({ error: 'Ingresá un email válido.' })
    .trim()
    .toLowerCase()
    .max(180, 'El email es demasiado largo.')
    .email('Ingresá un email válido.'),
  name: z.string().trim().max(120).nullable().optional(),
  website: z.string().max(200).optional(),
  honeypot: z.string().max(200).optional(),
  turnstileToken: z.string().max(2048).nullable().optional(),
})

export const publicSubmitSchema = z.discriminatedUnion('type', [
  publicContactSubmitSchema,
  publicNewsletterSubmitSchema,
])

// ============================================
// /api/portal-files
// ============================================
export const portalFilesBodySchema = z.object({
  token: trimmedString(128).optional(),
  expiresIn: z.coerce.number().finite().optional(),
  fileKeys: z.array(z.string()).max(100).optional(),
})

// ============================================
// /api/ai-proxy
// ============================================
export const aiPublicDemoSchema = z.object({
  action: z.literal('public-demo'),
  lang: z.enum(['es', 'en']).optional(),
  website: z.string().max(200).optional(),
  prompt: z.string().max(1000).optional(),
  sessionId: z.string().max(128).optional(),
  turnstileToken: z.string().max(2048).nullable().optional(),
})

export const aiModelsSchema = z.object({
  action: z.literal('models'),
})

export const aiCheckSchema = z.object({
  action: z.literal('check'),
  provider: z.string().trim().min(1, 'Proveedor requerido.').max(32),
  model: z.string().trim().max(80).optional(),
})

export const aiGenerateParamsSchema = z.object({
  provider: z.enum(['gemini', 'groq'], {
    error: 'Proveedor inválido. Usa "gemini" o "groq".',
  }),
  prompt: z
    .string({ error: 'Falta el prompt.' })
    .trim()
    .min(1, 'Falta el prompt.')
    .max(24000, 'El prompt excede el límite máximo de 24000 caracteres.'),
  systemPrompt: z.string().trim().max(4000).optional(),
  model: z.string().trim().max(80).optional(),
  temperature: z.coerce.number().min(0).max(1.5).optional(),
  maxTokens: z.coerce.number().int().min(64).max(8192).optional(),
})

export const aiGenerateSchema = z.object({
  action: z.literal('generate').optional(),
  params: aiGenerateParamsSchema,
})

export function formatZodError(error: z.ZodError): {
  message: string
  fieldErrors: Record<string, string>
} {
  const fieldErrors: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'body'
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message
    }
  }
  const firstMessage = error.issues[0]?.message || 'Datos de entrada inválidos.'
  return { message: firstMessage, fieldErrors }
}
