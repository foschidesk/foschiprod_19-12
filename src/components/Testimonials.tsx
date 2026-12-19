import { useEffect, useRef, useState } from 'react'
import { Star, TrendingUp, Clock, DollarSign, ArrowRight } from 'lucide-react'
import { m, useInView, useReducedMotion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { handleSpotlightMove, SpotlightOverlay } from './SpotlightCard'
import { type SelectContactServiceDetail } from '../utils/appEvents'
import { prefetchContactPage, useGoToContact } from '../hooks/useGoToContact'
import { publicAnalytics } from '../services/publicAnalytics'

interface CaseStudyItem {
  name: string
  business: string
  sector: string
  challenge: string
  solution: string
  text: string
  metric: string
  metricLabel: string
  timeframe: string
  contactKey: SelectContactServiceDetail['service']
  serviceLabel: string
}

const TESTIMONIALS_BY_LANG: Record<Language, CaseStudyItem[]> = {
  es: [
    {
      name: 'María González',
      business: 'Fundadora, Tienda Moda Sur',
      sector: 'Retail & E-commerce',
      challenge: 'Consultas de Instagram sin responder fuera de horario.',
      solution: 'Tienda con cobro online + agente IA conectado a catálogo.',
      text: 'Ahora tengo tienda online con cobros automáticos y un agente que responde a mis clientes 24/7. Mis ventas crecieron un 300% en 4 meses.',
      metric: '+300%',
      metricLabel: 'Ventas online',
      timeframe: 'En 4 meses',
      contactKey: 'ventas',
      serviceLabel: 'Tienda Online + Agente IA',
    },
    {
      name: 'Carlos Rodríguez',
      business: 'Director, Distribuidora Norte',
      sector: 'Distribución & Logística',
      challenge: 'Carga manual de pedidos y reclamos diarios por estado de envío.',
      solution: 'Panel de ruteo, stock sincronizado y avisos por WhatsApp.',
      text: 'Automatizamos toda la carga de pedidos y el aviso de entregas. Lo que antes nos tomaba 4 horas diarias hoy se resuelve en 30 minutos sin errores de planilla.',
      metric: '4h → 30min',
      metricLabel: 'Tiempo diario',
      timeframe: 'En 3 semanas',
      contactKey: 'logistica',
      serviceLabel: 'Logística & Automatización',
    },
    {
      name: 'Laura Méndez',
      business: 'Directora, Estudio Méndez',
      sector: 'Servicios Profesionales',
      challenge: 'Agenda dispersa y presupuestos demorados por correo.',
      solution: 'Web optimizada, agenda integrada y envío automático de propuestas.',
      text: 'Me explicó cada herramienta sin tecnicismos. Hoy contamos con web profesional, calendario sincronizado y presupuestos automáticos que llegan al instante al cliente.',
      metric: '100%',
      metricLabel: 'Seguimiento digital',
      timeframe: 'En 2 semanas',
      contactKey: 'web',
      serviceLabel: 'Web + Agenda Automática',
    },
  ],
  en: [
    {
      name: 'María González',
      business: 'Founder, Tienda Moda Sur',
      sector: 'Retail & E-commerce',
      challenge: 'Unanswered Instagram DMs piling up after business hours.',
      solution: 'Online storefront + AI agent synced with live product catalog.',
      text: 'Now I have an online store with automated payments and an AI agent answering customers 24/7. Our online sales grew 300% in just 4 months.',
      metric: '+300%',
      metricLabel: 'Online sales',
      timeframe: 'In 4 months',
      contactKey: 'ventas',
      serviceLabel: 'Online Store + AI Agent',
    },
    {
      name: 'Carlos Rodríguez',
      business: 'Director, Distribuidora Norte',
      sector: 'Distribution & Logistics',
      challenge: 'Manual order entry and daily customer calls asking for order status.',
      solution: 'Dispatch routing board, synced stock, and WhatsApp status alerts.',
      text: 'We automated the entire order intake and delivery updates. What used to take 4 hours every day now finishes in 30 minutes with zero spreadsheet errors.',
      metric: '4h → 30m',
      metricLabel: 'Daily time',
      timeframe: 'In 3 weeks',
      contactKey: 'logistica',
      serviceLabel: 'Logistics & Automation',
    },
    {
      name: 'Laura Méndez',
      business: 'Managing Partner, Estudio Méndez',
      sector: 'Professional Services',
      challenge: 'Scattered calendar and slow back-and-forth email quotes.',
      solution: 'Fast website, synced booking calendar, and automated proposals.',
      text: 'Everything was explained clearly without technical jargon. Today we run a sharp website, synced booking calendar, and instant quotes sent directly to clients.',
      metric: '100%',
      metricLabel: 'Digital tracking',
      timeframe: 'In 2 weeks',
      contactKey: 'web',
      serviceLabel: 'Website + Auto Booking',
    },
  ],
}

interface ResultStat {
  icon: typeof TrendingUp
  targetValue: number | null
  displayStatic?: string
  suffix: string
  label: string
}

const RESULTS_BY_LANG: Record<Language, ResultStat[]> = {
  es: [
    { icon: TrendingUp, targetValue: 300, suffix: '%', label: 'Aumento promedio en ventas online' },
    { icon: Clock, targetValue: 70, suffix: '%', label: 'Reducción en tareas repetitivas' },
    { icon: DollarSign, targetValue: 50, suffix: '%', label: 'Ahorro en costos operativos' },
    { icon: Star, targetValue: null, displayStatic: '24/7', suffix: '', label: 'Atención automatizada continua' },
  ],
  en: [
    { icon: TrendingUp, targetValue: 300, suffix: '%', label: 'Average online sales lift' },
    { icon: Clock, targetValue: 70, suffix: '%', label: 'Reduction in repetitive tasks' },
    { icon: DollarSign, targetValue: 50, suffix: '%', label: 'Operational cost savings' },
    { icon: Star, targetValue: null, displayStatic: '24/7', suffix: '', label: 'Always-on automated support' },
  ],
}

function AnimatedCounter({
  target,
  suffix,
  staticText,
  active,
  reduced,
}: {
  target: number | null
  suffix: string
  staticText?: string
  active: boolean
  reduced: boolean
}) {
  const [count, setCount] = useState(target ?? 0)

  useEffect(() => {
    if (target === null) return
    if (reduced || !active) {
      setCount(reduced ? target : 0)
      return
    }

    let rafId = 0
    const duration = 900
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start
      const progress = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.round(target * eased))
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [target, active, reduced])

  if (target === null) return <>{staticText}</>
  return (
    <>
      {count}
      {suffix}
    </>
  )
}

export default function Testimonials() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const isDark = theme === 'dark'
  const shouldReduceMotion = Boolean(useReducedMotion())
  const goToContact = useGoToContact()
  const statsRef = useRef<HTMLDivElement>(null)
  const statsInView = useInView(statsRef, { once: true, amount: 0.3 })

  const results = RESULTS_BY_LANG[lang]
  const testimonials = TESTIMONIALS_BY_LANG[lang]

  return (
    <section className="py-24 relative transition-colors">
      <div
        className={`absolute inset-0 transition-colors ${
          isDark
            ? 'bg-gradient-to-b from-gray-950 via-gray-900/50 to-gray-950'
            : 'bg-gradient-to-b from-slate-100 via-white to-slate-50'
        }`}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-14">
          <p className={`text-xs font-mono uppercase tracking-wider font-semibold mb-3 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
            {isEn ? 'CASE STUDIES & IMPACT' : 'CASOS DE ÉXITO & IMPACTO'}
          </p>
          <h2
            className={`text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-4 [text-wrap:balance] ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {isEn ? (
              <>
                Stories of <span className="text-primary-gradient">measurable transformation</span>
              </>
            ) : (
              <>
                Historias de <span className="text-primary-gradient">transformación real</span>
              </>
            )}
          </h2>
          <p className={`text-lg max-w-2xl mx-auto ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            {isEn
              ? 'Real businesses that streamlined workflows, automated inquiries, and now sell consistently.'
              : 'Negocios reales que ordenaron sus procesos, automatizaron consultas y hoy venden mejor.'}
          </p>
        </div>

        {/* Results Stats with Animated Counters */}
        <div ref={statsRef} className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-14">
          {results.map((result, idx) => (
            <m.div
              key={idx}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: shouldReduceMotion ? 0 : idx * 0.05 }}
              onMouseMove={handleSpotlightMove}
              className={`group relative overflow-hidden p-6 rounded-2xl text-center transition-colors border ${
                isDark
                  ? 'bg-gray-900/55 border-gray-800 hover:border-primary-500/40'
                  : 'bg-white border-slate-200 shadow-xs hover:border-primary-500/50'
              }`}
            >
              <SpotlightOverlay isDark={isDark} />
              <div className="relative z-10">
                <result.icon className="w-7 h-7 text-primary-500 mx-auto mb-3" />
                <p className="text-3xl font-extrabold font-mono tabular-nums text-primary-gradient">
                  <AnimatedCounter
                    target={result.targetValue}
                    suffix={result.suffix}
                    staticText={result.displayStatic}
                    active={statsInView}
                    reduced={shouldReduceMotion}
                  />
                </p>
                <p className={`text-sm mt-1.5 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  {result.label}
                </p>
              </div>
            </m.div>
          ))}
        </div>

        {/* Mini Casos de Estudio */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((item, idx) => (
            <m.figure
              key={item.name}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.35, delay: shouldReduceMotion ? 0 : idx * 0.06 }}
              onMouseMove={handleSpotlightMove}
              className={`group relative overflow-hidden p-6 rounded-2xl transition-colors border flex flex-col justify-between ${
                isDark
                  ? 'bg-gray-900/55 border-gray-800 hover:border-primary-500/40'
                  : 'bg-white border-slate-200 hover:border-primary-500/50 shadow-xs hover:shadow-md'
              }`}
            >
              <SpotlightOverlay isDark={isDark} />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className={`text-xs font-semibold ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
                    {item.sector}
                  </span>
                  <div className="flex gap-0.5" aria-label={isEn ? '5-star rating' : 'Valoración de 5 estrellas'}>
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    ))}
                  </div>
                </div>

                {/* Bloque Situación -> Solución */}
                <div
                  className={`p-3.5 rounded-xl border mb-4 space-y-1.5 text-xs ${
                    isDark ? 'bg-gray-950/60 border-gray-800/90' : 'bg-slate-50 border-slate-200/80'
                  }`}
                >
                  <p className={isDark ? 'text-gray-400' : 'text-slate-600'}>
                    <strong className={isDark ? 'text-gray-200' : 'text-slate-800'}>
                      {isEn ? 'Before:' : 'Antes:'}
                    </strong>{' '}
                    {item.challenge}
                  </p>
                  <p className={isDark ? 'text-gray-400' : 'text-slate-600'}>
                    <strong className={isDark ? 'text-primary-400' : 'text-primary-600'}>
                      {isEn ? 'Solution:' : 'Solución:'}
                    </strong>{' '}
                    {item.solution}
                  </p>
                </div>

                <blockquote className={`leading-relaxed mb-6 text-sm ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                  "{item.text}"
                </blockquote>
              </div>

              <div className="relative z-10 space-y-4">
                <figcaption
                  className={`flex items-center justify-between pt-4 border-t ${
                    isDark ? 'border-gray-800' : 'border-slate-200'
                  }`}
                >
                  <div>
                    <p className={`font-semibold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {item.name}
                    </p>
                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                      {item.business}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold text-primary-500 font-mono tabular-nums">
                      {item.metric}
                    </p>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                      {item.metricLabel} · {item.timeframe}
                    </p>
                  </div>
                </figcaption>

                <button
                  type="button"
                  onMouseEnter={prefetchContactPage}
                  onFocus={prefetchContactPage}
                  onClick={() => {
                    publicAnalytics.trackEvent('case_study_cta', '/', {
                      service: item.contactKey,
                      label: item.serviceLabel,
                    })
                    goToContact({
                      service: item.contactKey,
                      label: item.serviceLabel,
                      messageHint: isEn
                        ? `I saw the ${item.business} (${item.sector}) case study and want to achieve a similar outcome.`
                        : `Vi el caso de ${item.business} (${item.sector}) y quiero implementar una solución similar.`,
                    })
                  }}
                  className={`w-full py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                    isDark
                      ? 'border-gray-800 bg-gray-950/60 text-primary-400 hover:border-primary-500/45 hover:text-white'
                      : 'border-slate-200 bg-slate-50 text-primary-600 hover:border-primary-500 hover:bg-primary-500/5'
                  }`}
                >
                  <span>{isEn ? 'I want a similar result' : 'Quiero un resultado similar'}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            </m.figure>
          ))}
        </div>
      </div>
    </section>
  )
}
