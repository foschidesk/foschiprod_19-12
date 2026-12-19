import { useState, useEffect, useCallback, useRef } from 'react'
import { useAccessibleModal } from '../../hooks/useAccessibleModal'
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  Download,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  FileText,
  ExternalLink,
  Info,
  Calendar,
  User,
  Layers,
  Sparkles,
} from 'lucide-react'
import { ProjectFile, FileCategory } from '../../services/projectService'
import { sanitizeHttpUrl } from '../../utils/safeUrl'

interface FileLightboxModalProps {
  files: ProjectFile[]
  initialFileIndex: number
  isOpen: boolean
  onClose: () => void
  onNavigate?: (newIndex: number) => void
}

const CATEGORY_TAGS: Record<FileCategory, { label: string; badge: string }> = {
  mockup: { label: 'Mockup / Prototipo UI', badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  manual: { label: 'Manual Técnico', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  entregable: { label: 'Entregable', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  captura: { label: 'Captura / Preview', badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  documento: { label: 'Documento', badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  otro: { label: 'Archivo General', badge: 'bg-gray-500/20 text-gray-300 border-gray-500/30' },
}

export default function FileLightboxModal({
  files,
  initialFileIndex,
  isOpen,
  onClose,
  onNavigate,
}: FileLightboxModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialFileIndex)
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showDetails, setShowDetails] = useState(true)
  const [copied, setCopied] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  useAccessibleModal(isOpen, dialogRef, onClose)

  // Drag pan state
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })

  useEffect(() => {
    setCurrentIndex(initialFileIndex)
    resetTransform()
  }, [initialFileIndex, isOpen])

  const resetTransform = () => {
    setZoom(1)
    setRotation(0)
    setPan({ x: 0, y: 0 })
  }

  const currentFile: ProjectFile | undefined = files[currentIndex]

  const isImage = useCallback((file?: ProjectFile): boolean => {
    if (!file) return false
    if (file.file_type?.toLowerCase().includes('svg') || file.name?.match(/\.svg$/i)) return false
    if (file.file_type?.startsWith('image/')) return true
    if (file.name?.match(/\.(png|jpe?g|gif|webp)$/i)) return true
    return false
  }, [])

  const isPdf = useCallback((file?: ProjectFile): boolean => {
    if (!file) return false
    if (file.file_type?.includes('pdf')) return true
    if (file.name?.match(/\.pdf$/i)) return true
    return false
  }, [])

  const handlePrev = useCallback(() => {
    if (files.length <= 1) return
    const nextIdx = (currentIndex - 1 + files.length) % files.length
    setCurrentIndex(nextIdx)
    resetTransform()
    if (onNavigate) onNavigate(nextIdx)
  }, [currentIndex, files.length, onNavigate])

  const handleNext = useCallback(() => {
    if (files.length <= 1) return
    const nextIdx = (currentIndex + 1) % files.length
    setCurrentIndex(nextIdx)
    resetTransform()
    if (onNavigate) onNavigate(nextIdx)
  }, [currentIndex, files.length, onNavigate])

  // Keyboard Navigation
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      } else if (e.key === 'ArrowLeft') {
        handlePrev()
      } else if (e.key === 'ArrowRight') {
        handleNext()
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(z + 0.25, 4))
      } else if (e.key === '-') {
        setZoom((z) => Math.max(z - 0.25, 0.5))
      } else if (e.key === '0') {
        resetTransform()
      } else if (e.key.toLowerCase() === 'r') {
        setRotation((r) => (r + 90) % 360)
      } else if (e.key.toLowerCase() === 'i') {
        setShowDetails((d) => !d)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, handlePrev, handleNext, onClose])

  if (!isOpen || !currentFile) return null

  const handleZoomIn = () => setZoom((z) => Math.min(Number((z + 0.25).toFixed(2)), 4))
  const handleZoomOut = () => setZoom((z) => Math.max(Number((z - 0.25).toFixed(2)), 0.5))
  const handleRotateLeft = () => setRotation((r) => (r - 90 + 360) % 360)
  const handleRotateRight = () => setRotation((r) => (r + 90) % 360)

  const handleCopyLink = () => {
    const safeUrl = sanitizeHttpUrl(currentFile?.file_url)
    if (!safeUrl) return
    navigator.clipboard.writeText(safeUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {})
      setIsFullscreen(true)
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {})
        setIsFullscreen(false)
      }
    }
  }

  // Mouse pan handlers when zoomed in
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return
    e.preventDefault()
    setIsDragging(true)
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    })
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
  }

  const currentCategory = CATEGORY_TAGS[currentFile.category] || CATEGORY_TAGS.otro
  const fileIsImage = isImage(currentFile)
  const fileIsPdf = isPdf(currentFile)
  const safeFileUrl = sanitizeHttpUrl(currentFile.file_url)

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Visualizador: ${currentFile.name}`}
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white backdrop-blur-xl animate-fade-in select-none"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* ============================================================ */}
      {/* TOPBAR: Controls & Status                                    */}
      {/* ============================================================ */}
      <header className="h-16 border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 bg-black/40 backdrop-blur-md z-30 shrink-0">
        {/* Left: File Title & Index */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-300 shrink-0">
            {fileIsImage ? <Maximize2 className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold truncate max-w-[115px] sm:max-w-md" title={currentFile.name}>
                {currentFile.name}
              </h2>
              <span className={`hidden sm:inline-flex text-[10px] font-semibold px-2 py-0.5 rounded-full border ${currentCategory.badge}`}>
                {currentCategory.label}
              </span>
            </div>
            <p className="text-[11px] text-gray-400 mt-0.5 truncate">
              {currentIndex + 1}/{files.length} • {formatFileSize(currentFile.file_size)}
            </p>
          </div>
        </div>

        {/* Center: Interactive Zoom / Transform Toolbar (Visible for Images) */}
        {fileIsImage && (
          <div className="hidden md:flex items-center gap-1 px-2 py-1 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 0.5}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-300 hover:text-white disabled:opacity-30 transition-all cursor-pointer"
              title="Alejar ( - )"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <span className="font-mono text-xs px-2 text-cyan-300 font-semibold min-w-[50px] text-center">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 4}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-300 hover:text-white disabled:opacity-30 transition-all cursor-pointer"
              title="Acercar ( + )"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <div className="w-px h-4 bg-white/15 mx-1" />

            <button
              type="button"
              onClick={handleRotateLeft}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-300 hover:text-white transition-all cursor-pointer"
              title="Girar 90° izquierda"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleRotateRight}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-300 hover:text-white transition-all cursor-pointer"
              title="Girar 90° derecha ( R )"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={resetTransform}
              className="px-2 py-1 text-[11px] font-semibold text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-all cursor-pointer"
              title="Restablecer vista ( 0 )"
            >
              100%
            </button>
          </div>
        )}

        {/* Right Actions: Details toggle, Download, Copy Link, Fullscreen, Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowDetails(!showDetails)}
            className={`p-2 rounded-xl border text-xs transition-all cursor-pointer ${
              showDetails
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
            }`}
            title="Información y metadatos del archivo ( I )"
          >
            <Info className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white transition-all cursor-pointer"
            title="Copiar enlace directo de Storage"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>

          {safeFileUrl && (
            <a
              href={safeFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              download={currentFile.name}
              className="p-2 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-purple-200 hover:text-white transition-all cursor-pointer"
              title="Descargar o abrir en pestaña nueva"
            >
              <Download className="w-4 h-4" />
            </a>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden sm:flex p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white transition-all cursor-pointer"
            title="Pantalla completa"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 hover:text-white transition-all ml-1 cursor-pointer"
            title="Cerrar visor ( Esc )"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ============================================================ */}
      {/* MAIN VIEWPORT CANVAS                                         */}
      {/* ============================================================ */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden">
        {/* Navigation Arrows */}
        {files.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-2xl bg-black/60 hover:bg-purple-600/60 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition-all hover:scale-105 active:scale-95 shadow-2xl cursor-pointer"
              title="Archivo anterior ( Flecha Izquierda )"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-2xl bg-black/60 hover:bg-purple-600/60 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition-all hover:scale-105 active:scale-95 shadow-2xl cursor-pointer"
              title="Siguiente archivo ( Flecha Derecha )"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* Viewport Content */}
        <div
          className={`w-full h-full flex items-center justify-center p-4 sm:p-8 ${
            zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
          onMouseDown={handleMouseDown}
        >
          {!safeFileUrl ? (
            <div className="max-w-md w-full p-8 rounded-3xl bg-gray-900/90 border border-red-500/30 shadow-2xl text-center space-y-3">
              <FileText className="w-10 h-10 text-red-400 mx-auto" />
              <h3 className="text-base font-bold text-white">{currentFile.name}</h3>
              <p className="text-xs text-red-300">
                La URL de este archivo fue bloqueada por no utilizar un protocolo seguro (http/https).
              </p>
            </div>
          ) : fileIsImage ? (
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                transition: isDragging ? 'none' : 'transform 0.15s ease-out',
              }}
              className="relative max-w-full max-h-full flex items-center justify-center"
            >
              <img
                src={safeFileUrl}
                alt={currentFile.name}
                draggable={false}
                className="max-h-[75vh] w-auto max-w-[85vw] object-contain rounded-2xl shadow-2xl border border-white/10"
              />
            </div>
          ) : fileIsPdf ? (
            <div className="w-full max-w-4xl h-[78vh] rounded-2xl overflow-hidden border border-white/15 bg-gray-900/90 shadow-2xl flex flex-col">
              <div className="p-3 bg-black/40 border-b border-white/10 flex items-center justify-between text-xs text-gray-300">
                <span className="font-semibold flex items-center gap-2">
                  <FileText className="w-4 h-4 text-amber-400" />
                  <span>Previsualización de Documento PDF</span>
                </span>
                <a
                  href={safeFileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-semibold flex items-center gap-1.5 text-[11px]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir PDF en pantalla completa</span>
                </a>
              </div>
              <iframe
                src={`${safeFileUrl}#toolbar=1&navpanes=0`}
                title={currentFile.name}
                className="w-full flex-1 border-0 bg-white"
              />
            </div>
          ) : (
            /* Generic File Card View */
            <div className="max-w-md w-full p-8 rounded-3xl bg-gray-900/90 border border-white/15 shadow-2xl text-center space-y-4">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-purple-500/20 to-blue-500/20 border border-white/15 flex items-center justify-center text-purple-300 mx-auto">
                <FileText className="w-10 h-10" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white mb-1">{currentFile.name}</h3>
                <span className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${currentCategory.badge}`}>
                  {currentCategory.label}
                </span>
              </div>
              <p className="text-xs text-gray-400 leading-relaxed">
                {currentFile.description || 'Este formato de archivo no cuenta con previsualización inline nativa en el navegador.'}
              </p>
              <div className="pt-2 flex items-center justify-center gap-3">
                <a
                  href={safeFileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={currentFile.name}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold text-xs flex items-center gap-2 shadow-lg shadow-cyan-500/20 hover:scale-105 transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar Archivo ({formatFileSize(currentFile.file_size)})</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Floating Quick Navigation Indicators */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-black/60 border border-white/15 backdrop-blur-md">
          {files.map((f, idx) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setCurrentIndex(idx)
                resetTransform()
                if (onNavigate) onNavigate(idx)
              }}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === currentIndex
                  ? 'w-7 bg-cyan-400'
                  : 'w-2 bg-white/30 hover:bg-white/60'
              }`}
              title={`Ir a ${f.name}`}
            />
          ))}
        </div>
      </div>

      {/* ============================================================ */}
      {/* COLLAPSIBLE SIDEBAR: File Metadata & Description             */}
      {/* ============================================================ */}
      {showDetails && (
        <aside className="border-t border-white/10 bg-black/60 backdrop-blur-md px-4 sm:px-8 py-3 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-300">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-1.5 text-gray-400">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                {currentFile.created_at ? new Date(currentFile.created_at).toLocaleString('es-ES') : 'Reciente'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-gray-400">
              <User className="w-3.5 h-3.5 text-purple-400" />
              <span>Subido por: <strong className="text-white">{currentFile.uploaded_by || 'FoschiDesk_'}</strong></span>
            </div>

            <div className="flex items-center gap-1.5 text-gray-400">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>Formato: <strong className="text-white font-mono">{currentFile.file_type || 'archivo'}</strong></span>
            </div>

            {currentFile.description && (
              <div className="hidden lg:flex items-center gap-1.5 text-gray-300 border-l border-white/15 pl-3">
                <span className="italic max-w-lg truncate">"{currentFile.description}"</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-gray-500 font-mono hidden md:inline">
              Atajos: [← / →] Navegar • [+ / -] Zoom • [R] Girar • [Esc] Salir
            </span>
          </div>
        </aside>
      )}
    </div>
  )
}
