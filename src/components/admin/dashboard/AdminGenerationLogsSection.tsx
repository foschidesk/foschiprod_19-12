import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Cpu,
  Database,
  Eye,
  FileText,
  Filter,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import type { GeneratedArticle } from '../../../services/backend'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import { formatCreationDate } from './adminNavConfig'

interface AdminGenerationLogsSectionProps {
  isDark: boolean
  recentLogs: GeneratedArticle[]
  loadingOverview: boolean
  onRefresh: () => void
  onOpenHistory: () => void
}

const LOGS_PAGE_SIZE = 8

export default function AdminGenerationLogsSection({
  isDark,
  recentLogs,
  loadingOverview,
  onRefresh,
  onOpenHistory,
}: AdminGenerationLogsSectionProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFilterProvider, setSelectedFilterProvider] = useState<'all' | 'gemini' | 'groq'>('all')
  const [selectedFilterStatus, setSelectedFilterStatus] = useState<'all' | 'completed' | 'error'>('all')
  const [selectedArticleDetail, setSelectedArticleDetail] = useState<GeneratedArticle | null>(null)
  const [detailCopied, setDetailCopied] = useState(false)
  const [logsPage, setLogsPage] = useState(1)
  const detailModalRef = useRef<HTMLDivElement>(null)

  useAccessibleModal(Boolean(selectedArticleDetail), detailModalRef, () => setSelectedArticleDetail(null))

  const filteredLogs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return recentLogs.filter((log) => {
      if (selectedFilterProvider !== 'all' && log.ai_provider !== selectedFilterProvider) {
        return false
      }
      if (selectedFilterStatus !== 'all' && log.status !== selectedFilterStatus) {
        return false
      }
      if (!query) return true

      const titleMatch = (log.title || '').toLowerCase().includes(query)
      const topicMatch = (log.topic || '').toLowerCase().includes(query)
      const categoryMatch = (log.category || '').toLowerCase().includes(query)
      const modelMatch = (log.model_used || '').toLowerCase().includes(query)

      let dateMatch = false
      if (log.created_at) {
        const rawDate = String(log.created_at).toLowerCase()
        if (rawDate.includes(query)) {
          dateMatch = true
        } else {
          const d = new Date(log.created_at)
          if (!isNaN(d.getTime())) {
            const dateStrEs = d
              .toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' })
              .toLowerCase()
            const dateShortEs = d
              .toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' })
              .toLowerCase()
            const dateStrEn = d
              .toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
              .toLowerCase()
            dateMatch = dateStrEs.includes(query) || dateShortEs.includes(query) || dateStrEn.includes(query)
          }
        }
      }

      return titleMatch || topicMatch || categoryMatch || modelMatch || dateMatch
    })
  }, [recentLogs, searchQuery, selectedFilterProvider, selectedFilterStatus])

  useEffect(() => {
    setLogsPage(1)
  }, [searchQuery, selectedFilterProvider, selectedFilterStatus])

  const totalLogsPages = Math.max(1, Math.ceil(filteredLogs.length / LOGS_PAGE_SIZE))
  const safeLogsPage = Math.min(logsPage, totalLogsPages)
  const paginatedLogs = useMemo(() => {
    const start = (safeLogsPage - 1) * LOGS_PAGE_SIZE
    return filteredLogs.slice(start, start + LOGS_PAGE_SIZE)
  }, [filteredLogs, safeLogsPage])

  const copyDetailContent = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setDetailCopied(true)
      setTimeout(() => setDetailCopied(false), 2000)
    } catch {
      // Clipboard unavailable
    }
  }

  const clearFilters = () => {
    setSearchQuery('')
    setSelectedFilterProvider('all')
    setSelectedFilterStatus('all')
  }

  return (
    <>
      <div
        className={`border rounded-2xl overflow-hidden backdrop-blur-sm transition-colors ${
          isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
        }`}
      >
        <div
          className={`p-5 border-b flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
            isDark ? 'border-gray-800' : 'border-slate-200'
          }`}
        >
          <div>
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-cyan-500" />
              <h3 className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Artículos Generados con IA (PostgreSQL)
              </h3>
              <span
                className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                  isDark ? 'bg-cyan-500/20 text-cyan-300' : 'bg-cyan-100 text-cyan-800'
                }`}
              >
                {filteredLogs.length} de {recentLogs.length}
              </span>
            </div>
            <p className={`text-xs mt-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Filtra por título, fecha de creación o modelo de lenguaje utilizado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search
                className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
                  isDark ? 'text-gray-400' : 'text-slate-400'
                }`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por título, fecha o modelo..."
                className={`w-full pl-9 pr-8 py-2 rounded-xl text-xs font-medium border transition-colors ${
                  isDark
                    ? 'bg-gray-950/80 border-gray-700 text-white placeholder-gray-500 focus:border-cyan-500 focus:bg-gray-900'
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-cyan-600 focus:bg-white'
                }`}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 transition-colors ${
                    isDark ? 'text-gray-400 hover:text-white' : 'text-slate-400 hover:text-slate-700'
                  }`}
                  title="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={onRefresh}
              disabled={loadingOverview}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors shrink-0 ${
                isDark
                  ? 'bg-gray-950/80 hover:bg-gray-800 border-gray-700 text-gray-300 hover:text-white'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-700'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualizar</span>
            </button>
          </div>
        </div>

        <div
          className={`px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 text-xs ${
            isDark
              ? 'bg-gray-950/40 border-gray-800 text-gray-400'
              : 'bg-slate-50/70 border-slate-200 text-slate-600'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold flex items-center gap-1 uppercase tracking-wider">
              <Filter className="w-3 h-3" /> Proveedor:
            </span>
            {(['all', 'gemini', 'groq'] as const).map((prov) => (
              <button
                key={prov}
                onClick={() => setSelectedFilterProvider(prov)}
                className={`px-2.5 py-1 rounded-lg text-[11px] transition-all ${
                  selectedFilterProvider === prov
                    ? isDark
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold shadow-xs'
                      : 'bg-cyan-100 text-cyan-800 border border-cyan-300 font-semibold shadow-xs'
                    : isDark
                      ? 'bg-gray-800/80 text-gray-400 hover:text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
                }`}
              >
                {prov === 'all' ? 'Todos' : prov.toUpperCase()}
              </button>
            ))}

            <span className={`mx-1 ${isDark ? 'text-gray-700' : 'text-slate-300'}`}>|</span>

            <span className="text-[11px] font-semibold uppercase tracking-wider">Estado:</span>
            {(['all', 'completed', 'error'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setSelectedFilterStatus(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] transition-all ${
                  selectedFilterStatus === st
                    ? isDark
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold shadow-xs'
                      : 'bg-cyan-100 text-cyan-800 border border-cyan-300 font-semibold shadow-xs'
                    : isDark
                      ? 'bg-gray-800/80 text-gray-400 hover:text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
                }`}
              >
                {st === 'all' ? 'Todos' : st === 'completed' ? 'Exitosos' : 'Errores'}
              </button>
            ))}
          </div>

          {(searchQuery || selectedFilterProvider !== 'all' || selectedFilterStatus !== 'all') && (
            <button
              onClick={clearFilters}
              className="text-cyan-600 dark:text-cyan-400 hover:underline text-[11px] font-medium"
            >
              Restablecer filtros
            </button>
          )}
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-12 text-center">
            <Search className={`w-8 h-8 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-slate-400'}`} />
            <p className={`text-sm font-semibold mb-1 ${isDark ? 'text-gray-300' : 'text-slate-800'}`}>
              No se encontraron artículos
            </p>
            <p className={`text-xs max-w-md mx-auto mb-4 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
              {searchQuery
                ? `No hay resultados que coincidan con "${searchQuery}". Prueba buscando por modelo (ej. gemini, llama), fecha (ej. 2026, sep) o título.`
                : 'No hay registros en la base de datos con los filtros seleccionados.'}
            </p>
            {(searchQuery || selectedFilterProvider !== 'all' || selectedFilterStatus !== 'all') && (
              <button
                onClick={clearFilters}
                className="px-3.5 py-1.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 rounded-lg text-xs font-semibold transition-all"
              >
                Limpiar todos los filtros
              </button>
            )}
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
                  <th className="px-4 py-3">Título / Tema</th>
                  <th className="px-4 py-3">Modelo Usado</th>
                  <th className="px-4 py-3">Fecha de Creación</th>
                  <th className="px-4 py-3">Proveedor</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Tiempo</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y text-xs ${
                  isDark ? 'divide-gray-800/60 text-gray-300' : 'divide-slate-200 text-slate-700'
                }`}
              >
                {paginatedLogs.map((log) => (
                  <tr
                    key={log.id}
                    className={`transition-colors cursor-pointer ${
                      isDark ? 'hover:bg-gray-800/30' : 'hover:bg-slate-50/80'
                    }`}
                    onClick={() => setSelectedArticleDetail(log)}
                  >
                    <td className="px-4 py-3 max-w-xs">
                      <div className={`font-semibold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {log.title || log.topic}
                      </div>
                      <div className={`text-[10px] truncate ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
                        {log.category || 'Tecnología'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-mono text-[11px] max-w-[150px] truncate border ${
                          isDark
                            ? 'bg-gray-800/60 border-gray-700 text-gray-300'
                            : 'bg-slate-100 border-slate-200 text-slate-700'
                        }`}
                      >
                        <Cpu className="w-3 h-3 text-cyan-500 shrink-0" />
                        <span className="truncate">{log.model_used || 'default'}</span>
                      </span>
                    </td>
                    <td className={`px-4 py-3 whitespace-nowrap ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3 h-3 text-gray-500" />
                        <span className="font-mono text-[11px]">{formatCreationDate(log.created_at)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          log.ai_provider === 'groq'
                            ? 'bg-orange-500/10 text-orange-500 border border-orange-500/20'
                            : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                        }`}
                      >
                        {log.ai_provider}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                          log.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : 'bg-red-500/10 text-red-500'
                        }`}
                      >
                        {log.status === 'completed' ? (
                          <>
                            <CheckCircle className="w-3 h-3" /> Exitoso
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3 h-3" /> Error
                          </>
                        )}
                      </span>
                    </td>
                    <td className={`px-4 py-3 font-mono ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                      {log.generation_time_ms ? `${log.generation_time_ms}ms` : '—'}
                    </td>
                    <td
                      className="px-4 py-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedArticleDetail(log)}
                          className={`p-1.5 rounded-lg transition-colors ${
                            isDark
                              ? 'text-gray-400 hover:text-cyan-300 hover:bg-gray-800'
                              : 'text-slate-500 hover:text-cyan-700 hover:bg-slate-100'
                          }`}
                          title="Ver detalle"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={onOpenHistory}
                          className="text-cyan-600 dark:text-cyan-400 hover:underline font-medium text-xs"
                        >
                          Historial →
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div
          className={`p-3.5 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
            isDark
              ? 'border-gray-800 bg-gray-950/40 text-gray-400'
              : 'border-slate-200 bg-slate-50 text-slate-600'
          }`}
        >
          <span>
            Mostrando{' '}
            <strong className={isDark ? 'text-white' : 'text-slate-900'}>
              {filteredLogs.length === 0 ? 0 : (safeLogsPage - 1) * LOGS_PAGE_SIZE + 1}–
              {Math.min(safeLogsPage * LOGS_PAGE_SIZE, filteredLogs.length)}
            </strong>{' '}
            de <strong className={isDark ? 'text-white' : 'text-slate-900'}>{filteredLogs.length}</strong>{' '}
            artículos
            {searchQuery && ` que coinciden con "${searchQuery}"`}
          </span>

          <div className="flex flex-wrap items-center gap-3">
            {filteredLogs.length > LOGS_PAGE_SIZE && (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                  disabled={safeLogsPage <= 1}
                  className={`p-1.5 rounded-lg border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    isDark
                      ? 'border-gray-700 bg-gray-900 text-gray-300 hover:bg-gray-800'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Página anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 font-mono text-[11px]">
                  Pág. {safeLogsPage} / {totalLogsPages}
                </span>
                <button
                  onClick={() => setLogsPage((p) => Math.min(totalLogsPages, p + 1))}
                  disabled={safeLogsPage >= totalLogsPages}
                  className={`p-1.5 rounded-lg border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    isDark
                      ? 'border-gray-700 bg-gray-900 text-gray-300 hover:bg-gray-800'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Página siguiente"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <button
              onClick={onOpenHistory}
              className="text-cyan-600 dark:text-cyan-400 hover:underline font-semibold flex items-center gap-1"
            >
              <span>Abrir panel completo de auditoría</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {selectedArticleDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedArticleDetail(null)
          }}
        >
          <div
            ref={detailModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={selectedArticleDetail.title || selectedArticleDetail.topic}
            tabIndex={-1}
            className={`relative w-full max-w-3xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] outline-none ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`shrink-0 p-4 sm:p-6 border-b flex items-start justify-between gap-3 ${
                isDark ? 'border-gray-800' : 'border-slate-200'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                      selectedArticleDetail.ai_provider === 'groq'
                        ? 'bg-orange-500/10 text-orange-500 border border-orange-500/20'
                        : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                    }`}
                  >
                    {selectedArticleDetail.ai_provider}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded border ${
                      isDark
                        ? 'bg-gray-800 border-gray-700 text-gray-300'
                        : 'bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    <Cpu className="w-3 h-3 text-cyan-500" />
                    {selectedArticleDetail.model_used || 'default'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] ${
                      isDark ? 'text-gray-400' : 'text-slate-500'
                    }`}
                  >
                    <Calendar className="w-3 h-3" />
                    {formatCreationDate(selectedArticleDetail.created_at)}
                  </span>
                </div>
                <h3 className={`text-lg sm:text-xl font-bold whitespace-normal sm:truncate break-words ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {selectedArticleDetail.title || selectedArticleDetail.topic}
                </h3>
                <p className={`text-xs mt-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                  Tema: {selectedArticleDetail.topic} • Categoría: {selectedArticleDetail.category}
                </p>
              </div>

              <button
                onClick={() => setSelectedArticleDetail(null)}
                className={`p-2 rounded-xl transition-colors shrink-0 ${
                  isDark
                    ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                    : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                }`}
                aria-label="Cerrar detalle"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                    isDark ? 'text-gray-400' : 'text-slate-500'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 text-cyan-500" />
                  Contenido Markdown Generado
                </span>
                <button
                  onClick={() => copyDetailContent(selectedArticleDetail.content)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    detailCopied
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
                      : isDark
                        ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-300'
                        : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  }`}
                >
                  {detailCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Markdown</span>
                    </>
                  )}
                </button>
              </div>

              <div
                className={`p-4 rounded-2xl border text-xs font-mono leading-relaxed whitespace-pre-wrap break-words overflow-x-auto max-h-[360px] ${
                  isDark
                    ? 'bg-gray-950 border-gray-800 text-gray-300'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                {selectedArticleDetail.content || 'Sin contenido de texto.'}
              </div>
            </div>

            <div
              className={`shrink-0 p-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                isDark ? 'border-gray-800 bg-gray-950/50' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                {selectedArticleDetail.generation_time_ms
                  ? `Tiempo de respuesta: ${selectedArticleDetail.generation_time_ms}ms`
                  : ''}
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <button
                  onClick={() => {
                    setSelectedArticleDetail(null)
                    onOpenHistory()
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold transition-all shadow-sm"
                >
                  Abrir en Historial Completo
                </button>
                <button
                  onClick={() => setSelectedArticleDetail(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
                    isDark
                      ? 'border-gray-700 text-gray-300 hover:bg-gray-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
