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
