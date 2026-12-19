import db from './supabaseClient'
import supabase, { SUPABASE_URL } from './supabase'
import { getSessionAccessTokenAsync } from './adminRole'
import { sanitizeHttpUrl } from '../utils/safeUrl'
import { buildLeadProjectDraft, type LeadForProjectConversion } from '../utils/leadToProject'
import { APP_EVENTS, dispatchAppEvent } from '../utils/appEvents'

export type ProjectStatus = 'planificacion' | 'en_progreso' | 'revision' | 'completado' | 'pausado'
export type ProjectPriority = 'baja' | 'media' | 'alta' | 'critica'
export type ProjectCategory =
  | 'Desarrollo Web'
  | 'Inteligencia Artificial'
  | 'Cloud & DevOps'
  | 'E-commerce'
  | 'Mobile App'
  | 'Consultoría'
  | string

export interface Project {
  id: string
  title: string
  slug?: string
  client_token?: string | null
  client_token_expires_at?: string | null
  client_name: string
  client_email?: string | null
  category: ProjectCategory
  status: ProjectStatus
  priority: ProjectPriority
  budget: number
  spent: number
  progress: number
  start_date?: string | null
  deadline?: string | null
  description?: string | null
  deliverables?: string[]
  technologies?: string[]
  repository_url?: string | null
  live_url?: string | null
  notes?: string | null
  source_lead_id?: string | null
  total_hours?: number
  created_at: string
  updated_at: string
}

export type CreateProjectInput = {
  title: string
  slug?: string
  client_token?: string
  client_name: string
  client_email?: string
  category: ProjectCategory
  status?: ProjectStatus
  priority?: ProjectPriority
  budget?: number
  spent?: number
  progress?: number
  start_date?: string
  deadline?: string
  description?: string
  deliverables?: string[]
  technologies?: string[]
  repository_url?: string
  live_url?: string
  notes?: string
  source_lead_id?: string
}

// ============================================================================
// Tipos para Storage de Archivos & Mockups
// ============================================================================
export type FileCategory = 'mockup' | 'manual' | 'entregable' | 'captura' | 'documento' | 'otro'

export interface ProjectFile {
  id: string
  project_id: string
  name: string
  file_key: string
  file_url: string
  file_size: number
  file_type?: string | null
  category: FileCategory
  description?: string | null
  uploaded_by?: string | null
  created_at: string
}

export interface UploadProjectFileInput {
  projectId: string
  file: File
  category?: FileCategory
  description?: string
  uploadedBy?: string
}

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
    if (ext === 'gif' && !(matches([0x47, 0x49, 0x46, 0x38]))) {
      return { valid: false, error: 'El archivo GIF no tiene una firma GIF válida.' }
    }
    if (ext === 'webp' && !(matches([0x52, 0x49, 0x46, 0x46]) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50)) {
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

function isStorageBucketFile(file: Pick<ProjectFile, 'file_key' | 'file_url'>): boolean {
  if (!file.file_url && !file.file_key) return false
  if (file.file_url?.includes('/storage/v1/object/')) return true
  if (file.file_url?.includes('/api/storage/buckets/project-files/objects/')) return true
  if (SUPABASE_URL && file.file_url?.startsWith(SUPABASE_URL) && file.file_url.includes('/storage/')) {
    return true
  }
  return Boolean(file.file_key && !file.file_url?.startsWith('http'))
}

async function resolveAdminSignedUrls(files: ProjectFile[]): Promise<ProjectFile[]> {
  const bucketFiles = files.filter((f) => f.file_key && isStorageBucketFile(f))
  if (bucketFiles.length === 0) return files

  const keys = Array.from(new Set(bucketFiles.map((f) => f.file_key)))
  const signedMap: Record<string, string> = {}

  try {
    const accessToken = await getSessionAccessTokenAsync()
    if (accessToken) {
      const res = await fetch('/api/portal-files', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ fileKeys: keys, expiresIn: 3600 }),
      })
      if (res.ok) {
        const data = await res.json().catch(() => null)
        const map = data?.signedUrls
        if (map && typeof map === 'object') {
          Object.assign(signedMap, map)
        }
      }
    }
  } catch {
    // Fallback to Supabase Storage SDK createSignedUrl per key
  }

  const missingKeys = keys.filter((k) => !signedMap[k])
  if (missingKeys.length > 0) {
    const bucket = supabase.storage.from('project-files')
    await Promise.all(
      missingKeys.map(async (key) => {
        try {
          const { data } = await bucket.createSignedUrl(key, 3600)
          if (data?.signedUrl) signedMap[key] = data.signedUrl
        } catch {
          // Ignore single key signing failure
        }
      })
    )
  }

  return files.map((f) => (signedMap[f.file_key] ? { ...f, file_url: signedMap[f.file_key] } : f))
}

// ============================================================================
// Tipos para Time Tracking / Registro de Horas
// ============================================================================
export type TaskCategory =
  | 'desarrollo'
  | 'diseno'
  | 'qa'
  | 'devops'
  | 'arquitectura'
  | 'reunion'
  | 'soporte'

export interface ProjectLog {
  id: string
  project_id: string
  developer_name: string
  developer_email?: string | null
  task_title: string
  task_category: TaskCategory
  hours_spent: number
  hourly_rate: number
  total_cost: number
  log_date: string
  description?: string | null
  status: 'completado' | 'en_progreso' | 'bloqueado'
  created_at: string
  updated_at: string
}

export type CreateProjectLogInput = {
  project_id: string
  developer_name: string
  developer_email?: string
  task_title: string
  task_category?: TaskCategory
  hours_spent: number
  hourly_rate?: number
  log_date?: string
  description?: string
  status?: 'completado' | 'en_progreso' | 'bloqueado'
}

export const projectService = {
  /**
   * Obtiene todos los proyectos almacenados en PostgreSQL ordenados por fecha de creación
   */
  async getProjects(filters?: { status?: string; category?: string }): Promise<Project[]> {
    try {
      let query = db.from<Project>('projects').select('*')

      if (filters?.status && filters.status !== 'all') {
        query = (query as any).eq('status', filters.status)
      }

      if (filters?.category && filters.category !== 'all') {
        query = (query as any).eq('category', filters.category)
      }

      const { data, error } = await (query as any).order('created_at', { ascending: false })

      if (error) {
        console.warn('[projectService] Error al obtener proyectos:', error)
        return []
      }

      return (data as Project[]) || []
    } catch (err) {
      console.error('[projectService] Excepción en getProjects:', err)
      return []
    }
  },

  /**
   * Obtiene un proyecto por su ID
   */
  async getProjectById(id: string): Promise<Project | null> {
    try {
      const { data, error } = await db
        .from<Project>('projects')
        .select('*')
        .eq('id', id)
        .limit(1)

      if (error || !data || (data as Project[]).length === 0) {
        return null
      }

      return (data as Project[])[0]
    } catch (err) {
      console.error('[projectService] Error en getProjectById:', err)
      return null
    }
  },

  /**
   * Crea un nuevo proyecto en PostgreSQL
   */
  async createProject(input: CreateProjectInput): Promise<{ data: Project | null; error?: string }> {
    try {
      const slug =
        input.slug ||
        input.title
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') + `-${Date.now().toString(36)}`

      const rawRepoUrl = input.repository_url?.trim() || ''
      const safeRepoUrl = rawRepoUrl ? sanitizeHttpUrl(rawRepoUrl) : null
      if (rawRepoUrl && !safeRepoUrl) {
        return { data: null, error: 'URL de repositorio inválida. Solo se permiten enlaces http:// o https://.' }
      }

      const rawLiveUrl = input.live_url?.trim() || ''
      const safeLiveUrl = rawLiveUrl ? sanitizeHttpUrl(rawLiveUrl) : null
      if (rawLiveUrl && !safeLiveUrl) {
        return { data: null, error: 'URL de producción/demo inválida. Solo se permiten enlaces http:// o https://.' }
      }

      const payload = {
        title: input.title.trim(),
        slug,
        client_name: input.client_name.trim(),
        client_email: input.client_email?.trim() || null,
        category: input.category || 'Desarrollo Web',
        status: input.status || 'planificacion',
        priority: input.priority || 'media',
        budget: Number(input.budget) || 0,
        spent: Number(input.spent) || 0,
        progress: Math.min(100, Math.max(0, Number(input.progress) || 0)),
        start_date: input.start_date || null,
        deadline: input.deadline || null,
        description: input.description?.trim() || null,
        deliverables: input.deliverables || [],
        technologies: input.technologies || [],
        repository_url: safeRepoUrl,
        live_url: safeLiveUrl,
        notes: input.notes?.trim() || null,
        ...(input.source_lead_id ? { source_lead_id: input.source_lead_id } : {}),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      const { data, error } = await db.from<Project>('projects').insert([payload])

      if (error) {
        return { data: null, error: error.message || 'Error al crear el proyecto en la base de datos.' }
      }

      const created = Array.isArray(data) ? data[0] : data
      dispatchAppEvent(APP_EVENTS.PROJECT_CREATED, created)
      return { data: created as Project }
    } catch (err: any) {
      console.error('[projectService] Error al crear proyecto:', err)
      return { data: null, error: err?.message || 'Error de conexión al crear el proyecto.' }
    }
  },

  /**
   * Convierte un lead en un proyecto en un clic usando el RPC atómico
   * `convert_lead_to_project` (migración 020) con fallback compatible si aún no se aplicó.
   */
  async convertLeadToProject(
    lead: LeadForProjectConversion,
    overrides?: { title?: string; category?: string; priority?: ProjectPriority }
  ): Promise<{
    data: Project | null
    alreadyExisted?: boolean
    usedFallback?: boolean
    error?: string
  }> {
    const draft = buildLeadProjectDraft(lead, overrides)

    try {
      const { data, error } = await db.rpc('convert_lead_to_project', {
        p_lead_id: lead.id,
        p_title: draft.title,
        p_category: draft.category,
        p_priority: draft.priority,
      })

      if (!error && data && typeof data === 'object') {
        const res = data as { project?: Project; already_existed?: boolean; error?: string }
        if (res.error) {
          return { data: null, error: res.error }
        }
        if (res.project?.id) {
          dispatchAppEvent(APP_EVENTS.PROJECT_CREATED, res.project)
          dispatchAppEvent(APP_EVENTS.LEAD_UPDATED, { id: lead.id, status: 'converted' })
          return { data: res.project, alreadyExisted: Boolean(res.already_existed) }
        }
      }

      const errMsg = (error?.message || '').toLowerCase()
      const missingRpc =
        error?.code === 'PGRST202' ||
        error?.code === '42883' ||
        errMsg.includes('does not exist') ||
        errMsg.includes('could not find the function')

      if (error && !missingRpc) {
        return { data: null, error: error.message || 'No se pudo convertir el lead en proyecto.' }
      }

      // Fallback compatible si la migración 020 aún no fue aplicada en Supabase
      try {
        const { data: existingRows, error: lookupErr } = await db
          .from<Project>('projects')
          .select('*')
          .eq('source_lead_id', lead.id)
          .limit(1)
        if (!lookupErr && Array.isArray(existingRows) && existingRows.length > 0 && existingRows[0]?.id) {
          await db
            .from('contact_messages')
            .update({ status: 'converted', responded: true, updated_at: new Date().toISOString() })
            .eq('id', lead.id)
          dispatchAppEvent(APP_EVENTS.LEAD_UPDATED, { id: lead.id, status: 'converted' })
          return { data: existingRows[0], alreadyExisted: true, usedFallback: true }
        }
      } catch {
        // Ignorar si la columna source_lead_id aún no existe en este entorno
      }

      const baseDraftInput: CreateProjectInput = {
        title: draft.title,
        slug: draft.slug,
        client_name: draft.client_name,
        client_email: draft.client_email || undefined,
        category: draft.category,
        status: draft.status,
        priority: draft.priority,
        description: draft.description || undefined,
        notes: draft.notes || undefined,
        source_lead_id: lead.id,
      }

      let createdRes = await this.createProject(baseDraftInput)
      if (
        createdRes.error &&
        /source_lead_id/i.test(createdRes.error) &&
        /(column|does not exist|schema cache)/i.test(createdRes.error)
      ) {
        const { source_lead_id: _omit, ...legacyInput } = baseDraftInput
        createdRes = await this.createProject(legacyInput)
      }

      if (createdRes.error || !createdRes.data) {
        return { data: null, error: createdRes.error || 'No se pudo crear el proyecto desde el lead.' }
      }

      await db
        .from('contact_messages')
        .update({ status: 'converted', responded: true, updated_at: new Date().toISOString() })
        .eq('id', lead.id)

      dispatchAppEvent(APP_EVENTS.LEAD_UPDATED, { id: lead.id, status: 'converted' })
      return { data: createdRes.data, alreadyExisted: false, usedFallback: true }
    } catch (err: any) {
      console.error('[projectService] Error al convertir lead a proyecto:', err)
      return { data: null, error: err?.message || 'Error de conexión al convertir el lead.' }
    }
  },

  /**
   * Actualiza un proyecto existente en PostgreSQL
   */
  async updateProject(
    id: string,
    updates: Partial<CreateProjectInput>
  ): Promise<{ data: Project | null; error?: string }> {
    try {
      const payload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      }
      if (updates.title !== undefined) payload.title = updates.title.trim()
      if (updates.client_name !== undefined) payload.client_name = updates.client_name.trim()
      if (updates.client_email !== undefined) payload.client_email = updates.client_email?.trim() || null
      if (updates.category !== undefined) payload.category = updates.category
      if (updates.status !== undefined) payload.status = updates.status
      if (updates.priority !== undefined) payload.priority = updates.priority
      if (updates.start_date !== undefined) payload.start_date = updates.start_date || null
      if (updates.deadline !== undefined) payload.deadline = updates.deadline || null
      if (updates.description !== undefined) payload.description = updates.description?.trim() || null
      if (updates.deliverables !== undefined) payload.deliverables = updates.deliverables
      if (updates.technologies !== undefined) payload.technologies = updates.technologies
      if (updates.notes !== undefined) payload.notes = updates.notes?.trim() || null

      if (updates.repository_url !== undefined) {
        const rawRepo = (updates.repository_url || '').trim()
        if (!rawRepo) {
          payload.repository_url = null
        } else {
          const safeRepo = sanitizeHttpUrl(rawRepo)
          if (!safeRepo) {
            return { data: null, error: 'URL de repositorio inválida. Solo se permiten enlaces http:// o https://.' }
          }
          payload.repository_url = safeRepo
        }
      }
      if (updates.live_url !== undefined) {
        const rawLive = (updates.live_url || '').trim()
        if (!rawLive) {
          payload.live_url = null
        } else {
          const safeLive = sanitizeHttpUrl(rawLive)
          if (!safeLive) {
            return { data: null, error: 'URL de producción/demo inválida. Solo se permiten enlaces http:// o https://.' }
          }
          payload.live_url = safeLive
        }
      }

      if (updates.progress !== undefined) {
        payload.progress = Math.min(100, Math.max(0, Number(updates.progress)))
      }
      if (updates.budget !== undefined) {
        payload.budget = Number(updates.budget)
      }
      if (updates.spent !== undefined) {
        payload.spent = Number(updates.spent)
      }

      const { data, error } = await db
        .from<Project>('projects')
        .update(payload)
        .eq('id', id)
        .select()

      if (error) {
        return { data: null, error: error.message || 'Error al actualizar el proyecto.' }
      }

      const updated = Array.isArray(data) ? data[0] : data
      return { data: updated as Project }
    } catch (err: any) {
      console.error('[projectService] Error al actualizar proyecto:', err)
      return { data: null, error: err?.message || 'Error de conexión al actualizar el proyecto.' }
    }
  },

  /**
   * Elimina un proyecto de PostgreSQL
   */
  async deleteProject(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from<Project>('projects').delete().eq('id', id)

      if (error) {
        return { success: false, error: error.message || 'No fue posible eliminar el proyecto.' }
      }

      return { success: true }
    } catch (err: any) {
      console.error('[projectService] Error al eliminar proyecto:', err)
      return { success: false, error: err?.message || 'Error de conexión al eliminar el proyecto.' }
    }
  },

  /**
   * Actualización rápida de progreso y estado
   */
  async updateProgress(id: string, progress: number, newStatus?: ProjectStatus): Promise<boolean> {
    try {
      const payload: Record<string, any> = {
        progress: Math.min(100, Math.max(0, progress)),
        updated_at: new Date().toISOString(),
      }

      if (newStatus) {
        payload.status = newStatus
      } else if (progress === 100) {
        payload.status = 'completado'
      }

      const { error } = await db.from<Project>('projects').update(payload).eq('id', id)
      return !error
    } catch {
      return false
    }
  },

  /**
   * Obtiene un proyecto de forma segura a través de su token público de cliente (Client Portal)
   * mediante RPC SECURITY DEFINER que omite costos y notas internas.
   */
  async getProjectByToken(token: string): Promise<Project | null> {
    try {
      const cleanToken = (token || '').trim()
      if (!cleanToken) return null

      const { data, error } = await db.rpc('get_client_portal_project', {
        p_token: cleanToken,
      })

      if (error || !data) {
        return null
      }

      const resolved = (data as any)?.result ?? (data as any)?.data ?? data
      if (!resolved || typeof resolved !== 'object' || !resolved.id) {
        return null
      }

      return resolved as Project
    } catch (err) {
      console.error('[projectService] Error al obtener proyecto por token:', err)
      return null
    }
  },

  /**
   * Obtiene archivos/mockups de un proyecto desde el Portal del Cliente validando su token
   * y resolviendo URLs firmadas temporales para el bucket privado `project-files`.
   */
  async getClientPortalFiles(token: string): Promise<ProjectFile[]> {
    try {
      const cleanToken = (token || '').trim()
      if (!cleanToken) return []

      // 1. Preferir endpoint serverless `/api/portal-files` (firma URLs del bucket privado con TTL)
      try {
        const res = await fetch('/api/portal-files', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: cleanToken, expiresIn: 3600 }),
        })
        if (res.ok) {
          const data = await res.json().catch(() => null)
          if (Array.isArray(data?.files)) {
            return data.files as ProjectFile[]
          }
        }
      } catch (fnErr) {
        console.warn('[projectService] Advertencia en /api/portal-files signer, usando RPC fallback:', fnErr)
      }

      // 2. Fallback RPC directa (para URLs externas)
      const { data, error } = await db.rpc('get_client_portal_files', {
        p_token: cleanToken,
      })

      if (error || !data) {
        return []
      }

      return Array.isArray(data) ? (data as ProjectFile[]) : []
    } catch (err) {
      console.error('[projectService] Error al obtener archivos del portal cliente:', err)
      return []
    }
  },

  /**
   * Regenera un nuevo token criptográfico de cliente con expiración a 90 días para revocar accesos previos
   */
  async regenerateClientToken(id: string): Promise<{ token: string; expiresAt: string } | null> {
    try {
      const randomBytes = new Uint8Array(24)
      crypto.getRandomValues(randomBytes)
      const newToken = Array.from(randomBytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
      const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString()

      const { error } = await db
        .from<Project>('projects')
        .update({
          client_token: newToken,
          client_token_expires_at: expiresAt,
          updated_at: new Date().toISOString(),
        } as any)
        .eq('id', id)

      if (error) return null
      return { token: newToken, expiresAt }
    } catch {
      return null
    }
  },

  // ==========================================================================
  // OPERACIONES DE ARCHIVOS & MOCKUPS (SUPABASE STORAGE)
  // ==========================================================================

  /**
   * Obtiene todos los archivos/mockups vinculados a un proyecto
   */
  async getProjectFiles(projectId: string): Promise<ProjectFile[]> {
    try {
      const { data, error } = await db
        .from<ProjectFile>('project_files')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })

      if (error) {
        console.warn('[projectService] Error al obtener archivos del proyecto:', error)
        return []
      }

      const list = (data as ProjectFile[]) || []
      return await resolveAdminSignedUrls(list)
    } catch (err) {
      console.error('[projectService] Excepción en getProjectFiles:', err)
      return []
    }
  },

  /**
   * Valida formato/tamaño, sube un archivo al bucket privado de Supabase Storage
   * y persiste su metainformación en PostgreSQL `project_files`.
   */
  async uploadProjectFile(
    input: UploadProjectFileInput
  ): Promise<{ data: ProjectFile | null; error?: string }> {
    try {
      const { projectId, file, category = 'entregable', description = '', uploadedBy = 'FoschiDesk_ Team' } = input

      const validation = await validateProjectFileSignature(file)
      if (!validation.valid) {
        return { data: null, error: validation.error || 'Archivo inválido.' }
      }

      const bucket = supabase.storage.from('project-files')
      const safeFileName = (file.name || 'archivo')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 120)
      const uniquePart =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().slice(0, 8)
          : (() => {
              const bytes = new Uint8Array(4)
              crypto.getRandomValues(bytes)
              return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
            })()
      const fileKey = `${projectId}/${Date.now()}-${uniquePart}-${safeFileName}`

      // 1. Subir al bucket privado `project-files`
      const uploadRes = await bucket.upload(fileKey, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || 'application/octet-stream',
      })
      if (uploadRes.error) {
        return {
          data: null,
          error: uploadRes.error.message || 'No fue posible subir el archivo a Supabase Storage.',
        }
      }

      const uploadedKey = uploadRes.data?.path || fileKey
      const canonicalUrl = SUPABASE_URL
        ? `${SUPABASE_URL}/storage/v1/object/project-files/${uploadedKey}`
        : uploadedKey

      // 2. Persistir el registro en PostgreSQL
      const payload = {
        project_id: projectId,
        name: file.name,
        file_key: uploadedKey,
        file_url: canonicalUrl,
        file_size: file.size,
        file_type: file.type || 'application/octet-stream',
        category,
        description: description.trim() || null,
        uploaded_by: uploadedBy.trim() || 'FoschiDesk_ Team',
        created_at: new Date().toISOString(),
      }

      const { data, error } = await db.from<ProjectFile>('project_files').insert([payload])

      if (error) {
        // Rollback en Storage si falla la inserción en DB
        await bucket.remove([uploadedKey]).catch(() => {})
        return { data: null, error: error.message || 'Error al registrar el archivo en la base de datos.' }
      }

      const created = (Array.isArray(data) ? data[0] : data) as ProjectFile
      const [signedCreated] = await resolveAdminSignedUrls([created])
      return { data: signedCreated || created }
    } catch (err: any) {
      console.error('[projectService] Error general en uploadProjectFile:', err)
      return { data: null, error: err?.message || 'Error inesperado durante la subida del archivo.' }
    }
  },

  /**
   * Elimina un archivo adjunto tanto de Supabase Storage como de PostgreSQL
   */
  async deleteProjectFile(fileId: string, fileKey?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from<ProjectFile>('project_files').delete().eq('id', fileId)

      if (error) {
        return { success: false, error: error.message || 'No fue posible eliminar el archivo.' }
      }

      if (fileKey) {
        try {
          const { error: storageErr } = await supabase.storage.from('project-files').remove([fileKey])
          if (storageErr) {
            console.warn('[projectService] Advertencia al eliminar de storage:', storageErr)
          }
        } catch (storageErr) {
          console.warn('[projectService] Advertencia al eliminar de storage:', storageErr)
        }
      }

      return { success: true }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error al eliminar el archivo.' }
    }
  },

  // ==========================================================================
  // OPERACIONES DE REGISTRO DE HORAS / TIME TRACKING (project_logs)
  // ==========================================================================

  /**
   * Obtiene todos los logs de horas vinculados a un proyecto
   */
  async getProjectLogs(projectId: string): Promise<ProjectLog[]> {
    try {
      const { data, error } = await db
        .from<ProjectLog>('project_logs')
        .select('*')
        .eq('project_id', projectId)
        .order('log_date', { ascending: false })

      if (error) {
        console.warn('[projectService] Error al obtener registros de horas:', error)
        return []
      }

      return (data as ProjectLog[]) || []
    } catch (err) {
      console.error('[projectService] Excepción en getProjectLogs:', err)
      return []
    }
  },

  /**
   * Registra un nuevo bloque de horas trabajadas para el proyecto
   */
  async createProjectLog(
    input: CreateProjectLogInput
  ): Promise<{ data: ProjectLog | null; error?: string }> {
    try {
      const hours = Math.max(0.1, Number(input.hours_spent) || 1)
      const rate = Math.max(0, Number(input.hourly_rate) || 35)

      const payload = {
        project_id: input.project_id,
        developer_name: input.developer_name.trim(),
        developer_email: input.developer_email?.trim() || null,
        task_title: input.task_title.trim(),
        task_category: input.task_category || 'desarrollo',
        hours_spent: hours,
        hourly_rate: rate,
        log_date: input.log_date || new Date().toISOString().split('T')[0],
        description: input.description?.trim() || null,
        status: input.status || 'completado',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      const { data, error } = await db.from<ProjectLog>('project_logs').insert([payload])

      if (error) {
        return { data: null, error: error.message || 'Error al registrar las horas trabajadas.' }
      }

      const created = Array.isArray(data) ? data[0] : data

      // Opcional: auto-sincronizar el gasto acumulado del proyecto en background
      this.syncProjectSpentFromLogs(input.project_id).catch(() => {})

      return { data: created as ProjectLog }
    } catch (err: any) {
      console.error('[projectService] Error al crear log de horas:', err)
      return { data: null, error: err?.message || 'Error al guardar el registro de tiempo.' }
    }
  },

  /**
   * Actualiza un registro existente de horas
   */
  async updateProjectLog(
    id: string,
    projectId: string,
    updates: Partial<CreateProjectLogInput>
  ): Promise<{ data: ProjectLog | null; error?: string }> {
    try {
      const payload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      }
      if (updates.developer_name !== undefined) payload.developer_name = updates.developer_name.trim()
      if (updates.developer_email !== undefined) payload.developer_email = updates.developer_email?.trim() || null
      if (updates.task_title !== undefined) payload.task_title = updates.task_title.trim()
      if (updates.task_category !== undefined) payload.task_category = updates.task_category
      if (updates.log_date !== undefined) payload.log_date = updates.log_date
      if (updates.description !== undefined) payload.description = updates.description?.trim() || null
      if (updates.status !== undefined) payload.status = updates.status

      if (updates.hours_spent !== undefined) {
        payload.hours_spent = Math.max(0.1, Number(updates.hours_spent))
      }
      if (updates.hourly_rate !== undefined) {
        payload.hourly_rate = Math.max(0, Number(updates.hourly_rate))
      }

      const { data, error } = await db
        .from<ProjectLog>('project_logs')
        .update(payload)
        .eq('id', id)
        .select()

      if (error) {
        return { data: null, error: error.message || 'Error al actualizar el registro de horas.' }
      }

      const updated = Array.isArray(data) ? data[0] : data
      this.syncProjectSpentFromLogs(projectId).catch(() => {})

      return { data: updated as ProjectLog }
    } catch (err: any) {
      return { data: null, error: err?.message || 'Error de conexión al actualizar horas.' }
    }
  },

  /**
   * Elimina un registro de horas
   */
  async deleteProjectLog(id: string, projectId?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await db.from<ProjectLog>('project_logs').delete().eq('id', id)

      if (error) {
        return { success: false, error: error.message || 'No fue posible eliminar el registro.' }
      }

      if (projectId) {
        this.syncProjectSpentFromLogs(projectId).catch(() => {})
      }

      return { success: true }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error al eliminar registro de horas.' }
    }
  },

  /**
   * Recalcula el gasto ejecutado en base a la sumatoria de costos en project_logs
   * y actualiza el campo `spent` del proyecto
   */
  async syncProjectSpentFromLogs(projectId: string): Promise<number> {
    try {
      const logs = await this.getProjectLogs(projectId)
      const calculatedSpent = logs.reduce((acc, log) => {
        const itemCost = Number(log.total_cost) || Number(log.hours_spent) * Number(log.hourly_rate) || 0
        return acc + itemCost
      }, 0)

      const roundedSpent = Math.max(0, Math.round(calculatedSpent))
      await db
        .from<Project>('projects')
        .update({ spent: roundedSpent, updated_at: new Date().toISOString() })
        .eq('id', projectId)

      return calculatedSpent
    } catch {
      return 0
    }
  },
}

export default projectService
