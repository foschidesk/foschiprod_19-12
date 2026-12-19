import { lazy, Suspense } from 'react'
import {
  ArrowRight,
  BookOpen,
  Bot,
  Clock,
  Cpu,
  Database,
  FolderGit2,
  History,
  Key,
  Layers,
  Mail,
  Palette,
  Shield,
  UserCheck,
  Users,
} from 'lucide-react'
import type { AdminTab } from '../../../context/AuthContext'
import type { AnalyticsSummary, GeneratedArticle } from '../../../services/backend'
import { AdminTabFallback, type AdminStats } from './adminNavConfig'
import AdminGenerationLogsSection from './AdminGenerationLogsSection'

const ActivityStreamWidget = lazy(() => import('../ActivityStreamWidget'))
const ConversionAnalyticsPanel = lazy(() => import('../ConversionAnalyticsPanel'))

interface AdminOverviewTabProps {
  isDark: boolean
  stats: AdminStats
  recentLogs: GeneratedArticle[]
  analyticsSummary: AnalyticsSummary | null
  analyticsDays: number
  analyticsLoading: boolean
  loadingOverview: boolean
  onAnalyticsDaysChange: (days: number) => void
  onRefreshOverview: (daysOverride?: number) => void
  onTabChange: (tab: AdminTab) => void
}

export default function AdminOverviewTab({
  isDark,
  stats,
  recentLogs,
  analyticsSummary,
  analyticsDays,
  analyticsLoading,
  loadingOverview,
  onAnalyticsDaysChange,
  onRefreshOverview,
  onTabChange,
}: AdminOverviewTabProps) {
  return (
    <div className="space-y-8 animate-fade-in">
      <div
        className={`relative overflow-hidden p-6 sm:p-8 rounded-3xl border backdrop-blur-xl transition-colors ${
          isDark
            ? 'bg-gradient-to-r from-cyan-950/50 via-blue-950/40 to-purple-950/40 border-cyan-800/30 text-white'
            : 'bg-gradient-to-r from-cyan-50 via-blue-50 to-indigo-50 border-cyan-200 text-slate-900 shadow-sm'
        }`}
      >
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-3 border ${
                isDark
                  ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-300'
                  : 'bg-cyan-100 border-cyan-200 text-cyan-800'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-cyan-500" />
              <span>Sesión Administrador Activa</span>
            </div>
            <h1 className={`text-2xl sm:text-3xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Suite Privada de Inteligencia Artificial
            </h1>
            <p className={`text-sm max-w-2xl leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Genera contenido editorial con Google Gemini y Groq, consulta el historial de ejecuciones guardado
              en PostgreSQL y gestiona las publicaciones del blog desde este panel centralizado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => onTabChange('projects')}
              className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 border shadow-sm ${
                isDark
                  ? 'bg-gray-900/80 hover:bg-gray-800 border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs'
              }`}
            >
              <FolderGit2 className="w-4 h-4 text-indigo-500" />
              <span>Proyectos ({stats.projectsCount})</span>
            </button>
            <button
              onClick={() => onTabChange('users')}
              className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 border shadow-sm ${
                isDark
                  ? 'bg-gray-900/80 hover:bg-gray-800 border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs'
              }`}
            >
              <UserCheck className="w-4 h-4 text-cyan-500" />
              <span>Usuarios & Roles</span>
            </button>
            <button
              onClick={() => onTabChange('leads')}
              className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 border shadow-sm ${
                stats.newLeadsCount > 0
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25 animate-pulse'
                  : isDark
                    ? 'bg-gray-900/80 hover:bg-gray-800 border-gray-700 text-gray-200'
                    : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs'
              }`}
            >
              <Users className="w-4 h-4 text-emerald-500" />
              <span>Clientes & Leads ({stats.leadsCount})</span>
              {stats.newLeadsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-white">
                  {stats.newLeadsCount} nuevos
                </span>
              )}
            </button>
            <button
              onClick={() => onTabChange('generator')}
              className="px-5 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 rounded-xl text-white font-semibold text-sm shadow-lg shadow-cyan-500/25 transition-all flex items-center gap-2 hover:scale-105"
            >
              <Bot className="w-4 h-4" />
              <span>Ir al Generador</span>
            </button>
            <button
              onClick={() => onTabChange('history')}
              className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all flex items-center gap-2 border ${
                isDark
                  ? 'bg-gray-900/80 hover:bg-gray-800 border-gray-700 text-gray-200'
                  : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800 shadow-xs'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Ver Historial BD</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 sm:gap-6">
        <div
          onClick={() => onTabChange('projects')}
          className={`p-5 rounded-2xl backdrop-blur-sm border transition-all cursor-pointer group ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-indigo-500/40 hover:bg-gray-900/90'
              : 'bg-white border-slate-200 shadow-xs hover:border-indigo-500/60 hover:bg-slate-50'
          }`}
          title="Abrir panel de Gestión de Proyectos"
        >
          <div className="flex items-center justify-between mb-3">
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Proyectos FoschiDesk_
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-500 group-hover:scale-110 transition-transform">
              <FolderGit2 className="w-5 h-5" />
            </div>
          </div>
          <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {stats.projectsCount}
          </div>
          <div className="text-xs flex items-center gap-1.5">
            <span className="text-indigo-400 font-semibold">En desarrollo y entregados</span>
          </div>
        </div>

        <div
          onClick={() => onTabChange('leads')}
          className={`p-5 rounded-2xl backdrop-blur-sm border transition-all cursor-pointer group ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-emerald-500/40 hover:bg-gray-900/90'
              : 'bg-white border-slate-200 shadow-xs hover:border-emerald-500/60 hover:bg-slate-50'
          }`}
          title="Abrir panel de Clientes y Leads"
        >
          <div className="flex items-center justify-between mb-3">
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Clientes & Leads
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 group-hover:scale-110 transition-transform">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {stats.leadsCount}
          </div>
          <div className="text-xs flex items-center gap-1.5">
            {stats.newLeadsCount > 0 ? (
              <span className="text-emerald-500 font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                {stats.newLeadsCount} nuevo{stats.newLeadsCount > 1 ? 's' : ''} sin responder
              </span>
            ) : (
              <span className={isDark ? 'text-gray-400' : 'text-slate-500'}>
                {stats.leadsCount > 0 ? 'Leads gestionados' : 'Sin leads aún'}
              </span>
            )}
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl backdrop-blur-sm border transition-all ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-cyan-500/30'
              : 'bg-white border-slate-200 shadow-xs hover:border-cyan-400/60'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Total Generaciones IA
            </span>
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-500">
              <Bot className="w-5 h-5" />
            </div>
          </div>
          <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {stats.totalGenerated}
          </div>
          <div className={`text-xs flex items-center gap-1.5 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
            <span className="text-emerald-500 font-semibold">{stats.completed} exitosos</span>
            <span>•</span>
            <span className="text-red-500">{stats.errors} errores</span>
          </div>
        </div>

        <div
          onClick={() => onTabChange('blog')}
          className={`p-5 rounded-2xl backdrop-blur-sm border transition-all cursor-pointer ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-blue-500/30'
              : 'bg-white border-slate-200 shadow-xs hover:border-blue-400/60'
          }`}
          title="Gestionar artículos del Blog"
        >
          <div className="flex items-center justify-between mb-3">
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Artículos en Blog
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {stats.blogArticlesCount}
          </div>
          <div className={`text-xs flex items-center gap-1.5 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
            <span className="text-cyan-600 dark:text-cyan-400 font-semibold">Sincronizados en BD</span>
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl backdrop-blur-sm border transition-all ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-purple-500/30'
              : 'bg-white border-slate-200 shadow-xs hover:border-purple-400/60'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Proveedores de IA
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-500">
              <Cpu className="w-5 h-5" />
            </div>
          </div>
          <div
            className={`text-xl font-bold mb-2 font-mono flex items-center gap-2 ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            <span className="text-orange-500">Groq: {stats.groqCount}</span>
            <span className={isDark ? 'text-gray-600' : 'text-slate-300'}>/</span>
            <span className="text-blue-500">Gemini: {stats.geminiCount}</span>
          </div>
          <div className={`text-xs truncate ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
            Selección dinámica de modelos
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl backdrop-blur-sm border transition-all ${
            isDark
              ? 'bg-gray-900/60 border-gray-800 hover:border-emerald-500/30'
              : 'bg-white border-slate-200 shadow-xs hover:border-emerald-400/60'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
              Tiempo Medio Inferencia
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className={`text-3xl font-bold mb-1 font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {stats.avgTimeMs > 0 ? `${(stats.avgTimeMs / 1000).toFixed(1)}s` : '---'}
          </div>
          <div className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
            Promedio de respuesta de la IA
          </div>
        </div>
      </div>

      <Suspense fallback={<AdminTabFallback isDark={isDark} compact />}>
        <ConversionAnalyticsPanel
          summary={analyticsSummary}
          loading={loadingOverview || analyticsLoading}
          isDark={isDark}
          selectedDays={analyticsDays}
          onDaysChange={onAnalyticsDaysChange}
          onRefresh={() => onRefreshOverview(analyticsDays)}
          onOpenLeads={() => onTabChange('leads')}
        />
      </Suspense>

      <Suspense fallback={<AdminTabFallback isDark={isDark} compact />}>
        <ActivityStreamWidget
          onNavigateTab={(tab) => onTabChange(tab)}
          onSelectProject={() => onTabChange('projects')}
        />
      </Suspense>

      <div>
        <h3
          className={`text-base font-bold mb-4 flex items-center gap-2 ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4 text-cyan-500" />
          <span>Accesos Rápidos</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          <div
            onClick={() => onTabChange('leads')}
            className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
              isDark
                ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-emerald-500/40'
                : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-emerald-400/50 shadow-xs'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Users className="w-5 h-5" />
            </div>
            <div className="flex items-center justify-between mb-1">
              <h4
                className={`font-semibold text-base transition-colors ${
                  isDark ? 'text-white group-hover:text-emerald-300' : 'text-slate-900 group-hover:text-emerald-700'
                }`}
              >
                Clientes y Leads
              </h4>
              {stats.newLeadsCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              )}
            </div>
            <p className={`text-xs leading-relaxed mb-3 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Revisa los mensajes del formulario de contacto, convierte leads a proyectos o abre WhatsApp en un clic.
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-semibold group-hover:translate-x-1 transition-transform">
              Ver {stats.leadsCount} Leads <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>

          <div
            onClick={() => onTabChange('generator')}
            className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
              isDark
                ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-cyan-500/40'
                : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-cyan-400/50 shadow-xs'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Bot className="w-5 h-5" />
            </div>
            <h4
              className={`font-semibold text-base mb-1 transition-colors ${
                isDark ? 'text-white group-hover:text-cyan-300' : 'text-slate-900 group-hover:text-cyan-700'
              }`}
            >
              Generador de Artículos IA
            </h4>
            <p className={`text-xs leading-relaxed mb-3 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Escribe un tema y deja que Gemini o Groq redacten un artículo con guardado automático en PostgreSQL.
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-cyan-600 dark:text-cyan-400 font-semibold group-hover:translate-x-1 transition-transform">
              Abrir Generador <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>

          <div
            onClick={() => onTabChange('history')}
            className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
              isDark
                ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-blue-500/40'
                : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-blue-400/50 shadow-xs'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <History className="w-5 h-5" />
            </div>
            <h4
              className={`font-semibold text-base mb-1 transition-colors ${
                isDark ? 'text-white group-hover:text-blue-300' : 'text-slate-900 group-hover:text-blue-700'
              }`}
            >
              Historial y Auditoría
            </h4>
            <p className={`text-xs leading-relaxed mb-3 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Explora todas las generaciones previas, descarga en Markdown o publica artículos directamente en el blog.
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 font-semibold group-hover:translate-x-1 transition-transform">
              Explorar Historial <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>

          <div
            onClick={() => onTabChange('database')}
            className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
              isDark
                ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-emerald-500/40'
                : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-emerald-400/50 shadow-xs'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Database className="w-5 h-5" />
            </div>
            <h4
              className={`font-semibold text-base mb-1 transition-colors ${
                isDark ? 'text-white group-hover:text-emerald-300' : 'text-slate-900 group-hover:text-emerald-700'
              }`}
            >
              Estado Base de Datos
            </h4>
            <p className={`text-xs leading-relaxed mb-3 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Verifica la conexión con Supabase PostgreSQL, revisa las tablas activas y utilidades del CLI.
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-semibold group-hover:translate-x-1 transition-transform">
              Ver Base de Datos <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>

          <div
            onClick={() => onTabChange('apiconfig')}
            className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
              isDark
                ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-purple-500/40'
                : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-purple-400/50 shadow-xs'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Key className="w-5 h-5" />
            </div>
            <h4
              className={`font-semibold text-base mb-1 transition-colors ${
                isDark ? 'text-white group-hover:text-purple-300' : 'text-slate-900 group-hover:text-purple-700'
              }`}
            >
              Configuración de APIs
            </h4>
            <p className={`text-xs leading-relaxed mb-3 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Administra tus llaves de Gemini y Groq, y selecciona qué modelo LLM emplear para las solicitudes.
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-purple-600 dark:text-purple-400 font-semibold group-hover:translate-x-1 transition-transform">
              Configurar Llaves <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>

          <div
            onClick={() => onTabChange('newsletter')}
            className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
              isDark
                ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-blue-500/40'
                : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-blue-400/50 shadow-xs'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Mail className="w-5 h-5" />
            </div>
            <h4
              className={`font-semibold text-base mb-1 transition-colors ${
                isDark ? 'text-white group-hover:text-blue-300' : 'text-slate-900 group-hover:text-blue-700'
              }`}
            >
              Suscriptores Newsletter
            </h4>
            <p className={`text-xs leading-relaxed mb-3 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Consultá la lista de emails captados en el blog y footer, y exportá el listado completo en CSV.
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 font-semibold group-hover:translate-x-1 transition-transform">
              Ver {stats.newsletterCount} Suscriptores <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>

          <div
            onClick={() => onTabChange('appearance')}
            className={`p-5 rounded-2xl cursor-pointer transition-all group border ${
              isDark
                ? 'bg-gray-900/40 hover:bg-gray-800/60 border-gray-800 hover:border-primary-500/40'
                : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-primary-500/50 shadow-xs'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Palette className="w-5 h-5" />
            </div>
            <h4
              className={`font-semibold text-base mb-1 transition-colors ${
                isDark ? 'text-white group-hover:text-primary-400' : 'text-slate-900 group-hover:text-primary-700'
              }`}
            >
              Apariencia y Estilos
            </h4>
            <p className={`text-xs leading-relaxed mb-3 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              Modificá la paleta de colores, modo por defecto, curvatura, retícula técnica y tipografía del sitio.
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-primary-600 dark:text-primary-400 font-semibold group-hover:translate-x-1 transition-transform">
              Personalizar Tema <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </div>

      <AdminGenerationLogsSection
        isDark={isDark}
        recentLogs={recentLogs}
        loadingOverview={loadingOverview}
        onRefresh={() => onRefreshOverview()}
        onOpenHistory={() => onTabChange('history')}
      />
    </div>
  )
}
