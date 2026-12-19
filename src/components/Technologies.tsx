import {
  Cpu,
  Sparkles,
  Workflow,
  Globe,
  Database,
  MessageCircle,
  CreditCard,
  Server,
  Code2,
  ArrowRight,
  Layers,
  Terminal,
  Zap,
} from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { prefetchContactPage, useGoToContact } from '../hooks/useGoToContact'

interface TechItem {
  name: string
  category: string
  icon: typeof Cpu
}

const ROW_ONE_BY_LANG: Record<Language, TechItem[]> = {
  es: [
    { name: 'Google Gemini', category: 'Modelos IA', icon: Sparkles },
    { name: 'Groq LLM', category: 'Inferencia rápida', icon: Zap },
    { name: 'OpenAI GPT', category: 'IA conversacional', icon: Cpu },
    { name: 'WhatsApp Business', category: 'Atención 24/7', icon: MessageCircle },
    { name: 'n8n', category: 'Orquestación', icon: Workflow },
    { name: 'Make / Zapier', category: 'Integraciones', icon: Layers },
  ],
  en: [
    { name: 'Google Gemini', category: 'AI Models', icon: Sparkles },
    { name: 'Groq LLM', category: 'Fast inference', icon: Zap },
    { name: 'OpenAI GPT', category: 'Conversational AI', icon: Cpu },
    { name: 'WhatsApp Business', category: '24/7 support', icon: MessageCircle },
    { name: 'n8n', category: 'Orchestration', icon: Workflow },
    { name: 'Make / Zapier', category: 'Integrations', icon: Layers },
  ],
}

const ROW_TWO_BY_LANG: Record<Language, TechItem[]> = {
  es: [
    { name: 'React & Next.js', category: 'Frontend web', icon: Globe },
    { name: 'TypeScript', category: 'Código robusto', icon: Code2 },
    { name: 'Node.js', category: 'APIs & Backend', icon: Server },
    { name: 'PostgreSQL', category: 'Base de datos', icon: Database },
    { name: 'Python', category: 'Datos & Scripts', icon: Terminal },
    { name: 'MercadoPago & Stripe', category: 'Cobros online', icon: CreditCard },
  ],
  en: [
    { name: 'React & Next.js', category: 'Web Frontend', icon: Globe },
    { name: 'TypeScript', category: 'Type-safe code', icon: Code2 },
    { name: 'Node.js', category: 'APIs & Backend', icon: Server },
    { name: 'PostgreSQL', category: 'Database', icon: Database },
    { name: 'Python', category: 'Data & Scripts', icon: Terminal },
    { name: 'Stripe & MercadoPago', category: 'Online payments', icon: CreditCard },
  ],
}

function MarqueeTrack({
  items,
  direction,
  isDark,
}: {
  items: TechItem[]
  direction: 'left' | 'right'
  isDark: boolean
}) {
  const repeated = [...items, ...items]

  return (
    <div className="overflow-hidden py-1.5">
      <div
        className={`flex gap-4 w-max ${
          direction === 'left' ? 'animate-marquee-left' : 'animate-marquee-right'
        }`}
      >
        {repeated.map((tech, idx) => {
          const Icon = tech.icon
          return (
            <div
              key={`${tech.name}-${idx}`}
              className={`flex items-center gap-3.5 px-5 py-3.5 rounded-2xl border transition-colors shrink-0 ${
                isDark
                  ? 'bg-gray-900/65 border-gray-800 hover:border-primary-500/40'
                  : 'bg-white border-slate-200 shadow-xs hover:border-primary-500/50'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isDark ? 'bg-primary-500/15 text-primary-400' : 'bg-primary-500/10 text-primary-600'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="whitespace-nowrap">
                <p className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {tech.name}
                </p>
                <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-500'}`}>
                  {tech.category}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function Technologies() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const goToContact = useGoToContact()
  const isDark = theme === 'dark'

  return (
    <section className="py-20 relative overflow-hidden transition-colors">
      <div
        className={`absolute inset-0 transition-colors ${
          isDark
            ? 'bg-gradient-to-b from-gray-950 via-gray-900/30 to-gray-950'
            : 'bg-gradient-to-b from-slate-100 via-white to-slate-50'
        }`}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className={`text-xs font-mono uppercase tracking-wider font-semibold mb-3 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
            {isEn ? 'TECH STACK' : 'STACK TECNOLÓGICO'}
          </p>
          <h2
            className={`text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-4 [text-wrap:balance] ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {isEn ? (
              <>
                Battle-tested tools to{' '}
                <span className="text-primary-gradient">scale smoothly</span>
              </>
            ) : (
              <>
                Herramientas probadas para{' '}
                <span className="text-primary-gradient">escalar sin fricción</span>
              </>
            )}
          </h2>
          <p className={`text-base sm:text-lg ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
            {isEn
              ? 'We connect the platforms you already rely on with modern AI models and secure databases.'
              : 'Integramos las plataformas que ya usás con modelos de IA modernos y bases de datos seguras.'}
          </p>
        </div>

        {/* Dual-row Marquee with edge masks */}
        <div className="relative marquee-wrapper space-y-3">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 w-12 sm:w-24 z-10 bg-gradient-to-r ${
              isDark ? 'from-gray-950 to-transparent' : 'from-slate-50 to-transparent'
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-24 z-10 bg-gradient-to-l ${
              isDark ? 'from-gray-950 to-transparent' : 'from-slate-50 to-transparent'
            }`}
          />

          <MarqueeTrack items={ROW_ONE_BY_LANG[lang]} direction="left" isDark={isDark} />
          <MarqueeTrack items={ROW_TWO_BY_LANG[lang]} direction="right" isDark={isDark} />
        </div>

        {/* CTA interactivo real */}
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onMouseEnter={prefetchContactPage}
            onFocus={prefetchContactPage}
            onClick={() =>
              goToContact({
                service: 'automatizacion',
                label: isEn ? 'Tool integration' : 'Integración de herramientas',
                messageHint: isEn
                  ? 'I want to check if our current ERP, CRM, or spreadsheets can integrate with new automations.'
                  : 'Quiero consultar si se puede integrar nuestro sistema o planilla actual con nuevas automatizaciones.',
              })
            }
            className={`group inline-flex flex-col sm:flex-row items-center gap-3 px-6 py-4 rounded-2xl border text-center sm:text-left transition-all cursor-pointer ${
              isDark
                ? 'bg-gray-900/60 border-gray-800 hover:border-primary-500/50'
                : 'bg-white border-slate-200 shadow-xs hover:border-primary-500/50 hover:shadow-md'
            }`}
          >
            <div>
              <p className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {isEn
                  ? 'Already using a custom ERP, CRM, or internal system?'
                  : '¿Ya usás un ERP, CRM o sistema específico?'}
              </p>
              <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                {isEn
                  ? 'We evaluate integration with your current tools without uprooting your entire workflow.'
                  : 'Evaluamos la integración con tus herramientas actuales sin cambiar todo tu flujo.'}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                isDark ? 'text-primary-400 group-hover:text-white' : 'text-primary-600 group-hover:text-primary-700'
              }`}
            >
              <span>{isEn ? 'Check compatibility' : 'Consultar compatibilidad'}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </button>
        </div>
      </div>
    </section>
  )
}
