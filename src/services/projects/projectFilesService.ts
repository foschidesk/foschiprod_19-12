import db from '../supabaseClient'
import supabase, { SUPABASE_URL } from '../supabase'
import { getSessionAccessTokenAsync } from '../adminRole'
import { validateProjectFileSignature } from './fileValidation'
import type { ProjectFile, UploadProjectFileInput } from './types'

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

export const projectFilesService = {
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
}
