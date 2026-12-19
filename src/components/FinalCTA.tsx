import { ArrowRight, Calendar } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'
import { publicAnalytics } from '../services/publicAnalytics'
import { prefetchContactPage, useGoToContact } from '../hooks/useGoToContact'

export default function FinalCTA() {
  const { theme } = useTheme()
  const { isEn } = useLanguage()
  const goToContact = useGoToContact()
  const isDark = theme === 'dark'

  return (
    <section className="py-24 relative transition-colors">
      <div
        className={`absolute inset-0 transition-colors ${
          isDark ? 'bg-gradient-to-b from-gray-950 to-gray-900' : 'bg-gradient-to-b from-slate-50 to-slate-100'
        }`}
      />

      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[380px] rounded-full blur-3xl ${
            isDark ? 'bg-primary-500/10' : 'bg-primary-400/15'
          }`}
        />
      </div>

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className={`relative p-8 sm:p-12 md:p-16 border rounded-3xl overflow-hidden transition-colors ${
            isDark
              ? 'bg-gradient-to-br from-gray-900/90 to-gray-900/50 border-gray-800'
              : 'bg-white border-slate-200 shadow-xl shadow-slate-200/60'
          }`}
        >
          <div className="relative text-center">
            <p className={`text-xs font-mono uppercase tracking-wider font-semibold mb-4 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
              {isEn ? 'FREE FIRST STEP' : 'PRIMER PASO GRATUITO'}
            </p>

            <h2
              className={`text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight mb-6 leading-tight [text-wrap:balance] ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              {isEn ? (
                <>
                  The next leap for your business <span className="text-primary-gradient">starts today</span>
                </>
              ) : (
                <>
                  El próximo salto de tu negocio <span className="text-primary-gradient">empieza hoy</span>
                </>
              )}
            </h2>

            <p className={`text-lg max-w-2xl mx-auto mb-10 leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              {isEn
                ? "Book a free 30-minute call. We'll audit your current workflow, show what makes the highest impact to automate first, and outline an actionable plan with no strings attached."
                : 'Agendá una charla gratuita de 30 minutos. Analizamos tu operación actual, te mostramos qué conviene automatizar primero y definimos un plan accionable sin compromiso.'}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onMouseEnter={prefetchContactPage}
                onFocus={prefetchContactPage}
                onClick={() => {
                  publicAnalytics.trackEvent('cta_click', '/', { source: 'final_cta' })
                  goToContact()
                }}
                className="group px-8 py-4 bg-primary-gradient hover:brightness-110 active:scale-[0.98] text-white rounded-full font-semibold text-base sm:text-lg shadow-primary transition-all hover:scale-[1.03] flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
              >
                <Calendar className="w-5 h-5" />
                <span>{isEn ? 'Book free diagnosis' : 'Agendar diagnóstico gratis'}</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>

            <div
              className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm mt-7 ${
                isDark ? 'text-gray-400' : 'text-slate-500'
              }`}
            >
              <span>{isEn ? 'Reply within 24 hrs' : 'Respuesta en menos de 24 hs'}</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? 'No commitment' : 'Sin compromiso'}</span>
              <span aria-hidden="true">·</span>
              <span>{isEn ? '100% custom plan' : 'Plan 100% personalizado'}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
