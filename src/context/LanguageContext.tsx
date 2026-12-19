import React, { createContext, useContext, useEffect, useState } from 'react'

export type Language = 'es' | 'en'

interface LanguageContextType {
  lang: Language
  isEn: boolean
  setLang: (lang: Language) => void
  toggleLang: () => void
}

const LANGUAGE_STORAGE_KEY = 'foschidesk_lang'

const LanguageContext = createContext<LanguageContextType | undefined>(undefined)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY)
      if (saved === 'es' || saved === 'en') {
        return saved
      }
    } catch {
      // Ignore storage errors in restricted iframe environments
    }
    return 'es'
  })

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang)
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = lang
  }, [lang])

  const setLang = (next: Language) => {
    setLangState(next)
  }

  const toggleLang = () => {
    setLangState((prev) => (prev === 'es' ? 'en' : 'es'))
  }

  return (
    <LanguageContext.Provider value={{ lang, isEn: lang === 'en', setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider')
  }
  return context
}
