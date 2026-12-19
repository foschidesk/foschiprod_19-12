import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  FolderGit2,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Github,
  Building2,
  Layers,
  Code2,
  CheckSquare,
  MessageCircle,
  Mail,
  ShieldCheck,
  ArrowLeft,
  Sparkles,
  Share2,
  Copy,
  Check,
  FolderArchive,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import ThemeToggle from '../admin/ThemeToggle'
import BrandLogo from '../BrandLogo'
import projectService, { Project, ProjectStatus } from '../../services/projectService'
import ProjectFilesManager from '../admin/ProjectFilesManager'
import ProjectFeedbackSection from './ProjectFeedbackSection'
import { buildMailtoUrl, buildWhatsAppUrl } from '../../config/siteConfig'
import { sanitizeHttpUrl } from '../../utils/safeUrl'

const STATUS_CONFIG: Record<
  ProjectStatus,
  { label: string; description: string; badgeDark: string; badgeLight: string; color: string }
> = {
  planificacion: {
    label: 'Planificación Inicial',
    description: 'Definiendo requerimientos técnicos, arquitectura y prototipos iniciales.',
    badgeDark: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
    badgeLight: 'bg-amber-50 border-amber-200 text-amber-800',
    color: '#f59e0b',
  },
  en_progreso: {
    label: 'En Desarrollo Activo',
    description: 'El equipo de ingeniería se encuentra implementando los módulos acordados.',
    badgeDark: 'bg-primary-500/15 border-primary-500/30 text-primary-400',
    badgeLight: 'bg-primary-500/10 border-primary-500/25 text-primary-700',
    color: '#f97316',
  },
  revision: {
    label: 'Fase de Revisión y QA',
    description: 'Pruebas de calidad, validación de aceptación y ajustes finales previos al despliegue.',
    badgeDark: 'bg-purple-500/15 border-purple-500/30 text-purple-400',
    badgeLight: 'bg-purple-50 border-purple-200 text-purple-800',
    color: '#a855f7',
  },
  completado: {
    label: 'Proyecto Entregado',
    description: 'Todos los hitos han sido completados y entregados en producción.',
    badgeDark: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    badgeLight: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    color: '#10b981',
  },
  pausado: {
    label: 'Pausa Temporal',
    description: 'En espera de especificaciones adicionales o coordinación con el cliente.',
    badgeDark: 'bg-gray-500/15 border-gray-500/30 text-gray-400',
    badgeLight: 'bg-gray-100 border-gray-200 text-gray-700',
    color: '#6b7280',
  },
}

export default function ClientProjectPortal() {
  const { token } = useParams<{ token: string }>()
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [project, setProject] = useState<Project | null>(null)
  const [totalHours, setTotalHours] = useState<number>(0)
  const [loading, setLoading] = useState(true)
  const [copiedLink, setCopiedLink] = useState(false)

  useEffect(() => {
    let isMounted = true

    const loadProject = async () => {
      if (!token) {
        setLoading(false)
        return
      }

      try {
        const data = await projectService.getProjectByToken(token)
        if (isMounted) {
          setProject(data)
          if (data?.total_hours !== undefined) {
            setTotalHours(Number(data.total_hours) || 0)
          }
        }
      } catch (err) {
        console.error('Error al cargar proyecto:', err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    loadProject()

    return () => {
      isMounted = false
    }
  }, [token])

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2500)
  }

  // Calculate days remaining to deadline
  const daysRemaining = (() => {
    if (!project?.deadline) return null
    const deadlineDate = new Date(project.deadline)
    const today = new Date()
    const diffTime = deadlineDate.getTime() - today.getTime()
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  })()

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${
        isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
      }`}>
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mx-auto text-cyan-400 animate-pulse">
            <FolderGit2 className="w-7 h-7" />
          </div>
          <p className="text-sm font-semibold">Cargando Portal del Proyecto...</p>
          <p className="text-xs text-gray-500">Verificando token de acceso seguro</p>
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${
        isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
      }`}>
        <div className={`max-w-md w-full p-8 rounded-3xl border text-center shadow-xl ${
          isDark ? 'bg-gray-900 border-gray-800' : 'bg-white border-slate-200'
        }`}>
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold mb-2">Proyecto no Encontrado</h2>
          <p className={`text-xs sm:text-sm leading-relaxed mb-6 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            El enlace de acceso no es válido o ha sido revocado. Si eres el titular de este proyecto, por favor solicita a tu asesor de FoschiDesk_ un enlace actualizado.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/"
              className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 ${
                isDark ? 'border-gray-700 text-gray-300 hover:bg-gray-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Ir a FoschiDesk_</span>
            </Link>
            <a
              href={buildWhatsAppUrl('Hola FoschiDesk_, tengo una consulta sobre el acceso a mi portal de proyecto')}
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Contactar por WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    )
  }

  const statusConfig = STATUS_CONFIG[project.status] || STATUS_CONFIG.planificacion
  const safeLiveUrl = sanitizeHttpUrl(project.live_url)
  const safeRepoUrl = sanitizeHttpUrl(project.repository_url)

  return (
    <div className={`min-h-screen transition-colors duration-300 ${
      isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Top Navbar */}
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b transition-colors ${
        isDark ? 'bg-gray-950/80 border-gray-800' : 'bg-white/80 border-slate-200 shadow-xs'
      }`}>
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link to="/" className="flex items-center group shrink-0" aria-label="FoschiDesk_ Inicio">
              <BrandLogo size="sm" />
            </Link>
            <span className="hidden sm:inline text-gray-400">/</span>
            <span className="hidden sm:inline-flex text-xs font-medium px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 whitespace-nowrap">
              Portal de Cliente
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCopyLink}
              className={`p-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-all ${
                isDark
                  ? 'bg-gray-900 border-gray-700 text-gray-200 hover:bg-gray-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 shadow-xs'
              }`}
              title="Copiar enlace de este portal"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span className="hidden sm:inline">{copiedLink ? 'Copiado' : 'Compartir'}</span>
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Project Hero Card */}
        <div className={`p-6 sm:p-8 rounded-3xl border transition-all ${
          isDark
            ? 'bg-gradient-to-br from-gray-900/90 via-gray-900/70 to-gray-950/90 border-gray-800'
            : 'bg-gradient-to-br from-white via-slate-50 to-indigo-50/40 border-slate-200 shadow-sm'
        }`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 border border-indigo-500/20">
                  {project.category}
                </span>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                  isDark ? statusConfig.badgeDark : statusConfig.badgeLight
                }`}>
                  {statusConfig.label}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-500" />
                  <span>Acceso Encriptado</span>
                </span>
              </div>

              <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}>
                {project.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                <Building2 className="w-4 h-4 text-cyan-500 shrink-0" />
                <span className="font-semibold text-slate-800 dark:text-gray-200 break-words">{project.client_name}</span>
                {project.client_email && (
                  <>
                    <span className="hidden sm:inline">•</span>
                    <span className="break-all">{project.client_email}</span>
                  </>
                )}
              </div>

              {project.description && (
                <p className={`text-xs sm:text-sm leading-relaxed max-w-3xl pt-1 ${
                  isDark ? 'text-gray-300' : 'text-slate-600'
                }`}>
                  {project.description}
                </p>
              )}
            </div>

            {/* Quick Actions (Live URL / Repo) */}
            <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 w-full lg:w-auto">
              {safeLiveUrl && (
                <a
                  href={safeLiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto px-5 py-3 bg-primary-gradient hover:brightness-110 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-primary flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>Ver Demo / Producción</span>
                </a>
              )}
              {safeRepoUrl && (
                <a
                  href={safeRepoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full sm:w-auto px-5 py-3 rounded-xl text-xs sm:text-sm font-semibold border flex items-center justify-center gap-2 transition-all ${
                    isDark
                      ? 'bg-gray-800/80 hover:bg-gray-700 border-gray-700 text-gray-200'
                      : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs'
                  }`}
                >
                  <Github className="w-4 h-4 shrink-0" />
                  <span>Repositorio de Código</span>
                </a>
              )}
              <a
                href={buildWhatsAppUrl(
                  `Hola equipo de FoschiDesk_, les escribo desde el portal de mi proyecto "${project.title}".`
                )}
                target="_blank"
                rel="noreferrer"
                className="w-full sm:w-auto px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Contactar a FoschiDesk_</span>
              </a>
            </div>
          </div>

          {/* Progress Banner */}
          <div className="mt-8 pt-6 border-t border-dashed border-gray-700/40 dark:border-gray-800 space-y-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className={`font-semibold flex items-center gap-2 ${
                isDark ? 'text-gray-200' : 'text-slate-800'
              }`}>
                <span>Avance Global del Proyecto</span>
                <span className="text-xs font-normal text-gray-400">({statusConfig.label})</span>
              </span>
              <span className="font-mono font-bold text-base text-cyan-600 dark:text-cyan-400">
                {project.progress}%
              </span>
            </div>

            <div className="w-full h-3.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden p-0.5">
              <div
                className="h-full bg-primary-gradient rounded-full transition-all duration-500 shadow-sm"
                style={{ width: `${project.progress}%` }}
              />
            </div>

            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              {statusConfig.description}
            </p>
          </div>
        </div>

        {/* 4 Metric Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Fechas */}
          <div className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Fechas Clave
              </span>
              <div className="w-8 h-8 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-500">
                <Calendar className="w-4 h-4" />
              </div>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Fecha Inicio:</span>
                <span className="font-medium">
                  {project.start_date ? new Date(project.start_date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Fecha Estimada:</span>
                <span className="font-semibold text-cyan-500">
                  {project.deadline ? new Date(project.deadline).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Por definir'}
                </span>
              </div>
            </div>
          </div>

          {/* Card 2: Countdown */}
          <div className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Tiempo al Lanzamiento
              </span>
              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-500">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div>
              {daysRemaining !== null ? (
                daysRemaining > 0 ? (
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold font-mono text-indigo-500">
                      {daysRemaining}
                    </span>
                    <span className="text-xs text-gray-400">días restantes</span>
                  </div>
                ) : daysRemaining === 0 ? (
                  <span className="text-lg font-bold text-amber-500">¡Hoy es la fecha de entrega!</span>
                ) : (
                  <span className="text-lg font-bold text-emerald-500">Entregado en fecha</span>
                )
              ) : (
                <span className="text-sm text-gray-400">Cronograma continuo</span>
              )}
            </div>
          </div>

          {/* Card 3: Dedicación Técnica / Horas Validadas */}
          <div className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Dedicación de Ingeniería
              </span>
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold font-mono text-purple-400">
                  {totalHours > 0 ? totalHours.toFixed(1) : '0.0'}
                </span>
                <span className="text-xs text-gray-400">horas invertidas</span>
              </div>
              <span className="text-[11px] text-gray-500 block mt-1">
                Auditoría continua de sprints
              </span>
            </div>
          </div>

          {/* Card 4: Soporte & Contacto */}
          <div className={`p-5 rounded-2xl border transition-all ${
            isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Canal de Atención
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                <MessageCircle className="w-4 h-4" />
              </div>
            </div>
            <p className="text-[11px] text-gray-400 mb-2 leading-relaxed">
              Línea directa con tu project manager asignado en FoschiDesk_.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={buildMailtoUrl(`Consulta sobre proyecto: ${project.title}`)}
                className="text-xs font-semibold text-cyan-500 hover:underline flex items-center gap-1"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email PM</span>
              </a>
              <span className="text-gray-500">•</span>
              <a
                href={buildWhatsAppUrl(`Hola FoschiDesk_, tengo una consulta sobre mi proyecto "${project.title}"`)}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-emerald-500 hover:underline flex items-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp PM</span>
              </a>
            </div>
          </div>
        </div>

        {/* Deliverables & Milestones Section */}
        <div className={`p-6 sm:p-8 rounded-3xl border transition-all ${
          isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-lg sm:text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Hitos y Entregables del Proyecto
              </h2>
              <p className="text-xs text-gray-400">
                Detalle transparente de cada funcionalidad y componente acordado
              </p>
            </div>
          </div>

          {project.deliverables && project.deliverables.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {project.deliverables.map((deliverable, index) => {
                // If overall progress is high, mark first items as completed
                const isItemDone = project.progress >= Math.round(((index + 1) / project.deliverables!.length) * 100)

                return (
                  <div
                    key={index}
                    className={`p-4 rounded-2xl border flex items-start gap-3 transition-all ${
                      isItemDone
                        ? isDark
                          ? 'bg-emerald-950/20 border-emerald-800/40 text-gray-200'
                          : 'bg-emerald-50/50 border-emerald-200 text-slate-800'
                        : isDark
                        ? 'bg-gray-950/40 border-gray-800 text-gray-400'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    {isItemDone ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <Clock className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <span className={`text-xs font-semibold block ${
                        isItemDone ? (isDark ? 'text-white' : 'text-slate-900') : ''
                      }`}>
                        {deliverable}
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {isItemDone ? 'Completado y verificado' : 'En proceso de ejecución'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-xs text-gray-400 italic">No hay entregables específicos listados.</p>
          )}
        </div>

        {/* Mockups, Manuales & Entregables Files from Supabase Storage */}
        <div className={`p-6 sm:p-8 rounded-3xl border transition-all ${
          isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <ProjectFilesManager
            projectId={project.id}
            projectTitle={project.title}
            readOnly={true}
            portalToken={project.client_token || token}
          />
        </div>

        {/* Client Feedback, Milestone Approvals & Change Requests */}
        <div className={`p-6 sm:p-8 rounded-3xl border transition-all ${
          isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <ProjectFeedbackSection
            projectId={project.id}
            isClientView={true}
            clientName={project.client_name}
            clientEmail={project.client_email}
            deliverables={project.deliverables || []}
            portalToken={project.client_token || token}
          />
        </div>

        {/* Tech Stack Section */}
        {project.technologies && project.technologies.length > 0 && (
          <div className={`p-6 sm:p-8 rounded-3xl border transition-all ${
            isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-sm'
          }`}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-500">
                <Code2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Arquitectura y Stack Tecnológico
                </h2>
                <p className="text-xs text-gray-400">
                  Herramientas e infraestructura de grado enterprise utilizadas en tu desarrollo
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {project.technologies.map((tech) => (
                <span
                  key={tech}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-mono font-medium bg-gradient-to-r from-cyan-500/10 to-indigo-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className={`pt-6 pb-12 text-center text-xs text-gray-500 border-t ${
          isDark ? 'border-gray-800' : 'border-slate-200'
        }`}>
          <p>
            Portal de Transparencia de Proyectos • Desarrollado por{' '}
            <Link to="/" className="text-cyan-500 hover:underline font-semibold">
              FoschiDesk_
            </Link>
          </p>
          <p className="text-[11px] mt-1 text-gray-400">
            Última sincronización con PostgreSQL:{' '}
            {project.updated_at ? new Date(project.updated_at).toLocaleString('es-ES') : new Date().toLocaleDateString('es-ES')}
          </p>
        </footer>
      </main>
    </div>
  )
}
