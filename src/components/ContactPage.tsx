import { useState, useRef, useEffect, useMemo } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Send,
  Mail,
  MessageCircle,
  Phone,
  MapPin,
  CheckCircle,
  AlertCircle,
  Loader2,
  Check,
  ArrowRight,
  Bot,
  Workflow,
  Code2,
  Palette,
  Compass,
  Truck,
  MessageSquarePlus,
  Clock,
  Sparkles,
} from 'lucide-react'
import { m, useReducedMotion } from 'framer-motion'
import { publicAnalytics } from '../services/publicAnalytics'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { ROUTES, useAuth } from '../context/AuthContext'
import { formatPhoneNumber, getMaskedCursorPosition } from '../utils/phoneFormatter'
import {
  APP_EVENTS,
  consumePendingContactService,
  type ContactServiceKey,
  type SelectContactServiceDetail,
} from '../utils/appEvents'
import { SITE_CONTACT, buildMailtoUrl, buildWhatsAppUrl } from '../config/siteConfig'
import { useToast } from '../context/ToastContext'
import TurnstileWidget, { isTurnstileEnabled } from './TurnstileWidget'
import Navbar from './Navbar'
import Footer from './Footer'
import WhatsAppButton from './WhatsAppButton'
import MobileStickyCTA from './MobileStickyCTA'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface ServiceOption {
  key: ContactServiceKey
  label: string
  shortHint: string
  icon: typeof Bot
}

const SERVICE_OPTIONS_BY_LANG: Record<Language, ServiceOption[]> = {
  es: [
    {
      key: 'ia',
      label: 'Bots WhatsApp e IA',
      shortHint: 'Atención 24/7 y calificación',
      icon: Bot,
    },
    {
      key: 'automatizacion',
      label: 'Automatizaciones',
      shortHint: 'Flujos, CRM e integraciones',
      icon: Workflow,
    },
    {
      key: 'ventas',
      label: 'Apps Web Fullstack',
      shortHint: 'Tiendas, paneles y sistemas',
      icon: Code2,
    },
    {
      key: 'web',
      label: 'Diseño Web UI/UX',
      shortHint: 'Landing pages de conversión',
      icon: Palette,
    },
    {
      key: 'consultoria',
      label: 'Asesoría Tech',
      shortHint: 'Auditoría y hoja de ruta',
      icon: Compass,
    },
    {
      key: 'logistica',
      label: 'Logística & Ops',
      shortHint: 'Stock, envíos y tableros',
      icon: Truck,
    },
    {
      key: 'otro',
      label: 'Otra necesidad',
      shortHint: 'Contanos tu caso puntual',
      icon: MessageSquarePlus,
    },
  ],
  en: [
    {
      key: 'ia',
      label: 'WhatsApp & AI Bots',
      shortHint: '24/7 replies & qualification',
      icon: Bot,
    },
    {
      key: 'automatizacion',
      label: 'Automations',
      shortHint: 'Workflows, CRM & webhooks',
      icon: Workflow,
    },
    {
      key: 'ventas',
      label: 'Fullstack Web Apps',
      shortHint: 'Stores, portals & dashboards',
      icon: Code2,
    },
    {
      key: 'web',
      label: 'UI/UX Web Design',
      shortHint: 'High-converting sites',
      icon: Palette,
    },
    {
      key: 'consultoria',
      label: 'Tech Consulting',
      shortHint: 'Audit & implementation roadmap',
      icon: Compass,
    },
    {
      key: 'logistica',
      label: 'Logistics & Ops',
      shortHint: 'Inventory, orders & routing',
      icon: Truck,
    },
    {
      key: 'otro',
      label: 'Other inquiry',
      shortHint: 'Custom workflow or idea',
      icon: MessageSquarePlus,
    },
  ],
}

const VALID_SERVICE_KEYS = new Set<ContactServiceKey>([
  'ia',
  'automatizacion',
  'ventas',
  'web',
  'consultoria',
  'logistica',
  'otro',
])

export default function ContactPage() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const { setActiveView } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()
  const toast = useToast()

  const serviceOptions = SERVICE_OPTIONS_BY_LANG[lang]

  const [formState, setFormState] = useState({
    name: '',
    email: '',
    phone: '',
    service: '',
    message: '',
    website: '',
  })
  const [touched, setTouched] = useState({
    name: false,
    email: false,
    message: false,
  })
  const [submitted, setSubmitted] = useState(false)
  const [submittedServiceLabel, setSubmittedServiceLabel] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0)
  const [highlightedServiceLabel, setHighlightedServiceLabel] = useState<string | null>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const highlightTimeoutRef = useRef<number | null>(null)

  useEffect(() => {
    setActiveView('contact')
    publicAnalytics.trackPageView('/contacto')
  }, [setActiveView])

  const applyPreselection = (detail: SelectContactServiceDetail) => {
    if (!detail?.service) return
    setFormState((prev) => ({
      ...prev,
      service: detail.service,
      message: prev.message.trim() === '' && detail.messageHint ? detail.messageHint : prev.message,
    }))
    const fallbackLabel = serviceOptions.find((opt) => opt.key === detail.service)?.label
    setHighlightedServiceLabel(detail.label || fallbackLabel || (isEn ? 'Selected' : 'Seleccionado'))
    if (highlightTimeoutRef.current) window.clearTimeout(highlightTimeoutRef.current)
    highlightTimeoutRef.current = window.setTimeout(() => {
      setHighlightedServiceLabel(null)
    }, 5500)
  }

  useEffect(() => {
    const handlePlanSelect = (e: Event) => {
      const planName = (e as CustomEvent<string>)?.detail
      let mapped: ContactServiceKey = 'web'
      if (planName === 'Business') mapped = 'ia'
      if (planName === 'Premium') mapped = 'automatizacion'
      applyPreselection({
        service: mapped,
        label: planName ? (isEn ? `${planName} Plan` : `Plan ${planName}`) : undefined,
      })
    }

    const handleServiceSelect = (e: Event) => {
      const detail = (e as CustomEvent<SelectContactServiceDetail>)?.detail
      if (detail?.service) applyPreselection(detail)
    }

    window.addEventListener('select-plan-service', handlePlanSelect)
    window.addEventListener(APP_EVENTS.SELECT_CONTACT_SERVICE, handleServiceSelect)
    return () => {
      if (highlightTimeoutRef.current) window.clearTimeout(highlightTimeoutRef.current)
      window.removeEventListener('select-plan-service', handlePlanSelect)
      window.removeEventListener(APP_EVENTS.SELECT_CONTACT_SERVICE, handleServiceSelect)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEn])

  // Leer preselección desde location.state, sessionStorage o ?servicio=
  useEffect(() => {
    const state = location.state as { preselectService?: SelectContactServiceDetail } | null
    const fromState = state?.preselectService
    const fromStorage = consumePendingContactService()
    const paramService = (searchParams.get('servicio') || searchParams.get('service') || '')
      .trim()
      .toLowerCase() as ContactServiceKey

    if (fromState?.service) {
      applyPreselection(fromState)
    } else if (fromStorage?.service) {
      applyPreselection(fromStorage)
    } else if (VALID_SERVICE_KEYS.has(paramService)) {
      applyPreselection({ service: paramService })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, searchParams])

  const selectedServiceOption = useMemo(
    () => serviceOptions.find((opt) => opt.key === formState.service) || null,
    [serviceOptions, formState.service],
  )

  const isNameValid = formState.name.trim().length >= 2
  const isEmailValid = EMAIL_REGEX.test(formState.email.trim())
  const isMessageValid = formState.message.trim().length >= 10

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const rawVal = input.value
    const currentCursor = input.selectionStart || 0
    const digitsBefore = rawVal.slice(0, currentCursor).replace(/\D/g, '').length

    const formatted = formatPhoneNumber(rawVal)
    setFormState((prev) => ({ ...prev, phone: formatted }))

    requestAnimationFrame(() => {
      if (phoneInputRef.current) {
        const newPos = getMaskedCursorPosition(formatted, digitsBefore, formatted.length)
        phoneInputRef.current.setSelectionRange(newPos, newPos)
      }
    })
  }

  const handleSelectTile = (option: ServiceOption) => {
    setFormState((prev) => ({ ...prev, service: option.key }))
    setHighlightedServiceLabel(option.label)
    if (searchParams.get('servicio')) {
      const next = new URLSearchParams(searchParams)
      next.set('servicio', option.key)
      setSearchParams(next, { replace: true })
    }
  }

  const handleClearPreselection = () => {
    setHighlightedServiceLabel(null)
    setFormState((prev) => ({ ...prev, service: '' }))
    if (searchParams.has('servicio') || searchParams.has('service')) {
      const next = new URLSearchParams(searchParams)
      next.delete('servicio')
      next.delete('service')
      setSearchParams(next, { replace: true })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched({ name: true, email: true, message: true })
    if (!isNameValid || !isEmailValid || !isMessageValid) {
      setSubmitError(
        isEn
          ? 'Please review the highlighted fields before sending your inquiry.'
          : 'Revisá los campos marcados antes de enviar tu consulta.',
      )
      return
    }

    if (isTurnstileEnabled && !turnstileToken) {
      setSubmitError(
        isEn
          ? 'Please complete the anti-bot verification before sending.'
          : 'Completá la verificación anti-bot antes de enviar tu consulta.',
      )
      return
    }

    setSubmitting(true)
    setSubmitError(null)

    try {
      const selectedService = formState.service || 'general'
      const { contactService } = await import('../services/backend')
      const result = await contactService.submitMessage({
        ...formState,
        turnstileToken,
      })
      if (result.success) {
        publicAnalytics.trackEvent('contact_submit', '/contacto', { service: selectedService })
        toast.success(
          isEn
            ? 'Inquiry sent! We will reply within 24 hours.'
            : '¡Consulta enviada! Te respondemos en menos de 24 horas.',
        )
        setSubmittedServiceLabel(selectedServiceOption?.label || null)
        setSubmitted(true)
        setFormState({ name: '', email: '', phone: '', service: '', message: '', website: '' })
        setTouched({ name: false, email: false, message: false })
        setHighlightedServiceLabel(null)
        setTurnstileResetSignal((prev) => prev + 1)
      } else {
        setTurnstileResetSignal((prev) => prev + 1)
        setSubmitError(
          result.error ||
            (isEn
              ? 'We could not send your message. Please try again.'
              : 'No pudimos enviar el mensaje. Intentá nuevamente.'),
        )
      }
    } catch {
      setTurnstileResetSignal((prev) => prev + 1)
      setSubmitError(
        isEn
          ? 'Connection error while submitting the form. Please try again or reach out on WhatsApp.'
          : 'Error de conexión al enviar el formulario. Probá de nuevo o escribinos por WhatsApp.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const goHome = () => {
    setActiveView('public')
    navigate(ROUTES.public)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-300 ${
        isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <a
        href="#contact-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-primary-600 focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg focus:outline-none"
      >
        {isEn ? 'Skip to contact form' : 'Saltar al formulario de contacto'}
      </a>

      <Navbar />

      {/* Main Contact Workspace */}
      <main id="contact-main" className="relative flex-1 overflow-hidden">
        {/* Fondo técnico coherente con Hero */}
        <div className="absolute inset-0 pointer-events-none">
          <div
            className={`absolute -top-24 right-0 w-[520px] h-[520px] rounded-full blur-3xl ${
              isDark ? 'bg-primary-500/12' : 'bg-primary-400/15'
            }`}
          />
          <div
            className={`absolute bottom-0 -left-24 w-[420px] h-[420px] rounded-full blur-3xl ${
              isDark ? 'bg-primary-600/10' : 'bg-primary-600/10'
            }`}
          />
          <div
            className="absolute inset-0 bg-[size:64px_64px]"
            style={{
              backgroundImage: isDark
                ? 'linear-gradient(color-mix(in srgb, var(--primary-500) calc(var(--fd-grid-alpha, 0.045) * 100%), transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--primary-600) calc(var(--fd-grid-alpha, 0.045) * 100%), transparent) 1px, transparent 1px)'
                : 'linear-gradient(color-mix(in srgb, var(--primary-500) calc(var(--fd-grid-alpha, 0.045) * 125%), transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--primary-600) calc(var(--fd-grid-alpha, 0.045) * 100%), transparent) 1px, transparent 1px)',
            }}
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-20 sm:pt-28 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Columna izquierda: Propuesta, canales directos y qué incluye (sin tarjetas anidadas) */}
            <m.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 space-y-8"
            >
              <div>
                <p
                  className={`text-xs font-mono uppercase tracking-wider font-semibold mb-3 ${
                    isDark ? 'text-primary-400' : 'text-primary-600'
                  }`}
                >
                  {isEn ? 'FREE TECH DIAGNOSIS · < 24H REPLY' : 'DIAGNÓSTICO GRATUITO · RESPUESTA < 24 HS'}
                </p>

                <h1
                  className={`text-[clamp(2rem,3.6vw,3.1rem)] font-extrabold tracking-tight leading-[1.08] mb-4 [text-wrap:balance] ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {isEn ? (
                    <>
                      Let&apos;s build your next <span className="text-primary-gradient">digital leap</span>
                    </>
                  ) : (
                    <>
                      Diseñemos el próximo <span className="text-primary-gradient">salto digital</span> de tu negocio
                    </>
                  )}
                </h1>

                <p className={`text-base sm:text-lg leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {isEn
                    ? 'Share what you want to launch, improve, or automate. You will hear back directly from our engineering team with an actionable roadmap.'
                    : 'Contanos qué querés lanzar, ordenar o automatizar. Te respondemos directamente con una propuesta práctica y sin compromiso.'}
                </p>

                <div
                  className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-4 text-xs sm:text-sm ${
                    isDark ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-primary-500" />
                    {isEn ? '30-min free call' : 'Reunión de 30 min sin cargo'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{isEn ? '100% tailored plan' : 'Plan a medida'}</span>
                </div>
              </div>

              {/* Canales directos */}
              <div className="space-y-3">
                <h2 className={`text-xs font-mono uppercase tracking-wider font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {isEn ? 'Direct channels' : 'Canales directos'}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                  <a
                    href={buildWhatsAppUrl(
                      isEn
                        ? 'Hi FoschiDesk_, I have a question about your services'
                        : 'Hola FoschiDesk_, tengo una consulta sobre sus servicios',
                    )}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => publicAnalytics.trackEvent('whatsapp_click', '/contacto', { source: 'contact_direct' })}
                    className={`flex items-center gap-3.5 p-3 rounded-2xl border transition-all group ${
                      isDark
                        ? 'bg-gray-900/55 border-gray-800 hover:border-emerald-500/45 hover:bg-emerald-500/5'
                        : 'bg-white border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 shadow-xs'
                    }`}
                  >
                    <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <MessageCircle className="w-5 h-5 text-emerald-500" />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                        {isEn ? 'Direct WhatsApp' : 'WhatsApp Directo'}
                      </p>
                      <p className={`font-semibold text-sm truncate group-hover:text-emerald-500 transition-colors ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {SITE_CONTACT.whatsappDisplay}
                      </p>
                    </div>
                  </a>

                  <a
                    href={buildMailtoUrl()}
                    onClick={() => publicAnalytics.trackEvent('email_click', '/contacto', { source: 'contact_direct' })}
                    className={`flex items-center gap-3.5 p-3 rounded-2xl border transition-all group ${
                      isDark
                        ? 'bg-gray-900/55 border-gray-800 hover:border-primary-500/45 hover:bg-primary-500/5'
                        : 'bg-white border-slate-200 hover:border-primary-500/45 hover:bg-primary-500/5 shadow-xs'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                        isDark ? 'bg-primary-500/15 text-primary-400' : 'bg-primary-500/10 text-primary-600'
                      }`}
                    >
                      <Mail className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>Email</p>
                      <p
                        className={`font-semibold text-sm truncate transition-colors ${
                          isDark
                            ? 'text-white group-hover:text-primary-400'
                            : 'text-slate-900 group-hover:text-primary-600'
                        }`}
                      >
                        {SITE_CONTACT.email}
                      </p>
                    </div>
                  </a>

                  <a
                    href={buildWhatsAppUrl(
                      isEn
                        ? 'Hi FoschiDesk_, I would like to book a free diagnosis video call'
                        : 'Hola FoschiDesk_, quisiera agendar una videollamada de diagnóstico',
                    )}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => publicAnalytics.trackEvent('whatsapp_click', '/contacto', { source: 'contact_videocall' })}
                    className={`flex items-center gap-3.5 p-3 rounded-2xl border transition-all group ${
                      isDark
                        ? 'bg-gray-900/55 border-gray-800 hover:border-primary-500/45 hover:bg-primary-500/5'
                        : 'bg-white border-slate-200 hover:border-primary-500/45 hover:bg-primary-500/5 shadow-xs'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                        isDark ? 'bg-primary-500/15 text-primary-400' : 'bg-primary-500/10 text-primary-600'
                      }`}
                    >
                      <Phone className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                        {isEn ? 'Video call' : 'Videollamada'}
                      </p>
                      <p
                        className={`font-semibold text-sm truncate transition-colors ${
                          isDark
                            ? 'text-white group-hover:text-primary-400'
                            : 'text-slate-900 group-hover:text-primary-600'
                        }`}
                      >
                        {isEn ? 'Book a free video call' : 'Agendá videollamada gratis'}
                      </p>
                    </div>
                  </a>

                  <div
                    className={`flex items-center gap-3.5 p-3 rounded-2xl border ${
                      isDark ? 'border-gray-800/80 bg-gray-900/35' : 'border-slate-200 bg-white/80'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isDark ? 'bg-primary-500/15 text-primary-400' : 'bg-primary-500/10 text-primary-600'
                      }`}
                    >
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                        {isEn ? 'Coverage' : 'Cobertura'}
                      </p>
                      <p className={`font-semibold text-sm truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {isEn ? '100% Remote · Americas & Europe' : SITE_CONTACT.coverage}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Qué incluye tu diagnóstico: bloque limpio sin recuadro anidado */}
              <div className={`pt-6 border-t ${isDark ? 'border-gray-800/90' : 'border-slate-200'}`}>
                <h2 className={`text-sm font-bold mb-3.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {isEn ? 'What happens next?' : '¿Qué pasa después de escribirnos?'}
                </h2>
                <ul className="space-y-3 text-sm">
                  {(isEn
                    ? [
                        { idx: '01.', text: 'We review your inquiry and current tools within 24 business hours.' },
                        { idx: '02.', text: 'Live walkthrough tailored to your business workflow.' },
                        { idx: '03.', text: 'Clear proposal with timeline, architecture, and transparent pricing.' },
                      ]
                    : [
                        { idx: '01.', text: 'Relevamos tu consulta y herramientas actuales en menos de 24 hs.' },
                        { idx: '02.', text: 'Te mostramos una demo aplicada a los flujos reales de tu rubro.' },
                        { idx: '03.', text: 'Recibís una propuesta con plazos, stack e inversión transparente.' },
                      ]
                  ).map((step) => (
                    <li key={step.idx} className="flex items-start gap-3">
                      <span className="font-mono text-xs font-bold text-primary-500 mt-0.5 shrink-0">
                        {step.idx}
                      </span>
                      <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{step.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </m.div>

            {/* Columna derecha: Formulario interactivo con selector visual */}
            <m.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7"
            >
              <div
                className={`p-6 sm:p-8 lg:p-9 border rounded-2xl transition-colors ${
                  isDark
                    ? 'bg-gray-900/75 border-gray-800 backdrop-blur-xl'
                    : 'bg-white border-slate-200 shadow-lg shadow-slate-200/50'
                }`}
              >
                {submitted ? (
                  <div className="flex flex-col items-center justify-center py-10 sm:py-14 text-center">
                    <div className="w-16 h-16 bg-emerald-500/12 rounded-2xl flex items-center justify-center mb-5">
                      <CheckCircle className="w-8 h-8 text-emerald-500" />
                    </div>
                    <p className="text-xs font-mono uppercase tracking-wider font-semibold text-emerald-500 mb-2">
                      {isEn ? 'INQUIRY CONFIRMED' : 'CONSULTA RECIBIDA'}
                    </p>
                    <h2 className={`text-2xl sm:text-3xl font-bold mb-3 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {isEn ? 'Message sent successfully!' : '¡Mensaje enviado con éxito!'}
                    </h2>
                    <p className={`text-sm sm:text-base max-w-md mb-8 leading-relaxed ${isDark ? 'text-gray-300' : 'text-slate-600'}`}>
                      {submittedServiceLabel
                        ? isEn
                          ? `We received your inquiry about "${submittedServiceLabel}" and will reply within 24 business hours.`
                          : `Recibimos tu consulta sobre "${submittedServiceLabel}". Te responderemos en menos de 24 horas hábiles.`
                        : isEn
                          ? "We've received your inquiry and will reply within 24 business hours."
                          : 'Recibimos tu consulta correctamente. Te responderemos en menos de 24 horas hábiles.'}
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitted(false)
                          setSubmittedServiceLabel(null)
                          window.setTimeout(() => nameInputRef.current?.focus(), 60)
                        }}
                        className="w-full sm:w-auto px-6 py-3 rounded-xl bg-primary-gradient hover:brightness-110 text-white text-sm font-semibold shadow-primary transition-all cursor-pointer"
                      >
                        {isEn ? 'Send another inquiry' : 'Enviar otra consulta'}
                      </button>

                      <button
                        type="button"
                        onClick={goHome}
                        className={`w-full sm:w-auto px-6 py-3 rounded-xl border text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${
                          isDark
                            ? 'border-gray-700 text-gray-200 hover:border-primary-500/50 hover:text-white'
                            : 'border-slate-300 text-slate-800 hover:border-primary-500 hover:text-primary-700'
                        }`}
                      >
                        <span>{isEn ? 'Return to home' : 'Volver al inicio'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                    {/* Banner contextual si llegó desde una tarjeta/plan/demo/artículo */}
                    {highlightedServiceLabel && (
                      <div
                        className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs sm:text-sm ${
                          isDark
                            ? 'bg-primary-500/10 border-primary-500/30 text-primary-300'
                            : 'bg-primary-500/8 border-primary-500/25 text-primary-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Sparkles className="w-4 h-4 text-primary-500 shrink-0" />
                          <span className="truncate">
                            {isEn ? 'Pre-configured for:' : 'Consulta preconfigurada:'}{' '}
                            <strong className="font-semibold">{highlightedServiceLabel}</strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearPreselection}
                          className="text-xs font-semibold underline underline-offset-2 opacity-80 hover:opacity-100 shrink-0 cursor-pointer"
                        >
                          {isEn ? 'Change' : 'Cambiar'}
                        </button>
                      </div>
                    )}

                    {/* Honeypot */}
                    <div className="hidden" aria-hidden="true">
                      <label htmlFor="contact-website">Website</label>
                      <input
                        id="contact-website"
                        name="website"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={formState.website}
                        onChange={(e) => setFormState({ ...formState, website: e.target.value })}
                      />
                    </div>

                    {/* Selector visual de servicio con un clic */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className={`text-xs font-semibold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                          {isEn ? '1. What do you want to build or automate?' : '1. ¿Qué querés construir o automatizar?'}
                        </span>
                        <span className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                          {selectedServiceOption ? selectedServiceOption.label : isEn ? 'Choose an option' : 'Elegí una opción'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5" role="group" aria-label={isEn ? 'Service selection' : 'Selección de servicio'}>
                        {serviceOptions.map((option) => {
                          const Icon = option.icon
                          const isSelected = formState.service === option.key
                          return (
                            <button
                              key={option.key}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => handleSelectTile(option)}
                              className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                                isSelected
                                  ? isDark
                                    ? 'border-primary-500 bg-primary-500/12 ring-1 ring-primary-500/40'
                                    : 'border-primary-500 bg-primary-500/8 ring-1 ring-primary-500/35'
                                  : isDark
                                    ? 'border-gray-800 bg-gray-950/50 hover:border-gray-700'
                                    : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 hover:bg-white'
                              }`}
                            >
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                  isSelected
                                    ? 'bg-primary-gradient text-white'
                                    : isDark
                                      ? 'bg-gray-800 text-primary-400'
                                      : 'bg-white border border-slate-200 text-primary-600'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className={`text-xs font-semibold leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                  {option.label}
                                </p>
                                <p className={`text-[11px] mt-0.5 leading-snug ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                                  {option.shortHint}
                                </p>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Datos de contacto */}
                    <div className={`pt-2 border-t ${isDark ? 'border-gray-800/80' : 'border-slate-100'}`}>
                      <p className={`text-xs font-semibold mb-4 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                        {isEn ? '2. Your contact details' : '2. Tus datos para responderte'}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label
                              htmlFor="contact-name"
                              className={`block text-xs font-semibold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}
                            >
                              {isEn ? 'Name' : 'Nombre'} *
                            </label>
                            {touched.name && isNameValid && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-500">
                                <Check className="w-3 h-3" /> {isEn ? 'Ready' : 'Listo'}
                              </span>
                            )}
                          </div>
                          <input
                            ref={nameInputRef}
                            id="contact-name"
                            type="text"
                            value={formState.name}
                            onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                            onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                            aria-invalid={touched.name && !isNameValid}
                            className={`w-full px-4 py-3 rounded-xl outline-none transition-colors border text-sm ${
                              touched.name && !isNameValid
                                ? 'border-amber-500 focus:border-amber-500'
                                : isDark
                                  ? 'bg-gray-800/50 border-gray-700 text-white placeholder-gray-500 focus:border-primary-500'
                                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:bg-white'
                            }`}
                            placeholder={isEn ? 'Your full name' : 'Tu nombre completo'}
                            required
                          />
                          {touched.name && !isNameValid && (
                            <p className="mt-1.5 text-xs text-amber-500 flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isEn ? 'Enter your name (minimum 2 characters).' : 'Ingresá tu nombre (mínimo 2 caracteres).'}
                              </span>
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label
                              htmlFor="contact-email"
                              className={`block text-xs font-semibold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}
                            >
                              Email *
                            </label>
                            {touched.email && isEmailValid && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-500">
                                <Check className="w-3 h-3" /> {isEn ? 'Valid' : 'Válido'}
                              </span>
                            )}
                          </div>
                          <input
                            id="contact-email"
                            type="email"
                            value={formState.email}
                            onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                            onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                            aria-invalid={touched.email && !isEmailValid}
                            className={`w-full px-4 py-3 rounded-xl outline-none transition-colors border text-sm ${
                              touched.email && !isEmailValid
                                ? 'border-amber-500 focus:border-amber-500'
                                : isDark
                                  ? 'bg-gray-800/50 border-gray-700 text-white placeholder-gray-500 focus:border-primary-500'
                                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:bg-white'
                            }`}
                            placeholder={isEn ? 'you@company.com' : 'tu@empresa.com'}
                            required
                          />
                          {touched.email && !isEmailValid && (
                            <p className="mt-1.5 text-xs text-amber-500 flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isEn ? 'Enter a valid email so we can reply.' : 'Ingresá un email válido para responderte.'}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-4">
                        <label
                          htmlFor="contact-phone"
                          className={`text-xs font-semibold mb-1.5 flex items-center justify-between ${
                            isDark ? 'text-gray-300' : 'text-slate-700'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                            {isEn ? 'Phone / WhatsApp' : 'Teléfono / WhatsApp'}
                          </span>
                          <div className="flex items-center gap-2">
                            {!formState.phone && (
                              <button
                                type="button"
                                onClick={() => {
                                  const initial = '+54 9 '
                                  setFormState((prev) => ({ ...prev, phone: initial }))
                                  setTimeout(() => {
                                    phoneInputRef.current?.focus()
                                    phoneInputRef.current?.setSelectionRange(initial.length, initial.length)
                                  }, 10)
                                }}
                                className={`text-[10px] font-medium px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                                  isDark
                                    ? 'bg-gray-800 hover:bg-gray-700 text-primary-400 border border-gray-700'
                                    : 'bg-slate-100 hover:bg-slate-200 text-primary-700 border border-slate-200'
                                }`}
                                title={
                                  isEn ? 'Autofill Argentina dial code (+54 9)' : 'Autocompletar código de Argentina (+54 9)'
                                }
                              >
                                +54 9 (AR)
                              </button>
                            )}
                            <span className="text-[11px] font-normal text-gray-500 dark:text-gray-400">
                              {isEn ? 'Optional · Faster reply' : 'Opcional · Respuesta ágil'}
                            </span>
                          </div>
                        </label>
                        <input
                          id="contact-phone"
                          ref={phoneInputRef}
                          type="tel"
                          value={formState.phone}
                          onChange={handlePhoneChange}
                          maxLength={25}
                          className={`w-full px-4 py-3 rounded-xl outline-none transition-colors border text-sm font-mono tracking-tight sm:tracking-normal ${
                            isDark
                              ? 'bg-gray-800/50 border-gray-700 text-white placeholder-gray-500 focus:border-primary-500'
                              : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:bg-white'
                          }`}
                          placeholder="+54 9 11 1234-5678"
                        />
                      </div>
                    </div>

                    {/* Mensaje */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="contact-message"
                          className={`block text-xs font-semibold ${isDark ? 'text-gray-300' : 'text-slate-700'}`}
                        >
                          {isEn ? '3. Tell us about your project or bottleneck *' : '3. Contanos tu proyecto o cuello de botella *'}
                        </label>
                        <span
                          className={`text-[11px] font-mono tabular-nums ${
                            formState.message.length > 3800
                              ? 'text-amber-500'
                              : isMessageValid
                                ? 'text-emerald-500'
                                : isDark
                                  ? 'text-gray-500'
                                  : 'text-slate-400'
                          }`}
                        >
                          {formState.message.trim().length} / 4000 {isEn ? 'chars' : 'caracteres'}
                        </span>
                      </div>
                      <textarea
                        id="contact-message"
                        maxLength={4000}
                        value={formState.message}
                        onChange={(e) => setFormState({ ...formState, message: e.target.value })}
                        onBlur={() => setTouched((prev) => ({ ...prev, message: true }))}
                        aria-invalid={touched.message && !isMessageValid}
                        rows={4}
                        className={`w-full px-4 py-3 rounded-xl outline-none transition-colors border text-sm resize-none ${
                          touched.message && !isMessageValid
                            ? 'border-amber-500 focus:border-amber-500'
                            : isDark
                              ? 'bg-gray-800/50 border-gray-700 text-white placeholder-gray-500 focus:border-primary-500'
                              : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-primary-500 focus:bg-white'
                        }`}
                        placeholder={
                          isEn
                            ? 'Describe your business, current tools, and what you want to solve first...'
                            : 'Describí brevemente tu negocio, herramientas actuales y qué te gustaría resolver primero...'
                        }
                        required
                      />
                      {touched.message && !isMessageValid && (
                        <p className="mt-1.5 text-xs text-amber-500 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isEn
                              ? 'Please share at least 10 characters about your project.'
                              : 'Contanos al menos 10 caracteres sobre tu necesidad.'}
                          </span>
                        </p>
                      )}
                    </div>

                    {isTurnstileEnabled && (
                      <div className="pt-1">
                        <TurnstileWidget
                          action="contact"
                          onTokenChange={setTurnstileToken}
                          resetSignal={turnstileResetSignal}
                        />
                      </div>
                    )}

                    {submitError && (
                      <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-600 dark:text-amber-300 text-sm flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full px-6 py-4 bg-primary-gradient hover:brightness-110 text-white rounded-xl font-semibold text-base shadow-primary focus:ring-2 focus:ring-primary-400 focus:outline-none active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-wait disabled:hover:brightness-100 cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin text-white" />
                          <span>{isEn ? 'Sending message...' : 'Enviando mensaje...'}</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-5 h-5" />
                          <span>{isEn ? 'Request free diagnosis' : 'Solicitar diagnóstico gratuito'}</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </m.div>
          </div>
        </div>
      </main>

      <Footer />
      <WhatsAppButton />
      <MobileStickyCTA />
    </div>
  )
}
