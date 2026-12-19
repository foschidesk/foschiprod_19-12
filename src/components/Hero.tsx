import { useState } from 'react'
import { ArrowRight, Bot, ShoppingBag, Truck, CheckCircle2, Play } from 'lucide-react'
import { m, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { type SelectContactServiceDetail } from '../utils/appEvents'
import { prefetchContactPage, useGoToContact } from '../hooks/useGoToContact'
import { handleSpotlightMove, SpotlightOverlay } from './SpotlightCard'
import { publicAnalytics } from '../services/publicAnalytics'

interface HeroScenario {
  id: 'ia' | 'ventas' | 'logistica'
  tabLabel: string
  serviceKey: SelectContactServiceDetail['service']
  serviceLabel: string
  icon: typeof Bot
  title: string
  subtitle: string
  steps: { label: string; detail: string }[]
  metricValue: string
  metricLabel: string
  messageHint: string
}

const SCENARIOS_BY_LANG: Record<Language, HeroScenario[]> = {
  es: [
    {
      id: 'ia',
      tabLabel: 'Agente WhatsApp',
      serviceKey: 'ia',
      serviceLabel: 'Agente IA / Chatbot',
      icon: Bot,
      title: 'Atención y calificación automática 24/7',
      subtitle: 'Responde precios, disponibilidad y agenda reuniones sin intervención manual.',
      steps: [
        { label: 'Consulta del cliente', detail: '"Hola, ¿tienen envíos hoy y cuánto sale el pack negocio?"' },
        { label: 'Respuesta IA en 1.8 s', detail: 'Cotiza en el acto, comparte link de pago y ofrece horarios.' },
        { label: 'Registro en CRM', detail: 'Lead guardado con interés, teléfono y seguimiento asignado.' },
      ],
      metricValue: '80%',
      metricLabel: 'consultas resueltas sin intervención',
      messageHint: 'Me interesa implementar un Agente IA en WhatsApp para responder consultas y calificar clientes 24/7.',
    },
    {
      id: 'ventas',
      tabLabel: 'Ventas & CRM',
      serviceKey: 'ventas',
      serviceLabel: 'Aplicación de Ventas',
      icon: ShoppingBag,
      title: 'Catálogo web conectado a pedidos y pagos',
      subtitle: 'Del carrito online al comprobante y aviso automático en segundos.',
      steps: [
        { label: 'Pedido confirmado', detail: 'Cliente selecciona 4 productos desde tu tienda o catálogo.' },
        { label: 'Cobro e inventario', detail: 'Pago acreditado y stock descontado automáticamente.' },
        { label: 'Confirmación al cliente', detail: 'Envío de resumen por WhatsApp y alta en tu panel.' },
      ],
      metricValue: '+35%',
      metricLabel: 'conversión frente a venta manual',
      messageHint: 'Quiero una tienda o aplicación de ventas online conectada con pagos y notificaciones automáticas.',
    },
    {
      id: 'logistica',
      tabLabel: 'Logística',
      serviceKey: 'logistica',
      serviceLabel: 'Solución de Logística',
      icon: Truck,
      title: 'Control de entregas y stock en tiempo real',
      subtitle: 'Menos planillas dispersas y avisos automáticos en cada cambio de estado.',
      steps: [
        { label: 'Despacho asignado', detail: 'Orden #418 agrupada por zona y hoja de ruta lista.' },
        { label: 'Aviso proactivo', detail: 'El cliente recibe enlace de seguimiento sin preguntar.' },
        { label: 'Cierre diario', detail: 'Reporte consolidado de entregas y stock bajo al cierre.' },
      ],
      metricValue: '3.5 h',
      metricLabel: 'ahorradas por día en coordinación',
      messageHint: 'Busco ordenar pedidos, stock y seguimiento de entregas con un sistema de logística automatizado.',
    },
  ],
  en: [
    {
      id: 'ia',
      tabLabel: 'WhatsApp Agent',
      serviceKey: 'ia',
      serviceLabel: 'AI Agent / Chatbot',
      icon: Bot,
      title: '24/7 automated support & lead qualification',
      subtitle: 'Replies with pricing, stock, and books meetings with zero manual work.',
      steps: [
        { label: 'Customer inquiry', detail: '"Hi, do you ship today and how much is the business pack?"' },
        { label: 'AI reply in 1.8 s', detail: 'Quotes instantly, shares payment link, and offers time slots.' },
        { label: 'Logged in CRM', detail: 'Lead saved with intent, phone number, and follow-up owner.' },
      ],
      metricValue: '80%',
      metricLabel: 'inquiries resolved automatically',
      messageHint: 'I want to implement a WhatsApp AI Agent to answer inquiries and qualify leads 24/7.',
    },
    {
      id: 'ventas',
      tabLabel: 'Sales & CRM',
      serviceKey: 'ventas',
      serviceLabel: 'Sales Application',
      icon: ShoppingBag,
      title: 'Web catalog synced with orders & payments',
      subtitle: 'From online checkout to receipt and instant confirmation in seconds.',
      steps: [
        { label: 'Order confirmed', detail: 'Customer picks 4 items from your store or digital catalog.' },
        { label: 'Payment & inventory', detail: 'Payment cleared and stock updated automatically.' },
        { label: 'Customer update', detail: 'WhatsApp summary sent and order logged in your dashboard.' },
      ],
      metricValue: '+35%',
      metricLabel: 'conversion vs. manual sales',
      messageHint: 'I need an online store or sales app connected to automated payments and notifications.',
    },
    {
      id: 'logistica',
      tabLabel: 'Logistics',
      serviceKey: 'logistica',
      serviceLabel: 'Logistics Solution',
      icon: Truck,
      title: 'Real-time delivery & inventory tracking',
      subtitle: 'Fewer scattered spreadsheets and proactive alerts on every status update.',
      steps: [
        { label: 'Dispatch assigned', detail: 'Order #418 grouped by delivery zone with route sheet ready.' },
        { label: 'Proactive alert', detail: 'Customer receives a live tracking link before asking.' },
        { label: 'End-of-day wrap', detail: 'Consolidated delivery summary and low-stock alert sent.' },
      ],
      metricValue: '3.5 h',
      metricLabel: 'saved daily on coordination',
      messageHint: 'I want to streamline orders, stock, and delivery tracking with an automated logistics system.',
    },
  ],
}

export default function Hero() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()
  const [activeId, setActiveId] = useState<HeroScenario['id']>('ia')

  const scenarios = SCENARIOS_BY_LANG[lang]
  const activeScenario = scenarios.find((s) => s.id === activeId) || scenarios[0]
  const ActiveIcon = activeScenario.icon
  const goToContact = useGoToContact()

  return (
    <section id="inicio" className="relative pt-28 pb-16 sm:pt-32 sm:pb-20 lg:pt-36 lg:pb-24 overflow-hidden">
      {/* Fondo limpio con acento sutil */}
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

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Columna izquierda: Propuesta de valor y CTA */}
          <m.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 min-w-0 flex flex-col justify-center text-left"
          >
            <p
              className={`text-xs font-mono uppercase tracking-wider font-semibold mb-4 ${
                isDark ? 'text-primary-400' : 'text-primary-700'
              }`}
            >
              {isEn
                ? 'Transforming Ideas into Innovative Digital Solutions.'
                : 'Transformando Ideas en Soluciones Digitales Innovadoras.'}
            </p>

            <h1
              className={`text-[clamp(2.25rem,4.1vw,3.6rem)] font-extrabold tracking-tight leading-[1.08] mb-6 [text-wrap:balance] ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              {isEn ? (
                <>
                  Automate sales, support & operations{' '}
                  <span className="text-primary-gradient">with Artificial Intelligence</span>
                </>
              ) : (
                <>
                  Automatizá ventas, atención y procesos{' '}
                  <span className="text-primary-gradient">con Inteligencia Artificial</span>
                </>
              )}
            </h1>

            <p
              className={`text-base sm:text-lg leading-relaxed max-w-xl mb-8 ${
                isDark ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              {isEn
                ? 'We build fast websites, automated workflows, and AI assistants connected to your WhatsApp and database so your business replies instantly and sells without manual busywork.'
                : 'Construimos sitios web rápidos, flujos automáticos y asistentes IA conectados a tu WhatsApp y base de datos para que tu negocio responda al instante y venda sin depender de tareas manuales.'}
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3.5 mb-8">
              <button
                type="button"
                onMouseEnter={prefetchContactPage}
                onFocus={prefetchContactPage}
                onClick={() => {
                  publicAnalytics.trackEvent('cta_click', '/', { source: 'hero_primary' })
                  goToContact()
                }}
                className="group px-7 py-3.5 bg-primary-gradient hover:brightness-110 text-white rounded-xl font-semibold text-base shadow-primary transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
              >
                <span>{isEn ? 'Book free diagnosis' : 'Agendar diagnóstico gratis'}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <a
                href="#demo-ia"
                onMouseEnter={() => void import('./AISuiteShowcase')}
                onFocus={() => void import('./AISuiteShowcase')}
                onClick={() => publicAnalytics.trackEvent('cta_click', '/', { source: 'hero_demo_anchor' })}
                className={`px-6 py-3.5 rounded-xl font-semibold text-base border transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'border-gray-800 bg-gray-900/60 text-gray-200 hover:border-primary-500/50 hover:text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-primary-500 hover:text-primary-700 shadow-xs'
                }`}
              >
                <Play className="w-4 h-4 text-primary-500" />
                <span>{isEn ? 'Try interactive demo' : 'Probar demo interactiva'}</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              <span>{isEn ? 'Free 30-min discovery call' : 'Primera reunión de 30 min sin costo'}</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? 'Live in 1–4 weeks' : 'Implementación en 1–4 semanas'}</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? '1:1 hands-on guidance' : 'Acompañamiento 1:1'}</span>
            </div>
          </m.div>

          {/* Columna derecha: Preview interactivo de flujos reales */}
          <m.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 min-w-0 flex"
          >
            <div
              onMouseMove={handleSpotlightMove}
              className={`group relative overflow-hidden w-full rounded-2xl border p-5 sm:p-7 flex flex-col justify-between transition-colors ${
                isDark
                  ? 'bg-gray-900/75 border-gray-800 backdrop-blur-xl hover:border-primary-500/40'
                  : 'bg-white border-slate-200 shadow-lg shadow-slate-200/60 hover:border-primary-500/40'
              }`}
            >
              <SpotlightOverlay isDark={isDark} />
              {/* Selector de escenario interactivo */}
              <div className="relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <span
                    className={`text-xs font-semibold ${
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {isEn ? 'Solution preview' : 'Vista previa de solución'}
                  </span>
                  <div
                    className={`inline-flex max-w-full overflow-x-auto items-center gap-1 p-1 rounded-xl border ${
                      isDark ? 'bg-gray-950 border-gray-800' : 'bg-slate-100 border-slate-200'
                    }`}
                    role="tablist"
                    aria-label={isEn ? 'Automation scenarios' : 'Escenarios de automatización'}
                  >
                    {scenarios.map((scenario) => {
                      const isActive = scenario.id === activeId
                      return (
                        <button
                          key={scenario.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => {
                            setActiveId(scenario.id)
                            publicAnalytics.trackEvent('hero_scenario_switch', '/', {
                              scenario: scenario.id,
                              label: scenario.tabLabel,
                            })
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-primary-gradient text-white shadow-xs'
                              : isDark
                                ? 'text-slate-400 hover:text-white'
                                : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {scenario.tabLabel}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Contenido dinámico del escenario */}
                <AnimatePresence mode="wait">
                  <m.div
                    key={`${lang}-${activeScenario.id}`}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <div className="flex items-start gap-3.5 mb-5">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          isDark ? 'bg-primary-500/15 text-primary-400' : 'bg-primary-500/10 text-primary-600'
                        }`}
                      >
                        <ActiveIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h2
                          className={`text-lg font-bold leading-snug ${
                            isDark ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {activeScenario.title}
                        </h2>
                        <p className={`text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {activeScenario.subtitle}
                        </p>
                      </div>
                    </div>

                    {/* Pasos del flujo */}
                    <div className="space-y-3 mb-6">
                      {activeScenario.steps.map((step, idx) => (
                        <div
                          key={idx}
                          className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                            isDark
                              ? 'bg-gray-950/70 border-gray-800/90'
                              : 'bg-slate-50 border-slate-200/80'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg text-xs font-mono font-bold flex items-center justify-center shrink-0 tabular-nums ${
                              isDark
                                ? 'bg-primary-500/15 text-primary-400'
                                : 'bg-primary-500/15 text-primary-700'
                            }`}
                          >
                            0{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-semibold ${
                                isDark ? 'text-slate-200' : 'text-slate-800'
                              }`}
                            >
                              {step.label}
                            </p>
                            <p
                              className={`text-xs sm:text-sm mt-0.5 leading-relaxed ${
                                isDark ? 'text-slate-400' : 'text-slate-600'
                              }`}
                            >
                              {step.detail}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </m.div>
                </AnimatePresence>
              </div>

              {/* Pie del preview con resultado y acción directa */}
              <div
                className={`relative z-10 pt-4 border-t flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 ${
                  isDark ? 'border-gray-800' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    <span className="font-mono font-bold tabular-nums text-primary-500">
                      {activeScenario.metricValue}
                    </span>{' '}
                    {activeScenario.metricLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onMouseEnter={prefetchContactPage}
                  onFocus={prefetchContactPage}
                  onClick={() => {
                    publicAnalytics.trackEvent('hero_implement_click', '/', {
                      service: activeScenario.serviceKey,
                      label: activeScenario.serviceLabel,
                    })
                    goToContact({
                      service: activeScenario.serviceKey,
                      label: activeScenario.serviceLabel,
                      messageHint: activeScenario.messageHint,
                    })
                  }}
                  className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isDark
                      ? 'text-primary-400 hover:text-white'
                      : 'text-primary-600 hover:text-primary-700'
                  }`}
                >
                  <span>{isEn ? 'Implement this workflow' : 'Implementar este flujo'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </m.div>
        </div>

        {/* Barra de resultados clave debajo del split */}
        <div
          className={`mt-14 pt-8 border-t grid grid-cols-1 sm:grid-cols-3 gap-6 ${
            isDark ? 'border-gray-800/80' : 'border-slate-200'
          }`}
        >
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-primary-gradient">
              24/7
            </p>
            <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isEn
                ? 'Always-on commercial support with AI assistants trained for your business'
                : 'Atención comercial continua con asistentes IA entrenados para tu rubro'}
            </p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-primary-gradient">
              {isEn ? 'Up to 70%' : 'Hasta 70%'}
            </p>
            <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isEn
                ? 'Less time spent on manual order entry, quotes, and repetitive replies'
                : 'Menos tiempo operativo en carga de pedidos, presupuestos y mensajes repetitivos'}
            </p>
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-primary-gradient">
              {isEn ? '< 24 hrs' : '< 24 hs'}
            </p>
            <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isEn
                ? 'From your inquiry to a concrete plan with clear timelines, stack, and budget'
                : 'De tu consulta a un plan concreto con tiempos, herramientas y presupuesto claro'}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
