import { useState, useEffect, useCallback, useMemo, type FormEvent } from 'react'
import {
  ArrowRight,
  Search,
  RefreshCw,
  X,
  BookOpen,
  Bookmark,
  Mail,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import { useLocation, useSearchParams } from 'react-router-dom'
import Navbar from './Navbar'
import BlogPost from './BlogPost'
import Footer from './Footer'
import WhatsAppButton from './WhatsAppButton'
import MobileStickyCTA from './MobileStickyCTA'
import { handleSpotlightMove, SpotlightOverlay } from './SpotlightCard'
import { blogService, analyticsService, newsletterService, BlogArticle as DbBlogArticle } from '../services/backend'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { useDocumentSeo, getDefaultSeoCopy } from '../hooks/useDocumentSeo'
import { APP_EVENTS } from '../utils/appEvents'
import { getSavedPostIds } from '../utils/blogBookmarks'
import TurnstileWidget, { isTurnstileEnabled } from './TurnstileWidget'

export interface BlogArticle {
  id: number | string
  title: string
  excerpt: string
  content: string
  category: string
  readTime: string
  date: string
  image: string
  tags: string[]
  isFromDb?: boolean
  slug?: string
}

const ALL_CATEGORIES = '__ALL__'

const SEED_ARTICLES_BY_LANG: Record<Language, BlogArticle[]> = {
  es: [
    {
      id: 1,
      slug: 'chatbot-ia-aumentar-ventas',
      title: 'Cómo un Chatbot con IA puede Aumentar tus Ventas un 40%',
      excerpt:
        'Descubrí cómo los agentes de IA están transformando la atención al cliente y generando más ventas de forma automática.',
      content: `# Cómo un Chatbot con IA puede Aumentar tus Ventas un 40%

La inteligencia artificial ya no es ciencia ficción. Hoy, los chatbots con IA están ayudando a negocios de todos los tamaños a vender más, atender mejor y ahorrar tiempo.

## ¿Qué es un Chatbot con IA?

Un chatbot con IA es un asistente virtual inteligente que puede:
- Entender preguntas en lenguaje natural
- Responder de forma personalizada
- Aprender de cada interacción
- Trabajar 24/7 sin descanso

## Beneficios Reales para tu Negocio

### 1. Atención 24/7
Tus clientes no duermen. Un chatbot puede responder consultas a las 3 AM mientras vos descansás.

### 2. Más Ventas Automáticas
Un chatbot bien entrenado puede:
- Recomendar productos
- Resolver dudas de compra
- Guiar al cliente hasta el checkout
- Recuperar carritos abandonados

### 3. Ahorro de Tiempo
Lo que antes te tomaba horas respondiendo mensajes, ahora lo hace la IA en segundos.

## Casos Reales

**Tienda de ropa online:**
- Antes: 2 horas/día respondiendo WhatsApp
- Después: Chatbot atiende el 80% de consultas
- Resultado: +35% en ventas, 2 horas libres por día

**Estudio de diseño:**
- Antes: Perdía clientes por no responder rápido
- Después: Chatbot agenda reuniones automáticamente
- Resultado: +40% en conversiones

## ¿Cómo Empezar?

1. **Identificá las consultas más frecuentes** de tus clientes
2. **Elegí la plataforma** (WhatsApp Business API, web, Instagram)
3. **Entrená al chatbot** con tu información
4. **Probá y ajustá** durante las primeras semanas
5. **Medí resultados** y escalá

## Conclusión

Un chatbot con IA no es un gasto, es una inversión. Si te ahorra 2 horas diarias y aumenta tus ventas un 40%, se paga solo en semanas.`,
      category: 'Inteligencia Artificial',
      readTime: '5 min',
      date: '2024-01-15',
      image: '🤖',
      tags: ['IA', 'Chatbots', 'Ventas', 'Automatización'],
    },
    {
      id: 2,
      slug: '5-automatizaciones-pequeno-negocio',
      title: '5 Automatizaciones que Todo Pequeño Negocio Necesita',
      excerpt:
        'Dejá de perder tiempo en tareas repetitivas. Estas automatizaciones ordenan tus ventas, stock y seguimiento.',
      content: `# 5 Automatizaciones que Todo Pequeño Negocio Necesita

Si todavía estás haciendo tareas manuales repetitivas, estás perdiendo tiempo y dinero. Acá te muestro 5 automatizaciones esenciales que todo negocio debería tener.

## 1. Automatización de Facturación

**El problema:** Crear facturas manualmente, enviarlas por email, controlar pagos.

**La solución:** Un sistema que:
- Genera facturas automáticamente tras una venta
- Las envía por email o WhatsApp
- Notifica cuando hay pagos pendientes
- Actualiza tu contabilidad al instante

## 2. Gestión de Leads y Consultas

**El problema:** Perder clientes potenciales por no responder a tiempo.

**La solución:**
- Guardado inmediato de leads desde la web a tu CRM/Base de Datos
- Mensaje de bienvenida personalizado
- Asignación de recordatorios de seguimiento

## 3. Email Marketing Automatizado

- Secuencias de bienvenida para nuevos suscriptores
- Felicitaciones de cumpleaños con promociones especiales
- Encuestas de satisfacción post-compra

## 4. Control de Inventario y Stock

- Alertas automáticas cuando el stock es bajo
- Deshabilitación de productos agotados en la tienda online

## 5. Reportes Semanales Consolidados

- Envío de métricas clave a tu correo o Telegram todos los lunes
- Visión clara del rendimiento sin hojas de cálculo complejas`,
      category: 'Automatización',
      readTime: '7 min',
      date: '2024-01-10',
      image: '⚡',
      tags: ['Automatización', 'Productividad', 'Negocios'],
    },
    {
      id: 3,
      slug: 'por-que-web-profesional',
      title: 'Por Qué tu Negocio Necesita una Web Profesional',
      excerpt:
        'Tener solo redes sociales ya no alcanza. Descubrí por qué una web propia es tu mejor activo digital.',
      content: `# Por Qué tu Negocio Necesita una Web Profesional

Muchos emprendedores creen que con tener una cuenta de Instagram o una página de Facebook es suficiente. Gran error. Tu propia web es tu tienda virtual las 24 horas del día.

## 1. Sos dueño de tu propia audiencia
Las redes sociales cambian sus algoritmos constantemente. Tu sitio web es un activo que te pertenece por completo.

## 2. Credibilidad y Posicionamiento SEO
Los clientes buscan en Google antes de contratar servicios o comprar. Aparecer en los resultados locales te posiciona como un referente.

## 3. Conversiones sin fricción
En tu web el cliente no se distrae con notificaciones de terceros. Todo el diseño está pensado para guiarlo a la compra o contacto.`,
      category: 'Desarrollo Web',
      readTime: '6 min',
      date: '2024-01-05',
      image: '🌐',
      tags: ['Web', 'SEO', 'Estrategia'],
    },
    {
      id: 4,
      slug: 'guia-practica-prompts-empresarios',
      title: 'Guía Práctica: Prompts de IA para Empresarios',
      excerpt:
        'Los mejores enfoques para aprovechar la IA generativa en ventas, correos y organización diaria.',
      content: `# Guía Práctica: Prompts de IA para Empresarios

La IA puede ser tu consultor de negocios y redactor más veloz si le hacés las preguntas correctas con contexto claro.

### 1. Creación de Ofertas Claras
Prompt: "Actúa como especialista en comunicación comercial. Redacta 3 propuestas de valor enfocadas en los problemas reales de mis clientes."

### 2. Respuestas a Objeciones de Precio
Prompt: "Escribe 4 formas empáticas de responder a clientes que consultan por el costo, destacando el ahorro de tiempo semanal."

### 3. Síntesis de Documentos y Correos
Prompt: "Resume este acuerdo en 5 viñetas clave indicando próximos pasos, plazos y responsables."`,
      category: 'Inteligencia Artificial',
      readTime: '8 min',
      date: '2024-01-01',
      image: '🧠',
      tags: ['IA', 'Productividad', 'Negocios'],
    },
  ],
  en: [
    {
      id: 1,
      slug: 'chatbot-ia-aumentar-ventas',
      title: 'How an AI Chatbot Can Increase Your Sales by 40%',
      excerpt:
        'Discover how AI agents are transforming customer support and generating higher conversions automatically 24/7.',
      content: `# How an AI Chatbot Can Increase Your Sales by 40%

Artificial intelligence is no longer sci-fi. Today, AI chatbots help businesses of all sizes close more sales, support customers faster, and save hours every week.

## What is an AI Chatbot?

An AI chatbot is an intelligent virtual assistant that can:
- Understand questions in natural language
- Reply with tailored, accurate context
- Route qualified leads to your team
- Operate 24/7 without breaks

## Real Business Benefits

### 1. 24/7 Instant Support
Your customers browse at all hours. An AI agent answers questions at 3 AM while you sleep.

### 2. More Automated Sales
A well-trained chatbot can:
- Recommend products from your catalog
- Answer shipping and pricing questions
- Guide prospects straight to booking or checkout
- Recover abandoned inquiries

### 3. Massive Time Savings
What used to take hours replying to WhatsApp and Instagram DMs now happens in seconds.

## Real-World Examples

**Online apparel store:**
- Before: 2 hours/day replying manually on WhatsApp
- After: AI agent resolves 80% of recurring questions
- Result: +35% sales, 2 hours saved every day

**Architecture & Design studio:**
- Before: Losing leads due to slow follow-ups
- After: AI pre-qualifies projects and books discovery calls automatically
- Result: +40% consultation conversion rate

## How to Get Started

1. **List your top 15 customer questions**
2. **Pick your primary channel** (WhatsApp Business API, web widget, Instagram)
3. **Train the assistant** with your pricing, rules, and docs
4. **Test and refine** during the first two weeks
5. **Measure conversion rate** and scale

## Bottom Line

An AI chatbot is not an expense—it is an always-on sales teammate that pays for itself within weeks.`,
      category: 'Artificial Intelligence',
      readTime: '5 min',
      date: '2024-01-15',
      image: '🤖',
      tags: ['AI', 'Chatbots', 'Sales', 'Automation'],
    },
    {
      id: 2,
      slug: '5-automatizaciones-pequeno-negocio',
      title: '5 Automations Every Growing Business Needs',
      excerpt:
        'Stop losing hours on repetitive admin work. These five workflows organize your sales, inventory, and follow-ups.',
      content: `# 5 Automations Every Growing Business Needs

If your team is still copying rows between spreadsheets and sending manual confirmations, you are leaving time and money on the table. Here are five high-ROI automations.

## 1. Automated Invoicing & Receipts

**The problem:** Generating PDFs manually, emailing invoices, tracking unpaid balances.

**The solution:** A pipeline that:
- Issues invoices right after checkout or contract sign-off
- Sends receipts automatically via email or WhatsApp
- Triggers polite reminders for overdue payments
- Syncs numbers directly with your accounting ledger

## 2. Instant Lead Capture & Routing

**The problem:** Losing hot inquiries when nobody checks inbox messages fast enough.

**The solution:**
- Save web & WhatsApp leads straight into your CRM
- Trigger an instant personalized welcome message
- Assign follow-up reminders to sales reps automatically

## 3. Lifecycle Email Sequences

- Onboarding welcome series for new customers
- Automated quote follow-ups after 48 hours
- Post-delivery satisfaction check-ins and review requests

## 4. Real-Time Inventory Alerts

- Low-stock notifications sent to Slack, WhatsApp, or email
- Auto-hide out-of-stock SKUs on your storefront

## 5. Weekly Executive Digest

- Automated Monday morning summary with revenue, leads, and bottlenecks
- Clear visibility without touching complex pivot tables`,
      category: 'Automation',
      readTime: '7 min',
      date: '2024-01-10',
      image: '⚡',
      tags: ['Automation', 'Productivity', 'Operations'],
    },
    {
      id: 3,
      slug: 'por-que-web-profesional',
      title: 'Why Your Business Needs a High-Converting Website',
      excerpt:
        'Relying solely on social media algorithms is risky. Learn why your own website is your strongest digital asset.',
      content: `# Why Your Business Needs a High-Converting Website

Many founders assume an Instagram or LinkedIn profile is enough. Social platforms are rented land—your website is digital real estate you own 100%.

## 1. Full Ownership of Your Audience
Social algorithms shift constantly. On your website, you control the experience, analytics, and lead capture.

## 2. Trust, Authority & SEO
Buyers search Google before signing a contract. Ranking for high-intent terms builds instant credibility.

## 3. Frictionless Conversions
With clear messaging, fast load times, and direct CTAs, visitors turn into booked calls instead of scrolling away.`,
      category: 'Web Development',
      readTime: '6 min',
      date: '2024-01-05',
      image: '🌐',
      tags: ['Web', 'SEO', 'Strategy'],
    },
    {
      id: 4,
      slug: 'guia-practica-prompts-empresarios',
      title: 'Practical Playbook: AI Prompts for Founders',
      excerpt:
        'Proven prompt frameworks to get sharper results from generative AI across sales, email drafts, and ops.',
      content: `# Practical Playbook: AI Prompts for Founders

AI acts like a fast strategist and copywriter once you give it clear context, constraints, and audience detail.

### 1. Clarifying Value Propositions
Prompt: "Act as a B2B SaaS positioning advisor. Draft 3 concise value propositions focused on measurable time and cost savings for [industry]."

### 2. Handling Pricing Objections
Prompt: "Write 4 empathetic replies to prospects asking why our service costs more than a template, highlighting reliability and 24/7 ROI."

### 3. Turning Notes Into Action Plans
Prompt: "Summarize these call notes into 5 bullet points showing key decisions, owners, deadlines, and next steps."`,
      category: 'Artificial Intelligence',
      readTime: '8 min',
      date: '2024-01-01',
      image: '🧠',
      tags: ['AI', 'Productivity', 'Business'],
    },
  ],
}

export default function BlogPage() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const isDark = theme === 'dark'

  const [dbArticles, setDbArticles] = useState<BlogArticle[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedPost, setSelectedPost] = useState<BlogArticle | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_CATEGORIES)
  const [onlySaved, setOnlySaved] = useState(false)
  const [savedIds, setSavedIds] = useState<string[]>(() => getSavedPostIds())
  const [searchQuery, setSearchQuery] = useState('')

  // Newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterWebsite, setNewsletterWebsite] = useState('')
  const [newsletterTurnstileToken, setNewsletterTurnstileToken] = useState<string | null>(null)
  const [newsletterTurnstileReset, setNewsletterTurnstileReset] = useState(0)
  const [newsletterLoading, setNewsletterLoading] = useState(false)
  const [newsletterStatus, setNewsletterStatus] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const blogList = useMemo(() => {
    const seeds = SEED_ARTICLES_BY_LANG[lang]
    const nonDuplicateSeeds = seeds.filter(
      (seed) =>
        !dbArticles.some(
          (dbA) =>
            (seed.slug && dbA.slug === seed.slug) ||
            dbA.title.toLowerCase().trim() === seed.title.toLowerCase().trim()
        )
    )
    return [...dbArticles, ...nonDuplicateSeeds]
  }, [dbArticles, lang])

  // Ensure active seed post updates live if user switches ES <-> EN while reading
  const activePost = useMemo(() => {
    if (!selectedPost) return null
    return blogList.find((item) => item.id === selectedPost.id) ?? selectedPost
  }, [selectedPost, blogList])

  const blogSeoDefaults = getDefaultSeoCopy(lang)
  const articleSeo = useMemo(() => {
    if (!activePost) return null
    return {
      title: activePost.title,
      description: activePost.excerpt || activePost.content.slice(0, 160),
      datePublished: activePost.date,
      category: activePost.category,
      tags: activePost.tags,
      slug: activePost.slug || String(activePost.id),
    }
  }, [activePost])

  useDocumentSeo({
    title: blogSeoDefaults.blogTitle,
    description: blogSeoDefaults.blogDescription,
    canonicalPath: activePost
      ? `/blog?post=${encodeURIComponent(activePost.slug || String(activePost.id))}`
      : '/blog',
    type: activePost ? 'article' : 'website',
    robots: 'index, follow',
    article: articleSeo,
  })

  useEffect(() => {
    if (selectedCategory !== ALL_CATEGORIES && !blogList.some((a) => a.category === selectedCategory)) {
      setSelectedCategory(ALL_CATEGORIES)
    }
  }, [blogList, selectedCategory])

  const fetchArticlesFromDb = useCallback(async () => {
    setIsLoading(true)
    try {
      const dbData = await blogService.getArticles()
      if (dbData && dbData.length > 0) {
        const mappedDbArticles: BlogArticle[] = dbData.map((item) => ({
          id: item.id,
          title: item.title,
          excerpt: item.excerpt || item.content.slice(0, 150) + '...',
          content: item.content,
          category: item.category || 'Inteligencia Artificial',
          readTime: item.read_time || '5 min',
          date: item.created_at || new Date().toISOString(),
          image: item.image_emoji || '🤖',
          tags: item.tags && item.tags.length > 0 ? item.tags : ['IA', 'Tecnología'],
          isFromDb: true,
          slug: item.slug,
        }))

        setDbArticles(mappedDbArticles)
        return mappedDbArticles
      }
    } catch (err) {
      console.warn('Could not load articles from DB, using fallback list', err)
    } finally {
      setIsLoading(false)
    }
    return []
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    analyticsService.trackPageView('/blog')

    const navState = (location.state || null) as {
      selectedArticleId?: string | number
      selectedSlug?: string
      selectedTitle?: string
    } | null
    const postParam = searchParams.get('post')

    fetchArticlesFromDb().then((loadedDb) => {
      const seeds = SEED_ARTICLES_BY_LANG[lang]
      const combined = [
        ...loadedDb,
        ...seeds.filter(
          (seed) =>
            !loadedDb.some(
              (dbA) =>
                (seed.slug && dbA.slug === seed.slug) ||
                dbA.title.toLowerCase().trim() === seed.title.toLowerCase().trim()
            )
        ),
      ]

      if (postParam) {
        const paramMatch = combined.find(
          (item) => item.slug === postParam || String(item.id) === postParam
        )
        if (paramMatch) {
          setSelectedPost(paramMatch)
          return
        }
      }

      if (!navState) return
      const match = combined.find(
        (item) =>
          (navState.selectedSlug && item.slug === navState.selectedSlug) ||
          (navState.selectedArticleId !== undefined && item.id === navState.selectedArticleId) ||
          (navState.selectedTitle &&
            item.title.toLowerCase().trim() === navState.selectedTitle.toLowerCase().trim())
      )
      if (match) {
        setSelectedPost(match)
        setSearchParams({ post: match.slug || String(match.id) }, { replace: true })
      }
    })

    const handleArticleCreated = (e: Event) => {
      const customEvent = e as CustomEvent<DbBlogArticle>
      const newArticle = customEvent.detail
      if (newArticle) {
        const mapped: BlogArticle = {
          id: newArticle.id,
          title: newArticle.title,
          excerpt: newArticle.excerpt || newArticle.content.slice(0, 150) + '...',
          content: newArticle.content,
          category: newArticle.category || 'Inteligencia Artificial',
          readTime: newArticle.read_time || '5 min',
          date: newArticle.created_at || new Date().toISOString(),
          image: newArticle.image_emoji || '🤖',
          tags: newArticle.tags && newArticle.tags.length > 0 ? newArticle.tags : ['IA'],
          isFromDb: true,
          slug: newArticle.slug,
        }
        setDbArticles((prev) => [
          mapped,
          ...prev.filter((p) => p.id !== mapped.id && p.title !== mapped.title),
        ])
      }
    }

    window.addEventListener(APP_EVENTS.ARTICLE_CREATED, handleArticleCreated)
    return () => {
      window.removeEventListener(APP_EVENTS.ARTICLE_CREATED, handleArticleCreated)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchArticlesFromDb])

  const openArticle = (article: BlogArticle) => {
    analyticsService.trackEvent('blog_article_open', '/blog', {
      title: article.title,
      category: article.category,
      slug: article.slug || String(article.id),
    })
    setSelectedPost(article)
    setSearchParams({ post: article.slug || String(article.id) }, { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const closeArticle = () => {
    setSelectedPost(null)
    if (searchParams.has('post')) {
      setSearchParams({}, { replace: true })
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleNewsletterSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (newsletterLoading) return

    if (isTurnstileEnabled && !newsletterTurnstileToken) {
      setNewsletterStatus({
        type: 'error',
        message: isEn
          ? 'Please complete the anti-bot verification before subscribing.'
          : 'Completá la verificación anti-bot antes de suscribirte.',
      })
      return
    }

    setNewsletterLoading(true)
    setNewsletterStatus(null)
    const res = await newsletterService.subscribe(
      newsletterEmail,
      undefined,
      newsletterWebsite,
      newsletterTurnstileToken
    )
    setNewsletterLoading(false)
    setNewsletterTurnstileReset((prev) => prev + 1)

    if (res.success) {
      analyticsService.trackEvent('newsletter_subscribe', '/blog', {
        alreadySubscribed: Boolean(res.alreadySubscribed),
      })
      setNewsletterStatus({
        type: 'success',
        message: res.alreadySubscribed
          ? isEn
            ? 'Your email is already subscribed to our biweekly guides.'
            : 'Tu email ya estaba registrado en nuestras guías semanales.'
          : isEn
            ? 'Subscription confirmed! We will send you our upcoming practical guides.'
            : '¡Suscripción confirmada! Te enviaremos nuestras próximas guías prácticas.',
      })
      setNewsletterEmail('')
      setNewsletterWebsite('')
    } else {
      setNewsletterStatus({
        type: 'error',
        message:
          res.error ||
          (isEn ? 'We could not complete your subscription.' : 'No pudimos completar tu suscripción.'),
      })
    }
  }

  const categories = useMemo(() => {
    return [ALL_CATEGORIES, ...Array.from(new Set(blogList.map((a) => a.category)))]
  }, [blogList])

  const filteredArticles = useMemo(() => {
    return blogList.filter((article) => {
      if (onlySaved && !savedIds.includes(String(article.id))) return false

      const matchesCategory =
        selectedCategory === ALL_CATEGORIES || article.category === selectedCategory
      if (!matchesCategory) return false

      const query = searchQuery.trim().toLowerCase()
      if (!query) return true

      const titleMatch = (article.title || '').toLowerCase().includes(query)
      const excerptMatch = (article.excerpt || '').toLowerCase().includes(query)
      const contentMatch = (article.content || '').toLowerCase().includes(query)
      const tagMatch = (article.tags || []).some((t) => t.toLowerCase().includes(query))

      return titleMatch || excerptMatch || contentMatch || tagMatch
    })
  }, [blogList, selectedCategory, searchQuery, onlySaved, savedIds])

  // Reader View
  if (activePost) {
    return (
      <div
        className={`min-h-screen transition-colors duration-300 ${
          isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
        }`}
      >
        <Navbar onBeforeNavigate={() => setSelectedPost(null)} />

        <div className="pt-16 md:pt-20">
          <BlogPost
            post={activePost}
            onBack={closeArticle}
            onBookmarkChange={(all) => setSavedIds(all)}
          />
        </div>

        <Footer />
        <WhatsAppButton />
        <MobileStickyCTA />
      </div>
    )
  }

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        isDark ? 'bg-gray-950 text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <Navbar />

      <main id="main-content" className="pt-16 md:pt-20">
        {/* Hero Editorial */}
        <section className="relative pt-10 sm:pt-12 pb-12 overflow-hidden">
          <div
            className={`absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-5xl h-72 rounded-full blur-3xl pointer-events-none ${
              isDark ? 'bg-primary-500/10' : 'bg-primary-400/15'
            }`}
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <p className={`text-sm font-semibold mb-3 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
              {isEn ? 'Blog & Practical Guides' : 'Blog & Guías Prácticas'}
            </p>

            <h1
              className={`text-3xl sm:text-5xl font-extrabold tracking-tight mb-4 [text-wrap:balance] ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              {isEn ? (
                <>
                  Real strategies to scale with{' '}
                  <span className="text-primary-gradient">AI & Automation</span>
                </>
              ) : (
                <>
                  Estrategias reales para escalar con{' '}
                  <span className="text-primary-gradient">IA y Automatización</span>
                </>
              )}
            </h1>

            <p
              className={`text-base sm:text-lg max-w-2xl mx-auto mb-9 leading-relaxed ${
                isDark ? 'text-gray-400' : 'text-slate-600'
              }`}
            >
              {isEn
                ? 'Step-by-step guides, real case studies, and practical engineering advice—without fluff.'
                : 'Guías paso a paso, casos aplicados y criterios técnicos sin vueltas para pymes y emprendedores.'}
            </p>

            {/* Barra de búsqueda */}
            <div className="max-w-xl mx-auto mb-8">
              <div
                className={`relative flex items-center rounded-xl border transition-colors ${
                  isDark
                    ? 'bg-gray-900/90 border-gray-800 focus-within:border-primary-500/70'
                    : 'bg-white border-slate-300 focus-within:border-primary-500 shadow-xs'
                }`}
              >
                <Search className={`w-4 h-4 ml-4 shrink-0 ${isDark ? 'text-gray-500' : 'text-slate-400'}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Search by topic, tool, or use case (e.g. WhatsApp, SEO, AI)...'
                      : 'Buscar por tema, herramienta o caso (ej. WhatsApp, SEO, IA)...'
                  }
                  aria-label={isEn ? 'Search articles' : 'Buscar artículos'}
                  className={`w-full py-3 pl-3 pr-4 rounded-xl bg-transparent text-sm focus:outline-none ${
                    isDark ? 'text-white placeholder:text-gray-500' : 'text-slate-900 placeholder:text-slate-400'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={isEn ? 'Clear search' : 'Limpiar búsqueda'}
                    className={`mr-3 p-1 rounded-lg cursor-pointer ${
                      isDark ? 'text-gray-400 hover:text-white' : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Controles segmentados de filtro */}
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-4xl mx-auto">
              <div
                className={`inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl border ${
                  isDark ? 'bg-gray-900/80 border-gray-800' : 'bg-slate-100 border-slate-200'
                }`}
                role="tablist"
                aria-label={isEn ? 'Filter articles by category' : 'Filtrar artículos por categoría'}
              >
                {categories.map((cat) => {
                  const isAll = cat === ALL_CATEGORIES
                  const count = isAll
                    ? blogList.length
                    : blogList.filter((a) => a.category === cat).length
                  const isSelected = selectedCategory === cat && !onlySaved
                  const displayCat = isAll ? (isEn ? 'All' : 'Todos') : cat
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => {
                        setOnlySaved(false)
                        setSelectedCategory(cat)
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-primary-gradient text-white shadow-xs'
                          : isDark
                            ? 'text-gray-400 hover:text-white'
                            : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{displayCat}</span>
                      <span className="font-mono tabular-nums opacity-75">({count})</span>
                    </button>
                  )
                })}

                <button
                  type="button"
                  role="tab"
                  aria-selected={onlySaved}
                  onClick={() => setOnlySaved((prev) => !prev)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    onlySaved
                      ? 'bg-primary-gradient text-white shadow-xs'
                      : isDark
                        ? 'text-gray-400 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Saved' : 'Guardados'}</span>
                  <span className="font-mono tabular-nums opacity-75">({savedIds.length})</span>
                </button>
              </div>

              <button
                type="button"
                onClick={fetchArticlesFromDb}
                disabled={isLoading}
                title={isEn ? 'Refresh articles list' : 'Actualizar lista de artículos'}
                aria-label={isEn ? 'Refresh articles' : 'Actualizar artículos'}
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  isDark
                    ? 'border-gray-800 text-gray-400 hover:text-primary-400 hover:bg-gray-900'
                    : 'border-slate-200 text-slate-600 hover:text-primary-600 hover:bg-white'
                }`}
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-primary-500' : ''}`} />
              </button>
            </div>
          </div>
        </section>

        {/* Grid de artículos */}
        <section className="pb-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`flex items-center justify-between mb-8 pb-4 border-b ${
              isDark ? 'border-gray-800/80' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-primary-500" />
              <h2 className={`text-lg sm:text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {onlySaved
                  ? isEn
                    ? 'Saved articles'
                    : 'Artículos guardados'
                  : selectedCategory === ALL_CATEGORIES
                    ? isEn
                      ? 'All guides'
                      : 'Todas las guías'
                    : selectedCategory}
              </h2>
              <span
                className={`text-xs font-mono tabular-nums ${
                  isDark ? 'text-gray-400' : 'text-slate-500'
                }`}
              >
                · {filteredArticles.length}
              </span>
            </div>
          </div>

          {filteredArticles.length === 0 ? (
            <div
              className={`p-12 text-center rounded-2xl border ${
                isDark ? 'bg-gray-900/40 border-gray-800' : 'bg-white border-slate-200'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-primary-500/10 text-primary-500 flex items-center justify-center mx-auto mb-4">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className={`text-lg font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {onlySaved
                  ? isEn
                    ? "You haven't saved any articles yet"
                    : 'Todavía no guardaste artículos'
                  : isEn
                    ? 'No articles found'
                    : 'No se encontraron artículos'}
              </h3>
              <p className={`text-sm max-w-md mx-auto mb-6 ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                {onlySaved
                  ? isEn
                    ? 'Open any guide and tap "Save" to keep it handy here.'
                    : 'Abrí cualquier guía y tocá "Guardar" para tenerla a mano acá.'
                  : isEn
                    ? 'Try clearing your filters or searching with a different keyword.'
                    : 'Probá limpiando los filtros o usando otro término de búsqueda.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedCategory(ALL_CATEGORIES)
                  setOnlySaved(false)
                }}
                className="px-4 py-2 bg-primary-gradient text-white rounded-xl text-xs font-semibold shadow-primary cursor-pointer"
              >
                {isEn ? 'View all guides' : 'Ver todas las guías'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredArticles.map((article) => (
                <article
                  key={article.id}
                  onMouseMove={handleSpotlightMove}
                  onClick={() => openArticle(article)}
                  className={`group relative overflow-hidden rounded-2xl border flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 cursor-pointer ${
                    isDark
                      ? 'bg-gray-900/60 border-gray-800 hover:border-primary-500/50 hover:bg-gray-900'
                      : 'bg-white border-slate-200 hover:border-primary-500/60 shadow-xs hover:shadow-md'
                  }`}
                >
                  <SpotlightOverlay isDark={isDark} />
                  <div className="relative z-10 p-6">
                    {/* Metadata limpia sin pills */}
                    <div
                      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs mb-4 ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      <span className={`font-semibold ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
                        {article.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{article.readTime}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(article.date).toLocaleDateString(isEn ? 'en-US' : 'es-AR', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>

                    <h3
                      className={`text-lg font-bold mb-2.5 leading-snug transition-colors line-clamp-2 ${
                        isDark
                          ? 'text-white group-hover:text-primary-400'
                          : 'text-slate-900 group-hover:text-primary-600'
                      }`}
                    >
                      {article.title}
                    </h3>

                    <p
                      className={`text-sm leading-relaxed mb-5 line-clamp-3 ${
                        isDark ? 'text-gray-400' : 'text-slate-600'
                      }`}
                    >
                      {article.excerpt}
                    </p>

                    {article.tags && article.tags.length > 0 && (
                      <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-slate-500'}`}>
                        {article.tags.slice(0, 3).map((t) => `#${t}`).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div
                    className={`relative z-10 px-6 py-4 border-t flex items-center justify-between text-xs font-semibold ${
                      isDark
                        ? 'border-gray-800/80 text-primary-400 group-hover:text-white'
                        : 'border-slate-100 text-primary-600 group-hover:text-primary-700'
                    }`}
                  >
                    <span>{isEn ? 'Read full guide' : 'Leer guía completa'}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Bloque de Suscripción Newsletter + Diagnóstico (100% público y funcional) */}
          <div
            className={`mt-16 p-7 sm:p-10 rounded-2xl border transition-colors ${
              isDark ? 'bg-gray-900/70 border-gray-800' : 'bg-white border-slate-200 shadow-lg shadow-slate-200/50'
            }`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6">
                <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
                  {isEn ? 'Biweekly newsletter' : 'Newsletter quincenal'}
                </p>
                <h3 className={`text-2xl font-bold mb-2 [text-wrap:balance] ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {isEn
                    ? 'Get practical automation & applied AI guides in your inbox'
                    : 'Recibí guías prácticas de automatización e IA aplicada'}
                </h3>
                <p className={`text-sm leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
                  {isEn
                    ? 'A concise biweekly digest with real workflows, battle-tested tools, and templates for your business. Zero spam.'
                    : 'Un resumen concreto cada dos semanas con flujos reales, herramientas probadas y plantillas listas para tu negocio. Sin spam.'}
                </p>
              </div>

              <div className="lg:col-span-6">
                <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-3" noValidate>
                  <input
                    type="text"
                    name="company_website"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    className="hidden"
                    value={newsletterWebsite}
                    onChange={(e) => setNewsletterWebsite(e.target.value)}
                  />
                  <div className="relative flex-1">
                    <Mail
                      className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                        isDark ? 'text-gray-500' : 'text-slate-400'
                      }`}
                    />
                    <input
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder={isEn ? 'you@email.com' : 'tu@email.com'}
                      aria-label={isEn ? 'Email for newsletter subscription' : 'Email para suscribirse al newsletter'}
                      required
                      className={`w-full pl-10 pr-4 py-3 rounded-xl border text-sm outline-none transition-colors ${
                        isDark
                          ? 'bg-gray-950 border-gray-800 text-white placeholder:text-gray-500 focus:border-primary-500'
                          : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:bg-white'
                      }`}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={newsletterLoading}
                    className="px-6 py-3 bg-primary-gradient hover:brightness-110 text-white rounded-xl text-sm font-semibold shadow-primary transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {newsletterLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{isEn ? 'Subscribing...' : 'Suscribiendo...'}</span>
                      </>
                    ) : (
                      <>
                        <span>{isEn ? 'Subscribe' : 'Suscribirme'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                {isTurnstileEnabled && (
                  <div className="mt-3">
                    <TurnstileWidget
                      action="newsletter"
                      onTokenChange={setNewsletterTurnstileToken}
                      resetSignal={newsletterTurnstileReset}
                      size="compact"
                    />
                  </div>
                )}

                {newsletterStatus && (
                  <p
                    className={`mt-2.5 text-xs flex items-center gap-1.5 ${
                      newsletterStatus.type === 'success' ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  >
                    {newsletterStatus.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{newsletterStatus.message}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      <WhatsAppButton />
      <MobileStickyCTA />
    </div>
  )
}
