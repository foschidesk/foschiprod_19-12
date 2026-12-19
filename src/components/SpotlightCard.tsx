import { type ReactNode, type MouseEvent } from 'react'
import { useTheme } from '../context/ThemeContext'

export function handleSpotlightMove(e: MouseEvent<HTMLElement>) {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return
  }
  const rect = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`)
  e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`)
}

export function SpotlightOverlay({
  isDark,
  groupClass = 'group-hover:opacity-100',
}: {
  isDark: boolean
  groupClass?: string
}) {
  const spotlightBg = isDark
    ? 'radial-gradient(420px circle at var(--spot-x, 50%) var(--spot-y, 50%), color-mix(in srgb, var(--primary-500, #f97316) 14%, transparent), transparent 70%)'
    : 'radial-gradient(420px circle at var(--spot-x, 50%) var(--spot-y, 50%), color-mix(in srgb, var(--primary-500, #f97316) 9%, transparent), transparent 70%)'

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 ${groupClass}`}
      style={{ background: spotlightBg }}
    />
  )
}

interface SpotlightCardProps {
  children: ReactNode
  className?: string
  onClick?: () => void
  as?: 'div' | 'button'
  type?: 'button' | 'submit' | 'reset'
}

export default function SpotlightCard({
  children,
  className = '',
  onClick,
  as = 'div',
  type = 'button',
}: SpotlightCardProps) {
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  if (as === 'button') {
    return (
      <button
        type={type}
        onClick={onClick}
        onMouseMove={handleSpotlightMove}
        className={`relative overflow-hidden group ${className}`}
      >
        <SpotlightOverlay isDark={isDark} />
        <div className="relative z-10 h-full">{children}</div>
      </button>
    )
  }

  return (
    <div onMouseMove={handleSpotlightMove} className={`relative overflow-hidden group/spot ${className}`}>
      <SpotlightOverlay isDark={isDark} groupClass="group-hover/spot:opacity-100" />
      <div className="relative z-10 h-full flex flex-col justify-between">{children}</div>
    </div>
  )
}
