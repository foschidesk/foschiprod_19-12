import { useState, useEffect } from 'react'
import { ArrowLeft, Share2, Bookmark, Check, ArrowRight } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'
import { analyticsService } from '../services/backend'
import { isPostSaved, toggleSavedPostId } from '../utils/blogBookmarks'
import { type SelectContactServiceDetail } from '../utils/appEvents'
import { prefetchContactPage, useGoToContact } from '../hooks/useGoToContact'

export interface BlogArticleItem {
  id: number | string
  title: string
  excerpt: string
  content: string
  category: string
  readTime: string
  date: string
  image: string
  tags: string[]
  slug?: string
}

interface BlogPostProps {
  post: BlogArticleItem
  onBack: () => void
  onBookmarkChange?: (savedIds: string[]) => void
}

function mapCategoryToService(category: string, isEn: boolean): SelectContactServiceDetail {
  const lower = category.toLowerCase()
  if (
    lower.includes('inteligencia') ||
    lower.includes('artificial') ||
    lower === 'ai' ||
    lower.includes(' ia') ||
    lower.includes('ia ')
  ) {
    return {
      service: 'ia',
      label: isEn ? 'AI Agent / Chatbot' : 'Agente IA / Chatbot',
      messageHint: isEn
        ? 'I read an Artificial Intelligence guide on the blog and want to explore how to apply it in my business.'
        : 'Leí una guía sobre Inteligencia Artificial en el blog y quiero evaluar cómo aplicarla en mi negocio.',
    }
  }
  if (lower.includes('auto')) {
    return {
      service: 'automatizacion',
      label: isEn ? 'Automation' : 'Automatización',
      messageHint: isEn
        ? 'I read the article on workflow automation and would like to streamline repetitive tasks in my company.'
        : 'Leí el artículo sobre automatizaciones y me gustaría ordenar procesos repetitivos en mi empresa.',
    }
  }
  if (lower.includes('web')) {
    return {
      service: 'web',
      label: isEn ? 'Website' : 'Página Web',
      messageHint: isEn
        ? 'I read the web development guide and want a quote for a professional website for my business.'
        : 'Leí la guía sobre desarrollo web y quiero cotizar un sitio profesional para mi negocio.',
    }
  }
  return {
    service: 'consultoria',
    label: isEn ? 'Consulting' : 'Consultoría',
    messageHint: isEn
      ? 'I read an article on the FoschiDesk_ blog and want to book a diagnosis for my project.'
      : 'Leí un artículo en el blog de FoschiDesk_ y quiero agendar un diagnóstico para mi proyecto.',
  }
}

export default function BlogPost({ post, onBack, onBookmarkChange }: BlogPostProps) {
  const { theme } = useTheme()
  const { isEn } = useLanguage()
  const isDark = theme === 'dark'
  const goToContact = useGoToContact()

  const [saved, setSaved] = useState(() => isPostSaved(post.id))
  const [copiedShare, setCopiedShare] = useState(false)

  useEffect(() => {
    setSaved(isPostSaved(post.id))
  }, [post.id])

  const handleShare = async () => {
    const postParam = encodeURIComponent(post.slug || String(post.id))
    const shareUrl = `${window.location.origin}/blog?post=${postParam}`

    analyticsService.trackEvent('blog_post_share', '/blog', {
      title: post.title,
      slug: post.slug || String(post.id),
    })

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: post.title,
          text: post.excerpt,
          url: shareUrl,
        })
        return
      } catch {
        // Fallback al portapapeles si el usuario cancela o no está permitido en iframe
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopiedShare(true)
      window.setTimeout(() => setCopiedShare(false), 2500)
    } catch {
      setCopiedShare(false)
    }
  }

  const handleToggleSave = () => {
    const result = toggleSavedPostId(post.id)
    setSaved(result.saved)
    onBookmarkChange?.(result.all)
    analyticsService.trackEvent('blog_post_bookmark', '/blog', {
      title: post.title,
      saved: result.saved,
    })
  }

  const handleDiagnosticCTA = () => {
    const detail = mapCategoryToService(post.category, isEn)
    analyticsService.trackEvent('cta_click', '/blog', {
      source: 'blog_post_cta',
      service: detail.service,
    })
    goToContact(detail)
  }

  const renderInlineFormatting = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*)/)
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {part.slice(2, -2)}
          </strong>
        )
      }
      const italicParts = part.split(/(\*[^*]+\*)/)
      return italicParts.map((ip, j) => {
        if (ip.startsWith('*') && ip.endsWith('*') && !ip.startsWith('**')) {
          return (
            <em key={`${i}-${j}`} className={isDark ? 'text-primary-400' : 'text-primary-700'}>
              {ip.slice(1, -1)}
            </em>
          )
        }
        return <span key={`${i}-${j}`}>{ip}</span>
      })
    })
  }

  const renderContent = (content: string) => {
    const lines = content.split('\n')
    let skippedTopH1 = false

    return lines.map((line, index) => {
      if (line.startsWith('# ')) {
        if (!skippedTopH1 && line.slice(2).trim().toLowerCase() === post.title.trim().toLowerCase()) {
          skippedTopH1 = true
          return null
        }
        return (
          <h2
            key={index}
            className={`text-2xl sm:text-3xl font-bold tracking-tight mt-8 mb-4 [text-wrap:balance] break-words ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {line.slice(2)}
          </h2>
        )
      }
      if (line.startsWith('## ')) {
        return (
          <h2
            key={index}
            className={`text-xl sm:text-2xl font-bold tracking-tight mt-9 mb-3 [text-wrap:balance] break-words ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {line.slice(3)}
          </h2>
        )
      }
      if (line.startsWith('### ')) {
        return (
          <h3
            key={index}
            className={`text-lg font-bold mt-6 mb-2 break-words ${isDark ? 'text-primary-400' : 'text-primary-700'}`}
          >
            {line.slice(4)}
          </h3>
        )
      }
      if (line.startsWith('- ')) {
        return (
          <li
            key={index}
            className={`ml-5 pl-1 mb-2 list-disc leading-relaxed break-words ${
              isDark ? 'text-gray-300' : 'text-slate-700'
            }`}
          >
            {renderInlineFormatting(line.slice(2))}
          </li>
        )
      }
      if (/^\d+\.\s/.test(line)) {
        return (
          <p
            key={index}
            className={`leading-relaxed mb-2.5 pl-1 break-words ${isDark ? 'text-gray-300' : 'text-slate-700'}`}
          >
            {renderInlineFormatting(line)}
          </p>
        )
      }
      if (line.startsWith('**') && line.endsWith('**')) {
        return (
          <p key={index} className={`font-semibold mt-5 mb-2 break-words ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {line.slice(2, -2)}
          </p>
        )
      }
      if (line.trim() === '') {
        return <div key={index} className="h-2" aria-hidden="true" />
      }
      return (
        <p key={index} className={`text-base leading-[1.75] mb-4 break-words ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
          {renderInlineFormatting(line)}
        </p>
      )
    })
  }

  return (
    <section className="py-8 sm:py-12 relative min-h-screen transition-colors">
      <div className="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBack}
          className={`inline-flex items-center gap-2 transition-colors mb-8 group text-sm font-semibold cursor-pointer ${
            isDark ? 'text-gray-400 hover:text-primary-400' : 'text-slate-600 hover:text-primary-600'
          }`}
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span>{isEn ? 'Back to all guides' : 'Volver a todas las guías'}</span>
        </button>

        <article
          className={`border rounded-2xl overflow-hidden transition-colors ${
            isDark ? 'bg-gray-900/65 border-gray-800' : 'bg-white border-slate-200 shadow-lg shadow-slate-200/50'
          }`}
        >
          <div className="p-6 sm:p-10 lg:p-12">
            {/* Metadata editorial limpia sin pills */}
            <div
              className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm mb-4 ${
                isDark ? 'text-gray-400' : 'text-slate-500'
              }`}
            >
              <span className={`font-semibold ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
                {post.category}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {isEn ? `${post.readTime} read` : `${post.readTime} de lectura`}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {new Date(post.date).toLocaleDateString(isEn ? 'en-US' : 'es-AR', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>

            <h1
              className={`text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.15] mb-5 [text-wrap:balance] ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
            >
              {post.title}
            </h1>

            <p
              className={`text-base sm:text-lg leading-relaxed pb-7 mb-7 border-b ${
                isDark ? 'text-gray-300 border-gray-800' : 'text-slate-600 border-slate-200'
              }`}
            >
              {post.excerpt}
            </p>

            {/* Cuerpo editorial */}
            <div className="max-w-[68ch]">{renderContent(post.content)}</div>

            {/* Etiquetas limpias sin cápsulas */}
            {post.tags && post.tags.length > 0 && (
              <div className={`mt-10 pt-6 border-t ${isDark ? 'border-gray-800' : 'border-slate-200'}`}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                  <span className={isDark ? 'text-gray-500' : 'text-slate-500'}>
                    {isEn ? 'Topics:' : 'Temas:'}
                  </span>
                  {post.tags.map((tag, idx) => (
                    <span
                      key={tag}
                      className={`font-medium ${isDark ? 'text-gray-300' : 'text-slate-700'}`}
                    >
                      #{tag}
                      {idx < post.tags.length - 1 ? '' : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Acciones reales de Compartir y Guardar */}
            <div
              className={`mt-6 pt-6 border-t flex flex-wrap items-center justify-between gap-3 ${
                isDark ? 'border-gray-800' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleShare}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    copiedShare
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                      : isDark
                        ? 'bg-gray-950 border-gray-800 text-gray-300 hover:text-white hover:border-primary-500/40'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:text-primary-700 hover:border-primary-500/40'
                  }`}
                >
                  {copiedShare ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                  <span>
                    {copiedShare ? (isEn ? 'Link copied' : 'Enlace copiado') : isEn ? 'Share' : 'Compartir'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleSave}
                  aria-pressed={saved}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    saved
                      ? isDark
                        ? 'border-primary-500/50 bg-primary-500/15 text-primary-400'
                        : 'border-primary-500 bg-primary-500/10 text-primary-700'
                      : isDark
                        ? 'bg-gray-950 border-gray-800 text-gray-300 hover:text-white hover:border-primary-500/40'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:text-primary-700 hover:border-primary-500/40'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                  <span>{saved ? (isEn ? 'Saved' : 'Guardado') : isEn ? 'Save' : 'Guardar'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onBack}
                className={`text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  isDark ? 'text-primary-400 hover:text-white' : 'text-primary-600 hover:text-primary-700'
                }`}
              >
                {isEn ? 'More articles →' : 'Más artículos →'}
              </button>
            </div>
          </div>
        </article>

        {/* CTA contextual de conversión */}
        <div
          className={`mt-10 p-7 sm:p-9 rounded-2xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-6 ${
            isDark ? 'bg-gray-900/70 border-gray-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="max-w-lg">
            <p className={`text-xs font-semibold mb-1.5 ${isDark ? 'text-primary-400' : 'text-primary-600'}`}>
              {isEn ? 'Practical application' : 'Aplicación práctica'}
            </p>
            <h3 className={`text-xl font-bold mb-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isEn
                ? 'Want to implement something similar in your business?'
                : '¿Querés implementar algo similar en tu negocio?'}
            </h3>
            <p className={`text-sm leading-relaxed ${isDark ? 'text-gray-400' : 'text-slate-600'}`}>
              {isEn
                ? 'In a free 30-minute call we review your current workflow and map out an actionable plan.'
                : 'En una charla gratuita de 30 minutos evaluamos tus procesos actuales y te mostramos un plan concreto.'}
            </p>
          </div>

          <button
            type="button"
            onMouseEnter={prefetchContactPage}
            onFocus={prefetchContactPage}
            onClick={handleDiagnosticCTA}
            className="px-6 py-3.5 bg-primary-gradient hover:brightness-110 text-white rounded-xl font-semibold text-sm shadow-primary transition-all inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{isEn ? 'Request free diagnosis' : 'Solicitar diagnóstico gratis'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  )
}
