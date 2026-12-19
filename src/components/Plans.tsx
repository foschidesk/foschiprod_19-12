import { useState } from 'react'
import { Check, Sparkles, Zap, Crown, ArrowRight } from 'lucide-react'
import { m, useReducedMotion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { type SelectContactServiceDetail } from '../utils/appEvents'
import { prefetchContactPage, useGoToContact } from '../hooks/useGoToContact'
import { handleSpotlightMove, SpotlightOverlay } from './SpotlightCard'
import { publicAnalytics } from '../services/publicAnalytics'

type BillingMode = 'project' | 'monthly'

interface PlanConfig {
  name: string
  subtitle: string
  icon: typeof Sparkles
  projectPrice: string
  monthlyPrice: string
  description: string
  contactKey: SelectContactServiceDetail['service']
  features: string[]
  popular: boolean
}

const PLANS_BY_LANG: Record<Language, PlanConfig[]> = {
  es: [
    {
      name: 'Starter',
      subtitle: 'Presencia digital profesional',
      icon: Sparkles,
      projectPrice: 'Desde USD 290',
      monthlyPrice: 'USD 120 / mes',
      description:
        'Ideal para emprendedores y profesionales que necesitan presencia web clara y captación de consultas.',
      contactKey: 'web',
      features: [
        'Diagnóstico tecnológico inicial',
        'Landing o web profesional optimizada',
        'Formulario conectado a base de datos y WhatsApp',
        'Capacitación práctica (2 sesiones)',
        'Soporte técnico por 30 días',
      ],
      popular: false,
    },
    {
      name: 'Business',
      subtitle: 'El más elegido por pymes',
      icon: Zap,
      projectPrice: 'Desde USD 690',
      monthlyPrice: 'USD 260 / mes',
      description:
        'Para negocios que buscan vender online y automatizar consultas con IA en WhatsApp y CRM.',
      contactKey: 'ia',
      features: [
        'Todo lo incluido en Starter',
        'Tienda online o aplicación de ventas',
        'Agente IA entrenado para consultas 24/7',
        'Automatización de hasta 3 procesos clave',
        'Integración con WhatsApp y seguimiento de leads',
        'Capacitación completa (5 sesiones) + soporte 90 días',
      ],
      popular: true,
    },
    {
      name: 'Premium',
      subtitle: 'Transformación integral',
      icon: Crown,
      projectPrice: 'A medida',
      monthlyPrice: 'A medida',
      description:
        'Arquitectura completa para empresas con logística, múltiples canales y métricas en tiempo real.',
      contactKey: 'automatizacion',
      features: [
        'Todo lo incluido en Business',
        'Agentes IA multi-canal y derivación inteligente',
        'Sistema de logística, inventario o portal cliente',
        'Automatizaciones ilimitadas entre tus sistemas',
        'Dashboard ejecutivo de métricas en vivo',
        'Capacitación a todo tu equipo + soporte 6 meses',
      ],
      popular: false,
    },
  ],
  en: [
    {
      name: 'Starter',
      subtitle: 'Professional digital presence',
      icon: Sparkles,
      projectPrice: 'From USD 290',
      monthlyPrice: 'USD 120 / mo',
      description:
        'Ideal for founders and solo professionals who need a crisp web presence and automated lead capture.',
      contactKey: 'web',
      features: [
        'Initial tech & workflow audit',
        'High-speed landing page or company site',
        'Lead form synced with database & WhatsApp',
        'Hands-on training (2 sessions)',
        '30-day technical support',
      ],
      popular: false,
    },
    {
      name: 'Business',
      subtitle: 'Most popular for SMBs',
      icon: Zap,
      projectPrice: 'From USD 690',
      monthlyPrice: 'USD 260 / mo',
      description:
        'Built for growing businesses ready to sell online and automate WhatsApp & CRM inquiries with AI.',
      contactKey: 'ia',
      features: [
        'Everything in Starter',
        'Online storefront or custom sales portal',
        'AI agent trained for 24/7 customer inquiries',
        'Up to 3 core workflow automations',
        'WhatsApp sync & automated lead tracking',
        'Full team training (5 sessions) + 90-day support',
      ],
      popular: true,
    },
    {
      name: 'Premium',
      subtitle: 'End-to-end transformation',
      icon: Crown,
      projectPrice: 'Custom',
      monthlyPrice: 'Custom',
      description:
        'Full-stack architecture for teams managing logistics, multi-channel support, and real-time KPIs.',
      contactKey: 'automatizacion',
      features: [
        'Everything in Business',
        'Multi-channel AI agents & smart routing',
        'Custom logistics, inventory, or client portal',
        'Unlimited integrations across your systems',
        'Executive real-time analytics dashboard',
        'Full team onboarding + 6-month dedicated support',
      ],
      popular: false,
    },
  ],
}

export default function Plans() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()
  const goToContact = useGoToContact()
  const [billingMode, setBillingMode] = useState<BillingMode>('project')
  const plans = PLANS_BY_LANG[lang]

  return (
    <section id="planes" className="py-24 relative transition-colors">
      <div
        className={`absolute inset-0 transition-colors ${
          isDark
            ? 'bg-gradient-to-b from-gray-950 via-gray-900/30 to-gray-950'
            : 'bg-gradient-to-b from-slate-50 via-white to-slate-100'
        }`}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <p className={`text-xs font-mono uppercase tracking-wider font-semibold mb-3 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
            {isEn ? 'PLANS' : 'PLANES'}
          </p>
          <h2
            className={`text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-4 [text-wrap:balance] ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {isEn ? (
              <>
                Choose the starting point <span className="text-primary-gradient">that fits you</span>
              </>
            ) : (
              <>
                Elegí el punto de partida <span className="text-primary-gradient">ideal para vos</span>
              </>
            )}
          </h2>
          <p className={`text-lg max-w-2xl mx-auto mb-8 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            {isEn
              ? 'Indicative pricing by engagement model. We tailor every scope to your current business stage.'
              : 'Valores orientativos según modalidad. Adaptamos cada alcance a la etapa real de tu negocio.'}
          </p>

          {/* Toggle de modalidad interactivo */}
          <div
            className={`inline-flex items-center gap-1 p-1 rounded-xl border ${
              isDark ? 'bg-gray-900 border-gray-800' : 'bg-slate-100 border-slate-200'
            }`}
            role="tablist"
            aria-label={isEn ? 'Engagement model' : 'Modalidad de contratación'}
          >
            <button
              type="button"
              role="tab"
              aria-selected={billingMode === 'project'}
              onClick={() => {
                setBillingMode('project')
                publicAnalytics.trackEvent('plan_billing_toggle', '/', { billingMode: 'project' })
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                billingMode === 'project'
                  ? 'bg-primary-gradient text-white shadow-xs'
                  : isDark
                    ? 'text-gray-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isEn ? 'Turnkey project' : 'Proyecto llave en mano'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billingMode === 'monthly'}
              onClick={() => {
                setBillingMode('monthly')
                publicAnalytics.trackEvent('plan_billing_toggle', '/', { billingMode: 'monthly' })
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                billingMode === 'monthly'
                  ? 'bg-primary-gradient text-white shadow-xs'
                  : isDark
                    ? 'text-gray-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isEn ? 'Monthly growth retainer' : 'Abono evolutivo mensual'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-stretch">
          {plans.map((plan, idx) => {
            const Icon = plan.icon
            const displayedPrice = billingMode === 'project' ? plan.projectPrice : plan.monthlyPrice

            return (
              <m.div
                key={plan.name}
                onMouseMove={handleSpotlightMove}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.35, delay: shouldReduceMotion ? 0 : idx * 0.06 }}
                className={`group relative overflow-hidden p-7 sm:p-8 rounded-2xl transition-all border flex flex-col justify-between ${
                  isDark
                    ? plan.popular
                      ? 'bg-gray-900/80 border-primary-500/60 shadow-xl shadow-primary-500/10'
                      : 'bg-gray-900/50 border-gray-800 hover:border-primary-500/40'
                    : plan.popular
                      ? 'bg-white border-primary-500 shadow-xl shadow-slate-200/70'
                      : 'bg-white border-slate-200 hover:border-primary-500/40 shadow-xs'
                }`}
              >
                <SpotlightOverlay isDark={isDark} />
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                        plan.popular
                          ? 'bg-primary-gradient text-white shadow-primary'
                          : isDark
                            ? 'bg-primary-500/15 text-primary-400'
                            : 'bg-primary-500/10 text-primary-600'
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>

                    {plan.popular && (
                      <span
                        className={`text-xs font-semibold ${
                          isDark ? 'text-primary-400' : 'text-primary-600'
                        }`}
                      >
                        {isEn ? 'Most popular' : 'Más elegido'}
                      </span>
                    )}
                  </div>

                  <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {plan.name}
                  </h3>
                  <p className={`text-xs mt-1 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                    {plan.subtitle}
                  </p>

                  <div className="my-6">
                    <span
                      className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {displayedPrice}
                    </span>
                    <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                      {billingMode === 'project'
                        ? isEn
                          ? 'Milestone-based payment (50% kickoff / 50% delivery)'
                          : 'Pago único por etapas (50% inicio / 50% entrega)'
                        : isEn
                          ? 'Ongoing maintenance, support & continuous upgrades'
                          : 'Mantenimiento, soporte y mejoras continuas'}
                    </p>
                  </div>

                  <p className={`text-sm mb-6 leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                    {plan.description}
                  </p>

                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-primary-500 shrink-0 mt-0.5" />
                        <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="relative z-10">
                  <button
                    type="button"
                    onMouseEnter={prefetchContactPage}
                    onFocus={prefetchContactPage}
                    onClick={() => {
                      publicAnalytics.trackEvent('plan_select', '/', {
                        plan: plan.name,
                        billingMode,
                        service: plan.contactKey,
                        label: `Plan ${plan.name} (${billingMode === 'project' ? (isEn ? 'Project' : 'Proyecto') : isEn ? 'Monthly' : 'Mensual'})`,
                      })
                      goToContact({
                        service: plan.contactKey,
                        label: `Plan ${plan.name} (${billingMode === 'project' ? (isEn ? 'Project' : 'Proyecto') : isEn ? 'Monthly' : 'Mensual'})`,
                        messageHint: isEn
                          ? `I am interested in the ${plan.name} plan (${
                              billingMode === 'project' ? 'turnkey project' : 'monthly growth retainer'
                            }).`
                          : `Me interesa el plan ${plan.name} en modalidad ${
                              billingMode === 'project' ? 'proyecto llave en mano' : 'abono evolutivo mensual'
                            }.`,
                      })
                    }}
                    className={`w-full py-3.5 px-4 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      plan.popular
                        ? 'bg-primary-gradient hover:brightness-110 text-white shadow-primary'
                        : isDark
                          ? 'border border-gray-700 text-gray-200 hover:border-primary-500/60 hover:text-white'
                          : 'border border-slate-300 text-slate-800 hover:border-primary-500 hover:text-primary-700 bg-slate-50 hover:bg-white'
                    }`}
                  >
                    <span>{isEn ? `Request ${plan.name} plan` : `Solicitar plan ${plan.name}`}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </m.div>
            )
          })}
        </div>

        <p className={`text-center text-sm mt-8 ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
          {isEn
            ? 'Free 30-minute kickoff call · Walk away with a clear action plan even if you launch later.'
            : 'Primera reunión de 30 minutos sin costo · Te llevás un plan claro incluso si decidís avanzar más adelante.'}
        </p>
      </div>
    </section>
  )
}
