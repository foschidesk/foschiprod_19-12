import { Lock, Mail, MessageCircle, Rss } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { ROUTES, useAuth } from '../context/AuthContext'
import { useScrollToSection } from '../hooks/useScrollToSection'
import { SITE_CONTACT, buildMailtoUrl, buildWhatsAppUrl } from '../config/siteConfig'
import { type SelectContactServiceDetail } from '../utils/appEvents'
import { prefetchContactPage, useGoToContact } from '../hooks/useGoToContact'
import { publicAnalytics } from '../services/publicAnalytics'
import BrandLogo from './BrandLogo'
import PWAInstallButton from './PWAInstallButton'

const FOOTER_SERVICES_BY_LANG: Record<Language, Array<{ label: string; detail: SelectContactServiceDetail }>> = {
  es: [
    {
      label: 'Asesoría Tecnológica',
      detail: {
        service: 'consultoria',
        label: 'Asesoría Tecnológica',
        messageHint: 'Hola FoschiDesk_, busco Asesoría Tecnológica o capacitación práctica para mi proyecto o equipo.',
      },
    },
    {
      label: 'Diseño Web UI/UX',
      detail: {
        service: 'web',
        label: 'Diseño Web UI/UX',
        messageHint: 'Hola FoschiDesk_, necesito Diseño Web UI/UX profesional enfocado en conversión y resultados.',
      },
    },
    {
      label: 'Aplicaciones Web Fullstack',
      detail: {
        service: 'ventas',
        label: 'Aplicaciones Web Fullstack',
        messageHint: 'Hola FoschiDesk_, quiero consultar por una Aplicación Web Fullstack a medida para mi negocio.',
      },
    },
    {
      label: 'Bots de WhatsApp e IA',
      detail: {
        service: 'ia',
        label: 'Bots de WhatsApp e IA',
        messageHint: 'Hola FoschiDesk_, quiero implementar Bots de WhatsApp e IA para atender clientes y ventas 24/7.',
      },
    },
    {
      label: 'Automatizaciones',
      detail: {
        service: 'automatizacion',
        label: 'Automatizaciones',
        messageHint: 'Hola FoschiDesk_, quiero implementar Automatizaciones para ahorrar horas operativas.',
      },
    },
  ],
  en: [
    {
      label: 'Technology Consulting',
      detail: {
        service: 'consultoria',
        label: 'Technology Consulting',
        messageHint: 'Hi FoschiDesk_, I am looking for Technology Consulting or hands-on training for my team.',
      },
    },
    {
      label: 'UI/UX Web Design',
      detail: {
        service: 'web',
        label: 'UI/UX Web Design',
        messageHint: 'Hi FoschiDesk_, I need high-converting UI/UX Web Design for my business.',
      },
    },
    {
      label: 'Fullstack Web Apps',
      detail: {
        service: 'ventas',
        label: 'Fullstack Web Applications',
        messageHint: 'Hi FoschiDesk_, I want to inquire about a custom Fullstack Web Application.',
      },
    },
    {
      label: 'WhatsApp & AI Bots',
      detail: {
        service: 'ia',
        label: 'WhatsApp & AI Bots',
        messageHint: 'Hi FoschiDesk_, I want to deploy WhatsApp & AI Bots to handle support and sales 24/7.',
      },
    },
    {
      label: 'Automations',
      detail: {
        service: 'automatizacion',
        label: 'Automations',
        messageHint: 'Hi FoschiDesk_, I want to automate repetitive workflows and spreadsheets in my business.',
      },
    },
  ],
}

export default function Footer() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const { setActiveView, isAuthenticated, openAdmin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const scrollToSection = useScrollToSection()
  const goToContact = useGoToContact()
  const isDark = theme === 'dark'

  const footerServices = FOOTER_SERVICES_BY_LANG[lang]
  const footerNavLinks = isEn
    ? [
        { name: 'Home', href: '#inicio', isPage: false },
        { name: 'Services', href: '#servicios', isPage: false },
        { name: 'AI Demo', href: '#demo-ia', isPage: false },
        { name: 'Plans', href: '#planes', isPage: false },
        { name: 'Blog', href: '#blog', isPage: true, page: 'blog' },
        { name: 'FAQ', href: '#faq', isPage: false },
        { name: 'Contact', href: '#contacto', isPage: true, page: 'contact' },
      ]
    : [
        { name: 'Inicio', href: '#inicio', isPage: false },
        { name: 'Servicios', href: '#servicios', isPage: false },
        { name: 'Demo IA', href: '#demo-ia', isPage: false },
        { name: 'Planes', href: '#planes', isPage: false },
        { name: 'Blog', href: '#blog', isPage: true, page: 'blog' },
        { name: 'FAQ', href: '#faq', isPage: false },
        { name: 'Contacto', href: '#contacto', isPage: true, page: 'contact' },
      ]

  const handleServiceSelect = (detail: SelectContactServiceDetail) => {
    goToContact(detail)
  }

  return (
    <footer
      className={`relative border-t transition-colors ${
        isDark ? 'border-gray-800 bg-gray-950 text-gray-400' : 'border-slate-200 bg-white text-slate-600'
      }`}
    >
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand + canales directos */}
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => scrollToSection('inicio')}
              className="flex items-center mb-4 text-left cursor-pointer group rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              aria-label={isEn ? 'FoschiDesk_ Home' : 'FoschiDesk_ Inicio'}
            >
              <BrandLogo size="md" />
            </button>
            <p className={`max-w-sm leading-relaxed mb-5 text-sm ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              {isEn
                ? 'Transforming Ideas into Innovative Digital Solutions. Tech consulting, UI/UX web design, fullstack apps, WhatsApp AI bots, and high-impact automations.'
                : 'Transformando Ideas en Soluciones Digitales Innovadoras. Asesoría tecnológica, diseño web UI/UX, aplicaciones fullstack, bots de WhatsApp e IA y automatizaciones.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <a
                href={buildMailtoUrl()}
                onClick={() => publicAnalytics.trackEvent('email_click', location.pathname || '/', { source: 'footer' })}
                className={`inline-flex items-center gap-1.5 transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                  isDark ? 'text-gray-300 hover:text-primary-400' : 'text-slate-700 hover:text-primary-600'
                }`}
              >
                <Mail className="w-4 h-4 text-primary-500 shrink-0" />
                <span>{SITE_CONTACT.email}</span>
              </a>

              <a
                href={buildWhatsAppUrl(
                  isEn
                    ? "Hi FoschiDesk_! I'd like to learn more about your tech and AI services."
                    : undefined
                )}
                target="_blank"
                rel="noreferrer"
                onClick={() => publicAnalytics.trackEvent('whatsapp_click', location.pathname || '/', { source: 'footer' })}
                className={`inline-flex items-center gap-1.5 transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                  isDark ? 'text-gray-300 hover:text-emerald-400' : 'text-slate-700 hover:text-emerald-600'
                }`}
              >
                <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{SITE_CONTACT.whatsappDisplay}</span>
              </a>

              <PWAInstallButton variant="compact" />
            </div>
          </div>

          {/* Servicios con preselección directa en Contacto */}
          <div>
            <h4 className={`font-semibold mb-4 text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isEn ? 'Services' : 'Servicios'}
            </h4>
            <ul className="space-y-2.5">
              {footerServices.map((item) => (
                <li key={item.detail.service}>
                  <button
                    type="button"
                    onClick={() => handleServiceSelect(item.detail)}
                    className={`transition-colors text-sm text-left cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                      isDark ? 'text-gray-400 hover:text-primary-400' : 'text-slate-600 hover:text-primary-600'
                    }`}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Navegación */}
          <div>
            <h4 className={`font-semibold mb-4 text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isEn ? 'Navigation' : 'Navegación'}
            </h4>
            <ul className="space-y-2.5">
              {footerNavLinks.map((item) => (
                <li key={item.href}>
                  <button
                    type="button"
                    onMouseEnter={() => {
                      if (item.isPage && item.page === 'blog') void import('./BlogPage')
                      if (item.isPage && item.page === 'contact') prefetchContactPage()
                    }}
                    onFocus={() => {
                      if (item.isPage && item.page === 'blog') void import('./BlogPage')
                      if (item.isPage && item.page === 'contact') prefetchContactPage()
                    }}
                    onClick={() => {
                      if (item.isPage && item.page === 'blog') {
                        setActiveView('blog')
                        navigate(ROUTES.blog)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      } else if (item.isPage && item.page === 'contact') {
                        goToContact()
                      } else {
                        scrollToSection(item.href.replace(/^#/, ''))
                      }
                    }}
                    className={`transition-colors text-sm text-left cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                      isDark ? 'text-gray-400 hover:text-primary-400' : 'text-slate-600 hover:text-primary-600'
                    }`}
                  >
                    {item.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Barra inferior limpia */}
        <div
          className={`pt-7 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-xs ${
            isDark ? 'border-gray-800 text-gray-500' : 'border-slate-200 text-slate-500'
          }`}
        >
          <p>
            © {new Date().getFullYear()} {SITE_CONTACT.brandName}.{' '}
            {isEn ? 'All rights reserved.' : 'Todos los derechos reservados.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <span>{isEn ? '100% Remote · Americas & Europe' : SITE_CONTACT.coverage}</span>
            <span aria-hidden="true">·</span>
            <a
              href="/rss.xml"
              className={`inline-flex items-center gap-1 transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                isDark ? 'text-gray-400 hover:text-orange-400' : 'text-slate-500 hover:text-orange-600'
              }`}
              title={isEn ? 'Subscribe via RSS' : 'Suscribirse vía RSS'}
            >
              <Rss className="w-3 h-3 text-orange-500" />
              <span>RSS</span>
            </a>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => openAdmin('overview')}
              className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                isDark ? 'text-gray-400 hover:text-primary-400' : 'text-slate-500 hover:text-primary-600'
              }`}
            >
              <Lock className="w-3 h-3 text-primary-500" />
              <span>
                {isAuthenticated
                  ? isEn
                    ? 'Admin Panel'
                    : 'Panel Admin'
                  : isEn
                    ? 'Team login'
                    : 'Acceso equipo'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
