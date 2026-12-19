// Hook compartido de navegación: desplaza suavemente a una sección de la
// landing o navega directamente a páginas dedicadas como /contacto.
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES, useAuth } from '../context/AuthContext'

export function useScrollToSection() {
  const navigate = useNavigate()
  const { setActiveView } = useAuth()

  return useCallback(
    (sectionId: string) => {
      const normalized = (sectionId || '').replace(/^#/, '').toLowerCase()

      if (normalized === 'contacto' || normalized === 'contact') {
        setActiveView('contact')
        navigate(ROUTES.contact)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }

      setActiveView('public')

      if (!normalized || normalized === 'inicio') {
        navigate(ROUTES.public)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }

      const scrollToWithRetry = (attemptsLeft = 18) => {
        const el = document.getElementById(normalized)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
          return
        }
        if (attemptsLeft > 0) {
          window.setTimeout(() => scrollToWithRetry(attemptsLeft - 1), 80)
        }
      }

      navigate(ROUTES.public)
      window.setTimeout(() => scrollToWithRetry(), 90)
    },
    [navigate, setActiveView],
  )
}
