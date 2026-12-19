import { useState, useEffect } from 'react'
import { Database, CheckCircle, XCircle, Loader2, AlertTriangle, RefreshCw, Copy, ExternalLink } from 'lucide-react'
import { initializeDatabase } from '../services/backend'
import {
  SUPABASE_URL,
  SUPABASE_PROJECT_REF,
  SUPABASE_DASHBOARD_URL,
  isSupabaseConfigured,
} from '../services/supabase'
import { useTheme } from '../context/ThemeContext'

interface DatabaseStatus {
  connected: boolean
  message: string
  tables: {
    blog_articles: boolean
    generated_articles: boolean
    contact_messages: boolean
    newsletter_subscribers: boolean
    ai_api_logs: boolean
    site_analytics: boolean
  }
}

export default function DatabaseSetup({ embedded = false }: { embedded?: boolean }) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [status, setStatus] = useState<DatabaseStatus>({
    connected: false,
    message: 'Verificando conexión...',
    tables: {
      blog_articles: false,
      generated_articles: false,
      contact_messages: false,
      newsletter_subscribers: false,
      ai_api_logs: false,
      site_analytics: false,
    },
  })
  const [checking, setChecking] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    checkConnection()
  }, [])

  const checkConnection = async () => {
    setChecking(true)
    const result = await initializeDatabase()

    setStatus({
      connected: result.success,
      message: result.message,
      tables: {
        blog_articles: result.success,
        generated_articles: result.success,
        contact_messages: result.success,
        newsletter_subscribers: result.success,
        ai_api_logs: result.success,
        site_analytics: result.success,
      },
    })
    setChecking(false)
  }

  const linkCommand = SUPABASE_PROJECT_REF
    ? `npx supabase link --project-ref ${SUPABASE_PROJECT_REF}`
    : 'npx supabase link --project-ref <tu-project-ref>'

  const copySchemaCommand = () => {
    navigator.clipboard.writeText(linkCommand)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const projectRefDisplay = SUPABASE_PROJECT_REF || 'No configurado'
  const sqlEditorUrl = SUPABASE_PROJECT_REF
    ? `${SUPABASE_DASHBOARD_URL}/sql/new`
    : SUPABASE_DASHBOARD_URL

  const content = (
    <div className={embedded ? 'w-full' : 'relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8'}>
      {/* Header (shown only when not embedded, as dashboard has its own tab header) */}
      {!embedded && (
        <div className="text-center mb-8">
          <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full mb-4 border ${
            isDark ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}>
            <Database className="w-4 h-4 text-emerald-500" />
            <span className="text-sm font-semibold">Backend Supabase · PostgreSQL</span>
          </div>
          <h2 className={`text-2xl sm:text-3xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Estado de la Base de Datos
          </h2>
          <p className={`text-sm flex flex-wrap items-center justify-center gap-2 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            <span>Proveedor: <code className="text-emerald-600 dark:text-emerald-400 font-mono text-xs">Supabase PostgreSQL</code></span>
            <span>•</span>
            <span>Ref: <code className="text-purple-600 dark:text-purple-400 font-mono text-xs">{projectRefDisplay}</code></span>
            <span>•</span>
            <span>Entorno: <code className="text-cyan-600 dark:text-cyan-400 font-mono text-xs">{isSupabaseConfigured ? 'Configurado' : 'Pendiente'}</code></span>
          </p>
        </div>
      )}

      {/* Status Card */}
      <div className={`border rounded-2xl overflow-hidden transition-colors ${
        isDark ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
      }`}>
        {/* Connection Status */}
        <div className={`p-6 border-b ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                status.connected ? 'bg-emerald-500/10' : 'bg-red-500/10'
              }`}>
                {checking ? (
                  <Loader2 className={`w-6 h-6 animate-spin ${isDark ? 'text-gray-400' : 'text-slate-400'}`} />
                ) : status.connected ? (
                  <CheckCircle className="w-6 h-6 text-emerald-500" />
                ) : (
                  <XCircle className="w-6 h-6 text-red-500" />
                )}
              </div>
              <div>
                <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {status.connected ? 'Conectado' : 'No conectado'}
                </h3>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>{status.message}</p>
              </div>
            </div>
            <button
              onClick={checkConnection}
              disabled={checking}
              className={`px-4 py-2 border rounded-lg text-sm transition-all flex items-center gap-2 ${
                isDark
                  ? 'bg-gray-800 border-gray-700 text-gray-300 hover:border-emerald-500/30 hover:text-emerald-300'
                  : 'bg-slate-50 border-slate-300 text-slate-700 hover:border-emerald-500 hover:text-emerald-700'
              }`}
            >
              {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Verificar
            </button>
          </div>
        </div>

        {/* Tables Status */}
        <div className={`p-6 border-b ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
          <h4 className={`text-sm font-medium mb-4 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>Tablas principales</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(status.tables).map(([table, exists]) => (
              <div
                key={table}
                className={`flex items-center gap-2 p-3 rounded-lg border transition-colors ${
                  exists
                    ? isDark ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-emerald-50/50 border-emerald-200'
                    : isDark ? 'bg-gray-800/30 border-gray-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                {exists ? (
                  <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-gray-400 shrink-0" />
                )}
                <span className={`text-sm font-mono ${
                  exists
                    ? isDark ? 'text-emerald-300' : 'text-emerald-800 font-medium'
                    : isDark ? 'text-gray-500' : 'text-slate-400'
                }`}>
                  {table}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Setup Instructions */}
        {!status.connected && (
          <div className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <h4 className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>Configuración requerida</h4>
            </div>

            <div className="space-y-4">
              <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                Para inicializar la base de datos en Supabase, aplicá las migraciones SQL del repositorio:
              </p>

              {/* Step 1 */}
              <div className={`p-4 rounded-xl border ${isDark ? 'bg-gray-800/30 border-gray-700' : 'bg-slate-50 border-slate-200'}`}>
                <p className={`font-medium text-sm mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>1. Linkeá el proyecto con Supabase CLI</p>
                <div className="flex items-center gap-2">
                  <code className={`flex-1 p-3 rounded-lg text-xs font-mono overflow-x-auto ${
                    isDark ? 'bg-gray-900 text-cyan-300' : 'bg-slate-100 text-cyan-800 border border-slate-200'
                  }`}>
                    {linkCommand}
                  </code>
                  <button
                    onClick={copySchemaCommand}
                    className={`p-2 border rounded-lg transition-all ${
                      isDark ? 'bg-gray-800 border-gray-700 hover:border-cyan-500/30' : 'bg-white border-slate-300 hover:border-cyan-500'
                    }`}
                    title="Copiar comando"
                  >
                    {copied ? (
                      <CheckCircle className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Copy className="w-4 h-4 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>

              {/* Step 2 */}
              <div className={`p-4 rounded-xl border ${isDark ? 'bg-gray-800/30 border-gray-700' : 'bg-slate-50 border-slate-200'}`}>
                <p className={`font-medium text-sm mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>2. Ejecutá las migraciones</p>
                <code className={`block p-3 rounded-lg text-xs font-mono overflow-x-auto mb-2 ${
                  isDark ? 'bg-gray-900 text-cyan-300' : 'bg-slate-100 text-cyan-800 border border-slate-200'
                }`}>
                  npx supabase db push
                </code>
                <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  Incluye las migraciones en <code className="text-cyan-600 dark:text-cyan-300 font-mono">supabase/migrations/</code> (incluyendo <code className="text-cyan-600 dark:text-cyan-300 font-mono">015_supabase_compatibility.sql</code>). También podés ejecutarlas desde el SQL Editor de Supabase.
                </p>
              </div>

              {/* Links */}
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href={sqlEditorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600/20 border border-emerald-500/30 rounded-lg text-sm text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600/30 transition-all font-medium"
                >
                  <ExternalLink className="w-4 h-4" />
                  Abrir SQL Editor
                </a>
                <a
                  href="https://supabase.com/docs/guides/database/overview"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center gap-2 px-4 py-2 border rounded-lg text-sm transition-all ${
                    isDark ? 'bg-gray-800 border-gray-700 text-gray-300 hover:border-gray-600' : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <ExternalLink className="w-4 h-4" />
                  Documentación Supabase
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Connection Info */}
        <div className={`p-6 border-t ${
          isDark ? 'bg-gray-900/30 border-gray-800' : 'bg-slate-50/50 border-slate-200'
        }`}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className={`text-xs mb-1 ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>Project Ref</p>
              <p className={`font-mono text-xs ${isDark ? 'text-gray-300' : 'text-slate-800'}`}>{projectRefDisplay}</p>
            </div>
            <div>
              <p className={`text-xs mb-1 ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>Runtime</p>
              <p className={`font-mono text-xs ${isDark ? 'text-gray-300' : 'text-slate-800'}`}>Supabase + Vercel /api/*</p>
            </div>
            <div>
              <p className={`text-xs mb-1 ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>Supabase URL</p>
              <p className={`font-mono text-xs truncate ${isDark ? 'text-gray-300' : 'text-slate-800'}`}>{SUPABASE_URL || 'No configurada'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  if (embedded) {
    return content
  }

  return (
    <section id="database" className="py-16 relative transition-colors">
      <div className={`absolute inset-0 transition-colors ${
        isDark ? 'bg-gradient-to-b from-gray-950 via-gray-900/30 to-gray-950' : 'bg-gradient-to-b from-slate-50 via-white to-slate-100'
      }`} />
      {content}
    </section>
  )
}
