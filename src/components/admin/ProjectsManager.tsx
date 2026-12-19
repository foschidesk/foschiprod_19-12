import { useState, useEffect, useMemo, useId, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FolderGit2,
  Plus,
  Search,
  RefreshCw,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Github,
  Edit3,
  Trash2,
  Eye,
  X,
  Code2,
  CheckSquare,
  Building2,
  Mail,
  AlertTriangle,
  Loader2,
  LayoutGrid,
  Table as TableIcon,
  Kanban,
  Sparkles,
  Share2,
  Copy,
  Check,
  MessageCircle,
  MessageSquare,
  ArrowRight,
  ArrowLeft,
  Bot,
  Send,
  Sliders,
  ShieldCheck,
  KeyRound,
  FolderArchive,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'
import { useAccessibleModal } from '../../hooks/useAccessibleModal'
import projectService, {
  Project,
  ProjectStatus,
  ProjectPriority,
  ProjectCategory,
  CreateProjectInput,
} from '../../services/projectService'
import { generateContent } from '../../services/aiService'
import ProjectFilesManager from './ProjectFilesManager'
import ProjectTimeTracker from './ProjectTimeTracker'
import ProjectFeedbackSection from '../portal/ProjectFeedbackSection'
import { APP_EVENTS } from '../../utils/appEvents'

const CATEGORIES: ProjectCategory[] = [
  'Desarrollo Web',
  'Inteligencia Artificial',
  'Cloud & DevOps',
  'E-commerce',
  'Mobile App',
  'Consultoría',
]

const KANBAN_COLUMNS: { id: ProjectStatus; title: string; color: string; border: string; bg: string }[] = [
  {
    id: 'planificacion',
    title: 'Planificación',
    color: 'text-amber-500',
    border: 'border-amber-500/30',
    bg: 'bg-amber-500/5',
  },
  {
    id: 'en_progreso',
    title: 'En Progreso',
    color: 'text-cyan-500',
    border: 'border-cyan-500/30',
    bg: 'bg-cyan-500/5',
  },
  {
    id: 'revision',
    title: 'En Revisión',
    color: 'text-purple-500',
    border: 'border-purple-500/30',
    bg: 'bg-purple-500/5',
  },
  {
    id: 'completado',
    title: 'Completado',
    color: 'text-emerald-500',
    border: 'border-emerald-500/30',
    bg: 'bg-emerald-500/5',
  },
]

const STATUS_LABELS: Record<ProjectStatus, { label: string; color: string; bgDark: string; bgLight: string }> = {
  planificacion: {
    label: 'Planificación',
    color: 'text-amber-500',
    bgDark: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
    bgLight: 'bg-amber-50 border-amber-200 text-amber-700',
  },
  en_progreso: {
    label: 'En Progreso',
    color: 'text-cyan-500',
    bgDark: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
    bgLight: 'bg-cyan-50 border-cyan-200 text-cyan-700',
  },
  revision: {
    label: 'En Revisión',
    color: 'text-purple-500',
    bgDark: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
    bgLight: 'bg-purple-50 border-purple-200 text-purple-700',
  },
  completado: {
    label: 'Completado',
    color: 'text-emerald-500',
    bgDark: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    bgLight: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  },
  pausado: {
    label: 'Pausado',
    color: 'text-gray-400',
    bgDark: 'bg-gray-500/10 border-gray-500/20 text-gray-400',
    bgLight: 'bg-gray-100 border-gray-200 text-gray-700',
  },
}

const PRIORITY_LABELS: Record<ProjectPriority, { label: string; badgeClass: string }> = {
  baja: { label: 'Baja', badgeClass: 'bg-slate-500/10 text-slate-400 border-slate-500/20' },
  media: { label: 'Media', badgeClass: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
  alta: { label: 'Alta', badgeClass: 'bg-orange-500/10 text-orange-400 border-orange-500/20' },
  critica: { label: 'Crítica', badgeClass: 'bg-red-500/10 text-red-400 border-red-500/20 font-bold' },
}

interface ProjectsManagerProps {
  onTotalCountChange?: (count: number) => void
}

export default function ProjectsManager({ onTotalCountChange }: ProjectsManagerProps) {
  const { theme } = useTheme()
  const toast = useToast()
  const navigate = useNavigate()
  const isDark = theme === 'dark'

  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Filters & Display
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [viewMode, setViewMode] = useState<'kanban' | 'grid' | 'table'>('kanban')

  // Drag and Drop State for Kanban
  const [draggingProjectId, setDraggingProjectId] = useState<string | null>(null)
  const [dragOverCol, setDragOverCol] = useState<ProjectStatus | null>(null)

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [selectedDetailProject, setSelectedDetailProject] = useState<Project | null>(null)
  const [detailActiveTab, setDetailActiveTab] = useState<'overview' | 'files' | 'time' | 'feedback'>('overview')
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // AI Sprint Report Generator State
  const [aiReportProject, setAiReportProject] = useState<Project | null>(null)
  const [reportTone, setReportTone] = useState<'ejecutivo' | 'sprint' | 'cliente'>('ejecutivo')
  const [reportPeriod, setReportPeriod] = useState<string>('Sprint Semanal')
  const [reportProvider, setReportProvider] = useState<'groq' | 'gemini'>('groq')
  const [isGeneratingReport, setIsGeneratingReport] = useState(false)
  const [generatedReport, setGeneratedReport] = useState<string | null>(null)
  const [activeReportTab, setActiveReportTab] = useState<'preview' | 'whatsapp' | 'email'>('preview')
  const [reportCopied, setReportCopied] = useState(false)

  // Client Portal Share Modal State
  const [sharePortalProject, setSharePortalProject] = useState<Project | null>(null)
  const [portalCopied, setPortalCopied] = useState(false)
  const [isRegeneratingToken, setIsRegeneratingToken] = useState(false)

  // Form Fields
  const [formTitle, setFormTitle] = useState('')
  const [formClientName, setFormClientName] = useState('')
  const [formClientEmail, setFormClientEmail] = useState('')
  const [formCategory, setFormCategory] = useState<ProjectCategory>('Desarrollo Web')
  const [formStatus, setFormStatus] = useState<ProjectStatus>('planificacion')
  const [formPriority, setFormPriority] = useState<ProjectPriority>('media')
  const [formBudget, setFormBudget] = useState<string>('0')
  const [formSpent, setFormSpent] = useState<string>('0')
  const [formProgress, setFormProgress] = useState<number>(0)
  const [formStartDate, setFormStartDate] = useState<string>('')
  const [formDeadline, setFormDeadline] = useState<string>('')
  const [formDescription, setFormDescription] = useState<string>('')
  const [formTechInput, setFormTechInput] = useState<string>('')
  const [formTechs, setFormTechs] = useState<string[]>([])
  const [formDeliverableInput, setFormDeliverableInput] = useState<string>('')
  const [formDeliverables, setFormDeliverables] = useState<string[]>([])
  const [formRepoUrl, setFormRepoUrl] = useState<string>('')
  const [formLiveUrl, setFormLiveUrl] = useState<string>('')
  const [formNotes, setFormNotes] = useState<string>('')

  const searchInputId = useId()
  const aiReportModalRef = useRef<HTMLDivElement>(null)
  const sharePortalModalRef = useRef<HTMLDivElement>(null)
  const formModalRef = useRef<HTMLDivElement>(null)
  const detailModalRef = useRef<HTMLDivElement>(null)
  const deleteModalRef = useRef<HTMLDivElement>(null)

  useAccessibleModal(Boolean(aiReportProject), aiReportModalRef, () => setAiReportProject(null))
  useAccessibleModal(Boolean(sharePortalProject), sharePortalModalRef, () => setSharePortalProject(null))
  useAccessibleModal(isFormOpen, formModalRef, () => setIsFormOpen(false))
  useAccessibleModal(Boolean(selectedDetailProject), detailModalRef, () => setSelectedDetailProject(null))
  useAccessibleModal(Boolean(deletingProject), deleteModalRef, () => setDeletingProject(null))

  // Load Projects from PostgreSQL
  const fetchProjects = async (isManual = false) => {
    if (isManual) setRefreshing(true)
    else setLoading(true)
    setError(null)

    try {
      const data = await projectService.getProjects()
      setProjects(data)
      if (onTotalCountChange) {
        onTotalCountChange(data.length)
      }
    } catch (err: any) {
      setError(err?.message || 'Error al conectar con la base de datos de proyectos.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchProjects()
    const handleProjectCreated = () => fetchProjects(true)
    window.addEventListener(APP_EVENTS.PROJECT_CREATED, handleProjectCreated)
    return () => {
      window.removeEventListener(APP_EVENTS.PROJECT_CREATED, handleProjectCreated)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Open Form for Create
  const handleOpenCreate = () => {
    setEditingProject(null)
    setFormTitle('')
    setFormClientName('')
    setFormClientEmail('')
    setFormCategory('Desarrollo Web')
    setFormStatus('planificacion')
    setFormPriority('media')
    setFormBudget('0')
    setFormSpent('0')
    setFormProgress(0)
    setFormStartDate(new Date().toISOString().split('T')[0])
    setFormDeadline('')
    setFormDescription('')
    setFormTechs(['React', 'TypeScript', 'PostgreSQL'])
    setFormDeliverables(['Diseño y arquitectura', 'Desarrollo MVP'])
    setFormRepoUrl('')
    setFormLiveUrl('')
    setFormNotes('')
    setIsFormOpen(true)
  }

  // Open Form for Edit
  const handleOpenEdit = (p: Project) => {
    setEditingProject(p)
    setFormTitle(p.title)
    setFormClientName(p.client_name)
    setFormClientEmail(p.client_email || '')
    setFormCategory(p.category)
    setFormStatus(p.status)
    setFormPriority(p.priority)
    setFormBudget(String(p.budget || 0))
    setFormSpent(String(p.spent || 0))
    setFormProgress(p.progress || 0)
    setFormStartDate(p.start_date || '')
    setFormDeadline(p.deadline || '')
    setFormDescription(p.description || '')
    setFormTechs(p.technologies || [])
    setFormDeliverables(p.deliverables || [])
    setFormRepoUrl(p.repository_url || '')
    setFormLiveUrl(p.live_url || '')
    setFormNotes(p.notes || '')
    setIsFormOpen(true)
  }

  // Tech chip addition
  const handleAddTech = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return
    e.preventDefault()
    const clean = formTechInput.trim()
    if (clean && !formTechs.includes(clean)) {
      setFormTechs([...formTechs, clean])
      setFormTechInput('')
    }
  }

  const handleRemoveTech = (t: string) => {
    setFormTechs(formTechs.filter((item) => item !== t))
  }

  // Deliverable addition
  const handleAddDeliverable = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return
    e.preventDefault()
    const clean = formDeliverableInput.trim()
    if (clean && !formDeliverables.includes(clean)) {
      setFormDeliverables([...formDeliverables, clean])
      setFormDeliverableInput('')
    }
  }

  const handleRemoveDeliverable = (d: string) => {
    setFormDeliverables(formDeliverables.filter((item) => item !== d))
  }

  // Submit Form (Create / Edit)
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formTitle.trim() || !formClientName.trim()) {
      const msg = 'El título del proyecto y el nombre del cliente son obligatorios.'
      setError(msg)
      toast.error(msg)
      return
    }

    setIsSubmitting(true)
    setError(null)

    const payload: CreateProjectInput = {
      title: formTitle,
      client_name: formClientName,
      client_email: formClientEmail || undefined,
      category: formCategory,
      status: formStatus,
      priority: formPriority,
      budget: Number(formBudget) || 0,
      spent: Number(formSpent) || 0,
      progress: formProgress,
      start_date: formStartDate || undefined,
      deadline: formDeadline || undefined,
      description: formDescription || undefined,
      technologies: formTechs,
      deliverables: formDeliverables,
      repository_url: formRepoUrl || undefined,
      live_url: formLiveUrl || undefined,
      notes: formNotes || undefined,
    }

    try {
      if (editingProject) {
        const res = await projectService.updateProject(editingProject.id, payload)
        if (res.error) {
          setError(res.error)
          toast.error(res.error)
        } else if (res.data) {
          setProjects((prev) => prev.map((p) => (p.id === editingProject.id ? res.data! : p)))
          const msg = `Proyecto "${formTitle}" actualizado exitosamente.`
          setSuccessMsg(msg)
          toast.success(msg)
          setIsFormOpen(false)
        }
      } else {
        const res = await projectService.createProject(payload)
        if (res.error) {
          setError(res.error)
          toast.error(res.error)
        } else if (res.data) {
          setProjects([res.data, ...projects])
          const msg = `Proyecto "${formTitle}" creado y almacenado en PostgreSQL.`
          setSuccessMsg(msg)
          toast.success(msg)
          setIsFormOpen(false)
          if (onTotalCountChange) onTotalCountChange(projects.length + 1)
        }
      }
      setTimeout(() => setSuccessMsg(null), 4000)
    } catch (err: any) {
      const msg = err?.message || 'Error al guardar los cambios en la base de datos.'
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Kanban: Move Column Handler
  const handleMoveColumn = async (projectId: string, newStatus: ProjectStatus) => {
    const target = projects.find((p) => p.id === projectId)
    if (!target || target.status === newStatus) return

    // Auto-adjust progress if moving to/from completed
    let newProgress = target.progress
    if (newStatus === 'completado' && target.progress < 100) {
      newProgress = 100
    } else if (newStatus !== 'completado' && target.progress === 100) {
      newProgress = 90
    }

    // Optimistic update
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, status: newStatus, progress: newProgress } : p))
    )

    try {
      const res = await projectService.updateProject(projectId, { status: newStatus, progress: newProgress })
      if (res.error || !res.data) {
        setProjects((prev) =>
          prev.map((p) => (p.id === projectId ? { ...p, status: target.status, progress: target.progress } : p))
        )
        const msg = res.error || 'No se pudo actualizar el estado del proyecto.'
        setError(msg)
        toast.error(msg)
      } else {
        const msg = `Proyecto movido a "${STATUS_LABELS[newStatus]?.label || newStatus}".`
        setSuccessMsg(msg)
        toast.success(msg)
        setTimeout(() => setSuccessMsg(null), 3000)
      }
    } catch {
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, status: target.status, progress: target.progress } : p))
      )
      const msg = 'Error de conexión al mover el proyecto.'
      setError(msg)
      toast.error(msg)
    } finally {
      setDraggingProjectId(null)
      setDragOverCol(null)
    }
  }

  // Quick Progress Step (+/- 10%)
  const handleQuickProgress = async (project: Project, delta: number) => {
    const nextVal = Math.min(100, Math.max(0, project.progress + delta))
    const nextStatus: ProjectStatus =
      nextVal === 100
        ? 'completado'
        : project.status === 'completado' && nextVal < 100
        ? 'en_progreso'
        : project.status

    setProjects((prev) =>
      prev.map((p) => (p.id === project.id ? { ...p, progress: nextVal, status: nextStatus } : p))
    )

    const ok = await projectService.updateProgress(project.id, nextVal, nextStatus)
    if (!ok) {
      setProjects((prev) =>
        prev.map((p) => (p.id === project.id ? { ...p, progress: project.progress, status: project.status } : p))
      )
      const msg = 'No fue posible actualizar el progreso del proyecto.'
      setError(msg)
      toast.error(msg)
    }
  }

  // Delete Project
  const handleDeleteConfirm = async () => {
    if (!deletingProject) return
    setIsSubmitting(true)
    try {
      const res = await projectService.deleteProject(deletingProject.id)
      if (res.success) {
        setProjects((prev) => prev.filter((p) => p.id !== deletingProject.id))
        const msg = `Proyecto "${deletingProject.title}" eliminado correctamente.`
        setSuccessMsg(msg)
        toast.success(msg)
        if (onTotalCountChange) onTotalCountChange(projects.length - 1)
        setDeletingProject(null)
        if (selectedDetailProject?.id === deletingProject.id) {
          setSelectedDetailProject(null)
        }
        setTimeout(() => setSuccessMsg(null), 4000)
      } else {
        const msg = res.error || 'No fue posible eliminar el proyecto.'
        setError(msg)
        toast.error(msg)
      }
    } catch (err: any) {
      const msg = err?.message || 'Error de conexión al eliminar.'
      setError(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Open AI Sprint Report Modal
  const handleOpenAiReport = (project: Project) => {
    setAiReportProject(project)
    setGeneratedReport(null)
    setActiveReportTab('preview')
    setReportCopied(false)
  }

  // Generate Sprint Report with AI (ai-proxy)
  const handleGenerateReport = async () => {
    if (!aiReportProject) return
    setIsGeneratingReport(true)
    setError(null)

    const prompt = `Actúa como el Director de Proyectos e Ingeniería de FoschiDesk_.
Genera un Reporte Ejecutivo y Sprint Update oficial en español para nuestro cliente:
- Proyecto: "${aiReportProject.title}"
- Cliente: "${aiReportProject.client_name}"
- Categoría: ${aiReportProject.category}
- Estado Actual: ${STATUS_LABELS[aiReportProject.status]?.label || aiReportProject.status}
- Prioridad: ${aiReportProject.priority}
- Progreso Real: ${aiReportProject.progress}%
- Presupuesto Contratado: $${Number(aiReportProject.budget || 0).toLocaleString()} USD
- Presupuesto Ejecutado: $${Number(aiReportProject.spent || 0).toLocaleString()} USD
- Fecha Inicio: ${aiReportProject.start_date || 'N/A'} | Fecha Entrega: ${aiReportProject.deadline || 'N/A'}
- Entregables e Hitos: ${aiReportProject.deliverables?.join(', ') || 'Hitos del sprint'}
- Tecnologías: ${aiReportProject.technologies?.join(', ') || 'Stack tecnológico'}${
      reportTone !== 'cliente' ? `\n- Notas Internas: ${aiReportProject.notes || 'Ninguna'}` : ''
    }

Parámetros del informe:
- Tono: ${reportTone === 'ejecutivo' ? 'Ejecutivo, formal y de alto nivel' : reportTone === 'sprint' ? 'Ágil, métrico y orientado a entregas técnicas' : 'Cercano, cordial y transparente para el cliente'}
- Periodo: ${reportPeriod}

Estructura obligatoria del reporte:
1. 📋 Resumen Ejecutivo de Estado
2. 🚀 Entregables y Logros Alcanzados en el Periodo
3. 📊 Balance de Presupuesto y Cronograma
4. 🎯 Próximos Pasos Prioritarios para el Siguiente Sprint
5. 💬 Mensaje de Resumen Directo (Un texto corto y amigable listo para pegar directamente en WhatsApp o correo electrónico para el cliente).

Genera el reporte profesional con formato markdown limpio y emojis estructurados:`

    try {
      const text = await generateContent({
        prompt,
        provider: reportProvider,
        temperature: 0.7,
        maxTokens: 3000,
      })
      setGeneratedReport(text)
    } catch (err: any) {
      console.warn('Fallback a reporte estructurado local:', err)
      // High-quality fallback template if proxy has network latency
      const fallbackReport = `# 🚀 Sprint Update: ${aiReportProject.title}
**Cliente:** ${aiReportProject.client_name}  
**Periodo:** ${reportPeriod} | **Estado:** ${STATUS_LABELS[aiReportProject.status]?.label} (${aiReportProject.progress}% completado)

---

### 📋 1. Resumen Ejecutivo
Nos complace compartir el avance del proyecto **${aiReportProject.title}**. Durante este periodo, el equipo de FoschiDesk_ ha mantenido un ritmo de ejecución constante, alcanzando un progreso global del **${aiReportProject.progress}%**.

### 🚀 2. Entregables y Logros Alcanzados
${aiReportProject.deliverables?.map((d) => `- ✅ **${d}**: implementado y validado en entorno de pruebas.`).join('\n') || '- Módulos base y arquitectura configurada.'}
- Stack validado: ${aiReportProject.technologies?.join(', ') || 'Tecnologías core'}.

### 📊 3. Balance de Presupuesto y Cronograma
- **Presupuesto Total:** $${Number(aiReportProject.budget || 0).toLocaleString()} USD
- **Gasto Ejecutado:** $${Number(aiReportProject.spent || 0).toLocaleString()} USD (Margen saludable)
- **Fecha Estimada de Entrega:** ${aiReportProject.deadline ? new Date(aiReportProject.deadline).toLocaleDateString('es-ES') : 'En cronograma'}

### 🎯 4. Próximos Pasos (Siguiente Sprint)
- Integración continua y pruebas de carga finales.
- Sesión de demostración guiada con el equipo de ${aiReportProject.client_name}.
- Verificación de seguridad y optimizaciones de despliegue.

---

### 💬 Mensaje Listo para WhatsApp / Email
*Hola ${aiReportProject.client_name}! Te compartimos el resumen semanal de "${aiReportProject.title}". Ya alcanzamos el ${aiReportProject.progress}% de avance con los hitos principales validados. Puedes revisar el portal en tiempo real o coordinar cualquier ajuste. Saludos del equipo de FoschiDesk_!*`

      setGeneratedReport(fallbackReport)
    } finally {
      setIsGeneratingReport(false)
    }
  }

  // Extract WhatsApp friendly text
  const extractWhatsAppText = (fullReport: string): string => {
    const parts = fullReport.split(/### 💬|💬 Mensaje Listo/i)
    if (parts.length > 1) {
      return parts[1].replace(/^[*\s]+|[*\s]+$/g, '').trim()
    }
    return fullReport.substring(0, 500) + '...'
  }

  const handleCopyReport = (content: string) => {
    navigator.clipboard.writeText(content)
    setReportCopied(true)
    toast.success('Reporte copiado al portapapeles.')
    setTimeout(() => setReportCopied(false), 2500)
  }

  // Client Portal Share (never fall back to internal project UUID)
  const getPortalUrl = (p: Project) => {
    if (!p.client_token) return ''
    const origin = window.location.origin
    return `${origin}/portal/${p.client_token}`
  }

  const handleRegenerateToken = async () => {
    if (!sharePortalProject) return
    setIsRegeneratingToken(true)
    try {
      const rotated = await projectService.regenerateClientToken(sharePortalProject.id)
      if (rotated) {
        setSharePortalProject({
          ...sharePortalProject,
          client_token: rotated.token,
          client_token_expires_at: rotated.expiresAt,
        })
        setProjects((prev) =>
          prev.map((p) =>
            p.id === sharePortalProject.id
              ? { ...p, client_token: rotated.token, client_token_expires_at: rotated.expiresAt }
              : p
          )
        )
        const msg = 'Nuevo token criptográfico generado (vigente por 90 días). Los enlaces anteriores han sido invalidados.'
        setSuccessMsg(msg)
        toast.success(msg)
        setTimeout(() => setSuccessMsg(null), 4000)
      } else {
        toast.error('No se pudo rotar el token del portal.')
      }
    } catch {
      toast.error('Error de conexión al regenerar el token.')
    } finally {
      setIsRegeneratingToken(false)
    }
  }

  // Filtered Projects List
  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim()
        const matchTitle = p.title.toLowerCase().includes(q)
        const matchClient = p.client_name.toLowerCase().includes(q)
        const matchDesc = p.description?.toLowerCase().includes(q)
        const matchTech = p.technologies?.some((t) => t.toLowerCase().includes(q))
        if (!matchTitle && !matchClient && !matchDesc && !matchTech) return false
      }
      return true
    })
  }, [projects, statusFilter, categoryFilter, searchTerm])

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const total = projects.length
    const active = projects.filter((p) => p.status === 'en_progreso' || p.status === 'revision').length
    const completed = projects.filter((p) => p.status === 'completado').length
    const totalBudget = projects.reduce((acc, p) => acc + (Number(p.budget) || 0), 0)
    const totalSpent = projects.reduce((acc, p) => acc + (Number(p.spent) || 0), 0)
    const avgProgress = total > 0 ? Math.round(projects.reduce((acc, p) => acc + (p.progress || 0), 0) / total) : 0
    return { total, active, completed, totalBudget, totalSpent, avgProgress }
  }, [projects])

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className={`p-6 sm:p-8 rounded-3xl border transition-all ${
        isDark
          ? 'bg-gradient-to-br from-gray-900/90 via-gray-900/70 to-gray-950/90 border-gray-800'
          : 'bg-gradient-to-br from-white via-slate-50 to-indigo-50/40 border-slate-200 shadow-sm'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20 shrink-0">
              <FolderGit2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className={`text-xl sm:text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Gestión de Proyectos FoschiDesk_
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                  Kanban • IA Reports • Client Portal
                </span>
              </div>
              <p className={`text-xs sm:text-sm mt-1 leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                Control integral de proyectos con tablero interactivo Drag & Drop, generación de Sprint Updates con IA y portales de cliente con enlaces seguros.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => fetchProjects(true)}
              disabled={refreshing || loading}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                isDark
                  ? 'bg-gray-800/80 hover:bg-gray-700 border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
              }`}
              title="Recargar datos desde PostgreSQL"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Recargando...' : 'Recargar'}</span>
            </button>

            <button
              onClick={handleOpenCreate}
              className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:via-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-lg shadow-cyan-500/25 transition-all flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Proyecto</span>
            </button>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-dashed border-gray-700/40 dark:border-gray-800">
          <div className={`p-3.5 rounded-2xl border ${
            isDark ? 'bg-gray-950/40 border-gray-800/80' : 'bg-white/80 border-slate-200/80'
          }`}>
            <span className={`text-[11px] font-medium block mb-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Total Proyectos
            </span>
            <div className="flex items-baseline gap-2">
              <span className={`text-2xl font-bold font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {metrics.total}
              </span>
              <span className="text-xs text-gray-400">en cartera</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border ${
            isDark ? 'bg-cyan-950/20 border-cyan-800/30' : 'bg-cyan-50/50 border-cyan-200/60'
          }`}>
            <span className="text-[11px] font-medium block mb-1 text-cyan-600 dark:text-cyan-400">
              En Ejecución Activa
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-cyan-600 dark:text-cyan-400">
                {metrics.active}
              </span>
              <span className="text-xs text-cyan-500/80">en progreso/rev.</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border ${
            isDark ? 'bg-emerald-950/20 border-emerald-800/30' : 'bg-emerald-50/50 border-emerald-200/60'
          }`}>
            <span className="text-[11px] font-medium block mb-1 text-emerald-600 dark:text-emerald-400">
              Presupuesto Global
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                ${metrics.totalBudget.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </span>
              <span className="text-xs text-emerald-500/80">USD</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border ${
            isDark ? 'bg-purple-950/20 border-purple-800/30' : 'bg-purple-50/50 border-purple-200/60'
          }`}>
            <span className="text-[11px] font-medium block mb-1 text-purple-600 dark:text-purple-400">
              Progreso Promedio
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400">
                {metrics.avgProgress}%
              </span>
              <span className="text-xs text-purple-500/80">{metrics.completed} finalizados</span>
            </div>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className={`p-4 rounded-2xl flex items-start gap-3 text-xs border animate-fade-in ${
          isDark ? 'bg-red-950/50 border-red-800/60 text-red-300' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold block mb-0.5">Atención</span>
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-xs font-bold px-1.5 opacity-70 hover:opacity-100">
            ×
          </button>
        </div>
      )}

      {successMsg && (
        <div className={`p-4 rounded-2xl flex items-start gap-3 text-xs border animate-fade-in ${
          isDark ? 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold block mb-0.5">Operación Completada</span>
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-xs font-bold px-1.5 opacity-70 hover:opacity-100">
            ×
          </button>
        </div>
      )}

      {/* Toolbar: Search, Filters & View Mode */}
      <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
        isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
      }`}>
        <div className="flex flex-col sm:flex-row items-center gap-2.5 flex-1">
          {/* Search */}
          <div className="relative w-full sm:w-72">
            <label htmlFor={searchInputId} className="sr-only">Buscar proyectos</label>
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id={searchInputId}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por proyecto, cliente o tecnología..."
              className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                isDark
                  ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500 focus:ring-cyan-500/20'
                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:ring-cyan-500/20'
              }`}
            />
          </div>

          {/* Status Select */}
          <div className="w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-medium border transition-all focus:outline-none focus:ring-2 ${
                isDark
                  ? 'bg-gray-950/80 border-gray-700 text-gray-300 focus:border-cyan-500 focus:ring-cyan-500/20'
                  : 'bg-slate-50 border-slate-300 text-slate-700 focus:border-cyan-500 focus:ring-cyan-500/20'
              }`}
            >
              <option value="all">Todos los Estados</option>
              <option value="planificacion">Planificación</option>
              <option value="en_progreso">En Progreso</option>
              <option value="revision">En Revisión</option>
              <option value="completado">Completados</option>
              <option value="pausado">Pausados</option>
            </select>
          </div>

          {/* Category Select */}
          <div className="w-full sm:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-medium border transition-all focus:outline-none focus:ring-2 ${
                isDark
                  ? 'bg-gray-950/80 border-gray-700 text-gray-300 focus:border-cyan-500 focus:ring-cyan-500/20'
                  : 'bg-slate-50 border-slate-300 text-slate-700 focus:border-cyan-500 focus:ring-cyan-500/20'
              }`}
            >
              <option value="all">Todas las Categorías</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* View Mode Toggle: Kanban / Grid / Table */}
        <div className="flex items-center gap-1 self-end md:self-auto p-1 rounded-xl bg-gray-100 dark:bg-gray-950 border border-slate-200 dark:border-gray-800">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            title="Tablero Kanban (Drag & Drop)"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
              viewMode === 'kanban'
                ? 'bg-white dark:bg-gray-800 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            title="Vista de Cuadrícula"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-gray-800 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tarjetas</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            title="Vista de Tabla"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
              viewMode === 'table'
                ? 'bg-white dark:bg-gray-800 text-cyan-600 dark:text-cyan-400 shadow-xs'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tabla</span>
          </button>
        </div>
      </div>

      {/* Projects Content */}
      {loading ? (
        <div className="py-20 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-500 mx-auto" />
          <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
            Cargando proyectos desde PostgreSQL...
          </p>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className={`p-12 text-center rounded-3xl border ${
          isDark ? 'bg-gray-900/40 border-gray-800' : 'bg-white border-slate-200'
        }`}>
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 flex items-center justify-center mx-auto text-indigo-500 mb-3">
            <FolderGit2 className="w-7 h-7" />
          </div>
          <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            No se encontraron proyectos
          </h3>
          <p className={`text-xs max-w-md mx-auto mt-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
            {searchTerm || statusFilter !== 'all' || categoryFilter !== 'all'
              ? 'Intenta restablecer los filtros para ver todos los proyectos registrados.'
              : 'Comienza creando el primer proyecto para llevar el control de entregables y presupuestos.'}
          </p>
          <button
            onClick={handleOpenCreate}
            className="mt-4 px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-500/20 inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Crear Primer Proyecto</span>
          </button>
        </div>
      ) : viewMode === 'kanban' ? (
        /* ======================================================== */
        /* KANBAN BOARD VIEW (DRAG & DROP)                          */
        /* ======================================================== */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
          {KANBAN_COLUMNS.map((col) => {
            const colProjects = filteredProjects.filter((p) => p.status === col.id)
            const colBudget = colProjects.reduce((acc, curr) => acc + (Number(curr.budget) || 0), 0)
            const isOver = dragOverCol === col.id

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (dragOverCol !== col.id) setDragOverCol(col.id)
                }}
                onDragLeave={() => {
                  if (dragOverCol === col.id) setDragOverCol(null)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  const pId = e.dataTransfer.getData('text/plain') || draggingProjectId
                  if (pId) handleMoveColumn(pId, col.id)
                }}
                className={`rounded-3xl border p-4 transition-all duration-200 flex flex-col min-h-[500px] ${
                  isOver
                    ? isDark
                      ? 'border-cyan-500 bg-cyan-950/20 ring-2 ring-cyan-500/30'
                      : 'border-cyan-500 bg-cyan-50/60 ring-2 ring-cyan-500/30'
                    : isDark
                    ? 'bg-gray-900/50 border-gray-800/90'
                    : 'bg-slate-100/70 border-slate-200'
                }`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-3 border-b border-gray-700/30 dark:border-gray-800 mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${
                      col.id === 'planificacion'
                        ? 'bg-amber-400'
                        : col.id === 'en_progreso'
                        ? 'bg-cyan-400 animate-pulse'
                        : col.id === 'revision'
                        ? 'bg-purple-400'
                        : 'bg-emerald-400'
                    }`} />
                    <h3 className={`text-xs font-bold uppercase tracking-wider ${col.color}`}>
                      {col.title}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                      {colProjects.length}
                    </span>
                  </div>

                  <span className="text-[10px] font-mono text-gray-400">
                    ${colBudget.toLocaleString()}
                  </span>
                </div>

                {/* Column Cards */}
                <div className="space-y-3 flex-1">
                  {colProjects.map((p) => {
                    const priorityMeta = PRIORITY_LABELS[p.priority] || PRIORITY_LABELS.media
                    const isDragging = draggingProjectId === p.id

                    return (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', p.id)
                          setDraggingProjectId(p.id)
                        }}
                        onDragEnd={() => {
                          setDraggingProjectId(null)
                          setDragOverCol(null)
                        }}
                        className={`rounded-2xl border p-4 transition-all cursor-grab active:cursor-grabbing hover:shadow-md ${
                          isDragging
                            ? 'opacity-40 scale-95 border-dashed border-cyan-500'
                            : isDark
                            ? 'bg-gray-900 border-gray-800 hover:border-gray-700'
                            : 'bg-white border-slate-200 shadow-xs hover:border-slate-300'
                        }`}
                      >
                        {/* Top: Category & Priority */}
                        <div className="flex items-center justify-between gap-1 mb-2">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400 truncate max-w-[130px]">
                            {p.category}
                          </span>
                          <span className={`text-[10px] px-2 py-0.2 rounded border ${priorityMeta.badgeClass}`}>
                            {priorityMeta.label}
                          </span>
                        </div>

                        {/* Title & Client */}
                        <h4
                          onClick={() => setSelectedDetailProject(p)}
                          className={`font-bold text-xs line-clamp-2 cursor-pointer transition-colors ${
                            isDark ? 'text-white hover:text-cyan-400' : 'text-slate-900 hover:text-cyan-600'
                          }`}
                        >
                          {p.title}
                        </h4>

                        <div className="flex items-center gap-1.5 mt-1 text-[11px] text-gray-400">
                          <Building2 className="w-3 h-3 text-cyan-500 shrink-0" />
                          <span className="truncate">{p.client_name}</span>
                        </div>

                        {/* Progress */}
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-[10px] mb-1">
                            <span className="text-gray-400">Progreso</span>
                            <span className="font-mono font-bold text-cyan-500">{p.progress}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full"
                              style={{ width: `${p.progress}%` }}
                            />
                          </div>
                        </div>

                        {/* Quick action buttons on card */}
                        <div className="flex items-center justify-between gap-1 mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800/80">
                          {/* Column navigation arrows */}
                          <div className="flex items-center gap-0.5">
                            {col.id !== 'planificacion' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const idx = KANBAN_COLUMNS.findIndex((c) => c.id === col.id)
                                  if (idx > 0) handleMoveColumn(p.id, KANBAN_COLUMNS[idx - 1].id)
                                }}
                                className="w-5 h-5 rounded hover:bg-gray-200 dark:hover:bg-gray-800 flex items-center justify-center text-gray-400 hover:text-white text-xs"
                                title="Mover a columna anterior"
                              >
                                ←
                              </button>
                            )}
                            {col.id !== 'completado' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const idx = KANBAN_COLUMNS.findIndex((c) => c.id === col.id)
                                  if (idx < KANBAN_COLUMNS.length - 1) handleMoveColumn(p.id, KANBAN_COLUMNS[idx + 1].id)
                                }}
                                className="w-5 h-5 rounded hover:bg-gray-200 dark:hover:bg-gray-800 flex items-center justify-center text-gray-400 hover:text-white text-xs"
                                title="Mover a columna siguiente"
                              >
                                →
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {/* Storage Files */}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDetailProject(p)
                                setDetailActiveTab('files')
                              }}
                              className="p-1 rounded-md text-purple-400 hover:bg-purple-500/10 transition-colors"
                              title="Archivos y Mockups (Storage)"
                            >
                              <FolderArchive className="w-3.5 h-3.5" />
                            </button>

                            {/* Time Tracking */}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDetailProject(p)
                                setDetailActiveTab('time')
                              }}
                              className="p-1 rounded-md text-cyan-400 hover:bg-cyan-500/10 transition-colors"
                              title="Control de Horas (Time Tracking)"
                            >
                              <Clock className="w-3.5 h-3.5" />
                            </button>

                            {/* Client Feedback & Reviews */}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDetailProject(p)
                                setDetailActiveTab('feedback')
                              }}
                              className="p-1 rounded-md text-amber-400 hover:bg-amber-500/10 transition-colors"
                              title="Feedback y Aprobaciones del Cliente"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>

                            {/* AI Sprint Report */}
                            <button
                              type="button"
                              onClick={() => handleOpenAiReport(p)}
                              className="p-1 rounded-md text-purple-400 hover:bg-purple-500/10 transition-colors"
                              title="Generar Sprint Update con IA"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                            </button>

                            {/* Client Portal Link */}
                            <button
                              type="button"
                              onClick={() => setSharePortalProject(p)}
                              className="p-1 rounded-md text-cyan-400 hover:bg-cyan-500/10 transition-colors"
                              title="Compartir Portal de Cliente"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Edit */}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(p)}
                              className="p-1 rounded-md text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                              title="Editar"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}

                  {colProjects.length === 0 && (
                    <div className="py-10 text-center border-2 border-dashed border-gray-700/30 dark:border-gray-800/80 rounded-2xl text-[11px] text-gray-400">
                      Arrastra proyectos aquí
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : viewMode === 'grid' ? (
        /* ======================================================== */
        /* GRID VIEW                                                */
        /* ======================================================== */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProjects.map((p) => {
            const statusMeta = STATUS_LABELS[p.status] || STATUS_LABELS.planificacion
            const priorityMeta = PRIORITY_LABELS[p.priority] || PRIORITY_LABELS.media

            return (
              <div
                key={p.id}
                className={`rounded-3xl border p-5 flex flex-col justify-between transition-all duration-200 hover:shadow-xl group ${
                  isDark
                    ? 'bg-gray-900/70 border-gray-800 hover:border-gray-700 hover:bg-gray-900/95'
                    : 'bg-white border-slate-200 shadow-xs hover:border-slate-300 hover:shadow-slate-200/60'
                }`}
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 border border-indigo-500/20 truncate">
                      {p.category}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${priorityMeta.badgeClass}`}>
                        {priorityMeta.label}
                      </span>
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                        isDark ? statusMeta.bgDark : statusMeta.bgLight
                      }`}>
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>

                  {/* Title & Client */}
                  <h3
                    onClick={() => setSelectedDetailProject(p)}
                    className={`font-bold text-base line-clamp-1 cursor-pointer transition-colors ${
                      isDark ? 'text-white group-hover:text-cyan-400' : 'text-slate-900 group-hover:text-cyan-600'
                    }`}
                  >
                    {p.title}
                  </h3>

                  <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-500 dark:text-gray-400">
                    <Building2 className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                    <span className="font-medium truncate">{p.client_name}</span>
                  </div>

                  {/* Description */}
                  {p.description && (
                    <p className={`text-xs mt-2.5 line-clamp-2 leading-relaxed ${
                      isDark ? 'text-gray-400' : 'text-slate-600'
                    }`}>
                      {p.description}
                    </p>
                  )}

                  {/* Progress Bar with Quick Action */}
                  <div className="mt-4 pt-4 border-t border-dashed border-gray-700/40 dark:border-gray-800/80">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className={`font-medium ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                        Progreso General
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickProgress(p, -10)}
                          className="w-5 h-5 rounded bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 flex items-center justify-center text-xs font-bold leading-none"
                          title="-10% progreso"
                        >
                          -
                        </button>
                        <span className="font-mono font-bold text-xs text-cyan-600 dark:text-cyan-400">
                          {p.progress}%
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickProgress(p, 10)}
                          className="w-5 h-5 rounded bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 flex items-center justify-center text-xs font-bold leading-none"
                          title="+10% progreso"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-full transition-all duration-300"
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                  </div>

                  {/* Budget & Deadline metrics */}
                  <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                    <div className={`p-2 rounded-xl border ${
                      isDark ? 'bg-gray-950/40 border-gray-800/60' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <span className="text-[10px] text-gray-400 block">Presupuesto</span>
                      <span className={`font-mono font-bold text-xs ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        ${Number(p.budget || 0).toLocaleString()} <span className="text-[10px] font-normal text-gray-400">USD</span>
                      </span>
                    </div>

                    <div className={`p-2 rounded-xl border ${
                      isDark ? 'bg-gray-950/40 border-gray-800/60' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <span className="text-[10px] text-gray-400 block">Entrega</span>
                      <span className={`font-medium text-xs flex items-center gap-1 ${
                        isDark ? 'text-gray-300' : 'text-slate-700'
                      }`}>
                        <Calendar className="w-3 h-3 text-cyan-500" />
                        <span>{p.deadline ? new Date(p.deadline).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : 'Sin fecha'}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="flex items-center justify-between gap-2 mt-5 pt-3 border-t border-gray-200 dark:border-gray-800/80">
                  <div className="flex items-center gap-1">
                    {/* AI Sprint Report */}
                    <button
                      type="button"
                      onClick={() => handleOpenAiReport(p)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-purple-500/10 text-purple-400 hover:bg-purple-500/20 border border-purple-500/20 flex items-center gap-1.5 transition-all"
                      title="Generar Sprint Update con IA"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Reporte IA</span>
                    </button>

                    {/* Client Portal Link */}
                    <button
                      type="button"
                      onClick={() => setSharePortalProject(p)}
                      className="p-1.5 rounded-lg text-cyan-400 hover:bg-cyan-500/10 border border-transparent hover:border-cyan-500/30 transition-all"
                      title="Compartir Portal de Cliente"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDetailProject(p)
                        setDetailActiveTab('files')
                      }}
                      className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                        isDark ? 'text-purple-400 hover:bg-purple-500/10' : 'text-purple-600 hover:bg-purple-50'
                      }`}
                      title="Archivos & Mockups (Storage)"
                    >
                      <FolderArchive className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDetailProject(p)
                        setDetailActiveTab('time')
                      }}
                      className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                        isDark ? 'text-cyan-400 hover:bg-cyan-500/10' : 'text-cyan-600 hover:bg-cyan-50'
                      }`}
                      title="Control de Horas (Time Tracking)"
                    >
                      <Clock className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDetailProject(p)
                        setDetailActiveTab('overview')
                      }}
                      className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                        isDark ? 'text-gray-300 hover:bg-gray-800' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                      title="Ver detalles completos"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(p)}
                      className={`p-1.5 rounded-lg transition-colors ${
                        isDark ? 'text-cyan-400 hover:bg-cyan-500/10' : 'text-cyan-600 hover:bg-cyan-50'
                      }`}
                      title="Editar proyecto"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingProject(p)}
                      className="p-1.5 rounded-lg text-red-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                      title="Eliminar proyecto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* ======================================================== */
        /* TABLE VIEW                                               */
        /* ======================================================== */
        <div className={`rounded-3xl border overflow-hidden transition-all ${
          isDark ? 'bg-gray-900/80 border-gray-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b text-[11px] font-semibold uppercase tracking-wider ${
                  isDark ? 'border-gray-800 bg-gray-950/60 text-gray-400' : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}>
                  <th className="py-3.5 px-6">Proyecto</th>
                  <th className="py-3.5 px-4">Cliente</th>
                  <th className="py-3.5 px-4">Categoría</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4">Progreso</th>
                  <th className="py-3.5 px-4">Presupuesto</th>
                  <th className="py-3.5 px-4">Entrega</th>
                  <th className="py-3.5 px-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/40 dark:divide-gray-800 text-xs">
                {filteredProjects.map((p) => {
                  const statusMeta = STATUS_LABELS[p.status] || STATUS_LABELS.planificacion
                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${isDark ? 'hover:bg-gray-800/40' : 'hover:bg-slate-50/80'}`}
                    >
                      <td className="py-4 px-6 font-semibold">
                        <span
                          onClick={() => setSelectedDetailProject(p)}
                          className="hover:underline cursor-pointer flex items-center gap-1.5"
                        >
                          {p.title}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-gray-400">
                        <span className="font-medium text-slate-700 dark:text-gray-300">{p.client_name}</span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                          {p.category}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          isDark ? statusMeta.bgDark : statusMeta.bgLight
                        }`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2 w-28">
                          <div className="flex-1 h-1.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                            <div
                              className="h-full bg-cyan-500 rounded-full"
                              style={{ width: `${p.progress}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] font-bold text-cyan-500">
                            {p.progress}%
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-mono font-medium">
                        ${Number(p.budget || 0).toLocaleString()} USD
                      </td>
                      <td className="py-4 px-4 text-gray-400">
                        {p.deadline ? new Date(p.deadline).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenAiReport(p)}
                            className="p-1.5 rounded-lg text-purple-400 hover:bg-purple-500/10"
                            title="Reporte IA"
                          >
                            <Sparkles className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSharePortalProject(p)}
                            className="p-1.5 rounded-lg text-cyan-400 hover:bg-cyan-500/10"
                            title="Portal de Cliente"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDetailProject(p)
                              setDetailActiveTab('files')
                            }}
                            className="p-1.5 rounded-lg text-purple-400 hover:bg-purple-500/10"
                            title="Archivos & Mockups (Storage)"
                          >
                            <FolderArchive className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDetailProject(p)
                              setDetailActiveTab('time')
                            }}
                            className="p-1.5 rounded-lg text-cyan-400 hover:bg-cyan-500/10"
                            title="Control de Horas (Time Tracking)"
                          >
                            <Clock className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDetailProject(p)
                              setDetailActiveTab('overview')
                            }}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-cyan-400 hover:bg-cyan-500/10"
                            title="Ver detalles"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(p)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-cyan-400 hover:bg-cyan-500/10"
                            title="Editar"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProject(p)}
                            className="p-1.5 rounded-lg text-red-400 hover:text-red-500 hover:bg-red-500/10"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: AI SPRINT REPORT GENERATOR                        */}
      {/* ======================================================== */}
      {aiReportProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAiReportProject(null)
          }}
        >
          <div
            ref={aiReportModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Generador de Sprint Updates para ${aiReportProject.title}`}
            tabIndex={-1}
            className={`my-8 max-w-3xl w-full rounded-3xl border shadow-2xl p-6 sm:p-8 transition-all outline-none ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-gray-200 dark:border-gray-800 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 via-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-purple-500/20">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold">Generador de Sprint Updates con IA</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                      ai-proxy
                    </span>
                  </div>
                  <p className="text-xs text-gray-400">
                    Proyecto: <strong className="text-cyan-400">{aiReportProject.title}</strong> • Cliente: {aiReportProject.client_name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAiReportProject(null)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Config Controls */}
            <div className={`p-4 rounded-2xl border mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3 ${
              isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
            }`}>
              {/* Tono */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                  Tono del Reporte
                </label>
                <select
                  value={reportTone}
                  onChange={(e) => setReportTone(e.target.value as any)}
                  className={`w-full px-3 py-1.5 rounded-xl text-xs border ${
                    isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-slate-300 text-slate-800'
                  }`}
                >
                  <option value="ejecutivo">Ejecutivo (Dirección / Directiva)</option>
                  <option value="sprint">Ágil / Sprint (Técnico y Métrico)</option>
                  <option value="cliente">Cercano y Claro (Cliente Final)</option>
                </select>
              </div>

              {/* Periodo */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                  Periodo de Avance
                </label>
                <input
                  type="text"
                  value={reportPeriod}
                  onChange={(e) => setReportPeriod(e.target.value)}
                  placeholder="Ej. Sprint Semanal #4"
                  className={`w-full px-3 py-1.5 rounded-xl text-xs border ${
                    isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-slate-300 text-slate-800'
                  }`}
                />
              </div>

              {/* Modelo IA */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 mb-1">
                  Motor de IA
                </label>
                <select
                  value={reportProvider}
                  onChange={(e) => setReportProvider(e.target.value as any)}
                  className={`w-full px-3 py-1.5 rounded-xl text-xs border ${
                    isDark ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-slate-300 text-slate-800'
                  }`}
                >
                  <option value="groq">Groq (Llama 3.3 70B - Ultrarrápido)</option>
                  <option value="gemini">Google Gemini (Gemini 2.0 Flash)</option>
                </select>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs text-gray-400">
                {generatedReport ? 'Reporte generado y formateado:' : 'Presiona para redactar el informe automático:'}
              </span>

              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={isGeneratingReport}
                className="px-4 py-2 bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white rounded-xl text-xs font-semibold shadow-lg shadow-purple-500/25 flex items-center gap-2 transition-all hover:scale-[1.02] disabled:opacity-50"
              >
                {isGeneratingReport ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Redactando con IA...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{generatedReport ? 'Regenerar con IA' : 'Generar Reporte con IA'}</span>
                  </>
                )}
              </button>
            </div>

            {/* Report Output Box */}
            {generatedReport && (
              <div className="space-y-4 animate-fade-in">
                {/* Format Tabs */}
                <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 pb-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveReportTab('preview')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                        activeReportTab === 'preview'
                          ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      Vista Completa (Markdown)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveReportTab('whatsapp')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                        activeReportTab === 'whatsapp'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'text-gray-400 hover:text-emerald-400'
                      }`}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Mensaje WhatsApp</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveReportTab('email')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                        activeReportTab === 'email'
                          ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                          : 'text-gray-400 hover:text-blue-400'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Para Email</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyReport(
                          activeReportTab === 'whatsapp'
                            ? extractWhatsAppText(generatedReport)
                            : generatedReport
                        )
                      }
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 bg-gray-800 text-gray-200 hover:bg-gray-700"
                    >
                      {reportCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{reportCopied ? 'Copiado!' : 'Copiar'}</span>
                    </button>

                    {/* WhatsApp direct link */}
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(extractWhatsAppText(generatedReport))}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-xs"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar WhatsApp</span>
                    </a>

                    {/* Mailto link */}
                    {aiReportProject.client_email && (
                      <a
                        href={`mailto:${aiReportProject.client_email.trim().replace(/[\r\n?&]/g, '')}?subject=${encodeURIComponent(
                          `Sprint Update: ${aiReportProject.title} • FoschiDesk_`
                        )}&body=${encodeURIComponent(generatedReport)}`}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 shadow-xs"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Abrir Correo</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Content Box */}
                <div className={`p-5 rounded-2xl border max-h-96 overflow-y-auto text-xs leading-relaxed font-sans ${
                  isDark ? 'bg-gray-950 border-gray-800 text-gray-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}>
                  {activeReportTab === 'whatsapp' ? (
                    <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-800/30 text-emerald-300 font-mono whitespace-pre-wrap">
                      {extractWhatsAppText(generatedReport)}
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed">
                      {generatedReport}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: SHARE CLIENT PORTAL WITH TOKEN                    */}
      {/* ======================================================== */}
      {sharePortalProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSharePortalProject(null)
          }}
        >
          <div
            ref={sharePortalModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Portal Seguro para ${sharePortalProject.client_name}`}
            tabIndex={-1}
            className={`max-w-xl w-full rounded-3xl border shadow-2xl p-6 sm:p-8 transition-all outline-none ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between pb-4 border-b border-gray-200 dark:border-gray-800 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20">
                  <Share2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Portal Seguro para Cliente</h3>
                  <p className="text-xs text-gray-400">
                    Enlace de solo lectura protegido por token de acceso criptográfico
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSharePortalProject(null)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-300' : 'text-slate-600'}`}>
                Comparte este enlace con <strong className="text-cyan-400 font-semibold">{sharePortalProject.client_name}</strong> para que puedan consultar el estado del proyecto, el roadmap de entregables y los accesos de producción en tiempo real sin requerir usuario ni contraseña.
              </p>

              {/* Link Input with Copy Button */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-[11px] font-semibold text-gray-400">
                    URL del Portal de Cliente
                  </label>
                  {sharePortalProject.client_token_expires_at && (
                    <span className="text-[11px] font-mono text-gray-400">
                      Vence:{' '}
                      {new Date(sharePortalProject.client_token_expires_at).toLocaleDateString('es-AR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={getPortalUrl(sharePortalProject) || 'Sin token criptográfico activo — presioná "Generar"'}
                    className={`flex-1 px-3.5 py-2.5 rounded-xl text-xs font-mono border select-all ${
                      isDark ? 'bg-gray-950 border-gray-700 text-cyan-400' : 'bg-slate-50 border-slate-300 text-cyan-700'
                    }`}
                  />
                  <button
                    type="button"
                    disabled={!sharePortalProject.client_token}
                    onClick={() => {
                      const url = getPortalUrl(sharePortalProject)
                      if (!url) return
                      navigator.clipboard.writeText(url)
                      setPortalCopied(true)
                      toast.success('Enlace del portal copiado al portapapeles.')
                      setTimeout(() => setPortalCopied(false), 2500)
                    }}
                    className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {portalCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{portalCopied ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                {sharePortalProject.client_token ? (
                  <>
                    <a
                      href={getPortalUrl(sharePortalProject)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-white border border-gray-700 flex items-center justify-center gap-2 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 text-cyan-400" />
                      <span>Nueva Pestaña</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        if (!sharePortalProject.client_token) return
                        navigate(`/portal/${sharePortalProject.client_token}`)
                      }}
                      className="w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4 text-cyan-400" />
                      <span>Ver Portal Ahora</span>
                    </button>
                  </>
                ) : (
                  <div className="w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 text-center">
                    Generá un token seguro para habilitar el enlace público.
                  </div>
                )}

                <button
                  type="button"
                  disabled={isRegeneratingToken}
                  onClick={handleRegenerateToken}
                  className="w-full sm:w-auto py-2.5 px-4 rounded-xl text-xs font-semibold border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 flex items-center justify-center gap-1.5 transition-colors"
                  title="Invalida el enlace anterior y genera un nuevo token de seguridad"
                >
                  {isRegeneratingToken ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                  <span>{sharePortalProject.client_token ? 'Regenerar' : 'Generar Token'}</span>
                </button>
              </div>

              {/* Security Banner */}
              <div className={`p-3.5 rounded-2xl border text-[11px] flex items-center gap-2.5 ${
                isDark ? 'bg-gray-950/40 border-gray-800 text-gray-400' : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}>
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>
                  El portal es estrictamente de solo lectura. El cliente no puede modificar presupuestos, notas internas ni la configuración del proyecto.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CREATE / EDIT PROJECT FORM                        */}
      {/* ======================================================== */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFormOpen(false)
          }}
        >
          <div
            ref={formModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={editingProject ? 'Editar Proyecto' : 'Nuevo Proyecto'}
            tabIndex={-1}
            className={`my-8 max-w-2xl w-full rounded-3xl border shadow-2xl p-6 sm:p-8 transition-all outline-none ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-gray-800 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-md">
                  <FolderGit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">
                    {editingProject ? 'Editar Proyecto' : 'Nuevo Proyecto'}
                  </h3>
                  <p className="text-xs text-gray-400">
                    Almacenamiento estructurado en PostgreSQL con RLS
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-5">
              {/* Row 1: Title & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Título del Proyecto *
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Ej. Plataforma SaaS de Telemetría IoT"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Categoría
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                    }`}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Client & Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Cliente / Empresa *
                  </label>
                  <input
                    type="text"
                    required
                    value={formClientName}
                    onChange={(e) => setFormClientName(e.target.value)}
                    placeholder="Ej. AgroTech Solutions"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Email de Contacto del Cliente
                  </label>
                  <input
                    type="email"
                    value={formClientEmail}
                    onChange={(e) => setFormClientEmail(e.target.value)}
                    placeholder="contacto@cliente.com"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                    }`}
                  />
                </div>
              </div>

              {/* Row 3: Status, Priority & Progress */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Estado Actual
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as ProjectStatus)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                    }`}
                  >
                    <option value="planificacion">Planificación</option>
                    <option value="en_progreso">En Progreso</option>
                    <option value="revision">En Revisión</option>
                    <option value="completado">Completado</option>
                    <option value="pausado">Pausado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Prioridad
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as ProjectPriority)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                      isDark
                        ? 'bg-gray-950/80 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                        : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                    }`}
                  >
                    <option value="baja">Baja</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                    <option value="critica">Crítica</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold">Progreso</label>
                    <span className="font-mono text-xs font-bold text-cyan-400">{formProgress}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={formProgress}
                    onChange={(e) => setFormProgress(Number(e.target.value))}
                    className="w-full accent-cyan-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Row 4: Budget & Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Presupuesto ($USD)</label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={formBudget}
                    onChange={(e) => setFormBudget(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                      isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Gasto Ejecutado ($USD)</label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={formSpent}
                    onChange={(e) => setFormSpent(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                      isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Fecha Inicio</label>
                  <input
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                      isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Fecha Entrega / Deadline</label>
                  <input
                    type="date"
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                      isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                    }`}
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold mb-1.5">Descripción del Proyecto</label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Alcance, objetivos clave y especificaciones técnicas..."
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs border leading-relaxed ${
                    isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                  }`}
                />
              </div>

              {/* Technologies Tag Input */}
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Stack Tecnológico (Presiona Enter o Añadir)
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={formTechInput}
                    onChange={(e) => setFormTechInput(e.target.value)}
                    onKeyDown={handleAddTech}
                    placeholder="Ej. React, Go, Docker, PostgreSQL..."
                    className={`flex-1 px-3.5 py-2 rounded-xl text-xs border ${
                      isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleAddTech}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
                  >
                    Añadir
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {formTechs.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                    >
                      <span>{t}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTech(t)}
                        className="text-cyan-400 hover:text-white ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Deliverables Input */}
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Entregables e Hitos Clave
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={formDeliverableInput}
                    onChange={(e) => setFormDeliverableInput(e.target.value)}
                    onKeyDown={handleAddDeliverable}
                    placeholder="Ej. Autenticación OAuth, API GraphQL..."
                    className={`flex-1 px-3.5 py-2 rounded-xl text-xs border ${
                      isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleAddDeliverable}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
                  >
                    Añadir
                  </button>
                </div>
                <div className="space-y-1">
                  {formDeliverables.map((d, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-between p-2 rounded-xl text-xs border ${
                        isDark ? 'bg-gray-950/40 border-gray-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <CheckSquare className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                        <span>{d}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDeliverable(d)}
                        className="text-gray-400 hover:text-red-400 text-xs px-1"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* URLs & Internal Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">URL Repositorio (GitHub/GitLab)</label>
                  <input
                    type="url"
                    value={formRepoUrl}
                    onChange={(e) => setFormRepoUrl(e.target.value)}
                    placeholder="https://github.com/foschidesk/..."
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                      isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">URL Demo / Producción</label>
                  <input
                    type="url"
                    value={formLiveUrl}
                    onChange={(e) => setFormLiveUrl(e.target.value)}
                    placeholder="https://proyecto.foschidesk.io"
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border font-mono ${
                      isDark ? 'bg-gray-950/80 border-gray-700 text-white' : 'bg-slate-50 border-slate-300'
                    }`}
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
                    isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-semibold rounded-xl text-xs shadow-lg shadow-cyan-500/25 flex items-center gap-2 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Guardando en PostgreSQL...</span>
                    </>
                  ) : (
                    <span>{editingProject ? 'Guardar Cambios' : 'Crear Proyecto'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: PROJECT DETAIL DRAWER                             */}
      {/* ======================================================== */}
      {selectedDetailProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedDetailProject(null)
          }}
        >
          <div
            ref={detailModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Detalle del proyecto ${selectedDetailProject.title}`}
            tabIndex={-1}
            className={`my-8 max-w-4xl w-full rounded-3xl border shadow-2xl p-6 sm:p-8 max-h-[92vh] overflow-y-auto transition-all outline-none ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between pb-4 border-b border-gray-200 dark:border-gray-800 mb-5">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    {selectedDetailProject.category}
                  </span>
                  <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                    isDark
                      ? STATUS_LABELS[selectedDetailProject.status].bgDark
                      : STATUS_LABELS[selectedDetailProject.status].bgLight
                  }`}>
                    {STATUS_LABELS[selectedDetailProject.status].label}
                  </span>
                </div>
                <h3 className="text-xl font-bold">{selectedDetailProject.title}</h3>
                <p className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-cyan-500" />
                  <span>{selectedDetailProject.client_name}</span>
                  {selectedDetailProject.client_email && (
                    <>
                      <span>•</span>
                      <a href={`mailto:${selectedDetailProject.client_email}`} className="text-cyan-400 hover:underline">
                        {selectedDetailProject.client_email}
                      </a>
                    </>
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDetailProject(null)}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs Navigation */}
            <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-3 mb-6 overflow-x-auto">
              <button
                type="button"
                onClick={() => setDetailActiveTab('overview')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  detailActiveTab === 'overview'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : isDark
                    ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>Visión General & Entregables</span>
              </button>

              <button
                type="button"
                onClick={() => setDetailActiveTab('files')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  detailActiveTab === 'files'
                    ? 'bg-purple-600 text-white shadow-md'
                    : isDark
                    ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <FolderArchive className="w-4 h-4 text-purple-300" />
                <span>Archivos & Mockups (Storage)</span>
              </button>

              <button
                type="button"
                onClick={() => setDetailActiveTab('time')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  detailActiveTab === 'time'
                    ? 'bg-cyan-600 text-white shadow-md'
                    : isDark
                    ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Clock className="w-4 h-4 text-cyan-300" />
                <span>Control de Horas (Time Tracking)</span>
              </button>

              <button
                type="button"
                onClick={() => setDetailActiveTab('feedback')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  detailActiveTab === 'feedback'
                    ? 'bg-amber-600 text-white shadow-md'
                    : isDark
                    ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <MessageSquare className="w-4 h-4 text-amber-300" />
                <span>Feedback & Revisiones</span>
              </button>
            </div>

            {/* TAB 1: OVERVIEW */}
            {detailActiveTab === 'overview' && (
              <div className="space-y-6">
                {/* Description */}
                {selectedDetailProject.description && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                      Descripción del Proyecto
                    </h4>
                    <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                      {selectedDetailProject.description}
                    </p>
                  </div>
                )}

                {/* Metrics Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className={`p-3 rounded-2xl border ${isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="text-[10px] text-gray-400 block mb-1">Presupuesto</span>
                    <span className="font-mono font-bold text-sm text-emerald-400">
                      ${Number(selectedDetailProject.budget || 0).toLocaleString()} USD
                    </span>
                  </div>

                  <div className={`p-3 rounded-2xl border ${isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="text-[10px] text-gray-400 block mb-1">Gasto Ejecutado</span>
                    <span className="font-mono font-bold text-sm text-cyan-400">
                      ${Number(selectedDetailProject.spent || 0).toLocaleString()} USD
                    </span>
                  </div>

                  <div className={`p-3 rounded-2xl border ${isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="text-[10px] text-gray-400 block mb-1">Fecha Inicio</span>
                    <span className="text-xs font-medium">
                      {selectedDetailProject.start_date ? new Date(selectedDetailProject.start_date).toLocaleDateString('es-ES') : '—'}
                    </span>
                  </div>

                  <div className={`p-3 rounded-2xl border ${isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className="text-[10px] text-gray-400 block mb-1">Fecha Límite</span>
                    <span className="text-xs font-medium text-amber-400">
                      {selectedDetailProject.deadline ? new Date(selectedDetailProject.deadline).toLocaleDateString('es-ES') : '—'}
                    </span>
                  </div>
                </div>

                {/* Deliverables List */}
                {selectedDetailProject.deliverables && selectedDetailProject.deliverables.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                      Entregables e Hitos Acordados
                    </h4>
                    <div className="space-y-1.5">
                      {selectedDetailProject.deliverables.map((d, i) => (
                        <div
                          key={i}
                          className={`p-2.5 rounded-xl text-xs border flex items-center gap-2.5 ${
                            isDark ? 'bg-gray-950/40 border-gray-800 text-gray-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>{d}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tech stack */}
                {selectedDetailProject.technologies && selectedDetailProject.technologies.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                      Stack Tecnológico
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDetailProject.technologies.map((t) => (
                        <span
                          key={t}
                          className="px-3 py-1 rounded-xl text-xs font-mono bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* External Links & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenAiReport(selectedDetailProject)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-purple-500/15 text-purple-400 hover:bg-purple-500/25 border border-purple-500/30 flex items-center gap-1.5 shadow-sm"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Generar Reporte IA</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSharePortalProject(selectedDetailProject)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 text-cyan-400 hover:bg-cyan-500/25 border border-cyan-500/30 flex items-center gap-1.5 shadow-sm"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Portal Cliente</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const p = selectedDetailProject
                        setSelectedDetailProject(null)
                        handleOpenEdit(p)
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl text-xs font-semibold shadow-md"
                    >
                      Editar Proyecto
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: FILES & MOCKUPS (SUPABASE STORAGE) */}
            {detailActiveTab === 'files' && (
              <ProjectFilesManager
                projectId={selectedDetailProject.id}
                projectTitle={selectedDetailProject.title}
              />
            )}

            {/* TAB 3: TIME TRACKING / REGISTRO DE HORAS */}
            {detailActiveTab === 'time' && (
              <ProjectTimeTracker
                projectId={selectedDetailProject.id}
                projectTitle={selectedDetailProject.title}
                contractedBudget={selectedDetailProject.budget}
                onTotalCostChange={(newSpent) => {
                  setProjects((prev) =>
                    prev.map((p) => (p.id === selectedDetailProject.id ? { ...p, spent: Math.round(newSpent) } : p))
                  )
                  setSelectedDetailProject((prev) =>
                    prev ? { ...prev, spent: Math.round(newSpent) } : null
                  )
                }}
              />
            )}

            {/* TAB 4: CLIENT FEEDBACK & REVIEWS */}
            {detailActiveTab === 'feedback' && (
              <ProjectFeedbackSection
                projectId={selectedDetailProject.id}
                isClientView={false}
                deliverables={selectedDetailProject.deliverables || []}
              />
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: DELETE CONFIRMATION                               */}
      {/* ======================================================== */}
      {deletingProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingProject(null)
          }}
        >
          <div
            ref={deleteModalRef}
            role="dialog"
            aria-modal="true"
            aria-label="¿Eliminar Proyecto?"
            tabIndex={-1}
            className={`max-w-md w-full p-6 sm:p-8 rounded-3xl border shadow-2xl transition-all outline-none ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 mx-auto mb-4">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <h3 className="text-lg font-bold text-center mb-2">
              ¿Eliminar Proyecto?
            </h3>

            <p className={`text-xs sm:text-sm text-center leading-relaxed mb-6 ${
              isDark ? 'text-gray-400' : 'text-slate-600'
            }`}>
              Estás a punto de eliminar permanentemente el proyecto{' '}
              <strong className="text-white font-semibold">"{deletingProject.title}"</strong> de la base de datos PostgreSQL. Esta acción no se puede deshacer.
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDeletingProject(null)}
                className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold border transition-all ${
                  isDark
                    ? 'border-gray-700 text-gray-300 hover:bg-gray-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isSubmitting}
                className="flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-red-600/20 transition-all flex items-center justify-center gap-1.5"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>Eliminar Definitivamente</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
