import { useState, useEffect, useId, useRef } from 'react'
import {
  FolderArchive,
  Upload,
  FileText,
  Image as ImageIcon,
  FileCode,
  Download,
  Trash2,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  Search,
  Filter,
  Eye,
  X,
  Plus,
  Loader2,
  AlertCircle,
  FileCheck,
  Building2,
  Calendar,
  Maximize2,
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import projectService, {
  ProjectFile,
  FileCategory,
  validateProjectFile,
  PROJECT_FILE_ACCEPT,
} from '../../services/projectService'
import FileLightboxModal from '../portal/FileLightboxModal'
import { sanitizeHttpUrl } from '../../utils/safeUrl'

const CATEGORY_LABELS: Record<FileCategory, { label: string; color: string; bgDark: string; bgLight: string }> = {
  mockup: {
    label: 'Mockup / UI',
    color: 'text-purple-400',
    bgDark: 'bg-purple-500/15 border-purple-500/30 text-purple-300',
    bgLight: 'bg-purple-50 border-purple-200 text-purple-800',
  },
  manual: {
    label: 'Manual Técnico',
    color: 'text-amber-400',
    bgDark: 'bg-amber-500/15 border-amber-500/30 text-amber-300',
    bgLight: 'bg-amber-50 border-amber-200 text-amber-800',
  },
  entregable: {
    label: 'Entregable',
    color: 'text-emerald-400',
    bgDark: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
    bgLight: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  },
  captura: {
    label: 'Captura / Preview',
    color: 'text-cyan-400',
    bgDark: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300',
    bgLight: 'bg-cyan-50 border-cyan-200 text-cyan-800',
  },
  documento: {
    label: 'Documento',
    color: 'text-blue-400',
    bgDark: 'bg-blue-500/15 border-blue-500/30 text-blue-300',
    bgLight: 'bg-blue-50 border-blue-200 text-blue-800',
  },
  otro: {
    label: 'Otro',
    color: 'text-gray-400',
    bgDark: 'bg-gray-500/15 border-gray-500/30 text-gray-300',
    bgLight: 'bg-gray-100 border-gray-200 text-gray-700',
  },
}

interface ProjectFilesManagerProps {
  projectId: string
  projectTitle: string
  onFilesCountChange?: (count: number) => void
  readOnly?: boolean
  portalToken?: string
}

export default function ProjectFilesManager({
  projectId,
  projectTitle,
  onFilesCountChange,
  readOnly = false,
  portalToken,
}: ProjectFilesManagerProps) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [files, setFiles] = useState<ProjectFile[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Filtering
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')

  // Upload Modal State
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadCategory, setUploadCategory] = useState<FileCategory>('mockup')
  const [uploadDescription, setUploadDescription] = useState('')
  const [uploadAuthor, setUploadAuthor] = useState('FoschiDesk_ Team')
  const [isUploading, setIsUploading] = useState(false)
  const [isDraggingOver, setIsDraggingOver] = useState(false)

  // Preview Lightbox & Copy
  const [lightboxActiveIndex, setLightboxActiveIndex] = useState<number | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const searchInputId = useId()

  const loadFiles = async (isManual = false) => {
    if (isManual) setRefreshing(true)
    else setLoading(true)
    setError(null)

    try {
      const data =
        readOnly && portalToken
          ? await projectService.getClientPortalFiles(portalToken)
          : await projectService.getProjectFiles(projectId)
      setFiles(data)
      if (onFilesCountChange) onFilesCountChange(data.length)
    } catch (err: any) {
      setError(err?.message || 'Error al cargar los archivos del proyecto.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadFiles()
  }, [projectId, portalToken])

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
  }

  const handlePickedFile = (file: File) => {
    const check = validateProjectFile(file)
    if (!check.valid) {
      setError(check.error || 'Archivo no válido.')
      return
    }
    setError(null)
    setSelectedFile(file)
    setIsUploadOpen(true)
  }

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDraggingOver(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handlePickedFile(e.dataTransfer.files[0])
    }
  }

  const handleSelectFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handlePickedFile(e.target.files[0])
      e.target.value = ''
    }
  }

  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile) {
      setError('Por favor selecciona un archivo para subir.')
      return
    }

    setIsUploading(true)
    setError(null)

    try {
      const res = await projectService.uploadProjectFile({
        projectId,
        file: selectedFile,
        category: uploadCategory,
        description: uploadDescription,
        uploadedBy: uploadAuthor,
      })

      if (res.error) {
        setError(res.error)
      } else if (res.data) {
        const uploaded = res.data
        setFiles((prev) => {
          const next = [uploaded, ...prev]
          if (onFilesCountChange) onFilesCountChange(next.length)
          return next
        })
        setSuccessMsg(`Archivo "${selectedFile.name}" subido exitosamente a Supabase Storage.`)
        setSelectedFile(null)
        setUploadDescription('')
        setIsUploadOpen(false)
        setTimeout(() => setSuccessMsg(null), 4000)
      }
    } catch (err: any) {
      setError(err?.message || 'Error durante la subida a Storage.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleDeleteFile = async (file: ProjectFile) => {
    setConfirmDeleteId(null)
    setDeletingFileId(file.id)
    try {
      const res = await projectService.deleteProjectFile(file.id, file.file_key)
      if (res.success) {
        setFiles((prev) => {
          const next = prev.filter((f) => f.id !== file.id)
          if (onFilesCountChange) onFilesCountChange(next.length)
          return next
        })
        setSuccessMsg(`Archivo "${file.name}" eliminado.`)
        setTimeout(() => setSuccessMsg(null), 3000)
      } else {
        setError(res.error || 'Error al eliminar el archivo.')
      }
    } catch (err: any) {
      setError(err?.message || 'Error de conexión al eliminar.')
    } finally {
      setDeletingFileId(null)
    }
  }

  const handleCopyUrl = (url: string, id: string) => {
    const safeUrl = sanitizeHttpUrl(url)
    if (!safeUrl) return
    navigator.clipboard.writeText(safeUrl)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2500)
  }

  const filteredFiles = files.filter((f) => {
    if (selectedCategory !== 'all' && f.category !== selectedCategory) return false
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim()
      const matchName = f.name.toLowerCase().includes(q)
      const matchDesc = f.description?.toLowerCase().includes(q)
      const matchAuthor = f.uploaded_by?.toLowerCase().includes(q)
      if (!matchName && !matchDesc && !matchAuthor) return false
    }
    return true
  })

  const isImageFile = (type?: string | null, name?: string): boolean => {
    if (type?.toLowerCase().includes('svg') || name?.match(/\.svg$/i)) return false
    if (type?.startsWith('image/')) return true
    if (name?.match(/\.(png|jpe?g|gif|webp)$/i)) return true
    return false
  }

  return (
    <div className="space-y-6">
      {/* Top Banner / Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className={`text-base sm:text-lg font-bold flex items-center gap-2 ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}>
            <FolderArchive className="w-5 h-5 text-purple-400" />
            <span>Archivos, Mockups & Entregables</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 font-mono border border-purple-500/20">
              {files.length}
            </span>
          </h3>
          <p className="text-xs text-gray-400 mt-1">
            Almacenamiento en Supabase Storage con enlaces firmados seguros para clientes y equipo técnico.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadFiles(true)}
            disabled={refreshing || loading}
            className={`p-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-all ${
              isDark
                ? 'bg-gray-800 hover:bg-gray-700 border-gray-700 text-gray-300'
                : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700'
            }`}
            title="Recargar archivos"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
            <span className="hidden sm:inline">Recargar</span>
          </button>

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                setSelectedFile(null)
                setIsUploadOpen(true)
              }}
              className="px-3.5 py-2 bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white rounded-xl text-xs font-semibold shadow-md flex items-center gap-1.5 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Adjuntar Archivo</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="p-1 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCheck className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg(null)} className="p-1 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Upload Drag & Drop Zone */}
      {!readOnly && (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDraggingOver(true)
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={handleFileDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-3xl p-6 text-center cursor-pointer transition-all ${
            isDraggingOver
              ? 'border-purple-400 bg-purple-500/10 scale-[1.01]'
              : isDark
              ? 'border-gray-800 hover:border-purple-500/40 bg-gray-950/40 hover:bg-gray-900/60'
              : 'border-slate-300 hover:border-purple-400 bg-slate-50/50 hover:bg-slate-50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={PROJECT_FILE_ACCEPT}
            className="hidden"
            onChange={handleSelectFileInput}
          />
          <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center mx-auto mb-3 shadow-inner">
            <Upload className="w-6 h-6" />
          </div>
          <p className={`text-xs sm:text-sm font-semibold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Haz clic o arrastra un archivo aquí para subirlo al Storage privado
          </p>
          <p className="text-[11px] text-gray-400">
            Máx. 25 MB • PNG, JPG, WebP, GIF, PDF, ZIP, Office, JSON, CSV, MD, FIG o Sketch (enlaces firmados temporales).
          </p>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            id={searchInputId}
            type="text"
            placeholder="Buscar por nombre, descripción o autor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full pl-9 pr-4 py-2 rounded-xl text-xs border transition-colors ${
              isDark
                ? 'bg-gray-900 border-gray-800 text-white placeholder-gray-500 focus:border-purple-500'
                : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-purple-500'
            } outline-hidden`}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              selectedCategory === 'all'
                ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                : isDark
                ? 'bg-gray-900 border-gray-800 text-gray-400 hover:text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos ({files.length})
          </button>
          {Object.entries(CATEGORY_LABELS).map(([key, config]) => {
            const count = files.filter((f) => f.category === key).length
            if (count === 0 && selectedCategory !== key) return null
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedCategory(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-all ${
                  selectedCategory === key
                    ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                    : isDark
                    ? 'bg-gray-900 border-gray-800 text-gray-400 hover:text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {config.label} ({count})
              </button>
            )
          })}
        </div>
      </div>

      {/* Files Grid */}
      {loading ? (
        <div className="py-12 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-purple-400" />
          <p className="text-xs text-gray-400">Cargando archivos desde el bucket...</p>
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className={`p-8 rounded-3xl border text-center ${
          isDark ? 'bg-gray-950/40 border-gray-800 text-gray-400' : 'bg-slate-50 border-slate-200 text-slate-600'
        }`}>
          <FolderArchive className="w-10 h-10 mx-auto text-gray-500 mb-2 opacity-50" />
          <p className="text-xs font-medium">No hay archivos en esta categoría.</p>
          {searchTerm && (
            <p className="text-[11px] text-gray-400 mt-1">Prueba limpiando el término de búsqueda.</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFiles.map((file, fileIdx) => {
            const cat = CATEGORY_LABELS[file.category] || CATEGORY_LABELS.otro
            const isImg = isImageFile(file.file_type, file.name)
            const safeFileUrl = sanitizeHttpUrl(file.file_url)

            return (
              <div
                key={file.id}
                className={`rounded-2xl border transition-all hover:shadow-lg flex flex-col justify-between overflow-hidden group ${
                  isDark
                    ? 'bg-gray-900/70 border-gray-800 hover:border-gray-700'
                    : 'bg-white border-slate-200 hover:border-slate-300 shadow-xs'
                }`}
              >
                {/* Image Preview Header if applicable */}
                {isImg && safeFileUrl ? (
                  <div
                    onClick={() => setLightboxActiveIndex(fileIdx)}
                    className="relative w-full h-36 bg-gray-950 overflow-hidden cursor-pointer group/img"
                  >
                    <img
                      src={safeFileUrl}
                      alt={file.name}
                      className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-opacity text-white gap-2">
                      <Maximize2 className="w-5 h-5 text-cyan-400" />
                      <span className="text-xs font-semibold">Abrir Visor Lightbox</span>
                    </div>
                  </div>
                ) : null}

                {/* File Details */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        isDark ? cat.bgDark : cat.bgLight
                      }`}>
                        {cat.label}
                      </span>
                      <span className="text-[11px] text-gray-400 font-mono">
                        {formatFileSize(file.file_size)}
                      </span>
                    </div>

                    <h4
                      onClick={() => setLightboxActiveIndex(fileIdx)}
                      className={`text-xs font-bold truncate cursor-pointer transition-colors ${
                        isDark ? 'text-white hover:text-cyan-400' : 'text-slate-900 hover:text-cyan-600'
                      }`}
                      title={`${file.name} (Clic para visualizar)`}
                    >
                      {file.name}
                    </h4>

                    {file.description && (
                      <p className={`text-[11px] mt-1 line-clamp-2 leading-relaxed ${
                        isDark ? 'text-gray-400' : 'text-slate-600'
                      }`}>
                        {file.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-gray-100 dark:border-gray-800/80 text-[10px] text-gray-400 flex items-center justify-between">
                    <span>{file.uploaded_by || 'FoschiDesk_'}</span>
                    <span>
                      {file.created_at ? new Date(file.created_at).toLocaleDateString('es-ES') : ''}
                    </span>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className={`p-3 border-t flex items-center justify-between gap-2 ${
                  isDark ? 'bg-gray-950/60 border-gray-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex items-center gap-1.5">
                    {/* Interactive Lightbox preview button */}
                    <button
                      type="button"
                      onClick={() => setLightboxActiveIndex(fileIdx)}
                      className="p-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 transition-colors bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border-purple-500/30 cursor-pointer"
                      title="Abrir en Visor Interactivo (Zoom, Rotación, PDF)"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span className="text-[11px]">Ver</span>
                    </button>

                    {safeFileUrl && (
                      <>
                        <a
                          href={safeFileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`p-1.5 rounded-lg border text-xs font-medium flex items-center gap-1 transition-colors ${
                            isDark
                              ? 'border-gray-700 text-gray-300 hover:text-white hover:bg-gray-800'
                              : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                          title="Abrir / Descargar archivo"
                        >
                          <Download className="w-3.5 h-3.5 text-cyan-400" />
                          <span className="text-[11px]">Abrir</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => handleCopyUrl(safeFileUrl, file.id)}
                          className={`p-1.5 rounded-lg border text-xs transition-colors ${
                            isDark
                              ? 'border-gray-700 text-gray-300 hover:text-white hover:bg-gray-800'
                              : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                          title="Copiar URL directa de Storage"
                        >
                          {copiedId === file.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-gray-400" />
                          )}
                        </button>
                      </>
                    )}
                  </div>

                  {!readOnly &&
                    (confirmDeleteId === file.id ? (
                      <div className="flex items-center gap-1 p-1 rounded-lg bg-red-500/10 border border-red-500/30">
                        <button
                          type="button"
                          disabled={deletingFileId === file.id}
                          onClick={() => handleDeleteFile(file)}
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
                        disabled={deletingFileId === file.id}
                        onClick={() => setConfirmDeleteId(file.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title="Eliminar archivo"
                      >
                        {deletingFileId === file.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ========================================================== */}
      {/* MODAL: SUBIR ARCHIVO                                       */}
      {/* ========================================================== */}
      {isUploadOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsUploadOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Subir archivo al proyecto"
            className={`max-w-lg w-full rounded-3xl border shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden ${
              isDark ? 'bg-gray-900 border-gray-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="shrink-0 flex items-center justify-between gap-3 p-4 sm:p-6 pb-4 border-b border-gray-200 dark:border-gray-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold truncate">Subir a Supabase Storage</h3>
                  <p className="text-xs text-gray-400 truncate">Proyecto: {projectTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                aria-label="Cerrar modal"
                className="p-1.5 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitUpload} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {/* File Input */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-gray-300">
                  Archivo a Subir *
                </label>
                <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                  isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <span className="text-xs truncate font-mono text-cyan-400">
                    {selectedFile ? selectedFile.name : 'Ningún archivo seleccionado'}
                  </span>
                  <label className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-white cursor-pointer shrink-0 border border-gray-700">
                    Elegir
                    <input
                      type="file"
                      accept={PROJECT_FILE_ACCEPT}
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          const picked = e.target.files[0]
                          const check = validateProjectFile(picked)
                          if (!check.valid) {
                            setError(check.error || 'Archivo no válido.')
                            e.target.value = ''
                            return
                          }
                          setError(null)
                          setSelectedFile(picked)
                        }
                      }}
                    />
                  </label>
                </div>
                {selectedFile && (
                  <p className="text-[11px] text-gray-400 mt-1">
                    Tamaño: {formatFileSize(selectedFile.size)} • Tipo: {selectedFile.type || 'binario'}
                  </p>
                )}
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-gray-300">
                  Categoría del Recurso *
                </label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value as FileCategory)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs border ${
                    isDark ? 'bg-gray-950 border-gray-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                  } outline-hidden`}
                >
                  <option value="mockup">Mockup / Prototipo UI (Figma/PNG/WebP)</option>
                  <option value="manual">Manual Técnico / Guía de Arquitectura (PDF)</option>
                  <option value="entregable">Entregable de Código / Release</option>
                  <option value="captura">Captura de Pantalla / QA Preview</option>
                  <option value="documento">Documento de Especificación / Alcance</option>
                  <option value="otro">Otro Recurso</option>
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-gray-300">
                  Descripción o Notas del Archivo (opcional)
                </label>
                <textarea
                  rows={2}
                  value={uploadDescription}
                  onChange={(e) => setUploadDescription(e.target.value)}
                  placeholder="Ej. Diagrama de microservicios v2 revisado con el cliente..."
                  className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                    isDark ? 'bg-gray-950 border-gray-800 text-white placeholder-gray-500' : 'bg-white border-slate-300 text-slate-900'
                  } outline-hidden resize-none`}
                />
              </div>

              {/* Author */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-gray-300">
                  Autor / Subido por
                </label>
                <input
                  type="text"
                  value={uploadAuthor}
                  onChange={(e) => setUploadAuthor(e.target.value)}
                  placeholder="FoschiDesk_ Team"
                  className={`w-full px-3.5 py-2 rounded-xl text-xs border ${
                    isDark ? 'bg-gray-950 border-gray-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                  } outline-hidden`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold ${
                    isDark ? 'text-gray-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUploading || !selectedFile}
                  className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Subiendo a Storage...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Subir Archivo</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================== */}
      {/* MODAL: INTERACTIVE FILE LIGHTBOX (MOCKUPS & ENTREGABLES)   */}
      {/* ========================================================== */}
      {lightboxActiveIndex !== null && filteredFiles.length > 0 && (
        <FileLightboxModal
          files={filteredFiles}
          initialFileIndex={lightboxActiveIndex}
          isOpen={lightboxActiveIndex !== null}
          onClose={() => setLightboxActiveIndex(null)}
          onNavigate={(newIdx) => setLightboxActiveIndex(newIdx)}
        />
      )}
    </div>
  )
}
