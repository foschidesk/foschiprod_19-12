import { MessageCircle } from 'lucide-react'
import { buildWhatsAppUrl } from '../config/siteConfig'
import { publicAnalytics } from '../services/publicAnalytics'
import { useLanguage } from '../context/LanguageContext'

export default function WhatsAppButton() {
  const { isEn } = useLanguage()
  const whatsappUrl = buildWhatsAppUrl(
    isEn ? "Hi FoschiDesk_! I'd like to learn more about your tech and AI services." : undefined
  )

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => publicAnalytics.trackEvent('whatsapp_click', '/', { source: 'floating_desktop' })}
      className="hidden md:block fixed bottom-6 right-6 z-50 group rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      aria-label={isEn ? 'Chat on WhatsApp' : 'Contactar por WhatsApp'}
    >
      <div className="relative">
        <div className="relative w-14 h-14 bg-emerald-500 hover:bg-emerald-600 active:scale-95 rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/25 group-hover:scale-105 transition-all duration-200">
          <MessageCircle className="w-7 h-7 text-white fill-white" />
        </div>

        <div className="absolute bottom-full right-0 mb-3 opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none">
          <div className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 whitespace-nowrap shadow-xl">
            <p className="text-white text-xs font-medium">
              {isEn ? "Let's chat on WhatsApp!" : '¡Hablemos por WhatsApp!'}
            </p>
            <div className="absolute top-full right-5 w-2 h-2 bg-gray-900 border-r border-b border-gray-700 rotate-45 -mt-1" />
          </div>
        </div>
      </div>
    </a>
  )
}
