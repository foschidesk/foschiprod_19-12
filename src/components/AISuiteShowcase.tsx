import { useState, useEffect } from 'react'
import {
  Bot,
  Workflow,
  Calculator,
  ArrowRight,
  CheckCircle2,
  Send,
  RotateCcw,
  MessageSquare,
  Sparkles,
  Loader2,
} from 'lucide-react'
import { m, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { useGoToContact } from '../hooks/useGoToContact'
import { publicAnalytics, runPublicAiDemo } from '../services/publicAnalytics'
import TurnstileWidget, { isTurnstileEnabled } from './TurnstileWidget'

type DemoTab = 'whatsapp' | 'pipeline' | 'roi'

interface ChatSample {
  id: string
  promptLabel: string
  customerMessage: string
  botReply: string
  actions: string[]
}

interface ActiveChatState {
  customerMessage: string
  botReply: string
  actions: string[]
  isCustom: boolean
  isLive: boolean
  providerLabel?: string
}

const MAX_LIVE_DEMO_TRIES = 3
const LIVE_TRIES_STORAGE_KEY = 'foschidesk_demo_live_tries'

const CHAT_SAMPLES_BY_LANG: Record<Language, ChatSample[]> = {
  es: [
    {
      id: 'stock',
      promptLabel: 'Consultar stock y envíos',
      customerMessage: 'Hola, ¿tienen stock del Pack Emprendedor y hacen envíos hoy?',
      botReply:
        '¡Hola! Sí, tenemos stock disponible del Pack Emprendedor ($49.000). Si confirmás antes de las 15 hs sale hoy mismo con entrega en 24 hs. ¿Querés que te envíe el link de pago o preferís retirar?',
      actions: ['Stock verificado en base de datos', 'Cotización enviada en 1.6 s', 'Link de pago listo'],
    },
    {
      id: 'budget',
      promptLabel: 'Pedir presupuesto',
      customerMessage: 'Necesito una web con catálogo para mi distribuidora de alimentos.',
      botReply:
        'Perfecto, podemos armar un catálogo conectado a pedidos por WhatsApp y lista de precios actualizada. ¿Manejás más de 100 productos o ventas mayoristas? Te preparo una propuesta y reservamos 30 min para verlo.',
      actions: ['Lead clasificado: Ventas Web', 'Preguntas de alcance enviadas', 'Agenda sugerida'],
    },
    {
      id: 'booking',
      promptLabel: 'Reservar diagnóstico',
      customerMessage: 'Quiero coordinar una reunión para automatizar mis mensajes.',
      botReply:
        'Excelente. Tengo disponibilidad mañana a las 10:00 hs o el jueves a las 16:30 hs (hora Argentina). Decime cuál te queda mejor y te envío el enlace de videollamada al instante.',
      actions: ['Calendario consultado', 'Horarios reales ofrecidos', 'Recordatorio automático'],
    },
  ],
  en: [
    {
      id: 'stock',
      promptLabel: 'Check stock & shipping',
      customerMessage: 'Hi, is the Starter Pack in stock and do you ship today?',
      botReply:
        'Hi there! Yes, the Starter Pack ($149) is in stock. Confirm before 3 PM and it ships today with next-day delivery. Would you like me to send a checkout link or schedule pickup?',
      actions: ['Stock checked in database', 'Quote sent in 1.6 s', 'Payment link ready'],
    },
    {
      id: 'budget',
      promptLabel: 'Request a quote',
      customerMessage: 'I need a catalog website for my wholesale food distributor.',
      botReply:
        'Got it! We can build a digital catalog connected to WhatsApp orders and live pricing tiers. Do you carry over 100 SKUs or wholesale accounts? Happy to draft a proposal and book a 30-min call.',
      actions: ['Lead tagged: Web Sales', 'Scope questions sent', 'Calendar slots shared'],
    },
    {
      id: 'booking',
      promptLabel: 'Book a discovery call',
      customerMessage: 'I want to schedule a meeting to automate my customer messages.',
      botReply:
        'Sounds great! I have openings tomorrow at 10:00 AM or Thursday at 4:30 PM EST. Let me know which slot works best and I will send your video invite right away.',
      actions: ['Calendar checked', 'Live availability shared', 'Auto reminder scheduled'],
    },
  ],
}

const PIPELINE_STEPS_BY_LANG: Record<Language, Array<{ title: string; detail: string }>> = {
  es: [
    {
      title: '01. Ingreso de consulta',
      detail: 'El cliente escribe desde tu web o WhatsApp fuera de horario.',
    },
    {
      title: '02. Análisis con IA',
      detail: 'Detecta rubro, urgencia, servicio de interés y responde dudas iniciales.',
    },
    {
      title: '03. Guardado en CRM / PostgreSQL',
      detail: 'Registra nombre, teléfono y resumen sin copiar ni pegar datos.',
    },
    {
      title: '04. Notificación y seguimiento',
      detail: 'Recibís alerta lista para cerrar la venta con todo el contexto.',
    },
  ],
  en: [
    {
      title: '01. Inquiry received',
      detail: 'A prospect messages you from your website or WhatsApp after hours.',
    },
    {
      title: '02. AI classification',
      detail: 'Detects industry, urgency, target service, and answers initial FAQs.',
    },
    {
      title: '03. Saved to CRM / PostgreSQL',
      detail: 'Logs name, phone, and summary automatically with zero copy-paste.',
    },
    {
      title: '04. Alert & follow-up',
      detail: 'You get an actionable alert with full context ready to close.',
    },
  ],
}

function buildSmartFallbackReply(question: string, lang: Language): string {
  const q = question.toLowerCase()
  if (lang === 'en') {
    if (/(appointment|book|schedule|calendar|clinic|dental|doctor|lawyer|consult)/.test(q)) {
      return 'We can connect your WhatsApp to an AI agent that checks real availability, offers open slots, and sends automatic 24-hour reminders to cut no-shows. Want us to map this out in a free diagnosis call?'
    }
    if (/(price|stock|catalog|store|shop|sale|order|ship|wholesale|distributor)/.test(q)) {
      return 'An AI WhatsApp agent synced with your pricing and inventory can quote orders instantly, share payment links, and log every sale into your dashboard with zero manual entry. Let us tailor a plan for your volume.'
    }
    if (/(web|landing|system|panel|crm|dashboard|invoice|report)/.test(q)) {
      return 'We build custom websites and systems wired straight into PostgreSQL and automations so every lead lands organized with automated follow-ups and live KPIs. Book 20 minutes to review your ideal flow.'
    }
    return 'We can train a 24/7 assistant on your business rules, pricing, and FAQs to reply instantly, qualify leads, and route ready-to-buy prospects to you. Book a free diagnosis to tailor it for your niche.'
  }

  if (/(turno|cita|agenda|horario|consulta|clinica|clínica|estudio|odont|médic|abogad)/.test(q)) {
    return 'Podemos conectar tu WhatsApp a un agente que consulte disponibilidad real, ofrezca horarios libres y envíe recordatorios automáticos 24 hs antes para reducir ausencias. ¿Querés que evaluemos cómo integrarlo en un diagnóstico gratuito?'
  }
  if (/(precio|stock|catálogo|catalogo|tienda|venta|pedido|envío|envio|mayorista|distribuidora)/.test(q)) {
    return 'Un agente de WhatsApp IA conectado a tu lista de precios y stock puede cotizar pedidos al instante, enviar links de pago y registrar cada venta en tu panel sin carga manual. ¿Te armamos una propuesta para tu volumen actual?'
  }
  if (/(web|landing|sistema|panel|crm|dashboard|factura|reporte)/.test(q)) {
    return 'Diseñamos la web o sistema a medida conectado directamente a PostgreSQL y automatizaciones para que cada consulta entre ordenada, con seguimiento automático y métricas en tiempo real. Coordinemos 20 minutos para ver tu flujo ideal.'
  }
  return 'Podemos entrenar un asistente 24/7 con las reglas, precios y preguntas frecuentes de tu negocio para responder al instante, calificar consultas y derivarte solo cierres listos. Agendá un diagnóstico gratuito y lo diseñamos para tu rubro.'
}

function getStoredTries(): number {
  try {
    const raw = Number(sessionStorage.getItem(LIVE_TRIES_STORAGE_KEY) || '0')
    return Number.isFinite(raw) && raw >= 0 ? raw : 0
  } catch {
    return 0
  }
}

export default function AISuiteShowcase() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()
  const goToContact = useGoToContact()

  const chatSamples = CHAT_SAMPLES_BY_LANG[lang]
  const pipelineSteps = PIPELINE_STEPS_BY_LANG[lang]

  const [activeTab, setActiveTab] = useState<DemoTab>('whatsapp')
  const [selectedSampleId, setSelectedSampleId] = useState<string>('stock')

  // Live custom prompt state
  const [customPrompt, setCustomPrompt] = useState('')
  const [demoWebsite, setDemoWebsite] = useState('')
  const [demoTurnstileToken, setDemoTurnstileToken] = useState<string | null>(null)
  const [demoTurnstileReset, setDemoTurnstileReset] = useState(0)
  const [liveLoading, setLiveLoading] = useState(false)
  const [liveError, setLiveError] = useState<string | null>(null)
  const [liveTriesUsed, setLiveTriesUsed] = useState<number>(() => getStoredTries())
  const [customChat, setCustomChat] = useState<ActiveChatState | null>(null)

  // Pipeline simulation state
  const [pipelineStep, setPipelineStep] = useState<number>(4)
  const [pipelineRunning, setPipelineRunning] = useState(false)

  // ROI calculator state
  const [dailyTasks, setDailyTasks] = useState<number>(20)
  const [minutesPerTask, setMinutesPerTask] = useState<number>(6)

  useEffect(() => {
    if (!pipelineRunning) return
    if (pipelineStep >= pipelineSteps.length) {
      setPipelineRunning(false)
      return
    }
    const timer = window.setTimeout(() => {
      setPipelineStep((prev) => prev + 1)
    }, 550)
    return () => window.clearTimeout(timer)
  }, [pipelineRunning, pipelineStep, pipelineSteps.length])

  const handleTabSelect = (tab: DemoTab) => {
    setActiveTab(tab)
    publicAnalytics.trackEvent('demo_tab_view', '/', { tab })
  }

  const triggerPipelineDemo = () => {
    setPipelineStep(1)
    setPipelineRunning(true)
    publicAnalytics.trackEvent('demo_pipeline_run', '/', { tab: 'pipeline' })
  }

  const activeSample = chatSamples.find((c) => c.id === selectedSampleId) || chatSamples[0]

  const displayedChat: ActiveChatState = customChat || {
    customerMessage: activeSample.customerMessage,
    botReply: activeSample.botReply,
    actions: activeSample.actions,
    isCustom: false,
    isLive: false,
  }

  const remainingTries = Math.max(0, MAX_LIVE_DEMO_TRIES - liveTriesUsed)

  const handleLivePromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = customPrompt.trim()
    if (!clean || liveLoading) return

    if (remainingTries <= 0) {
      setLiveError(
        isEn
          ? 'You reached the 3 live trials for this session. Book a free diagnosis to test it with your own business data.'
          : 'Alcanzaste las 3 pruebas en vivo de esta sesión. Pedí un diagnóstico para probarlo con tus datos reales.'
      )
      return
    }

    if (isTurnstileEnabled && !demoTurnstileToken) {
      setLiveError(
        isEn
          ? 'Please complete the anti-bot verification before running the live demo.'
          : 'Completá la verificación anti-bot antes de probar en vivo.'
      )
      return
    }

    setLiveError(null)
    setLiveLoading(true)

    try {
      const result = await runPublicAiDemo(clean, lang, {
        turnstileToken: demoTurnstileToken,
        website: demoWebsite,
      })

      const nextTries = liveTriesUsed + 1
      setLiveTriesUsed(nextTries)
      try {
        sessionStorage.setItem(LIVE_TRIES_STORAGE_KEY, String(nextTries))
      } catch {
        // Ignore storage restriction
      }

      setCustomChat({
        customerMessage: clean,
        botReply: result.text,
        actions: isEn
          ? ['Live query processed', 'Commercial tone calibrated', 'Ready for CRM routing']
          : ['Consulta interpretada en vivo', 'Tono comercial calibrado', 'Listo para derivar a CRM'],
        isCustom: true,
        isLive: true,
        providerLabel: result.provider,
      })
      setCustomPrompt('')
      setDemoTurnstileReset((prev) => prev + 1)
      publicAnalytics.trackEvent('demo_live_prompt', '/', {
        promptLength: clean.length,
        live: true,
        provider: result.provider || 'ia',
      })
    } catch (err: any) {
      setDemoTurnstileReset((prev) => prev + 1)
      const errMsg = err?.message || ''
      setLiveError(
        errMsg ||
          (isEn
            ? 'Live AI is temporarily unavailable; showing simulated preview without using your live trials.'
            : 'La IA en vivo no pudo responder ahora; mostramos una vista previa sin consumir tus pruebas.')
      )
      // Graceful fallback when edge function is rate-limited or offline
      setCustomChat({
        customerMessage: clean,
        botReply: buildSmartFallbackReply(clean, lang),
        actions: isEn
          ? ['Industry detected', 'Suggested commercial reply', 'Preview mode']
          : ['Rubro detectado', 'Respuesta comercial sugerida', 'Modo vista previa'],
        isCustom: true,
        isLive: false,
      })
      setCustomPrompt('')
      publicAnalytics.trackEvent('demo_live_prompt', '/', {
        promptLength: clean.length,
        live: false,
      })
    } finally {
      setLiveLoading(false)
    }
  }

  // ROI calculations (22 días hábiles/mes)
  const monthlyHoursSaved = Math.round((dailyTasks * minutesPerTask * 22) / 60)
  const yearlyWorkdaysSaved = Math.round((monthlyHoursSaved * 12) / 8)

  const handleImplementClick = () => {
    publicAnalytics.trackEvent('demo_cta_click', '/', {
      tab: activeTab,
      monthlyHoursSaved: activeTab === 'roi' ? monthlyHoursSaved : undefined,
      usedLiveDemo: Boolean(customChat),
    })
    if (activeTab === 'whatsapp') {
      goToContact({
        service: 'ia',
        label: isEn ? 'AI Agent / Chatbot' : 'Agente IA / Chatbot',
        messageHint: customChat
          ? isEn
            ? `I tested the WhatsApp AI demo with: "${customChat.customerMessage.slice(0, 120)}" and want to launch a similar assistant for my business.`
            : `Probé la demo de WhatsApp IA consultando: "${customChat.customerMessage.slice(0, 120)}" y quiero implementar un asistente así en mi negocio.`
          : isEn
            ? 'I tried the WhatsApp AI demo and want to implement an automated assistant for my business.'
            : 'Probé la demo de WhatsApp IA y quiero implementar un asistente automático para responder consultas en mi negocio.',
      })
    } else if (activeTab === 'pipeline') {
      goToContact({
        service: 'automatizacion',
        label: isEn ? 'Automation' : 'Automatización',
        messageHint: isEn
          ? 'I want to automate lead intake and follow-up directly into a CRM dashboard.'
          : 'Quiero automatizar el ingreso y seguimiento de mis consultas y leads hacia un panel CRM.',
      })
    } else {
      goToContact({
        service: 'automatizacion',
        label: isEn ? 'Automation' : 'Automatización',
        messageHint: isEn
          ? `I calculated ~${monthlyHoursSaved} hours/month spent across ${dailyTasks} daily repetitive tasks and want to automate them.`
          : `Calculé que hoy destino unas ${monthlyHoursSaved} horas al mes a ${dailyTasks} gestiones diarias repetitivas y quiero automatizarlas.`,
      })
    }
  }

  return (
    <section id="demo-ia" className="py-20 relative overflow-hidden">
      <div
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[360px] rounded-full blur-3xl pointer-events-none ${
          isDark ? 'bg-primary-500/10' : 'bg-primary-400/15'
        }`}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div
          className={`rounded-3xl border p-6 sm:p-10 lg:p-12 transition-colors ${
            isDark
              ? 'bg-gray-900/80 border-gray-800 backdrop-blur-xl'
              : 'bg-white border-slate-200 shadow-xl shadow-slate-200/50'
          }`}
        >
          {/* Header + Tab Switcher */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200 dark:border-gray-800">
            <div className="max-w-2xl">
              <p
                className={`text-xs font-mono uppercase tracking-wider font-semibold mb-2 ${
                  isDark ? 'text-primary-400' : 'text-primary-600'
                }`}
              >
                {isEn ? 'INTERACTIVE BUSINESS DEMO' : 'DEMO INTERACTIVA PARA TU NEGOCIO'}
              </p>
              <h2
                className={`text-3xl sm:text-4xl font-bold tracking-tight [text-wrap:balance] ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                {isEn ? (
                  <>
                    See <span className="text-primary-gradient">intelligent automation</span> in action
                  </>
                ) : (
                  <>
                    Probá en vivo cómo trabaja la{' '}
                    <span className="text-primary-gradient">automatización inteligente</span>
                  </>
                )}
              </h2>
            </div>

            <div
              className={`inline-flex flex-wrap sm:flex-nowrap items-center gap-1.5 p-1.5 rounded-2xl border self-start lg:self-auto ${
                isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-100 border-slate-200'
              }`}
              role="tablist"
              aria-label={isEn ? 'Interactive demos' : 'Demostraciones interactivas'}
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'whatsapp'}
                onClick={() => handleTabSelect('whatsapp')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'whatsapp'
                    ? 'bg-primary-gradient text-white shadow-xs'
                    : isDark
                      ? 'text-gray-400 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>{isEn ? 'WhatsApp AI Simulator' : 'Simulador WhatsApp IA'}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'pipeline'}
                onClick={() => handleTabSelect('pipeline')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'pipeline'
                    ? 'bg-primary-gradient text-white shadow-xs'
                    : isDark
                      ? 'text-gray-400 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Workflow className="w-3.5 h-3.5" />
                <span>{isEn ? 'Lead Pipeline' : 'Flujo de Leads'}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'roi'}
                onClick={() => handleTabSelect('roi')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'roi'
                    ? 'bg-primary-gradient text-white shadow-xs'
                    : isDark
                      ? 'text-gray-400 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>{isEn ? 'ROI Calculator' : 'Calculadora de Ahorro'}</span>
              </button>
            </div>
          </div>

          {/* Interactive Tab Body */}
          <div className="pt-8">
            <AnimatePresence mode="wait">
              {activeTab === 'whatsapp' && (
                <m.div
                  key="whatsapp"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
                >
                  <div className="lg:col-span-5 flex flex-col justify-between gap-6">
                    <div>
                      <h3 className={`text-xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {isEn ? 'Pick a real inquiry or ask your own' : 'Elegí una consulta real o escribí la tuya'}
                      </h3>
                      <p className={`text-sm leading-relaxed mb-5 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                        {isEn
                          ? 'Test how an AI agent trained on your pricing, stock, and business rules responds before handing off ready-to-close leads.'
                          : 'Probá cómo responde un agente entrenado con tus precios, stock y reglas de atención antes de derivarte un cierre listo.'}
                      </p>

                      <div className="space-y-2.5">
                        {chatSamples.map((sample) => {
                          const isSelected = !customChat && sample.id === selectedSampleId
                          return (
                            <button
                              key={sample.id}
                              type="button"
                              onClick={() => {
                                setCustomChat(null)
                                setLiveError(null)
                                setSelectedSampleId(sample.id)
                                publicAnalytics.trackEvent('demo_sample_select', '/', {
                                  sample: sample.id,
                                  label: sample.promptLabel,
                                })
                              }}
                              className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                                isSelected
                                  ? isDark
                                    ? 'bg-primary-500/15 border-primary-500/50 text-white'
                                    : 'bg-primary-500/10 border-primary-500 text-slate-900'
                                  : isDark
                                    ? 'bg-gray-950/60 border-gray-800 text-gray-300 hover:border-gray-700'
                                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <span className="text-sm font-semibold">{sample.promptLabel}</span>
                              <MessageSquare
                                className={`w-4 h-4 shrink-0 ${
                                  isSelected ? 'text-primary-500' : isDark ? 'text-gray-500' : 'text-slate-400'
                                }`}
                              />
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleImplementClick}
                      className="w-full sm:w-auto px-6 py-3.5 bg-primary-gradient hover:brightness-110 active:scale-[0.99] text-white font-semibold text-sm rounded-xl shadow-primary transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <span>{isEn ? 'I want this agent on my WhatsApp' : 'Quiero este agente en mi WhatsApp'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Ventana de conversación simulada + prompt en vivo */}
                  <div className="lg:col-span-7 flex">
                    <div
                      className={`w-full rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-5 ${
                        isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div>
                        <div
                          className={`flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-5 border-b text-xs ${
                            isDark ? 'border-gray-800 text-gray-400' : 'border-slate-200 text-slate-500'
                          }`}
                        >
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {isEn ? 'FoschiDesk_ Sales Assistant' : 'Asistente Comercial FoschiDesk_'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              displayedChat.isCustom
                                ? displayedChat.isLive
                                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/25'
                                  : 'bg-amber-500/10 text-amber-500 border-amber-500/25'
                                : isDark
                                  ? 'bg-gray-900 border-gray-800 text-gray-400'
                                  : 'bg-white border-slate-200 text-slate-500'
                            }`}
                          >
                            {displayedChat.isCustom
                              ? displayedChat.isLive
                                ? isEn
                                  ? `Live AI (${displayedChat.providerLabel || 'AI'})`
                                  : `IA en vivo (${displayedChat.providerLabel || 'IA'})`
                                : isEn
                                  ? 'Preview mode (no quota used)'
                                  : 'Vista previa (sin consumo)'
                              : isEn
                                ? 'Automated reply · 24/7'
                                : 'Respuesta automática · 24/7'}
                          </span>
                        </div>

                        <AnimatePresence mode="wait">
                          <m.div
                            key={
                              displayedChat.isCustom
                                ? `custom-${displayedChat.customerMessage}`
                                : `${lang}-${activeSample.id}`
                            }
                            initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                            transition={{ duration: 0.16 }}
                            className="space-y-4"
                          >
                            {/* Mensaje cliente */}
                            <div className="flex justify-end">
                              <div className="max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-3 bg-primary-gradient text-white text-sm leading-relaxed">
                                {displayedChat.customerMessage}
                              </div>
                            </div>

                            {/* Respuesta asistente */}
                            <div className="flex justify-start">
                              <div
                                className={`max-w-[90%] rounded-2xl rounded-tl-sm px-4 py-3.5 border text-sm leading-relaxed ${
                                  isDark
                                    ? 'bg-gray-900 border-gray-800 text-gray-200'
                                    : 'bg-white border-slate-200 text-slate-800 shadow-xs'
                                }`}
                              >
                                {displayedChat.botReply}
                              </div>
                            </div>
                          </m.div>
                        </AnimatePresence>

                        <div
                          className={`mt-5 pt-4 border-t flex flex-wrap items-center gap-x-4 gap-y-2 text-xs ${
                            isDark ? 'border-gray-800 text-gray-400' : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          {displayedChat.actions.map((action) => (
                            <span key={action} className="inline-flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span>{action}</span>
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Prueba en vivo para el rubro del visitante */}
                      <form
                        onSubmit={handleLivePromptSubmit}
                        className={`pt-4 border-t space-y-2 ${
                          isDark ? 'border-gray-800' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <label
                            htmlFor="live-demo-prompt"
                            className={`font-semibold inline-flex items-center gap-1.5 ${
                              isDark ? 'text-gray-300' : 'text-slate-700'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5 text-primary-500" />
                            <span>
                              {isEn ? 'Test a real question from your industry' : 'Probá una pregunta real de tu rubro'}
                            </span>
                          </label>
                          <div className="flex items-center gap-3">
                            <span
                              className={`font-mono tabular-nums ${
                                customPrompt.length >= 200
                                  ? 'text-amber-500'
                                  : isDark
                                    ? 'text-gray-500'
                                    : 'text-slate-400'
                              }`}
                            >
                              {customPrompt.length}/220
                            </span>
                            <span
                              className={`font-mono tabular-nums ${
                                isDark ? 'text-gray-500' : 'text-slate-500'
                              }`}
                            >
                              {remainingTries}/{MAX_LIVE_DEMO_TRIES} {isEn ? 'tries' : 'pruebas'}
                            </span>
                          </div>
                        </div>

                        <input
                          type="text"
                          name="demo_website"
                          tabIndex={-1}
                          autoComplete="off"
                          aria-hidden="true"
                          className="hidden"
                          value={demoWebsite}
                          onChange={(e) => setDemoWebsite(e.target.value)}
                        />
                        <div className="flex items-center gap-2">
                          <input
                            id="live-demo-prompt"
                            type="text"
                            maxLength={220}
                            value={customPrompt}
                            onChange={(e) => setCustomPrompt(e.target.value)}
                            disabled={liveLoading || remainingTries <= 0}
                            placeholder={
                              isEn
                                ? 'e.g., I run a dental clinic and want WhatsApp appointment confirmations'
                                : 'Ej: Tengo una clínica dental y quiero confirmar turnos por WhatsApp'
                            }
                            className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-colors ${
                              isDark
                                ? 'bg-gray-900 border-gray-800 text-white placeholder-gray-500 focus:border-primary-500 disabled:opacity-60'
                                : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-primary-500 disabled:opacity-60'
                            }`}
                          />
                          <button
                            type="submit"
                            disabled={liveLoading || !customPrompt.trim() || remainingTries <= 0}
                            aria-label={isEn ? 'Send test prompt to assistant' : 'Enviar consulta de prueba al asistente'}
                            className="px-4 py-2.5 rounded-xl bg-primary-gradient hover:brightness-110 active:scale-[0.98] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                          >
                            {liveLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span className="hidden sm:inline">
                              {liveLoading ? (isEn ? 'Thinking...' : 'Pensando...') : isEn ? 'Test' : 'Probar'}
                            </span>
                          </button>
                        </div>

                        {isTurnstileEnabled && remainingTries > 0 && (
                          <div className="pt-1">
                            <TurnstileWidget
                              action="ai_demo"
                              onTokenChange={setDemoTurnstileToken}
                              resetSignal={demoTurnstileReset}
                              size="compact"
                            />
                          </div>
                        )}

                        {liveError && (
                          <p className="text-[11px] text-amber-500 font-medium">{liveError}</p>
                        )}
                      </form>
                    </div>
                  </div>
                </m.div>
              )}

              {activeTab === 'pipeline' && (
                <m.div
                  key="pipeline"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {isEn
                          ? 'How every inquiry is processed without manual spreadsheets'
                          : 'Así se procesa cada consulta sin planillas manuales'}
                      </h3>
                      <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                        {isEn
                          ? 'Run a quick simulation to trace a lead all the way into your dashboard.'
                          : 'Ejecutá una simulación para ver el recorrido completo de un lead hasta tu panel.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={triggerPipelineDemo}
                      disabled={pipelineRunning}
                      className={`px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        isDark
                          ? 'bg-gray-950 border border-primary-500/40 text-primary-400 hover:bg-primary-500/10'
                          : 'bg-primary-500/10 border border-primary-500/30 text-primary-700 hover:bg-primary-500/15'
                      } disabled:opacity-60`}
                    >
                      {pipelineRunning ? (
                        <>
                          <RotateCcw className="w-4 h-4 animate-spin" />
                          <span>{isEn ? 'Running flow...' : 'Procesando flujo...'}</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>{isEn ? 'Simulate new lead' : 'Simular nueva consulta'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {pipelineSteps.map((step, index) => {
                      const stepNum = index + 1
                      const isDone = pipelineStep >= stepNum
                      return (
                        <div
                          key={index}
                          className={`p-5 rounded-2xl border transition-all duration-300 ${
                            isDone
                              ? isDark
                                ? 'bg-gray-950 border-primary-500/50'
                                : 'bg-white border-primary-500 shadow-sm'
                              : isDark
                                ? 'bg-gray-950/40 border-gray-800 opacity-50'
                                : 'bg-slate-50 border-slate-200 opacity-60'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-3">
                            <span
                              className={`text-xs font-mono font-bold tabular-nums ${
                                isDone ? 'text-primary-500' : isDark ? 'text-gray-500' : 'text-slate-400'
                              }`}
                            >
                              {step.title.split('.')[0]}.
                            </span>
                            <CheckCircle2
                              className={`w-4 h-4 transition-colors ${
                                isDone ? 'text-emerald-500' : isDark ? 'text-gray-700' : 'text-slate-300'
                              }`}
                            />
                          </div>
                          <h4 className={`font-bold text-sm mb-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {step.title.replace(/^\d+\.\s*/, '')}
                          </h4>
                          <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                            {step.detail}
                          </p>
                        </div>
                      )
                    })}
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className={`text-xs sm:text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                      {isEn
                        ? 'Works seamlessly with WhatsApp, web forms, Stripe, MercadoPago, Google Sheets & PostgreSQL.'
                        : 'Compatible con WhatsApp, formularios web, MercadoPago, Google Sheets y PostgreSQL.'}
                    </p>
                    <button
                      type="button"
                      onClick={handleImplementClick}
                      className="px-6 py-3.5 bg-primary-gradient hover:brightness-110 active:scale-[0.99] text-white font-semibold text-sm rounded-xl shadow-primary transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <span>{isEn ? 'Automate this workflow for my team' : 'Automatizar este flujo en mi empresa'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </m.div>
              )}

              {activeTab === 'roi' && (
                <m.div
                  key="roi"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
                >
                  <div className="lg:col-span-7 space-y-6">
                    <div>
                      <h3 className={`text-xl font-bold mb-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {isEn
                          ? 'Estimate how much time automation gives you back'
                          : 'Calculá cuánto tiempo recuperás automatizando'}
                      </h3>
                      <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                        {isEn
                          ? 'Adjust the sliders based on your current daily volume.'
                          : 'Ajustá los valores según el movimiento actual de tu negocio.'}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-sm mb-2">
                        <label htmlFor="daily-tasks-range" className={isDark ? 'text-gray-300 font-medium' : 'text-slate-700 font-medium'}>
                          {isEn ? 'Inquiries or manual tasks per day' : 'Consultas o tareas operativas por día'}
                        </label>
                        <span className="font-mono font-bold tabular-nums text-primary-500">
                          {dailyTasks} / {isEn ? 'day' : 'día'}
                        </span>
                      </div>
                      <input
                        id="daily-tasks-range"
                        type="range"
                        min={5}
                        max={80}
                        step={5}
                        value={dailyTasks}
                        onChange={(e) => setDailyTasks(Number(e.target.value))}
                        className="w-full accent-primary-500 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-sm mb-2">
                        <label htmlFor="minutes-task-range" className={isDark ? 'text-gray-300 font-medium' : 'text-slate-700 font-medium'}>
                          {isEn ? 'Average minutes spent per task today' : 'Minutos promedio que hoy lleva cada gestión'}
                        </label>
                        <span className="font-mono font-bold tabular-nums text-primary-500">
                          {minutesPerTask} min
                        </span>
                      </div>
                      <input
                        id="minutes-task-range"
                        type="range"
                        min={2}
                        max={20}
                        step={1}
                        value={minutesPerTask}
                        onChange={(e) => setMinutesPerTask(Number(e.target.value))}
                        className="w-full accent-primary-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <div
                      className={`p-6 rounded-2xl border space-y-5 ${
                        isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className={`text-xs mb-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                            {isEn ? 'Hours saved / month' : 'Tiempo recuperado al mes'}
                          </p>
                          <p className="text-3xl font-extrabold font-mono tabular-nums text-primary-gradient">
                            {monthlyHoursSaved} {isEn ? 'hrs' : 'hs'}
                          </p>
                        </div>
                        <div>
                          <p className={`text-xs mb-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                            {isEn ? 'Workdays freed / year' : 'Jornadas liberadas / año'}
                          </p>
                          <p className="text-3xl font-extrabold font-mono tabular-nums text-primary-gradient">
                            {yearlyWorkdaysSaved} {isEn ? 'days' : 'días'}
                          </p>
                        </div>
                      </div>

                      <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                        {isEn
                          ? 'Based on 22 business days per month. We design a concrete plan to automate at least 70% of this workload.'
                          : 'Estimación calculada sobre 22 días hábiles mensuales. Te armamos un plan concreto para automatizar al menos el 70% de ese volumen.'}
                      </p>

                      <button
                        type="button"
                        onClick={handleImplementClick}
                        className="w-full px-5 py-3.5 bg-primary-gradient hover:brightness-110 active:scale-[0.99] text-white font-semibold text-sm rounded-xl shadow-primary transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>{isEn ? 'Send estimate & book diagnosis' : 'Enviar cálculo y pedir diagnóstico'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
