import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string
          theme?: 'light' | 'dark' | 'auto'
          size?: 'normal' | 'compact' | 'flexible'
          action?: string
          callback?: (token: string) => void
          'expired-callback'?: () => void
          'error-callback'?: () => void
        }
      ) => string
      reset: (widgetId?: string) => void
      remove: (widgetId?: string) => void
    }
  }
}

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}
const SITE_KEY = (env.VITE_TURNSTILE_SITE_KEY || '').trim()

export const TURNSTILE_SITE_KEY = SITE_KEY
export const isTurnstileEnabled = Boolean(SITE_KEY)

let scriptLoadPromise: Promise<void> | null = null

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  if (scriptLoadPromise) return scriptLoadPromise

  scriptLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
    )
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => {
        scriptLoadPromise = null
        reject(new Error('Turnstile script load failed'))
      }, { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptLoadPromise = null
      reject(new Error('Turnstile script load failed'))
    }
    document.head.appendChild(script)
  })

  return scriptLoadPromise
}

interface TurnstileWidgetProps {
  onTokenChange: (token: string | null) => void
  resetSignal?: number
  action?: string
  size?: 'normal' | 'compact' | 'flexible'
  className?: string
}

export default function TurnstileWidget({
  onTokenChange,
  resetSignal = 0,
  action,
  size = 'normal',
  className = '',
}: TurnstileWidgetProps) {
  const { theme } = useTheme()
  const { isEn } = useLanguage()
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const callbackRef = useRef(onTokenChange)
  callbackRef.current = onTokenChange

  const [widgetStatus, setWidgetStatus] = useState<'loading' | 'ready' | 'verified' | 'error'>('loading')
  const [retrySeed, setRetrySeed] = useState(0)

  const cleanAction = action && /^[A-Za-z0-9_-]{1,32}$/.test(action.trim()) ? action.trim() : undefined

  useEffect(() => {
    if (!SITE_KEY) return
    let mounted = true
    setWidgetStatus('loading')

    loadTurnstileScript()
      .then(() => {
        if (!mounted || !containerRef.current || !window.turnstile) return
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current)
          } catch {
            // Ignore cleanup errors
          }
          widgetIdRef.current = null
        }

        setWidgetStatus('ready')
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          theme: theme === 'dark' ? 'dark' : 'light',
          size,
          ...(cleanAction ? { action: cleanAction } : {}),
          callback: (token: string) => {
            if (mounted) setWidgetStatus('verified')
            callbackRef.current(token)
          },
          'expired-callback': () => {
            if (mounted) setWidgetStatus('ready')
            callbackRef.current(null)
          },
          'error-callback': () => {
            if (mounted) setWidgetStatus('error')
            callbackRef.current(null)
          },
        })
      })
      .catch(() => {
        if (mounted) setWidgetStatus('error')
        callbackRef.current(null)
      })

    return () => {
      mounted = false
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch {
          // Ignore unmount cleanup errors
        }
        widgetIdRef.current = null
      }
    }
  }, [theme, size, cleanAction, retrySeed])

  useEffect(() => {
    if (!SITE_KEY || resetSignal === 0) return
    callbackRef.current(null)
    setWidgetStatus('ready')
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current)
      } catch {
        // Ignore reset errors
      }
    }
  }, [resetSignal])

  if (!SITE_KEY) return null

  return (
    <div className={className}>
      <div ref={containerRef} />
      {widgetStatus === 'loading' && (
        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-gray-400">
          {isEn ? 'Loading anti-bot verification...' : 'Cargando verificación anti-bot...'}
        </p>
      )}
      {widgetStatus === 'error' && (
        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-amber-500">
          <span>
            {isEn
              ? 'We could not load the anti-bot verification.'
              : 'No pudimos cargar la verificación anti-bot.'}
          </span>
          <button
            type="button"
            onClick={() => {
              scriptLoadPromise = null
              setRetrySeed((s) => s + 1)
            }}
            className="underline font-semibold hover:text-amber-400 cursor-pointer"
          >
            {isEn ? 'Retry' : 'Reintentar'}
          </button>
        </div>
      )}
    </div>
  )
}
