import { useId } from 'react'
import { useTheme } from '../context/ThemeContext'

interface BrandLogoProps {
  variant?: 'full' | 'icon'
  tone?: 'auto' | 'light' | 'dark' | 'monochrome'
  size?: 'sm' | 'md' | 'lg'
  framed?: boolean
  subtitle?: string
  className?: string
}

const SIZE_CONFIG = {
  sm: {
    icon: 'w-7 h-7',
    framedBox: 'w-8 h-8 rounded-[8px]',
    text: 'text-base sm:text-lg',
    subtitle: 'text-[10px]',
    gap: 'gap-3.5',
    clearSpace: 'p-1.5',
  },
  md: {
    icon: 'w-8 h-8',
    framedBox: 'w-9 h-9 rounded-[9px]',
    text: 'text-xl',
    subtitle: 'text-[10px]',
    gap: 'gap-4',
    clearSpace: 'p-2',
  },
  lg: {
    icon: 'w-10 h-10',
    framedBox: 'w-11 h-11 rounded-[11px]',
    text: 'text-2xl sm:text-3xl',
    subtitle: 'text-[11px]',
    gap: 'gap-5',
    clearSpace: 'p-2.5',
  },
}

export default function BrandLogo({
  variant = 'full',
  tone = 'auto',
  size = 'md',
  framed = false,
  subtitle,
  className = '',
}: BrandLogoProps) {
  const { theme } = useTheme()
  const gradientId = useId().replace(/:/g, '')
  const sizes = SIZE_CONFIG[size]

  const resolvedTone =
    tone === 'auto' ? (theme === 'dark' ? 'dark' : 'light') : tone

  const isDarkSurface = framed || resolvedTone === 'dark'
  const isMono = resolvedTone === 'monochrome'

  // Paleta Oficial A: #f97316 -> #ef4444 (compatible con variantes CSS)
  const fFill = isMono ? 'currentColor' : isDarkSurface ? '#ffffff' : '#0f172a'

  const officialTileSvg = (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${framed ? sizes.framedBox : sizes.icon} shrink-0 transition-transform duration-300 group-hover:scale-105`}
      aria-hidden="true"
    >
      {!isMono && (
        <defs>
          <linearGradient
            id={`fg-${gradientId}`}
            x1="12"
            y1="48"
            x2="32"
            y2="64"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" style={{ stopColor: 'var(--primary-500, #f97316)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--primary-600, #ef4444)' }} />
          </linearGradient>
        </defs>
      )}
      {framed ? (
        <>
          <rect width="64" height="64" rx="16" fill="#0f172a" />
          <g transform="translate(4, 4) scale(0.875)">
            <path d="M12 0 H52 L44 16 H28 V28 H44 L36 44 H12 V0 Z" fill="#ffffff" />
            <path
              d="M12 48 H32 L24 64 H12 V48 Z"
              fill={isMono ? '#ffffff' : `url(#fg-${gradientId})`}
              opacity={isMono ? 0.65 : 1}
            />
          </g>
        </>
      ) : (
        <>
          <rect width="64" height="64" rx="16" fill={isDarkSurface ? '#0f172a' : 'transparent'} />
          <g transform={isDarkSurface ? 'translate(4, 4) scale(0.875)' : undefined}>
            <path d="M12 0 H52 L44 16 H28 V28 H44 L36 44 H12 V0 Z" fill={fFill} />
            <path
              d="M12 48 H32 L24 64 H12 V48 Z"
              fill={isMono ? 'currentColor' : `url(#fg-${gradientId})`}
              opacity={isMono ? 0.65 : 1}
            />
          </g>
        </>
      )}
    </svg>
  )

  return (
    <div
      className={`inline-flex items-center ${sizes.gap} ${
        framed ? sizes.clearSpace : ''
      } select-none ${className}`}
    >
      {officialTileSvg}

      {variant === 'full' && (
        <div className="flex flex-col leading-none">
          <span
            className={`${sizes.text} font-sans font-extrabold tracking-tight leading-tight ${
              isMono
                ? 'text-current'
                : resolvedTone === 'dark'
                  ? 'text-[#f8fafc]'
                  : 'text-[#0f172a]'
            }`}
          >
            FoschiDesk
            <span
              className={`font-mono ${
                isMono
                  ? 'opacity-70'
                  : 'text-primary-gradient animate-blink inline-block'
              }`}
            >
              _
            </span>
          </span>
          {subtitle && (
            <span
              className={`${sizes.subtitle} font-mono uppercase font-semibold tracking-wider mt-1 ${
                resolvedTone === 'dark' ? 'text-primary-400' : 'text-primary-700'
              }`}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
