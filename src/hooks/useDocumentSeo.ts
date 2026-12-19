import { useEffect } from 'react'
import { useLanguage, type Language } from '../context/LanguageContext'
import { SITE_CONTACT } from '../config/siteConfig'

export interface ArticleSeoPayload {
  title: string
  description: string
  datePublished?: string
  category?: string
  tags?: string[]
  slug?: string
}

export interface DocumentSeoOptions {
  title?: string
  description?: string
  canonicalPath?: string
  type?: 'website' | 'article'
  robots?: 'index, follow' | 'noindex, nofollow'
  article?: ArticleSeoPayload | null
  enabled?: boolean
}

const SITE_NAME = SITE_CONTACT.brandName
const CONFIGURED_ORIGIN = SITE_CONTACT.siteUrl

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', href)
}

function upsertJsonLd(payload: Record<string, unknown>): void {
  if (typeof document === 'undefined') return
  let script = document.getElementById('structured-data') as HTMLScriptElement | null
  if (!script) {
    script = document.head.querySelector<HTMLScriptElement>('script[type="application/ld+json"]')
  }
  if (!script) {
    script = document.createElement('script')
    script.type = 'application/ld+json'
    document.head.appendChild(script)
  }
  script.id = 'structured-data'
  script.textContent = JSON.stringify(payload)
}

function clampMetaDescription(text: string, fallback: string): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim()
  if (clean.length >= 115 && clean.length <= 165) return clean
  if (clean.length > 165) return clean.slice(0, 157).trimEnd() + '...'
  return fallback
}

function formatArticleTitle(rawTitle: string): string {
  const suffix = ` | ${SITE_NAME}`
  const clean = (rawTitle || '').replace(/\s+/g, ' ').trim()
  if (!clean) return `Blog | ${SITE_NAME}`
  const maxBase = 60 - suffix.length
  const base = clean.length > maxBase ? `${clean.slice(0, maxBase - 1).trimEnd()}…` : clean
  return `${base}${suffix}`
}

export function getDefaultSeoCopy(lang: Language) {
  if (lang === 'en') {
    return {
      homeTitle: 'FoschiDesk_ — Transforming Ideas into Innovative Digital Solutions',
      homeDescription:
        'FoschiDesk_: Transforming Ideas into Innovative Digital Solutions. Tech Consulting, UI/UX Web Design, Fullstack Web Apps, WhatsApp & AI Bots, and Automations.',
      blogTitle: 'Blog & Practical AI and Automation Guides | FoschiDesk_',
      blogDescription:
        'Guides, architecture patterns, and high-impact digital solutions across UI/UX web design, fullstack engineering, WhatsApp AI bots, and workflow automation.',
      loginTitle: 'Admin Access Sign In | FoschiDesk_',
      dashboardTitle: 'Admin Dashboard & AI Suite | FoschiDesk_',
      portalTitle: 'Client Project Portal | FoschiDesk_',
      ogLocale: 'en_US',
    }
  }

  return {
    homeTitle: 'FoschiDesk_ — Transformando Ideas en Soluciones Digitales Innovadoras',
    homeDescription:
      'FoschiDesk_: Transformando Ideas en Soluciones Digitales Innovadoras. Asesoría Tecnológica, Diseño Web UI/UX, Aplicaciones Web Fullstack, Bots de WhatsApp e IA y Automatizaciones.',
    blogTitle: 'Blog & Guías Prácticas de IA y Automatización | FoschiDesk_',
    blogDescription:
      'Guías prácticas, casos reales y criterios técnicos sobre Asesoría Tecnológica, Diseño Web UI/UX, Aplicaciones Web Fullstack, Bots de WhatsApp e IA y Automatizaciones.',
    loginTitle: 'Acceso Administrador | FoschiDesk_',
    dashboardTitle: 'Panel de Administración & Suite IA | FoschiDesk_',
    portalTitle: 'Portal Privado de Cliente | FoschiDesk_',
    ogLocale: 'es_AR',
  }
}

export function getSectionSeoCopy(
  pathname: string,
  lang: Language,
): { title: string; description: string } {
  const defaults = getDefaultSeoCopy(lang)
  const slug = pathname.replace(/^\/+|\/+$/g, '').toLowerCase()

  const sectionMapEs: Record<string, { title: string; description: string }> = {
    servicios: {
      title: 'Servicios de Desarrollo Web, IA & Automatización | FoschiDesk_',
      description:
        'Diseño de sitios web rápidos, apps de ventas, logística, automatizaciones de procesos y agentes de IA a medida para hacer crecer tu negocio.',
    },
    'demo-ia': {
      title: 'Demo Interactiva de Agentes IA en Vivo | FoschiDesk_',
      description:
        'Probá nuestro simulador interactivo con IA para atención por WhatsApp, calificación de leads y automatización operativa en tiempo real.',
    },
    planes: {
      title: 'Planes de Desarrollo Web y Automatización IA | FoschiDesk_',
      description:
        'Compará planes claros de diseño web, automatización de flujos y agentes de Inteligencia Artificial con soporte continuo para PyMEs.',
    },
    nosotros: {
      title: 'Sobre FoschiDesk_ - Consultoría Tech & IA Práctica',
      description:
        'Conocé cómo trabajamos junto a PyMEs y profesionales en Hispanoamérica para convertir procesos manuales en sistemas digitales rápidos y rentables.',
    },
    faq: {
      title: 'Preguntas Frecuentes sobre IA y Webs | FoschiDesk_',
      description:
        'Resolvemos tus dudas sobre tiempos de entrega, inversión, integraciones con WhatsApp, mantenimiento e implementación de IA en tu empresa.',
    },
    contacto: {
      title: 'Contacto & Diagnóstico Tecnológico Gratis | FoschiDesk_',
      description:
        'Agendá un diagnóstico gratuito con FoschiDesk_. Contanos tu desafío comercial u operativo y diseñamos una solución tecnológica práctica.',
    },
  }

  const sectionMapEn: Record<string, { title: string; description: string }> = {
    servicios: {
      title: 'Web Engineering, AI Agents & Automation | FoschiDesk_',
      description:
        'High-converting websites, sales apps, logistics dashboards, workflow automation, and tailored AI agents built to scale SMB operations.',
    },
    'demo-ia': {
      title: 'Live Interactive AI Agent & Workflow Demo | FoschiDesk_',
      description:
        'Test our live AI simulator for 24/7 WhatsApp customer support, lead qualification, and automated business workflows right in your browser.',
    },
    planes: {
      title: 'Transparent Plans for Web, AI & Automation | FoschiDesk_',
      description:
        'Compare flexible packages for fast websites, process automation, and practical AI agents designed for growing teams and founders.',
    },
    nosotros: {
      title: 'About FoschiDesk_ - Applied AI & Tech Consulting',
      description:
        'Learn how we partner with SMB founders across the Americas and Europe to replace manual bottlenecks with fast, reliable digital systems.',
    },
    faq: {
      title: 'Frequently Asked Questions on AI & Web | FoschiDesk_',
      description:
        'Clear answers about timelines, pricing, WhatsApp Business integrations, ongoing support, and deploying AI safely in your company.',
    },
    contacto: {
      title: 'Contact & Free Technology Diagnosis | FoschiDesk_',
      description:
        'Book a free technical diagnosis with FoschiDesk_. Tell us your bottleneck and get an actionable roadmap for web, automation, and AI.',
    },
  }

  const map = lang === 'en' ? sectionMapEn : sectionMapEs
  return map[slug] ?? { title: defaults.homeTitle, description: defaults.homeDescription }
}

export function useDocumentSeo(options: DocumentSeoOptions): void {
  const { lang } = useLanguage()
  const {
    title,
    description,
    canonicalPath,
    type = 'website',
    robots = 'index, follow',
    article = null,
    enabled = true,
  } = options

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') return

    const defaults = getDefaultSeoCopy(lang)
    const origin = CONFIGURED_ORIGIN || window.location.origin
    const pathname = canonicalPath ?? window.location.pathname ?? '/'
    const canonicalUrl = `${origin}${pathname.startsWith('/') ? pathname : `/${pathname}`}`
    const ogImageUrl = `${origin}/og-cover.jpg`

    const resolvedTitle = article ? formatArticleTitle(article.title) : title || defaults.homeTitle
    const resolvedDescription = article
      ? clampMetaDescription(article.description, defaults.blogDescription)
      : description || defaults.homeDescription

    document.documentElement.lang = lang
    document.title = resolvedTitle

    upsertMeta('name', 'description', resolvedDescription)
    upsertMeta('name', 'robots', robots)
    upsertCanonical(canonicalUrl)

    upsertMeta('property', 'og:type', article ? 'article' : type)
    upsertMeta('property', 'og:locale', defaults.ogLocale)
    upsertMeta('property', 'og:site_name', SITE_NAME)
    upsertMeta('property', 'og:url', canonicalUrl)
    upsertMeta('property', 'og:title', resolvedTitle)
    upsertMeta('property', 'og:description', resolvedDescription)
    upsertMeta('property', 'og:image', ogImageUrl)

    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', resolvedTitle)
    upsertMeta('name', 'twitter:description', resolvedDescription)
    upsertMeta('name', 'twitter:image', ogImageUrl)

    if (article) {
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: article.title,
        description: resolvedDescription,
        inLanguage: lang,
        datePublished: article.datePublished || undefined,
        articleSection: article.category || undefined,
        keywords: Array.isArray(article.tags) ? article.tags.join(', ') : undefined,
        image: ogImageUrl,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
        author: {
          '@type': 'Organization',
          name: SITE_NAME,
          url: origin,
        },
        publisher: {
          '@type': 'Organization',
          name: SITE_NAME,
          url: origin,
        },
      })
    } else if (pathname.startsWith('/blog')) {
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@type': 'Blog',
        name: resolvedTitle,
        description: resolvedDescription,
        inLanguage: lang,
        url: canonicalUrl,
        publisher: {
          '@type': 'Organization',
          name: SITE_NAME,
          url: origin,
        },
      })
    } else {
      upsertJsonLd({
        '@context': 'https://schema.org',
        '@type': 'ProfessionalService',
        name: SITE_NAME,
        url: origin,
        description: resolvedDescription,
        inLanguage: lang,
        email: SITE_CONTACT.email,
        areaServed: ['Latin America', 'Spain', 'United States'],
        serviceType:
          lang === 'en'
            ? [
                'Technology Consulting',
                'UI/UX Web Design',
                'Fullstack Web Applications',
                'WhatsApp & AI Bots',
                'Workflow Automations',
              ]
            : [
                'Asesoría Tecnológica',
                'Diseño Web UI/UX',
                'Aplicaciones Web Fullstack',
                'Bots de WhatsApp e IA',
                'Automatizaciones',
              ],
      })
    }
  }, [enabled, lang, title, description, canonicalPath, type, robots, article])
}
