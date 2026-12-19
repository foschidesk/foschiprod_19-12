import { CheckCircle2, Clock, Cpu, FileText, Zap } from 'lucide-react'
import type { GeneratedArticlesStats } from './generatedArticlesUtils'

interface GeneratedArticleStatsProps {
  stats: GeneratedArticlesStats
  isDark: boolean
}

export function GeneratedArticleStats({ stats, isDark }: GeneratedArticleStatsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {/* Card 1: Total */}
      <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
        isDark
          ? 'bg-gray-900/60 border-gray-800 hover:border-cyan-500/30'
          : 'bg-white border-slate-200 shadow-xs hover:border-cyan-400'
      }`}>
        <div className={`flex items-center justify-between mb-2 ${
          isDark ? 'text-gray-400' : 'text-slate-500'
        }`}>
          <span className="text-xs font-medium uppercase tracking-wider">Total Generados</span>
          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center text-cyan-500 shrink-0">
            <FileText className="w-4 h-4" />
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className={`text-2xl sm:text-3xl font-bold ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}>{stats.total}</span>
          <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>en PostgreSQL</span>
        </div>
        <div className={`mt-2 text-[11px] flex items-center gap-1.5 ${
          isDark ? 'text-gray-400' : 'text-slate-500'
        }`}>
          <span className="inline-block w-2 h-2 rounded-full bg-cyan-500 shrink-0" />
          <span>{stats.successRate}% tasa de completitud</span>
        </div>
      </div>

      {/* Card 2: Status breakdown */}
      <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
        isDark
          ? 'bg-gray-900/60 border-gray-800 hover:border-green-500/30'
          : 'bg-white border-slate-200 shadow-xs hover:border-emerald-400'
      }`}>
        <div className={`flex items-center justify-between mb-2 ${
          isDark ? 'text-gray-400' : 'text-slate-500'
        }`}>
          <span className="text-xs font-medium uppercase tracking-wider">Completados vs Error</span>
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-500 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="text-2xl sm:text-3xl font-bold text-emerald-500">{stats.completed}</span>
          <span className="text-sm font-semibold text-red-500">/ {stats.failed} err</span>
        </div>
        <div className={`mt-2 text-[11px] flex flex-wrap items-center gap-2 ${
          isDark ? 'text-gray-400' : 'text-slate-500'
        }`}>
          <span className="text-emerald-500 font-medium">✓ {stats.completed} exitosos</span>
          <span>•</span>
          <span className="text-red-500 font-medium">✕ {stats.failed} fallidos</span>
        </div>
      </div>

      {/* Card 3: Providers */}
      <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
        isDark
          ? 'bg-gray-900/60 border-gray-800 hover:border-amber-500/30'
          : 'bg-white border-slate-200 shadow-xs hover:border-amber-400'
      }`}>
        <div className={`flex items-center justify-between mb-2 ${
          isDark ? 'text-gray-400' : 'text-slate-500'
        }`}>
          <span className="text-xs font-medium uppercase tracking-wider">Por Proveedor</span>
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500 shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-bold text-amber-500">{stats.groqCount}</span>
          <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Groq</span>
          <span className={isDark ? 'text-gray-600' : 'text-slate-300'}>|</span>
          <span className="text-2xl sm:text-3xl font-bold text-blue-500">{stats.geminiCount}</span>
          <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Gemini</span>
        </div>
        <div className={`mt-2 text-[11px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
          Modelos ultrarrápidos y multimodales
        </div>
      </div>

      {/* Card 4: Avg Time */}
      <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
        isDark
          ? 'bg-gray-900/60 border-gray-800 hover:border-blue-500/30'
          : 'bg-white border-slate-200 shadow-xs hover:border-blue-400'
      }`}>
        <div className={`flex items-center justify-between mb-2 ${
          isDark ? 'text-gray-400' : 'text-slate-500'
        }`}>
          <span className="text-xs font-medium uppercase tracking-wider">Tiempo Promedio</span>
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500 shrink-0">
            <Zap className="w-4 h-4" />
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className={`text-2xl sm:text-3xl font-bold font-mono ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}>
            {stats.avgTimeMs > 0 ? `${(stats.avgTimeMs / 1000).toFixed(1)}s` : 'N/D'}
          </span>
          <span className={`text-xs font-mono ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
            {stats.avgTimeMs > 0 ? `${stats.avgTimeMs} ms` : ''}
          </span>
        </div>
        <div className={`mt-2 text-[11px] flex items-center gap-1 ${
          isDark ? 'text-gray-400' : 'text-slate-500'
        }`}>
          <Clock className="w-3 h-3 text-blue-500 shrink-0" />
          <span>Inferencia y transferencia a BD</span>
        </div>
      </div>
    </div>
  )
}
