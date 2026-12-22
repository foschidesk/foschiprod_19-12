import { Code2, Palette, Bot, Workflow, Compass, ArrowUpRight, Check } from 'lucide-react'
import { m, useReducedMotion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { type SelectContactServiceDetail } from '../utils/appEvents'
import { useGoToContact } from '../hooks/useGoToContact'
import { handleSpotlightMove, SpotlightOverlay } from './SpotlightCard'
import { publicAnalytics } from '../services/publicAnalytics'

interface ServiceItem {
  number: string
  tag: string
  icon: typeof Bot
  title: string
  description: string
  outcome: string
  deliverables: string[]
  contactKey: SelectContactServiceDetail['service']
  messageHint: string
  spanClass: string
  featured?: boolean
}

const SERVICES_BY_LANG: Record<Language, ServiceItem[]> = {
  es: [
    {
      number: '01',
      tag: 'IA CONVERSACIONAL',
      icon: Bot,
      title: 'Bots de WhatsApp e IA',
      description:
        'Asistentes inteligentes conectados a WhatsApp, web o Instagram que responden consultas en segundos, cotizan servicios y agendan reuniones 24/7.',
      outcome: 'Atención inmediata sin perder ventas fuera de horario.',
      deliverables: ['Atención 24/7', 'Calificación de leads', 'Agendado automático', 'Entrenamiento a medida'],
      contactKey: 'ia',
      messageHint: 'Quiero implementar Bots de WhatsApp e IA para responder consultas y calificar ventas automáticamente.',
      spanClass: 'lg:col-span-6',
      featured: true,
    },
    {
      number: '02',
      tag: 'FLUJOS & INTEGRACIONES',
      icon: Workflow,
      title: 'Automatizaciones',
      description:
        'Conectamos tus formularios, planillas, CRM, cobros y notificaciones para eliminar tareas repetitivas, demoras y errores de carga manual.',
      outcome: 'Ahorrá horas operativas cada semana conectando tus sistemas.',
      deliverables: ['Integración WhatsApp y Email', 'Sincronización CRM', 'Alertas en tiempo real', 'Reportes automáticos'],
      contactKey: 'automatizacion',
      messageHint: 'Necesito implementar Automatizaciones para conectar herramientas y eliminar tareas manuales.',
      spanClass: 'lg:col-span-6',
      featured: true,
    },
    {
      number: '03',
      tag: 'INGENIERÍA FULLSTACK',
      icon: Code2,
      title: 'Aplicaciones Web Fullstack',
      description:
        'Plataformas de ventas, portales privados, control de stock, logística y dashboards a medida con base de datos segura y pagos integrados.',
      outcome: 'Software propio listo para operar y escalar.',
      deliverables: ['Frontend + API + PostgreSQL', 'MercadoPago / Stripe', 'Roles y portal cliente'],
      contactKey: 'ventas',
      messageHint: 'Busco desarrollar una Aplicación Web Fullstack a medida para gestionar mi negocio u operación.',
      spanClass: 'lg:col-span-4',
    },
    {
      number: '04',
      tag: 'EXPERIENCIA DIGITAL',
      icon: Palette,
      title: 'Diseño Web UI/UX',
      description:
        'Sitios modernos, accesibles y veloces centrados en conversión y claridad visual para posicionar tu marca y generar consultas directas.',
      outcome: 'Interfaces intuitivas optimizadas para mobile y SEO.',
      deliverables: ['Arquitectura UX', 'Diseño responsive', 'Velocidad y SEO'],
      contactKey: 'web',
      messageHint: 'Quiero renovar o crear el Diseño Web UI/UX de mi sitio para convertir más visitas.',
      spanClass: 'lg:col-span-4',
    },
    {
      number: '05',
      tag: 'ESTRATEGIA & MENTORÍA',
      icon: Compass,
      title: 'Asesoría Tecnológica',
      description:
        'Evaluamos tus herramientas actuales, definimos la hoja de ruta técnica más rentable y capacitamos a tu equipo para adoptar IA con criterio.',
      outcome: 'Decisiones tecnológicas claras con foco en ROI.',
      deliverables: ['Diagnóstico integral', 'Selección de stack', 'Capacitación 1:1'],
      contactKey: 'consultoria',
      messageHint: 'Me gustaría coordinar una sesión de Asesoría Tecnológica para evaluar mi proyecto o equipo.',
      spanClass: 'lg:col-span-4 md:col-span-2',
    },
  ],
  en: [
    {
      number: '01',
      tag: 'CONVERSATIONAL AI',
      icon: Bot,
      title: 'WhatsApp & AI Bots',
      description:
        'Intelligent assistants wired into WhatsApp, web, or Instagram that reply in seconds, share quotes, and book qualified calls 24/7.',
      outcome: 'Instant replies without missing after-hours opportunities.',
      deliverables: ['24/7 support', 'Lead qualification', 'Auto scheduling', 'Custom business training'],
      contactKey: 'ia',
      messageHint: 'I want to deploy WhatsApp & AI Bots to handle customer inquiries and qualify sales automatically.',
      spanClass: 'lg:col-span-6',
      featured: true,
    },
    {
      number: '02',
      tag: 'WORKFLOW ORCHESTRATION',
      icon: Workflow,
      title: 'Automations',
      description:
        'We connect your forms, spreadsheets, CRM, payments, and alerts to remove repetitive manual steps and eliminate data-entry errors.',
      outcome: 'Save hours every week with synced tools.',
      deliverables: ['WhatsApp & Email sync', 'CRM workflows', 'Real-time alerts', 'Scheduled reporting'],
      contactKey: 'automatizacion',
      messageHint: 'I need Automations to connect our tools and eliminate repetitive manual busywork.',
      spanClass: 'lg:col-span-6',
      featured: true,
    },
    {
      number: '03',
      tag: 'FULLSTACK ENGINEERING',
      icon: Code2,
      title: 'Fullstack Web Applications',
      description:
        'Custom sales portals, inventory & logistics tools, and executive dashboards backed by secure APIs, databases, and online payments.',
      outcome: 'Production-ready custom software built to scale.',
      deliverables: ['Frontend + API + PostgreSQL', 'Stripe / MercadoPago', 'Roles & client portal'],
      contactKey: 'ventas',
      messageHint: 'I want to build a custom Fullstack Web Application for my business operations.',
      spanClass: 'lg:col-span-4',
    },
    {
      number: '04',
      tag: 'DIGITAL EXPERIENCE',
      icon: Palette,
      title: 'UI/UX Web Design',
      description:
        'High-speed, accessible websites engineered for visual clarity and conversion so visitors quickly understand your offer and get in touch.',
      outcome: 'Intuitive interfaces tuned for mobile & SEO.',
      deliverables: ['UX architecture', 'Responsive UI', 'Speed & SEO'],
      contactKey: 'web',
      messageHint: 'I want to design or refresh our UI/UX Web Design to turn more visitors into leads.',
      spanClass: 'lg:col-span-4',
    },
    {
      number: '05',
      tag: 'TECH STRATEGY',
      icon: Compass,
      title: 'Technology Consulting',
      description:
        'We audit your current tools, map the highest-ROI implementation roadmap, and train your team step by step to adopt AI effectively.',
      outcome: 'Clear architecture decisions focused on results.',
      deliverables: ['Tech audit', 'Stack roadmap', '1:1 team training'],
      contactKey: 'consultoria',
      messageHint: 'I would like to schedule Technology Consulting to define our tech & AI roadmap.',
      spanClass: 'lg:col-span-4 md:col-span-2',
    },
  ],
}

export default function Services() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()
  const goToContact = useGoToContact()
  const services = SERVICES_BY_LANG[lang]

  const handleSelectService = (service: ServiceItem) => {
    publicAnalytics.trackEvent('service_card_click', '/', {
      service: service.contactKey,
      label: service.title,
    })
    goToContact({
      service: service.contactKey,
      label: service.title,
      messageHint: service.messageHint,
    })
  }

  return (
    <section id="servicios" className="py-24 relative transition-colors">
      <div
        className={`absolute inset-0 transition-colors ${
          isDark
            ? 'bg-gradient-to-b from-gray-950 via-gray-900/40 to-gray-950'
            : 'bg-gradient-to-b from-slate-50 via-white to-slate-100'
        }`}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Encabezado con micro-tag monospace 12px uppercase */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
          <div className="max-w-2xl">
            <p
              className={`text-xs font-mono uppercase tracking-wider font-semibold mb-3 ${
                isDark ? 'text-primary-400' : 'text-primary-600'
              }`}
            >
              {isEn ? 'CORE SERVICES' : 'SERVICIOS PRINCIPALES'}
            </p>
            <h2
              className={`text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight [text-wrap:balance] ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              {isEn ? (
                <>
                  High-impact solutions to{' '}
                  <span className="text-primary-gradient">scale your business</span>
                </>
              ) : (
                <>
                  Soluciones enfocadas en{' '}
                  <span className="text-primary-gradient">resultados de alto impacto</span>
                </>
              )}
            </h2>
          </div>
          <p
            className={`text-base sm:text-lg max-w-md leading-relaxed ${
              isDark ? 'text-gray-400' : 'text-slate-600'
            }`}
          >
            {isEn
              ? 'Select any service to jump straight to the diagnosis form with your area pre-selected.'
              : 'Seleccioná cualquier servicio y pasá directo al diagnóstico con el área preseleccionada.'}
          </p>
        </div>

        {/* Bento Grid Oficial: 2 cards destacadas (6+6) + 3 cards base (4+4+4) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
          {services.map((service, idx) => {
            const Icon = service.icon

            return (
              <m.button
                key={service.contactKey}
                type="button"
                onClick={() => handleSelectService(service)}
                onMouseMove={handleSpotlightMove}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={
                  shouldReduceMotion
                    ? undefined
                    : {
                        scale: 1.015,
                        y: -2,
                        transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
                      }
                }
                whileTap={
                  shouldReduceMotion
                    ? undefined
                    : {
                        scale: 0.995,
                        transition: { duration: 0.12, ease: 'easeOut' },
                      }
                }
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.35,
                  delay: shouldReduceMotion ? 0 : idx * 0.04,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`${service.spanClass} service-card-glow group relative hover:z-10 focus-visible:z-10 overflow-hidden text-left rounded-2xl border p-6 sm:p-7 transition-[background-color,border-color,box-shadow] duration-300 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                  isDark
                    ? service.featured
                      ? 'bg-gray-900/80 border-gray-800 hover:border-primary-500/55 hover:bg-gray-900'
                      : 'bg-gray-900/55 border-gray-800 hover:border-primary-500/45 hover:bg-gray-900/80'
                    : service.featured
                      ? 'bg-white border-slate-200 hover:border-primary-500/60 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-primary-500/50 shadow-xs'
                }`}
              >
                <SpotlightOverlay isDark={isDark} />
                <div className="relative z-10 h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`service-card-icon w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-[transform,box-shadow] duration-300 ease-out group-hover:scale-105 ${
                            isDark ? 'bg-primary-500/15 text-primary-400' : 'bg-primary-500/10 text-primary-600'
                          }`}
                        >
                          <Icon className="w-6 h-6" />
                        </div>
                        <span
                          className={`text-xs font-mono uppercase tracking-wider font-semibold truncate ${
                            isDark ? 'text-primary-400/90' : 'text-primary-700'
                          }`}
                        >
                          {service.number} · {service.tag}
                        </span>
                      </div>

                      <ArrowUpRight
                        className={`w-5 h-5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                          isDark
                            ? 'text-gray-600 group-hover:text-primary-400'
                            : 'text-slate-400 group-hover:text-primary-600'
                        }`}
                      />
                    </div>

                    <h3
                      className={`text-xl font-bold mb-2.5 ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {service.title}
                    </h3>

                    <p
                      className={`text-sm leading-relaxed mb-4 ${
                        isDark ? 'text-gray-400' : 'text-slate-600'
                      }`}
                    >
                      {service.description}
                    </p>

                    {service.featured && (
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-5">
                        {service.deliverables.map((item) => (
                          <li
                            key={item}
                            className={`flex items-center gap-2 text-xs sm:text-sm ${
                              isDark ? 'text-slate-300' : 'text-slate-700'
                            }`}
                          >
                            <Check className="w-4 h-4 text-primary-500 shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div
                    className={`pt-4 border-t flex items-center justify-between gap-3 ${
                      isDark ? 'border-gray-800/80' : 'border-slate-100'
                    }`}
                  >
                    {!service.featured ? (
                      <span
                        className={`text-xs truncate ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {service.deliverables.join(' · ')}
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-medium ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {service.outcome}
                      </span>
                    )}

                    <span
                      className={`text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                        isDark
                          ? 'text-primary-400 group-hover:text-white'
                          : 'text-primary-600 group-hover:text-primary-700'
                      }`}
                    >
                      {isEn ? 'Inquire →' : 'Consultar →'}
                    </span>
                  </div>
                </div>
              </m.button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
