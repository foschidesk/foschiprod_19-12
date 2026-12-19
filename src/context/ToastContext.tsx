import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react'
import { useTheme } from './ThemeContext'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface ToastInput {
  type?: ToastType
  title?: string
  message: string
  durationMs?: number
  actionLabel?: string
  onAction?: () => void
}

interface ToastItem extends Required<Pick<ToastInput, 'type' | 'message'>> {
  id: string
  title?: string
  actionLabel?: string
  onAction?: () => void
}

interface ToastContextValue {
  showToast: (toast: ToastInput) => string
  dismissToast: (id: string) => void
  success: (message: string, options?: Omit<ToastInput, 'type' | 'message'>) => string
  error: (message: string, options?: Omit<ToastInput, 'type' | 'message'>) => string
  warning: (message: string, options?: Omit<ToastInput, 'type' | 'message'>) => string
  info: (message: string, options?: Omit<ToastInput, 'type' | 'message'>) => string
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast debe utilizarse dentro de un ToastProvider')
  }
  return ctx
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<string, number>>(new Map())

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      window.clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback(
    (input: ToastInput): string => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const type: ToastType = input.type || 'info'
      const durationMs = input.durationMs ?? (type === 'error' ? 6500 : 4200)

      setToasts((prev) => {
        const next = [...prev, { id, type, title: input.title, message: input.message, actionLabel: input.actionLabel, onAction: input.onAction }]
        return next.slice(-4)
      })

      if (durationMs > 0) {
        const timer = window.setTimeout(() => {
          dismissToast(id)
        }, durationMs)
        timersRef.current.set(id, timer)
      }

      return id
    },
    [dismissToast]
  )

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer))
      timersRef.current.clear()
    }
  }, [])

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      dismissToast,
      success: (message, options) => showToast({ ...options, type: 'success', message }),
      error: (message, options) => showToast({ ...options, type: 'error', message }),
      warning: (message, options) => showToast({ ...options, type: 'warning', message }),
      info: (message, options) => showToast({ ...options, type: 'info', message }),
    }),
    [showToast, dismissToast]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((item) => {
          const iconMap = {
            success: <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />,
            error: <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />,
            warning: <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />,
            info: <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />,
          }

          const borderMap = {
            success: isDark ? 'border-emerald-500/30 bg-gray-900/95' : 'border-emerald-200 bg-white/95',
            error: isDark ? 'border-red-500/30 bg-gray-900/95' : 'border-red-200 bg-white/95',
            warning: isDark ? 'border-amber-500/30 bg-gray-900/95' : 'border-amber-200 bg-white/95',
            info: isDark ? 'border-cyan-500/30 bg-gray-900/95' : 'border-cyan-200 bg-white/95',
          }

          return (
            <div
              key={item.id}
              role={item.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto rounded-2xl border p-3.5 shadow-xl backdrop-blur-md transition-all flex items-start gap-3 ${borderMap[item.type]}`}
            >
              {iconMap[item.type]}
              <div className="min-w-0 flex-1">
                {item.title && (
                  <p className={`text-xs font-bold mb-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {item.title}
                  </p>
                )}
                <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  {item.message}
                </p>
                {item.actionLabel && item.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      item.onAction?.()
                      dismissToast(item.id)
                    }}
                    className="mt-2 text-[11px] font-semibold text-cyan-500 hover:text-cyan-400 underline underline-offset-2 cursor-pointer"
                  >
                    {item.actionLabel}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Cerrar notificación"
                className={`p-1 rounded-lg transition-colors cursor-pointer ${
                  isDark ? 'text-gray-500 hover:text-white hover:bg-gray-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
