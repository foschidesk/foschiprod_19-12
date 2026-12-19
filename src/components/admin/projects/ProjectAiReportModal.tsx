import { useEffect, useRef, useState } from 'react'
import {
  Check,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import { useAccessibleModal } from '../../../hooks/useAccessibleModal'
import { generateContent } from '../../../services/aiService'
import type { Project } from '../../../services/projectService'
import {
  buildAiReportPrompt,
  buildFallbackSprintReport,
  extractWhatsAppText,
  sanitizeMailtoRecipient,
  type ProjectReportProvider,
  type ProjectReportTone,
} from './projectConfig'

interface ProjectAiReportModalProps {
  isDark: boolean
  project: Project | null
  onClose: () => void
  onCopySuccess: (message: string) => void
}

export default function ProjectAiReportModal({
  isDark,
  project,
  onClose,
  onCopySuccess,
}: ProjectAiReportModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  useAccessibleModal(Boolean(project), modalRef, onClose)

  const [reportTone, setReportTone] = useState<ProjectReportTone>('ejecutivo')
  const [reportPeriod, setReportPeriod] = useState('Sprint Semanal')
  const [reportProvider, setReportProvider] = useState<ProjectReportProvider>('groq')
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedReport, setGeneratedReport] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'preview' | 'whatsapp' | 'email'>('preview')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setGeneratedReport(null)
    setActiveTab('preview')
    setCopied(false)
  }, [project?.id])

  if (!project) return null

  const handleGenerate = async () => {
    setIsGenerating(true)
    const prompt = buildAiReportPrompt(project, reportTone, reportPeriod)

    try {
      const text = await generateContent({
        prompt,
        provider: reportProvider,
        temperature: 0.7,
        maxTokens: 3000,
      })
      setGeneratedReport(text)
    } catch (err) {
      console.warn('Fallback a reporte estructurado local:', err)
      setGeneratedReport(buildFallbackSprintReport(project, reportPeriod))
    } finally {
      setIsGenerating(false)
    }
  }

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content)
    setCopied(true)
    onCopySuccess('Reporte copiado al portapapeles.')
    setTimeout(() => setCopied(false), 2500)
  }

  const whatsappSummary = generatedReport ? extractWhatsAppText(generatedReport) : ''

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
        aria-label={`Generador de Sprint Updates para ${project.title}`}
        tabIndex={-1}
        className={`max-w-3xl w-full rounded-3xl border shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden transition-all outline-none ${
          isDark
            ? 'bg-gray-900 border-gray-800 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="shrink-0 flex items-start justify-between gap-3 p-4 sm:p-6 pb-4 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-purple-500 via-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-purple-500/20 shrink-0">
              <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold">
                  Generador de Sprint Updates con IA
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  ai-proxy
                </span>
              </div>
              <p className="text-xs text-gray-400 break-words">
                Proyecto: <strong className="text-cyan-400">{project.title}</strong> • Cliente: {project.client_name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">

        {/* Config Controls */}
        <div
          className={`p-4 rounded-2xl border mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3 ${
            isDark ? 'bg-gray-950/50 border-gray-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 mb-1">
              Tono del Reporte
            </label>
            <select
              value={reportTone}
              onChange={(e) => setReportTone(e.target.value as ProjectReportTone)}
              className={`w-full px-3 py-1.5 rounded-xl text-xs border ${
                isDark
                  ? 'bg-gray-900 border-gray-700 text-white'
                  : 'bg-white border-slate-300 text-slate-800'
              }`}
            >
              <option value="ejecutivo">Ejecutivo (Dirección / Directiva)</option>
              <option value="sprint">Ágil / Sprint (Técnico y Métrico)</option>
              <option value="cliente">Cercano y Claro (Cliente Final)</option>
            </select>
          </div>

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
                isDark
                  ? 'bg-gray-900 border-gray-700 text-white'
                  : 'bg-white border-slate-300 text-slate-800'
              }`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-400 mb-1">
              Motor de IA
            </label>
            <select
              value={reportProvider}
              onChange={(e) =>
                setReportProvider(e.target.value as ProjectReportProvider)
              }
              className={`w-full px-3 py-1.5 rounded-xl text-xs border ${
                isDark
                  ? 'bg-gray-900 border-gray-700 text-white'
                  : 'bg-white border-slate-300 text-slate-800'
              }`}
            >
              <option value="groq">Groq (Llama 3.3 70B - Ultrarrápido)</option>
              <option value="gemini">Google Gemini (Gemini 2.0 Flash)</option>
            </select>
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <span className="text-xs text-gray-400">
            {generatedReport
              ? 'Reporte generado y formateado:'
              : 'Presiona para redactar el informe automático:'}
          </span>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white rounded-xl text-xs font-semibold shadow-lg shadow-purple-500/25 flex items-center gap-2 transition-all hover:scale-[1.02] disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Redactando con IA...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>
                  {generatedReport ? 'Regenerar con IA' : 'Generar Reporte con IA'}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Report Output Box */}
        {generatedReport && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 dark:border-gray-800 pb-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    activeTab === 'preview'
                      ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Vista Completa (Markdown)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('whatsapp')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                    activeTab === 'whatsapp'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'text-gray-400 hover:text-emerald-400'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Mensaje WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('email')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                    activeTab === 'email'
                      ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                      : 'text-gray-400 hover:text-blue-400'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Para Email</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      activeTab === 'whatsapp' ? whatsappSummary : generatedReport
                    )
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 bg-gray-800 text-gray-200 hover:bg-gray-700"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? 'Copiado!' : 'Copiar'}</span>
                </button>

                <a
                  href={`https://wa.me/?text=${encodeURIComponent(whatsappSummary)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Enviar WhatsApp</span>
                </a>

                {project.client_email && (
                  <a
                    href={`mailto:${sanitizeMailtoRecipient(project.client_email)}?subject=${encodeURIComponent(
                      `Sprint Update: ${project.title} • FoschiDesk_`
                    )}&body=${encodeURIComponent(generatedReport)}`}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 shadow-xs"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Abrir Correo</span>
                  </a>
                )}
              </div>
            </div>

            <div
              className={`p-5 rounded-2xl border max-h-96 overflow-y-auto text-xs leading-relaxed font-sans ${
                isDark
                  ? 'bg-gray-950 border-gray-800 text-gray-200'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              {activeTab === 'whatsapp' ? (
                <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-800/30 text-emerald-300 font-mono whitespace-pre-wrap break-words">
                  {whatsappSummary}
                </div>
              ) : (
                <div className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed">
                  {generatedReport}
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  )
}
