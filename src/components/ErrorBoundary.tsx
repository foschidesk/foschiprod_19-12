import React from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'

interface ErrorBoundaryProps {
  children: React.ReactNode
  variant?: 'fullscreen' | 'section'
  moduleName?: string
  resetKey?: string | number
  onReset?: () => void
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

function getIsEnglish(): boolean {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('foschidesk_lang') === 'en') {
      return true
    }
    if (typeof document !== 'undefined' && document.documentElement.lang === 'en') {
      return true
    }
  } catch {
    // Ignore restricted storage errors
  }
  return false
}

export default class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const isEn = getIsEnglish()
    return {
      hasError: true,
      message:
        error?.message ||
        (isEn
          ? 'An unexpected error occurred while loading this view.'
          : 'Ocurrió un error inesperado al cargar la vista.'),
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' })
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[FoschiDesk_ ErrorBoundary]', error, info.componentStack)
  }

  private handleResetSection = () => {
    this.setState({ hasError: false, message: '' })
    this.props.onReset?.()
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleGoHome = () => {
    window.location.assign('/')
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    const isEn = getIsEnglish()

    if (this.props.variant === 'section') {
      return (
        <div className="rounded-3xl border border-amber-500/30 bg-amber-500/5 p-6 sm:p-8 text-center my-4">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-500">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold mb-1.5 text-slate-900 dark:text-white">
            {this.props.moduleName
              ? isEn
                ? `Could not render ${this.props.moduleName}`
                : `No se pudo renderizar ${this.props.moduleName}`
              : isEn
                ? 'An error occurred in this module'
                : 'Ocurrió un error en este módulo'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-gray-400 max-w-md mx-auto mb-4 leading-relaxed">
            {this.state.message ||
              (isEn
                ? 'You can retry loading this section without losing the rest of the panel.'
                : 'Podés reintentar cargar esta sección sin perder el resto del panel.')}
          </p>
          <button
            type="button"
            onClick={this.handleResetSection}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isEn ? 'Retry module' : 'Reintentar módulo'}</span>
          </button>
        </div>
      )
    }

    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-gray-800 bg-gray-900/90 p-8 text-center shadow-2xl">
          <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold mb-2">
            {isEn ? 'Something went wrong while loading the page' : 'Algo salió mal al cargar la página'}
          </h1>
          <p className="text-xs text-gray-400 leading-relaxed mb-6">
            {isEn
              ? 'This may be due to a recent platform update or a temporary network issue.'
              : 'Puede deberse a una actualización reciente de la plataforma o a un problema temporal de red.'}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-primary-gradient hover:brightness-110 text-white text-xs font-semibold shadow-primary flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{isEn ? 'Reload app' : 'Recargar aplicación'}</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-gray-700 hover:bg-gray-800 text-gray-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>{isEn ? 'Go home' : 'Ir al inicio'}</span>
            </button>
          </div>
        </div>
      </div>
    )
  }
}
