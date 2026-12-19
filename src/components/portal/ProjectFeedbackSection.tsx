import { useState, useEffect, useMemo } from 'react'
import {
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Star,
  Send,
  Loader2,
  Filter,
  Trash2,
  Check,
  Building2,
  ShieldCheck,
  Sparkles,
  Clock,
  ChevronDown,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'
import feedbackService, {
  ProjectFeedback,
  FeedbackType,
  FeedbackStatus,
} from '../../services/feedbackService'

interface ProjectFeedbackSectionProps {
  projectId: string
  isClientView?: boolean
  clientName?: string
  clientEmail?: string | null
  deliverables?: string[]
  portalToken?: string
}

const TYPE_CONFIG: Record<
  FeedbackType,
  { label: string; icon: any; colorDark: string; colorLight: string; badgeDark: string; badgeLight: string }
> = {
  comentario: {
    label: 'Comentario',
    icon: MessageSquare,
    colorDark: 'text-indigo-400',
    colorLight: 'text-indigo-600',
    badgeDark: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    badgeLight: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  aprobacion: {
    label: 'Aprobación de Hito',
    icon: CheckCircle2,
    colorDark: 'text-emerald-400',
    colorLight: 'text-emerald-600',
    badgeDark: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    badgeLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  solicitud_cambio: {
    label: 'Solicitud de Cambio',
    icon: AlertCircle,
    colorDark: 'text-amber-400',
    colorLight: 'text-amber-600',
    badgeDark: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    badgeLight: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  pregunta: {
    label: 'Consulta Técnica',
    icon: HelpCircle,
    colorDark: 'text-cyan-400',
    colorLight: 'text-cyan-600',
    badgeDark: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
    badgeLight: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
}

const STATUS_CONFIG: Record<
  FeedbackStatus,
  { label: string; badgeDark: string; badgeLight: string }
> = {
  pendiente: {
    label: 'Pendiente',
    badgeDark: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
    badgeLight: 'bg-amber-50 border-amber-200 text-amber-800',
  },
  revisado: {
    label: 'En Revisión',
    badgeDark: 'bg-purple-500/15 border-purple-500/30 text-purple-400',
    badgeLight: 'bg-purple-50 border-purple-200 text-purple-800',
  },
  resuelto: {
    label: 'Resuelto / Aprobado',
    badgeDark: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    badgeLight: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  },
}

export default function ProjectFeedbackSection({
  projectId,
  isClientView = false,
  clientName = '',
  clientEmail = '',
  deliverables = [],
  portalToken,
}: ProjectFeedbackSectionProps) {
  const { theme } = useTheme()
  const toast = useToast()
  const isDark = theme === 'dark'

  const [feedbacks, setFeedbacks] = useState<ProjectFeedback[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [successNotice, setSuccessNotice] = useState<string | null>(null)
  const [errorNotice, setErrorNotice] = useState<string | null>(null)

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | FeedbackStatus>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | FeedbackType>('all')

  // Form State
  const [authorName, setAuthorName] = useState(clientName || '')
  const [authorEmail, setAuthorEmail] = useState(clientEmail || '')
  const [feedbackType, setFeedbackType] = useState<FeedbackType>('comentario')
  const [itemReference, setItemReference] = useState('')
  const [rating, setRating] = useState<number>(5)
  const [content, setContent] = useState('')

  // Team quick reply state
  const [replyingToId, setReplyingToId] = useState<string | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const [replySubmitting, setReplySubmitting] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  // Load Feedback
  const loadFeedbacks = async () => {
    try {
      const data =
        isClientView && portalToken
          ? await feedbackService.getClientPortalFeedback(portalToken)
          : await feedbackService.getProjectFeedback(projectId)
      setFeedbacks(data)
    } catch {
      setErrorNotice('No se pudo cargar el hilo de feedback. Intentá recargar.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFeedbacks()
  }, [projectId, portalToken])

  useEffect(() => {
    if (clientName && !authorName) setAuthorName(clientName)
    if (clientEmail && !authorEmail) setAuthorEmail(clientEmail)
  }, [clientName, clientEmail])

  // Submit new feedback
  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!content.trim()) return

    setSubmitting(true)
    setErrorNotice(null)
    setSuccessNotice(null)

    const author_type = isClientView ? 'client' : 'team'
    const nameToUse = authorName.trim() || (isClientView ? 'Cliente' : 'Equipo FoschiDesk_')

    const res =
      isClientView && portalToken
        ? await feedbackService.submitClientPortalFeedback(portalToken, {
            author_name: nameToUse,
            author_email: authorEmail.trim() || undefined,
            content: content.trim(),
            feedback_type: feedbackType,
            item_reference: itemReference.trim() || undefined,
            rating: feedbackType === 'aprobacion' || feedbackType === 'comentario' ? rating : undefined,
          })
        : await feedbackService.createFeedback({
            project_id: projectId,
            author_name: nameToUse,
            author_email: authorEmail.trim() || undefined,
            author_type,
            content: content.trim(),
            feedback_type: feedbackType,
            item_reference: itemReference.trim() || undefined,
            rating: feedbackType === 'aprobacion' || feedbackType === 'comentario' ? rating : undefined,
            status: isClientView ? 'pendiente' : 'resuelto',
          })

    setSubmitting(false)

    if (res.error) {
      setErrorNotice(res.error)
      toast.error(res.error)
    } else {
      const okMsg = isClientView
        ? '¡Tu feedback ha sido enviado con éxito! El equipo de FoschiDesk_ lo revisará a la brevedad.'
        : 'Comentario interno / respuesta registrada exitosamente.'
      setSuccessNotice(okMsg)
      toast.success(okMsg)
      setContent('')
      setItemReference('')
      if (res.data) {
        setFeedbacks((prev) => [res.data!, ...prev])
      } else {
        loadFeedbacks()
      }
      setTimeout(() => setSuccessNotice(null), 5000)
    }
  }

  // Handle Team Status Update
  const handleStatusChange = async (id: string, newStatus: FeedbackStatus) => {
    setErrorNotice(null)
    const res = await feedbackService.updateFeedbackStatus(id, newStatus)
    if (res.success) {
      setFeedbacks((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
      )
      toast.success('Estado de feedback actualizado.')
    } else {
      const msg = res.error || 'No se pudo actualizar el estado del feedback.'
      setErrorNotice(msg)
      toast.error(msg)
    }
  }

  // Handle Delete
  const handleDelete = async (id: string) => {
    setConfirmDeleteId(null)
    setErrorNotice(null)
    const res = await feedbackService.deleteFeedback(id)
    if (res.success) {
      setFeedbacks((prev) => prev.filter((item) => item.id !== id))
      toast.success('Feedback eliminado.')
    } else {
      const msg = res.error || 'No se pudo eliminar el registro de feedback.'
      setErrorNotice(msg)
      toast.error(msg)
    }
  }

  // Handle Team Reply
  const handleSendTeamReply = async (originalItem: ProjectFeedback) => {
    if (!replyContent.trim()) return
    setReplySubmitting(true)
    setErrorNotice(null)

    const res = await feedbackService.createFeedback({
      project_id: projectId,
      author_name: 'FoschiDesk_ Team',
      author_email: 'soporte@foschidesk.io',
      author_type: 'team',
      content: replyContent.trim(),
      feedback_type: 'comentario',
      item_reference: `Resp: ${originalItem.author_name} (${originalItem.feedback_type})`,
      status: 'resuelto',
    })

    setReplySubmitting(false)

    if (res.error) {
      setErrorNotice(res.error)
      return
    }

    if (res.data) {
      if (originalItem.status === 'pendiente') {
        const statusRes = await feedbackService.updateFeedbackStatus(originalItem.id, 'revisado')
        if (statusRes.success) {
          setFeedbacks((prev) =>
            prev.map((item) => (item.id === originalItem.id ? { ...item, status: 'revisado' } : item))
          )
        }
      }
      setFeedbacks((prev) => [res.data!, ...prev])
      setReplyingToId(null)
      setReplyContent('')
    }
  }

  // Filtered List
  const filteredFeedbacks = useMemo(() => {
    return feedbacks.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (typeFilter !== 'all' && item.feedback_type !== typeFilter) return false
      return true
    })
  }, [feedbacks, statusFilter, typeFilter])

  // Summary Metrics
  const pendingCount = feedbacks.filter((f) => f.status === 'pendiente').length
  const approvalsCount = feedbacks.filter((f) => f.feedback_type === 'aprobacion').length
  const averageRating = useMemo(() => {
    const rated = feedbacks.filter((f) => f.rating && f.rating > 0)
    if (rated.length === 0) return null
    const sum = rated.reduce((acc, f) => acc + (f.rating || 0), 0)
    return (sum / rated.length).toFixed(1)
  }, [feedbacks])

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 flex items-center justify-center text-cyan-400 border border-cyan-500/30">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {isClientView ? 'Feedback y Aprobaciones del Cliente' : 'Módulo de Feedback & Revisiones'}
              </h3>
              <p className="text-xs text-gray-400">
                {isClientView
                  ? 'Comparte comentarios, aprueba entregables de hitos o solicita modificaciones directamente con el equipo técnico'
                  : 'Canal bidireccional sincronizado en tiempo real con el portal público del cliente'}
              </p>
            </div>
          </div>
        </div>

        {/* Quick KPI Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          {averageRating && (
            <div
              className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold ${
                isDark ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{averageRating} / 5.0 Satisfacción</span>
            </div>
          )}

          <div
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold ${
              isDark ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{approvalsCount} Aprobaciones</span>
          </div>

          {pendingCount > 0 && (
            <div
              className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold ${
                isDark ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{pendingCount} Pendiente{pendingCount > 1 ? 's' : ''}</span>
            </div>
          )}
        </div>
      </div>

      {/* Notifications */}
      {successNotice && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2.5 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="p-4 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs flex items-center gap-2.5 animate-fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Feedback Submission Form */}
      <div
        className={`p-5 sm:p-6 rounded-2xl border transition-all ${
          isDark
            ? 'bg-gradient-to-br from-gray-900/90 via-gray-900/60 to-gray-950/80 border-gray-800 shadow-lg'
            : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isClientView ? 'Enviar Nuevo Feedback o Aprobación' : 'Añadir Mensaje / Respuesta del Equipo'}</span>
          </h4>
          <span className="text-[11px] text-gray-400">Sincronizado vía PostgreSQL</span>
        </div>

        <form onSubmit={handleSubmitFeedback} className="space-y-4">
          {/* Top Row: Feedback Type & Item Reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Feedback Type Selector */}
            <div>
              <label className="block text-xs font-semibold mb-1 text-gray-400">Tipo de Interacción *</label>
              <select
                value={feedbackType}
                onChange={(e) => setFeedbackType(e.target.value as FeedbackType)}
                className={`w-full px-3 py-2 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-gray-950 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                }`}
              >
                <option value="comentario">💬 Comentario General</option>
                <option value="aprobacion">✅ Aprobación de Hito / Deliverable</option>
                <option value="solicitud_cambio">⚠️ Solicitud de Cambio / Ajuste</option>
                <option value="pregunta">❓ Consulta / Duda Técnica</option>
              </select>
            </div>

            {/* Reference to Milestone / Deliverable */}
            <div>
              <label className="block text-xs font-semibold mb-1 text-gray-400">
                Referencia al Hito o Entregable
              </label>
              {deliverables.length > 0 ? (
                <select
                  value={itemReference}
                  onChange={(e) => setItemReference(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                    isDark
                      ? 'bg-gray-950 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                      : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                  }`}
                >
                  <option value="">General / Todo el proyecto</option>
                  {deliverables.map((d, idx) => (
                    <option key={idx} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  maxLength={200}
                  value={itemReference}
                  onChange={(e) => setItemReference(e.target.value)}
                  placeholder="Ej. Prototipo Figma, Mockup v2, Módulo Auth..."
                  className={`w-full px-3 py-2 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                    isDark
                      ? 'bg-gray-950 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                      : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                  }`}
                />
              )}
            </div>

            {/* Rating Stars (when applicable) */}
            <div>
              <label className="block text-xs font-semibold mb-1 text-gray-400">Calificación / Satisfacción</label>
              <div className="flex items-center gap-1.5 h-[38px] px-3 rounded-xl border border-gray-800 bg-gray-950/40 dark:bg-gray-950/80">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setRating(star)}
                    className="p-1 hover:scale-110 transition-transform focus:outline-none"
                    title={`${star} estrellas`}
                  >
                    <Star
                      className={`w-4 h-4 ${
                        star <= rating ? 'fill-amber-400 text-amber-400' : 'text-gray-600'
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-mono font-bold text-amber-400 ml-2">{rating}/5</span>
              </div>
            </div>
          </div>

          {/* User Identification for Public Portal */}
          {isClientView && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold mb-1 text-gray-400">Tu Nombre / Empresa *</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Ej. Juan Pérez (AgroTech)"
                  className={`w-full px-3 py-2 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                    isDark
                      ? 'bg-gray-950 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                      : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-gray-400">Email de Contacto (opcional)</label>
                <input
                  type="email"
                  maxLength={180}
                  value={authorEmail}
                  onChange={(e) => setAuthorEmail(e.target.value)}
                  placeholder="juan@empresa.com"
                  className={`w-full px-3 py-2 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                    isDark
                      ? 'bg-gray-950 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                      : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
                  }`}
                />
              </div>
            </div>
          )}

          {/* Feedback Message */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-gray-400">
                Detalle del Feedback, Aprobación o Consulta *
              </label>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  content.length > 3800 ? 'text-amber-500' : 'text-gray-500'
                }`}
              >
                {content.length} / 4000
              </span>
            </div>
            <textarea
              required
              rows={3}
              maxLength={4000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                feedbackType === 'aprobacion'
                  ? 'Indica qué componentes o entregables apruebas formalmente para avanzar a la siguiente fase...'
                  : feedbackType === 'solicitud_cambio'
                  ? 'Describe detalladamente el cambio solicitado, por qué se requiere y qué pantalla/función afecta...'
                  : feedbackType === 'pregunta'
                  ? 'Escribe tu duda técnica o consulta sobre los avances del proyecto...'
                  : 'Escribe tus comentarios generales u observaciones para el equipo de desarrollo...'
              }
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs border transition-all focus:outline-none focus:ring-2 ${
                isDark
                  ? 'bg-gray-950 border-gray-700 text-white focus:border-cyan-500 focus:ring-cyan-500/20'
                  : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20'
              }`}
            />
          </div>

          {/* Submit Button */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span>Registro auditado con marca de tiempo</span>
            </div>

            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="px-5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-500/20 flex items-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Enviando...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>{isClientView ? 'Enviar Feedback' : 'Publicar Mensaje'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Filter and Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <Filter className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <span className="text-xs text-gray-400 font-medium">Estado:</span>
          {(['all', 'pendiente', 'revisado', 'resuelto'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : isDark
                  ? 'bg-gray-900 border border-gray-800 text-gray-400 hover:text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'all' ? 'Todos' : STATUS_CONFIG[st].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 font-medium">Tipo:</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className={`px-2.5 py-1 rounded-lg text-xs border ${
              isDark ? 'bg-gray-900 border-gray-800 text-gray-300' : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            <option value="all">Todos los tipos</option>
            <option value="comentario">Comentarios</option>
            <option value="aprobacion">Aprobaciones</option>
            <option value="solicitud_cambio">Solicitudes de Cambio</option>
            <option value="pregunta">Consultas Técnicas</option>
          </select>
        </div>
      </div>

      {/* Feedback Feed Timeline */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-12 text-center space-y-3">
            <Loader2 className="w-6 h-6 animate-spin text-cyan-400 mx-auto" />
            <p className="text-xs text-gray-400">Cargando hilo de feedback del proyecto...</p>
          </div>
        ) : filteredFeedbacks.length === 0 ? (
          <div
            className={`p-8 rounded-2xl border text-center ${
              isDark ? 'bg-gray-900/30 border-gray-800 text-gray-400' : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-xs font-semibold">No hay registros de feedback con los filtros aplicados.</p>
            <p className="text-[11px] text-gray-500 mt-1">
              Sé el primero en compartir observaciones o registrar una aprobación de entrega.
            </p>
          </div>
        ) : (
          filteredFeedbacks.map((item) => {
            const typeMeta = TYPE_CONFIG[item.feedback_type] || TYPE_CONFIG.comentario
            const statusMeta = STATUS_CONFIG[item.status] || STATUS_CONFIG.pendiente
            const Icon = typeMeta.icon
            const isTeam = item.author_type === 'team'

            return (
              <div
                key={item.id}
                className={`p-5 rounded-2xl border transition-all ${
                  isTeam
                    ? isDark
                      ? 'bg-gradient-to-r from-cyan-950/20 to-blue-950/20 border-cyan-800/40'
                      : 'bg-cyan-50/50 border-cyan-200'
                    : isDark
                    ? 'bg-gray-900/60 border-gray-800 hover:border-gray-700'
                    : 'bg-white border-slate-200 shadow-xs hover:border-slate-300'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Feedback Type Pill */}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border flex items-center gap-1.5 ${
                        isDark ? typeMeta.badgeDark : typeMeta.badgeLight
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{typeMeta.label}</span>
                    </span>

                    {/* Status Pill */}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        isDark ? statusMeta.badgeDark : statusMeta.badgeLight
                      }`}
                    >
                      {statusMeta.label}
                    </span>

                    {/* Star Rating if present */}
                    {item.rating && item.rating > 0 && (
                      <div className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px]">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span className="font-bold">{item.rating}/5</span>
                      </div>
                    )}
                  </div>

                  <span className="text-[11px] text-gray-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>
                      {item.created_at ? new Date(item.created_at).toLocaleString('es-ES') : 'Reciente'}
                    </span>
                  </span>
                </div>

                {/* Author Info & Reference */}
                <div className="flex items-center gap-2 mb-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold">
                    {isTeam ? (
                      <span className="flex items-center gap-1 text-cyan-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{item.author_name} (FoschiDesk_)</span>
                      </span>
                    ) : (
                      <span className={isDark ? 'text-white' : 'text-slate-900'}>
                        {item.author_name}
                      </span>
                    )}
                  </div>

                  {item.author_email && (
                    <span className="text-[11px] text-gray-500">
                      • {item.author_email}
                    </span>
                  )}

                  {item.item_reference && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-purple-500/10 text-purple-400 border border-purple-500/20 truncate max-w-[200px]">
                      Ref: {item.item_reference}
                    </span>
                  )}
                </div>

                {/* Main Content Body */}
                <p className={`text-xs sm:text-sm leading-relaxed mb-4 whitespace-pre-wrap ${
                  isDark ? 'text-gray-200' : 'text-slate-700'
                }`}>
                  {item.content}
                </p>

                {/* Admin Actions Bar (when not client view) */}
                {!isClientView && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-gray-400">Cambiar estado:</span>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(item.id, 'revisado')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          item.status === 'revisado'
                            ? 'bg-purple-600 text-white border-purple-500'
                            : 'bg-purple-500/10 text-purple-400 border-purple-500/20 hover:bg-purple-500/20'
                        }`}
                      >
                        En Revisión
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(item.id, 'resuelto')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          item.status === 'resuelto'
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                        }`}
                      >
                        Resuelto
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(item.id, 'pendiente')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          item.status === 'pendiente'
                            ? 'bg-amber-600 text-white border-amber-500'
                            : 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20'
                        }`}
                      >
                        Pendiente
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {replyingToId !== item.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingToId(item.id)
                            setReplyContent(`Hola ${item.author_name}, `)
                          }}
                          className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-cyan-500/15 text-cyan-400 hover:bg-cyan-500/25 border border-cyan-500/30 flex items-center gap-1"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Responder como Equipo</span>
                        </button>
                      )}

                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1 p-1 rounded-lg bg-red-500/10 border border-red-500/30">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white rounded text-[10px] font-bold"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 text-[10px] text-gray-400 hover:text-white"
                            title="Cancelar"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="p-1 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Eliminar feedback"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Team Quick Reply Form (when activated) */}
                {replyingToId === item.id && (
                  <div className="mt-3 p-3 rounded-xl bg-gray-950/80 border border-cyan-500/30 space-y-2 animate-fade-in">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-cyan-400 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Respuesta oficial de FoschiDesk_ para {item.author_name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplyingToId(null)}
                        className="text-gray-400 hover:text-white"
                      >
                        Cancelar
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={4000}
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      placeholder="Escribe la respuesta del equipo para el cliente..."
                      className="w-full px-3 py-2 rounded-lg text-xs bg-gray-900 border border-gray-700 text-white focus:outline-none focus:border-cyan-500"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-gray-500 tabular-nums">
                        {replyContent.length} / 4000
                      </span>
                      <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReplyingToId(null)}
                        className="px-3 py-1 rounded-lg text-xs text-gray-400 hover:text-white"
                      >
                        Cerrar
                      </button>
                      <button
                        type="button"
                        disabled={replySubmitting || !replyContent.trim()}
                        onClick={() => handleSendTeamReply(item)}
                        className="px-3.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {replySubmitting ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Send className="w-3 h-3" />
                        )}
                        <span>Publicar Respuesta</span>
                      </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
