import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  KeyRound,
  Loader2,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import type { Project } from '../../../services/projectService'
import { getPortalUrl } from './projectConfig'

interface ProjectSharePortalModalProps {
  isDark: boolean
  project: Project | null
  isRegenerating: boolean
  onClose: () => void
  onRegenerateToken: () => void
  onCopySuccess: (message: string) => void
}

export default function ProjectSharePortalModal({
  isDark,
  project,
  isRegenerating,
  onClose,
  onRegenerateToken,
  onCopySuccess,
}: ProjectSharePortalModalProps) {
  const navigate = useNavigate()
  const modalRef = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)

  useAccessibleModal(Boolean(project), modalRef, onClose)

  useEffect(() => {
    setCopied(false)
  }, [project?.id, project?.client_token])

  if (!project) return null

  const portalUrl = getPortalUrl(project)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Portal Seguro para ${project.client_name}`}
        tabIndex={-1}
        className={`max-w-xl w-full rounded-3xl border shadow-2xl p-4 sm:p-8 max-h-[92dvh] overflow-y-auto transition-all outline-none ${
          isDark
            ? 'bg-gray-900 border-gray-800 text-white'
            : 'bg-white border-slate-200 text-slate-900'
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
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <p
            className={`text-xs leading-relaxed ${
              isDark ? 'text-gray-300' : 'text-slate-600'
            }`}
          >
            Comparte este enlace con{' '}
            <strong className="text-cyan-400 font-semibold">
              {project.client_name}
            </strong>{' '}
            para que puedan consultar el estado del proyecto, el roadmap de entregables y los accesos de producción en tiempo real sin requerir usuario ni contraseña.
          </p>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-[11px] font-semibold text-gray-400">
                URL del Portal de Cliente
              </label>
              {project.client_token_expires_at && (
                <span className="text-[11px] font-mono text-gray-400">
                  Vence:{' '}
                  {new Date(project.client_token_expires_at).toLocaleDateString(
                    'es-AR',
                    { day: '2-digit', month: 'short', year: 'numeric' }
                  )}
                </span>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={
                  portalUrl ||
                  'Sin token criptográfico activo — presioná "Generar"'
                }
                className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl text-xs font-mono border select-all ${
                  isDark
                    ? 'bg-gray-950 border-gray-700 text-cyan-400'
                    : 'bg-slate-50 border-slate-300 text-cyan-700'
                }`}
              />
              <button
                type="button"
                disabled={!portalUrl}
                onClick={() => {
                  if (!portalUrl) return
                  navigator.clipboard.writeText(portalUrl)
                  setCopied(true)
                  onCopySuccess('Enlace del portal copiado al portapapeles.')
                  setTimeout(() => setCopied(false), 2500)
                }}
                className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md flex items-center gap-1.5 disabled:opacity-50"
              >
                {copied ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copied ? '¡Copiado!' : 'Copiar'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            {project.client_token ? (
              <>
                <a
                  href={portalUrl}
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
                    if (!project.client_token) return
                    navigate(`/portal/${project.client_token}`)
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
              disabled={isRegenerating}
              onClick={onRegenerateToken}
              className="w-full sm:w-auto py-2.5 px-4 rounded-xl text-xs font-semibold border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 flex items-center justify-center gap-1.5 transition-colors"
              title="Invalida el enlace anterior y genera un nuevo token de seguridad"
            >
              {isRegenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <KeyRound className="w-3.5 h-3.5" />
              )}
              <span>{project.client_token ? 'Regenerar' : 'Generar Token'}</span>
            </button>
          </div>

          <div
            className={`p-3.5 rounded-2xl border text-[11px] flex items-center gap-2.5 ${
              isDark
                ? 'bg-gray-950/40 border-gray-800 text-gray-400'
                : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>
              El portal es estrictamente de solo lectura. El cliente no puede modificar presupuestos, notas internas ni la configuración del proyecto.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
