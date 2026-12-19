import { CheckCircle, Target, Users, Lightbulb } from 'lucide-react'
import { m, useReducedMotion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'

export default function About() {
  const { theme } = useTheme()
  const { isEn } = useLanguage()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()

  const checklist = isEn
    ? [
        'Clear audit of workflows and operational bottlenecks',
        'Practical rollout of web, CRM, and AI agents',
        'Step-by-step training with zero unnecessary jargon',
        'Scalable solutions with measurable hours & revenue impact',
      ]
    : [
        'Diagnóstico claro de procesos y cuellos de botella',
        'Implementación práctica de web, CRM y agentes IA',
        'Capacitación paso a paso sin lenguaje técnico innecesario',
        'Soluciones escalables con impacto medible en horas y ventas',
      ]

  const pillars = isEn
    ? [
        {
          icon: Target,
          color: 'text-primary-500',
          title: 'Practical Approach',
          description: 'We prioritize whatever unlocks sales and saves team hours from week one.',
        },
        {
          icon: Users,
          color: 'text-primary-500',
          title: 'Zero Jargon',
          description: 'Clear explanations built for founders and SMBs without an in-house IT team.',
        },
        {
          icon: Lightbulb,
          color: 'text-primary-500',
          title: 'Up-to-Date Stack',
          description: 'We pick the most reliable, cost-effective AI models and automation platforms.',
        },
        {
          icon: CheckCircle,
          color: 'text-emerald-500',
          title: 'Measurable Impact',
          description: 'Every delivery goes live tested, documented, and backed by real tracking metrics.',
        },
      ]
    : [
        {
          icon: Target,
          color: 'text-primary-500',
          title: 'Enfoque Práctico',
          description: 'Priorizamos lo que destraba ventas y tiempo operativo desde la primera semana.',
        },
        {
          icon: Users,
          color: 'text-primary-500',
          title: 'Sin Tecnicismos',
          description: 'Explicaciones claras para emprendedores y pymes sin equipo de sistemas propio.',
        },
        {
          icon: Lightbulb,
          color: 'text-primary-500',
          title: 'Criterio Actualizado',
          description: 'Seleccionamos los modelos de IA y automatizaciones más estables y rentables.',
        },
        {
          icon: CheckCircle,
          color: 'text-emerald-500',
          title: 'Impacto Medible',
          description: 'Cada entrega queda operativa, probada y con métricas de seguimiento reales.',
        },
      ]

  return (
    <section id="sobre-mi" className="py-24 relative transition-colors">
      <div
        className={`absolute inset-0 transition-colors ${
          isDark
            ? 'bg-gradient-to-b from-gray-950 via-gray-900/30 to-gray-950'
            : 'bg-gradient-to-b from-slate-100 via-white to-slate-50'
        }`}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 lg:gap-16 items-center">
          {/* Columna izquierda: Visual editorial + compromisos clave */}
          <m.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="relative"
          >
            <div className="relative w-full max-w-lg mx-auto">
              <div className="absolute -inset-2 bg-primary-gradient opacity-15 rounded-3xl blur-2xl pointer-events-none" />

              <div
                className={`relative border rounded-3xl overflow-hidden transition-colors ${
                  isDark
                    ? 'bg-gray-900/90 border-gray-800 backdrop-blur-sm'
                    : 'bg-white border-slate-200 shadow-xl shadow-slate-200/50'
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  <img
                    src="/about-workspace.jpg"
                    alt={
                      isEn
                        ? 'FoschiDesk_ digital architecture and data analytics studio'
                        : 'Estudio de arquitectura digital y análisis de datos de FoschiDesk_'
                    }
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t ${
                      isDark ? 'from-gray-900 via-gray-900/60 to-transparent' : 'from-slate-950/65 to-transparent'
                    }`}
                  />
                  <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-white font-bold text-base leading-tight">
                        {isEn ? 'FoschiDesk_ Studio' : 'Estudio FoschiDesk_'}
                      </p>
                      <p className="text-slate-200 text-xs mt-0.5">
                        {isEn
                          ? 'Web Architecture, Automation & Applied AI'
                          : 'Arquitectura Web, Automatización & IA Aplicada'}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold tabular-nums text-primary-400 bg-gray-950/80 border border-white/10 px-2.5 py-1 rounded-lg">
                      {isEn ? '1:1 Direct' : '1:1 Directo'}
                    </span>
                  </div>
                </div>

                <div className="p-6 sm:p-7 space-y-5">
                  <div className="space-y-2.5">
                    {checklist.map((item) => (
                      <div key={item} className="flex items-center gap-3">
                        <CheckCircle className="w-4 h-4 text-primary-500 shrink-0" />
                        <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div
                    className={`grid grid-cols-3 gap-4 pt-4 border-t ${
                      isDark ? 'border-gray-800' : 'border-slate-200'
                    }`}
                  >
                    <div className="text-center">
                      <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-primary-500">100%</p>
                      <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                        {isEn ? 'Tailor-made' : 'A medida'}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-primary-500">24/7</p>
                      <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                        {isEn ? 'Active agents' : 'Agentes activos'}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-primary-500">
                        {isEn ? '1–4 wks' : '1–4 sem'}
                      </p>
                      <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                        {isEn ? 'In production' : 'En producción'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </m.div>

          {/* Columna derecha */}
          <m.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className={`text-xs font-mono uppercase tracking-wider font-semibold mb-3 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
              {isEn ? 'ABOUT FOSCHIDESK_' : 'SOBRE FOSCHIDESK_'}
            </p>
            <h2
              className={`text-3xl sm:text-4xl font-bold tracking-tight mb-5 [text-wrap:balance] ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              {isEn ? (
                <>
                  Your bridge between <span className="text-primary-gradient">today and the tech</span> you
                  need
                </>
              ) : (
                <>
                  Tu puente entre el <span className="text-primary-gradient">hoy y la tecnología</span> que
                  necesitás
                </>
              )}
            </h2>
            <p className={`text-base sm:text-lg leading-relaxed mb-8 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              {isEn
                ? 'As a systems analyst and builder, my goal is simple: make digital tools work for your business, not the other way around. We guide you from idea to launch with practical, easy-to-run systems.'
                : 'Como analista de tecnología, mi objetivo es simple: que las herramientas digitales trabajen para tu negocio y no al revés. Te guiamos desde la idea hasta la puesta en marcha con soluciones prácticas y fáciles de usar.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {pillars.map((pillar) => {
                const PillarIcon = pillar.icon
                return (
                  <div
                    key={pillar.title}
                    className={`p-5 rounded-2xl border transition-colors ${
                      isDark ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-slate-200 shadow-xs'
                    }`}
                  >
                    <PillarIcon className={`w-6 h-6 ${pillar.color} mb-3`} />
                    <h4 className={`font-semibold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {pillar.title}
                    </h4>
                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                      {pillar.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </m.div>
        </div>
      </div>
    </section>
  )
}
