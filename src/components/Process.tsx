import { Search, Lightbulb, Code, Rocket } from 'lucide-react'
import { m, useReducedMotion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { handleSpotlightMove, SpotlightOverlay } from './SpotlightCard'

const STEPS_BY_LANG: Record<Language, Array<{ icon: typeof Search; step: string; title: string; description: string }>> = {
  es: [
    {
      icon: Search,
      step: '01',
      title: 'Diagnóstico',
      description:
        'Revisamos cómo vendés y trabajás hoy para detectar dónde se pierden consultas o horas operativas.',
    },
    {
      icon: Lightbulb,
      step: '02',
      title: 'Estrategia',
      description:
        'Definimos un plan concreto con alcance, herramientas, plazos y presupuesto antes de escribir código.',
    },
    {
      icon: Code,
      step: '03',
      title: 'Implementación',
      description:
        'Construimos tu web, flujos automáticos o agentes IA conectados a tu operación real con pruebas en vivo.',
    },
    {
      icon: Rocket,
      step: '04',
      title: 'Crecimiento',
      description:
        'Capacitamos a tu equipo, medimos resultados y acompañamos la evolución con soporte cercano.',
    },
  ],
  en: [
    {
      icon: Search,
      step: '01',
      title: 'Discovery',
      description:
        'We review how you sell and operate today to spot where leads or team hours are leaking.',
    },
    {
      icon: Lightbulb,
      step: '02',
      title: 'Strategy',
      description:
        'We map a concrete plan with scope, stack, timelines, and budget before writing a single line of code.',
    },
    {
      icon: Code,
      step: '03',
      title: 'Implementation',
      description:
        'We build your website, automated workflows, or AI agents integrated with your real operation.',
    },
    {
      icon: Rocket,
      step: '04',
      title: 'Growth',
      description:
        'We train your team, measure real impact, and support continuous improvements as you scale.',
    },
  ],
}

export default function Process() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()
  const steps = STEPS_BY_LANG[lang]

  return (
    <section id="proceso" className="py-24 relative transition-colors">
      <div
        className={`absolute inset-0 transition-colors ${
          isDark
            ? 'bg-gradient-to-b from-gray-950 via-gray-900/50 to-gray-950'
            : 'bg-gradient-to-b from-slate-50 via-white to-slate-100'
        }`}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <p className={`text-xs font-mono uppercase tracking-wider font-semibold mb-3 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
            {isEn ? 'HOW WE WORK' : 'PROCESO DE TRABAJO'}
          </p>
          <h2
            className={`text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-4 [text-wrap:balance] ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {isEn ? (
              <>
                How do we <span className="text-primary-gradient">build together?</span>
              </>
            ) : (
              <>
                ¿Cómo <span className="text-primary-gradient">trabajamos</span> juntos?
              </>
            )}
          </h2>
          <p className={`text-lg max-w-2xl mx-auto ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            {isEn
              ? 'Four transparent stages to go from idea to a live production system in weeks.'
              : 'Cuatro etapas transparentes para pasar de la idea a una solución funcionando en semanas.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, index) => (
            <m.div
              key={step.step}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: shouldReduceMotion ? 0 : index * 0.06 }}
              className="relative group"
            >
              {index < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`hidden lg:block absolute top-12 left-full w-6 h-px z-0 ${
                    isDark ? 'bg-gray-800' : 'bg-slate-200'
                  }`}
                />
              )}

              <div
                onMouseMove={handleSpotlightMove}
                className={`relative z-10 overflow-hidden p-6 rounded-2xl transition-colors h-full border ${
                  isDark
                    ? 'bg-gray-900/55 border-gray-800 hover:border-primary-500/40'
                    : 'bg-white border-slate-200 hover:border-primary-500/50 shadow-xs hover:shadow-md'
                }`}
              >
                <SpotlightOverlay isDark={isDark} />
                <div className="relative z-10 flex items-center justify-between mb-5">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
                      isDark ? 'bg-primary-500/15 text-primary-400' : 'bg-primary-500/10 text-primary-600'
                    }`}
                  >
                    <step.icon className="w-6 h-6" />
                  </div>
                  <span
                    className={`text-sm font-mono font-bold tabular-nums ${
                      isDark ? 'text-primary-400/70' : 'text-primary-600/70'
                    }`}
                  >
                    {step.step}.
                  </span>
                </div>

                <h3 className={`relative z-10 text-lg font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {step.title}
                </h3>
                <p className={`relative z-10 leading-relaxed text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  {step.description}
                </p>
              </div>
            </m.div>
          ))}
        </div>
      </div>
    </section>
  )
}
