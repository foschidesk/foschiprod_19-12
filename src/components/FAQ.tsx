import { useState } from 'react'
import { ChevronDown, HelpCircle, ArrowRight } from 'lucide-react'
import { m, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { prefetchContactPage, useGoToContact } from '../hooks/useGoToContact'
import { publicAnalytics } from '../services/publicAnalytics'

const FAQS_BY_LANG: Record<Language, Array<{ question: string; answer: string }>> = {
  es: [
    {
      question: '¿No sé nada de tecnología, puedo trabajar con vos?',
      answer:
        '¡Por supuesto! Mi trabajo es traducir la tecnología a un lenguaje simple. No necesitás conocimientos previos: te explico todo paso a paso y capacitamos a tu equipo para manejar tus herramientas con total confianza.',
    },
    {
      question: '¿Cuánto tiempo tarda un proyecto?',
      answer:
        'Depende del alcance. Una página web profesional suele estar lista en 1–2 semanas. Un catálogo de ventas o automatización de procesos toma entre 2–4 semanas, y agentes IA multi-canal entre 3–6 semanas. Siempre definimos fechas claras antes de empezar.',
    },
    {
      question: '¿Qué es un "agente IA" y para qué me sirve?',
      answer:
        'Es un asistente virtual entrenado con la información de tu negocio que atiende consultas 24/7 por WhatsApp o web, cotiza servicios, responde dudas frecuentes y agenda reuniones directamente en tu calendario.',
    },
    {
      question: '¿Trabajás con negocios pequeños o emprendedores?',
      answer:
        'Sí, es nuestra especialidad. Diseñamos soluciones escalables por etapas para que empieces resolviendo el cuello de botella más urgente sin costos innecesarios.',
    },
    {
      question: '¿Qué pasa después de que terminamos el proyecto?',
      answer:
        'Todos los planes incluyen un período de soporte y ajustes post-lanzamiento. Además, podés sumar un abono mensual opcional para mantenimiento, nuevas automatizaciones y mejoras continuas.',
    },
    {
      question: '¿Cómo es el esquema de pago?',
      answer:
        'Trabajamos de forma simple y previsible: generalmente 50% al iniciar y 50% contra entrega y validación. Para proyectos a medida dividimos por hitos claros.',
    },
    {
      question: '¿Puedo ver casos reales antes de decidir?',
      answer:
        'Claro. En la primera videollamada gratuita te mostramos demos funcionales y flujos similares a tu rubro para que veas exactamente cómo operaría en tu negocio.',
    },
    {
      question: '¿Qué herramientas y modelos utilizan?',
      answer:
        'Elegimos la tecnología más estable para cada caso: Google Gemini, Groq y OpenAI para IA; React y Next.js para web; PostgreSQL para bases de datos; y n8n, Make o WhatsApp Business API para automatizaciones.',
    },
  ],
  en: [
    {
      question: "I'm not technical—can we still work together?",
      answer:
        'Absolutely! My job is translating tech into plain language. No technical background is needed: I walk you through every step and train your team so you run every tool with full confidence.',
    },
    {
      question: 'How long does a typical project take?',
      answer:
        'It depends on scope. A professional website usually launches in 1–2 weeks. A sales storefront or workflow automation takes 2–4 weeks, and multi-channel AI agents take 3–6 weeks. We always lock in clear dates upfront.',
    },
    {
      question: 'What is an AI agent and how does it help my business?',
      answer:
        'It is a virtual assistant trained on your business knowledge that handles inquiries 24/7 on WhatsApp or web, quotes prices, answers FAQs, and books meetings straight onto your calendar.',
    },
    {
      question: 'Do you work with small businesses or solo founders?',
      answer:
        'Yes, that is our core focus. We design modular, phased solutions so you solve your biggest bottleneck first without paying for bloated features.',
    },
    {
      question: 'What happens after the project goes live?',
      answer:
        'Every plan includes a post-launch support window for tweaks and tuning. You can also opt into a monthly retainer for ongoing maintenance, new automations, and upgrades.',
    },
    {
      question: 'How does billing work?',
      answer:
        'Simple and predictable: typically 50% at kickoff and 50% upon delivery and sign-off. Larger custom builds are split across clear milestones.',
    },
    {
      question: 'Can I see real examples before deciding?',
      answer:
        'Of course. During our free discovery call, we demo live workflows tailored to your industry so you see exactly how the system behaves in practice.',
    },
    {
      question: 'Which tools and AI models do you use?',
      answer:
        'We pick the most reliable stack for each use case: Google Gemini, Groq, and OpenAI for AI; React and Next.js for web; PostgreSQL for databases; and n8n, Make, or WhatsApp Business API for automation.',
    },
  ],
}

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()
  const goToContact = useGoToContact()
  const faqs = FAQS_BY_LANG[lang]

  return (
    <section id="faq" className="py-24 relative transition-colors">
      <div
        className={`absolute inset-0 transition-colors ${
          isDark
            ? 'bg-gradient-to-b from-gray-950 via-gray-900/50 to-gray-950'
            : 'bg-gradient-to-b from-slate-100 via-white to-slate-50'
        }`}
      />

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <p className={`text-xs font-mono uppercase tracking-wider font-semibold mb-3 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
            {isEn ? 'FREQUENTLY ASKED QUESTIONS' : 'PREGUNTAS FRECUENTES'}
          </p>
          <h2
            className={`text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-4 [text-wrap:balance] ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {isEn ? (
              <>
                Clear answers <span className="text-primary-gradient">before we start</span>
              </>
            ) : (
              <>
                Dudas claras <span className="text-primary-gradient">antes de empezar</span>
              </>
            )}
          </h2>
          <p className={`text-lg max-w-2xl mx-auto ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            {isEn
              ? 'Straightforward details on timelines, pricing, and how we work. Have another question? Reach out.'
              : 'Respuestas directas sobre tiempos, inversión y funcionamiento. Si tenés otra consulta, escribinos.'}
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index
            return (
              <div
                key={index}
                className={`border rounded-2xl overflow-hidden transition-colors ${
                  isDark
                    ? isOpen
                      ? 'bg-gray-900/80 border-primary-500/45'
                      : 'bg-gray-900/50 border-gray-800 hover:border-gray-700'
                    : isOpen
                      ? 'bg-white border-primary-500/55 shadow-sm'
                      : 'bg-white border-slate-200 shadow-xs hover:border-slate-300'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className={`w-full flex items-center justify-between gap-4 p-5 text-left transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-gray-800/35' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <HelpCircle
                      className={`w-5 h-5 shrink-0 transition-colors ${
                        isOpen ? 'text-primary-500' : isDark ? 'text-gray-500' : 'text-slate-400'
                      }`}
                    />
                    <span
                      className={`font-semibold text-sm sm:text-base ${
                        isDark
                          ? isOpen
                            ? 'text-white'
                            : 'text-gray-200'
                          : isOpen
                            ? 'text-slate-900'
                            : 'text-slate-800'
                      }`}
                    >
                      {faq.question}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 transition-transform duration-200 shrink-0 ${
                      isOpen ? 'rotate-180 text-primary-500' : isDark ? 'text-gray-400' : 'text-slate-400'
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <m.div
                      key="content"
                      initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-5 pt-0">
                        <p
                          className={`pl-8 leading-relaxed text-sm ${
                            isDark ? 'text-gray-400' : 'text-slate-600'
                          }`}
                        >
                          {faq.answer}
                        </p>
                      </div>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>

        <div className="text-center mt-12">
          <p className={`mb-4 text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            {isEn
              ? 'Want to validate a specific use case for your business?'
              : '¿Querés validar un caso particular de tu negocio?'}
          </p>
          <button
            type="button"
            onMouseEnter={prefetchContactPage}
            onFocus={prefetchContactPage}
            onClick={() => {
              publicAnalytics.trackEvent('cta_click', '/', { source: 'faq_cta' })
              goToContact()
            }}
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary-gradient hover:brightness-110 text-white rounded-full font-semibold shadow-primary transition-all hover:scale-[1.03] text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
          >
            <span>{isEn ? 'Message me directly' : 'Escribime directamente'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  )
}
