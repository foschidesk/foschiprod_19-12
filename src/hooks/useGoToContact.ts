import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES, useAuth } from '../context/AuthContext'
import { savePendingContactService, type SelectContactServiceDetail } from '../utils/appEvents'

export function prefetchContactPage(): void {
  void import('../components/ContactPage')
}

export function useGoToContact() {
  const navigate = useNavigate()
  const { setActiveView } = useAuth()

  return useCallback(
    (detail?: SelectContactServiceDetail) => {
      setActiveView('contact')
      if (detail?.service) {
        savePendingContactService(detail)
      }
      const targetUrl = detail?.service
        ? `${ROUTES.contact}?servicio=${encodeURIComponent(detail.service)}`
        : ROUTES.contact

      navigate(targetUrl, {
        state: detail?.service ? { preselectService: detail } : undefined,
      })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [navigate, setActiveView],
  )
}
