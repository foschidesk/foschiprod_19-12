interface MarkdownPreviewProps {
  content: string
  title: string
  isDark: boolean
}

function renderInlineMarkdown(text: string, isDark: boolean) {
  const parts = text.split(/(\*\*[^*]+\*\*)/)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
          {part.slice(2, -2)}
        </strong>
      )
    }
    const italicParts = part.split(/(\*[^*]+\*)/)
    return italicParts.map((ip, j) => {
      if (ip.startsWith('*') && ip.endsWith('*') && ip.length > 2 && !ip.startsWith('**')) {
        return (
          <em key={`${i}-${j}`} className={isDark ? 'text-cyan-300' : 'text-cyan-700'}>
            {ip.slice(1, -1)}
          </em>
        )
      }
      return <span key={`${i}-${j}`}>{ip}</span>
    })
  })
}

export function MarkdownPreview({ content, title, isDark }: MarkdownPreviewProps) {
  if (!content.trim()) {
    return (
      <div className={`py-10 text-center text-xs ${isDark ? 'text-gray-500' : 'text-slate-400'}`}>
        Escribí contenido en la pestaña «Escribir» para previsualizar el artículo.
      </div>
    )
  }

  const lines = content.split('\n')
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {title.trim() && (
        <h1 className={`text-xl font-bold pb-2 border-b ${isDark ? 'text-white border-gray-800' : 'text-slate-900 border-slate-200'}`}>
          {title}
        </h1>
      )}
      {lines.map((line, index) => {
        if (line.startsWith('### ')) {
          return (
            <h3 key={index} className={`text-base font-bold pt-3 ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`}>
              {line.slice(4)}
            </h3>
          )
        }
        if (line.startsWith('## ')) {
          return (
            <h2 key={index} className={`text-lg font-bold pt-4 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {line.slice(3)}
            </h2>
          )
        }
        if (line.startsWith('# ')) {
          if (line.slice(2).trim().toLowerCase() === title.trim().toLowerCase()) {
            return null
          }
          return (
            <h2 key={index} className={`text-xl font-bold pt-4 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {line.slice(2)}
            </h2>
          )
        }
        if (line.startsWith('- ')) {
          return (
            <li key={index} className={`ml-5 list-disc ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
              {renderInlineMarkdown(line.slice(2), isDark)}
            </li>
          )
        }
        if (/^\d+\.\s/.test(line)) {
          return (
            <p key={index} className={`pl-1 ${isDark ? 'text-gray-300' : 'text-slate-700'}`}>
              {renderInlineMarkdown(line, isDark)}
            </p>
          )
        }
        if (line.trim() === '') {
          return <div key={index} className="h-1.5" aria-hidden="true" />
        }
        return (
          <p key={index} className={isDark ? 'text-gray-300' : 'text-slate-700'}>
            {renderInlineMarkdown(line, isDark)}
          </p>
        )
      })}
    </div>
  )
}
