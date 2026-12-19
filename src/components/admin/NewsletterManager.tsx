import { useState, useEffect, useMemo } from 'react'
import {
  Mail,
  Search,
  RefreshCw,
  Download,
  Trash2,
  Copy,
  Check,
  Users,
  CheckCircle2,
  Calendar,
  X,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { newsletterService, NewsletterSubscriber } from '../../services/backend'
import { downloadCsv } from '../../utils/csvExport'

interface NewsletterManagerProps {
  onTotalCountChange?: (total: number) => void
}

export default function NewsletterManager({ onTotalCountChange }: NewsletterManagerProps) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const loadSubscribers = async () => {
    setLoading(true)
    const rows = await newsletterService.listSubscribers()
    setSubscribers(rows)
    onTotalCountChange?.(rows.length)
    setLoading(false)
  }

  useEffect(() => {
    loadSubscribers()
  }, [])

  const filteredSubscribers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return subscribers
    return subscribers.filter(
      (s) =>
        (s.email || '').toLowerCase().includes(q) ||
        (s.name || '').toLowerCase().includes(q),
    )
  }, [subscribers, searchQuery])

  const stats = useMemo(() => {
    const active = subscribers.filter((s) => s.is_active !== false).length
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const recent = subscribers.filter((s) => {
      const ts = new Date(s.subscribed_at || s.created_at || 0).getTime()
      return Number.isFinite(ts) && ts >= weekAgo
    }).length
    return { total: subscribers.length, active, recent }
  }, [subscribers])

  const handleCopyEmail = async (subscriber: NewsletterSubscriber) => {
    try {
      await navigator.clipboard.writeText(subscriber.email)
      setCopiedId(subscriber.id)
      window.setTimeout(() => setCopiedId(null), 1800)
    } catch {
      // Ignore clipboard failures
    }
  }

  const handleExportCsv = () => {
    const rowsToExport = filteredSubscribers.length > 0 ? filteredSubscribers : subscribers
    if (rowsToExport.length === 0) return

    const header = ['Email', 'Nombre', 'Estado', 'Fecha de suscripción']
    const lines = rowsToExport.map((s) => [
      s.email,
      s.name || '',
      s.is_active !== false ? 'Activo' : 'Inactivo',
      s.subscribed_at || s.created_at || '',
    ])
    const dateStamp = new Date().toISOString().slice(0, 10)
    downloadCsv(`foschidesk-newsletter-${dateStamp}.csv`, header, lines)
    setFeedback({ type: 'success', text: `Exportados ${rowsToExport.length} suscriptores en CSV.` })
    window.setTimeout(() => setFeedback(null), 3500)
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    const res = await newsletterService.deleteSubscriber(id)
    setDeletingId(null)
    setConfirmDeleteId(null)

    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'No se pudo eliminar el suscriptor.' })
      return
    }

    const updated = subscribers.filter((s) => s.id !== id)
    setSubscribers(updated)
    onTotalCountChange?.(updated.length)
    setFeedback({ type: 'success', text: 'Suscriptor eliminado correctamente.' })
    window.setTimeout(() => setFeedback(null), 3000)
  }

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—'
    const d = new Date(iso)
    if (isNaN(d.getTime())) return iso
    return d.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b ${
          isDark ? 'border-gray-800' : 'border-slate-200'
        }`}
      >
        <div>
          <h2
            className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            <Mail className="w-6 h-6 text-primary-500" />
            <span>Suscriptores de Newsletter</span>
          </h2>
          <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            Base de contactos captados desde el blog y pie de página en <code className="font-mono text-primary-500">newsletter_subscribers</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadSubscribers}
            disabled={loading}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
              isDark
                ? 'bg-gray-900 hover:bg-gray-800 border-gray-700 text-gray-300'
                : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 shadow-xs'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={subscribers.length === 0}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary-gradient hover:brightness-110 disabled:opacity-50 text-white flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          className={`p-5 rounded-2xl border ${
            isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Total Suscriptores
            </span>
            <Users className="w-4 h-4 text-primary-500" />
          </div>
          <div className={`text-3xl font-bold font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {stats.total}
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl border ${
            isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Activos para envío
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-emerald-500">
            {stats.active}
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl border ${
            isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Nuevos (últimos 7 días)
            </span>
            <Calendar className="w-4 h-4 text-indigo-500" />
          </div>
          <div className={`text-3xl font-bold font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {stats.recent}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? isDark
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : isDark
                ? 'bg-red-500/10 border-red-500/30 text-red-300'
                : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search + List */}
      <div
        className={`rounded-2xl border overflow-hidden ${
          isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
        }`}
      >
        <div
          className={`p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDark ? 'border-gray-800' : 'border-slate-200'
          }`}
        >
          <div className="relative flex-1 max-w-md">
            <Search
              className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
                isDark ? 'text-gray-500' : 'text-slate-400'
              }`}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por email o nombre..."
              className={`w-full pl-9 pr-8 py-2 rounded-xl text-xs font-medium border outline-none transition-colors ${
                isDark
                  ? 'bg-gray-950 border-gray-700 text-white placeholder-gray-500 focus:border-primary-500'
                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:bg-white'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <span className={`text-xs tabular-nums ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
            {filteredSubscribers.length} de {subscribers.length} suscriptores
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-gray-400">Cargando suscriptores...</div>
        ) : filteredSubscribers.length === 0 ? (
          <div className="p-12 text-center">
            <Mail className={`w-8 h-8 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-slate-400'}`} />
            <p className={`text-sm font-semibold mb-1 ${isDark ? 'text-gray-300' : 'text-slate-800'}`}>
              {searchQuery ? 'No hay coincidencias' : 'Aún no hay suscriptores registrados'}
            </p>
            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
              {searchQuery
                ? 'Probá con otro término de búsqueda.'
                : 'Los emails capturados desde el footer y el blog aparecerán acá.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`uppercase tracking-wider border-b text-[11px] ${
                  isDark
                    ? 'bg-gray-950/80 text-gray-400 border-gray-800'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                <tr>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Alta</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${
                  isDark ? 'divide-gray-800/70 text-gray-300' : 'divide-slate-200 text-slate-700'
                }`}
              >
                {filteredSubscribers.map((sub) => (
                  <tr
                    key={sub.id}
                    className={isDark ? 'hover:bg-gray-800/30' : 'hover:bg-slate-50'}
                  >
                    <td className="px-4 py-3 font-medium">
                      <span className={isDark ? 'text-white' : 'text-slate-900'}>{sub.email}</span>
                    </td>
                    <td className="px-4 py-3">{sub.name || '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                          sub.is_active !== false
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : 'bg-gray-500/10 text-gray-400'
                        }`}
                      >
                        {sub.is_active !== false ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {formatDate(sub.subscribed_at || sub.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyEmail(sub)}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            isDark
                              ? 'text-gray-400 hover:text-primary-400 hover:bg-gray-800'
                              : 'text-slate-500 hover:text-primary-600 hover:bg-slate-100'
                          }`}
                          title="Copiar email"
                        >
                          {copiedId === sub.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {confirmDeleteId === sub.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === sub.id}
                              onClick={() => handleDelete(sub.id)}
                              className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-500 text-white text-[10px] font-semibold cursor-pointer disabled:opacity-60"
                            >
                              {deletingId === sub.id ? '...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className={`px-2 py-1 rounded-md text-[10px] cursor-pointer ${
                                isDark ? 'bg-gray-800 text-gray-300' : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(sub.id)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              isDark
                                ? 'text-gray-400 hover:text-red-400 hover:bg-red-950/30'
                                : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                            }`}
                            title="Eliminar suscriptor"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
