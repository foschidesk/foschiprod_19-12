import { BarChart3, Eye, MessageCircle, MousePointerClick, RefreshCw, TrendingUp, ArrowUpRight } from 'lucide-react'
import type { AnalyticsSummary } from '../../services/backend'

interface ConversionAnalyticsPanelProps {
  summary: AnalyticsSummary | null
  loading: boolean
  isDark: boolean
  selectedDays?: number
  onDaysChange?: (days: number) => void
  onRefresh: () => void
  onOpenLeads?: () => void
}

export default function ConversionAnalyticsPanel({
  summary,
  loading,
  isDark,
  selectedDays = 30,
  onDaysChange,
  onRefresh,
  onOpenLeads,
}: ConversionAnalyticsPanelProps) {
  const uniqueSessions = summary?.uniqueSessions ?? 0
  const totalPageViews = summary?.totalPageViews ?? 0
  const demoInteractions = summary?.demoInteractions ?? 0
  const serviceClicks = summary?.serviceClicks ?? 0
  const whatsappClicks = summary?.whatsappClicks ?? 0
  const leadsSubmitted = summary?.leadsSubmitted ?? 0
  const conversionRate = summary?.conversionRate ?? 0
  const topTargets = summary?.topTargets ?? []
  const topEvents = summary?.topEvents ?? []
  const dailyTrend = summary?.dailyTrend ?? []

  const engagementTotal = demoInteractions + serviceClicks
  const maxTargetCount = Math.max(1, ...topTargets.map((t) => t.count), ...topEvents.map((e) => e.count))
  const maxDailyTotal = Math.max(1, ...dailyTrend.map((d) => d.views + d.interactions))
  const hasData = totalPageViews > 0 || (summary?.totalInteractions ?? 0) > 0

  return (
    <section
      className={`rounded-2xl border overflow-hidden backdrop-blur-sm transition-colors ${
        isDark ? 'bg-gray-900/60 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
      }`}
    >
      {/* Header */}
      <div
        className={`p-5 border-b flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'border-gray-800' : 'border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Analítica de Conversión y Tráfico Real
              </h3>
              <span
                className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                  isDark ? 'bg-blue-500/15 text-blue-300' : 'bg-blue-50 text-blue-700'
                }`}
              >
                Últimos {summary?.days ?? 30} días
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Seguimiento en vivo de visitas, uso del simulador #demo-ia, clics en WhatsApp y envíos de contacto.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onDaysChange && (
            <div
              className={`inline-flex items-center p-0.5 rounded-xl border ${
                isDark ? 'border-gray-700 bg-gray-950/60' : 'border-slate-200 bg-slate-100'
              }`}
              role="group"
              aria-label="Período de analítica"
            >
              {[7, 30, 90].map((d) => {
                const active = (summary?.days ?? selectedDays) === d
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={loading}
                    onClick={() => onDaysChange(d)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-blue-600 text-white shadow-xs'
                        : isDark
                          ? 'text-gray-400 hover:text-white'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {d}d
                  </button>
                )
              })}
            </div>
          )}
          {onOpenLeads && (
            <button
              type="button"
              onClick={onOpenLeads}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                isDark
                  ? 'border-gray-700 bg-gray-950/60 text-gray-300 hover:text-white hover:border-blue-500/40'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>Ver Leads</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
              isDark
                ? 'border-gray-700 bg-gray-950/60 text-gray-300 hover:text-white hover:bg-gray-800'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-5 space-y-6">
        {/* 4 Summary Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            className={`p-4 rounded-xl border ${
              isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Sesiones únicas
              </span>
              <Eye className="w-4 h-4 text-blue-500" />
            </div>
            <p className={`text-2xl font-bold font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {uniqueSessions}
            </p>
            <p className={`text-[11px] mt-1 font-mono tabular-nums ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
              {totalPageViews} vistas de página
            </p>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Interés en Demos / Servicios
              </span>
              <MousePointerClick className="w-4 h-4 text-indigo-500" />
            </div>
            <p className={`text-2xl font-bold font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {engagementTotal}
            </p>
            <p className={`text-[11px] mt-1 font-mono tabular-nums ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
              {demoInteractions} en Demo IA · {serviceClicks} en Servicios/Planes
            </p>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Clics a WhatsApp
              </span>
              <MessageCircle className="w-4 h-4 text-emerald-500" />
            </div>
            <p className={`text-2xl font-bold font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {whatsappClicks}
            </p>
            <p className={`text-[11px] mt-1 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
              Botón flotante, sticky móvil y contacto
            </p>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                Conversión a Formulario
              </span>
              <TrendingUp className="w-4 h-4 text-cyan-500" />
            </div>
            <p className={`text-2xl font-bold font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {conversionRate.toFixed(1)}%
            </p>
            <p className={`text-[11px] mt-1 font-mono tabular-nums ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
              {leadsSubmitted} envíos registrados
            </p>
          </div>
        </div>

        {/* Bottom 2 columns: Top Interest & 7-day trend */}
        {!hasData ? (
          <div
            className={`p-6 rounded-xl border text-center ${
              isDark ? 'bg-gray-950/40 border-gray-800 text-gray-400' : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <p className="text-sm font-semibold mb-1">Todavía no hay eventos públicos registrados en este período</p>
            <p className="text-xs">
              En cuanto los visitantes recorran la landing, prueben la demo o hagan clic en servicios/WhatsApp, verás el embudo acá en tiempo real.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Top targets / events */}
            <div
              className={`p-4 rounded-xl border ${
                isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50/70 border-slate-200'
              }`}
            >
              <h4 className={`text-xs font-bold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                {topTargets.length > 0 ? 'Servicios y secciones con mayor interés' : 'Eventos registrados'}
              </h4>
              <div className="space-y-2.5">
                {(topTargets.length > 0
                  ? topTargets
                  : topEvents.map((e) => ({ label: e.label, count: e.count }))
                ).map((item) => {
                  const pct = Math.max(8, Math.round((item.count / maxTargetCount) * 100))
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-3">
                        <span className={`truncate font-medium ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                          {item.label}
                        </span>
                        <span className={`font-mono font-bold tabular-nums shrink-0 ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
                          {item.count}
                        </span>
                      </div>
                      <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-gray-800' : 'bg-slate-200'}`}>
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Right: 7-day trend */}
            <div
              className={`p-4 rounded-xl border ${
                isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50/70 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <h4 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  Tendencia últimos 7 días
                </h4>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-blue-500">
                    <span className="w-2 h-2 rounded-full bg-blue-500" /> Vistas
                  </span>
                  <span className="inline-flex items-center gap-1 text-indigo-400">
                    <span className="w-2 h-2 rounded-full bg-indigo-400" /> Clics
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
                {dailyTrend.map((day) => {
                  const total = day.views + day.interactions
                  const viewsHeight = total > 0 ? Math.max(6, Math.round((day.views / maxDailyTotal) * 76)) : 4
                  const interHeight = day.interactions > 0 ? Math.max(6, Math.round((day.interactions / maxDailyTotal) * 76)) : 0
                  return (
                    <div
                      key={day.date}
                      className="flex flex-col items-center justify-end h-full gap-1.5"
                      title={`${day.label}: ${day.views} vistas, ${day.interactions} interacciones, ${day.leads} leads`}
                    >
                      <span className={`text-[10px] font-mono tabular-nums ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                        {total}
                      </span>
                      <div className="w-full max-w-[26px] flex flex-col justify-end gap-0.5 h-20">
                        {interHeight > 0 && (
                          <div
                            className="w-full rounded-t bg-indigo-500/80"
                            style={{ height: `${interHeight}px` }}
                          />
                        )}
                        <div
                          className={`w-full ${interHeight > 0 ? 'rounded-b' : 'rounded'} bg-blue-500/85`}
                          style={{ height: `${viewsHeight}px` }}
                        />
                      </div>
                      <span className={`text-[10px] whitespace-nowrap ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                        {day.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
