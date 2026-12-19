import { useState, useEffect } from 'react'
import { ArrowRight, BookOpen } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { m, useReducedMotion } from 'framer-motion'
import { fetchPublicBlogPreview } from '../services/publicAnalytics'
import { ROUTES, useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import { APP_EVENTS } from '../utils/appEvents'
import { handleSpotlightMove, SpotlightOverlay } from './SpotlightCard'

interface PreviewArticle {
  id: string | number
  slug?: string
  title: string
  excerpt: string
  category: string
  readTime: string
  date: string
}

const FALLBACK_ARTICLES_BY_LANG: Record<Language, PreviewArticle[]> = {
  es: [
    {
      id: 1,
      title: 'Cómo un Chatbot con IA puede Aumentar tus Ventas un 40%',
      excerpt:
        'Descubrí cómo los agentes de IA están transformando la atención al cliente y generando más ventas de forma automática.',
      category: 'Inteligencia Artificial',
      readTime: '5 min',
      date: '2024-01-15',
    },
    {
      id: 2,
      title: '5 Automatizaciones que Todo Pequeño Negocio Necesita',
      excerpt:
        'Dejá de perder tiempo en tareas repetitivas. Estas automatizaciones ordenan tus ventas, stock y seguimiento.',
      category: 'Automatización',
      readTime: '7 min',
      date: '2024-01-10',
    },
    {
      id: 3,
      title: 'Por Qué tu Negocio Necesita una Web Profesional en 2024',
      excerpt:
        'Tener solo redes sociales ya no alcanza. Descubrí por qué una web propia es tu mejor activo digital.',
      category: 'Desarrollo Web',
      readTime: '6 min',
      date: '2024-01-05',
    },
  ],
  en: [
    {
      id: 1,
      title: 'How an AI Chatbot Can Lift Your Sales by 40%',
      excerpt:
        'Discover how AI agents transform customer support and generate qualified sales around the clock.',
      category: 'Artificial Intelligence',
      readTime: '5 min',
      date: '2024-01-15',
    },
    {
      id: 2,
      title: '5 Automations Every Small Business Needs',
      excerpt:
        'Stop losing hours on repetitive manual entry. These workflows keep sales, inventory, and follow-ups on autopilot.',
      category: 'Automation',
      readTime: '7 min',
      date: '2024-01-10',
    },
    {
      id: 3,
      title: 'Why Your Business Needs a High-Converting Website',
      excerpt:
        'Social media alone is no longer enough. Learn why an owned website remains your strongest digital asset.',
      category: 'Web Engineering',
      readTime: '6 min',
      date: '2024-01-05',
    },
  ],
}

export default function BlogPreview() {
  const { theme } = useTheme()
  const { lang, isEn } = useLanguage()
  const isDark = theme === 'dark'
  const shouldReduceMotion = useReducedMotion()
  const navigate = useNavigate()
  const { setActiveView } = useAuth()

  const fallbackArticles = FALLBACK_ARTICLES_BY_LANG[lang]
  const [dbArticles, setDbArticles] = useState<PreviewArticle[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    const loadLatest = async () => {
      try {
        const fetched = await fetchPublicBlogPreview(3)
        if (!active) return
        if (fetched && fetched.length > 0) {
          const mapped: PreviewArticle[] = fetched.slice(0, 3).map((item) => ({
            id: item.id,
            slug: item.slug,
            title: item.title,
            excerpt: item.excerpt || item.content.slice(0, 150) + '...',
            category: item.category || (isEn ? 'Artificial Intelligence' : 'Inteligencia Artificial'),
            readTime: item.read_time || '5 min',
            date: item.created_at || new Date().toISOString(),
          }))
          setDbArticles(mapped)
        }
      } catch {
        // Fallback silencioso a artículos iniciales
      } finally {
        if (active) setLoading(false)
      }
    }

    loadLatest()

    const handleCreated = () => {
      loadLatest()
    }
    window.addEventListener(APP_EVENTS.ARTICLE_CREATED, handleCreated)
    return () => {
      active = false
      window.removeEventListener(APP_EVENTS.ARTICLE_CREATED, handleCreated)
    }
  }, [isEn])

  const articles: PreviewArticle[] =
    dbArticles && dbArticles.length > 0
      ? dbArticles.length < 3
        ? [
            ...dbArticles,
            ...fallbackArticles
              .filter(
                (f) =>
                  !dbArticles.some(
                    (m) => m.title.toLowerCase().trim() === f.title.toLowerCase().trim()
                  )
              )
              .slice(0, 3 - dbArticles.length),
          ]
        : dbArticles
      : fallbackArticles

  const openBlog = (article?: PreviewArticle) => {
    setActiveView('blog')
    navigate(ROUTES.blog, {
      state: article
        ? {
            selectedArticleId: article.id,
            selectedSlug: article.slug,
            selectedTitle: article.title,
          }
        : undefined,
    })
  }

  return (
    <section id="blog-preview" className="py-24 relative transition-colors">
      <div
        className={`absolute inset-0 transition-colors ${
          isDark
            ? 'bg-gradient-to-b from-gray-950 via-gray-900/30 to-gray-950'
            : 'bg-gradient-to-b from-slate-50 via-white to-slate-100'
        }`}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p
              className={`text-xs font-mono uppercase tracking-wider font-semibold mb-3 ${
                isDark ? 'text-primary-400' : 'text-primary-600'
              }`}
            >
              {isEn ? 'RESOURCES & GUIDES' : 'RECURSOS & GUÍAS'}
            </p>
            <h2
              className={`text-3xl sm:text-4xl font-bold tracking-tight [text-wrap:balance] ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              {isEn ? (
                <>
                  Practical ideas to apply{' '}
                  <span className="text-primary-gradient">tech & AI today</span>
                </>
              ) : (
                <>
                  Ideas prácticas para aplicar{' '}
                  <span className="text-primary-gradient">tecnología e IA hoy</span>
                </>
              )}
            </h2>
          </div>

          <button
            type="button"
            onMouseEnter={() => void import('./BlogPage')}
            onFocus={() => void import('./BlogPage')}
            onClick={() => openBlog()}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto ${
              isDark
                ? 'border-gray-800 bg-gray-900/70 text-gray-200 hover:border-primary-500/50 hover:text-white'
                : 'border-slate-300 bg-white text-slate-800 hover:border-primary-500 hover:text-primary-700 shadow-xs'
            }`}
          >
            <BookOpen className="w-4 h-4 text-primary-500" />
            <span>{isEn ? 'View all articles' : 'Ver todos los artículos'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {articles.map((article, idx) => (
            <m.button
              key={article.id}
              type="button"
              onMouseEnter={() => void import('./BlogPage')}
              onClick={() => openBlog(article)}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.35,
                delay: shouldReduceMotion ? 0 : idx * 0.05,
                ease: [0.16, 1, 0.3, 1],
              }}
              onMouseMove={handleSpotlightMove}
              className={`group relative overflow-hidden text-left rounded-2xl border p-6 flex flex-col justify-between transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                loading ? 'opacity-90' : 'opacity-100'
              } ${
                isDark
                  ? 'bg-gray-900/60 border-gray-800 hover:border-primary-500/50 hover:bg-gray-900'
                  : 'bg-white border-slate-200 hover:border-primary-500/60 shadow-xs hover:shadow-md'
              }`}
            >
              <SpotlightOverlay isDark={isDark} />
              <div className="relative z-10">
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
                  className={`text-lg font-bold leading-snug mb-3 transition-colors line-clamp-2 ${
                    isDark
                      ? 'text-white group-hover:text-primary-400'
                      : 'text-slate-900 group-hover:text-primary-600'
                  }`}
                >
                  {article.title}
                </h3>

                <p
                  className={`text-sm leading-relaxed mb-6 line-clamp-3 ${
                    isDark ? 'text-gray-400' : 'text-slate-600'
                  }`}
                >
                  {article.excerpt}
                </p>
              </div>

              <div
                className={`relative z-10 pt-4 border-t flex items-center justify-between text-xs font-semibold ${
                  isDark
                    ? 'border-gray-800/80 text-primary-400 group-hover:text-white'
                    : 'border-slate-100 text-primary-600 group-hover:text-primary-700'
                }`}
              >
                <span>{isEn ? 'Read full guide' : 'Leer guía completa'}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </m.button>
          ))}
        </div>
      </div>
    </section>
  )
}
