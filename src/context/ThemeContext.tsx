import React, { createContext, useContext, useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'

interface ThemeContextType {
  theme: Theme
  toggleTheme: () => void
  setTheme: (theme: Theme) => void
}

const THEME_STORAGE_KEY = 'foschidesk_theme'
const LEGACY_THEME_STORAGE_KEY = 'techbridge_theme'
const APPEARANCE_STORAGE_KEY = 'foschidesk_site_appearance'

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem(LEGACY_THEME_STORAGE_KEY)
      if (saved === 'dark' || saved === 'light') {
        localStorage.setItem(THEME_STORAGE_KEY, saved)
        localStorage.removeItem(LEGACY_THEME_STORAGE_KEY)
        return saved
      }
      const appearanceRaw = localStorage.getItem(APPEARANCE_STORAGE_KEY)
      if (appearanceRaw) {
        const parsed = JSON.parse(appearanceRaw) as { defaultTheme?: string }
        if (parsed?.defaultTheme === 'dark' || parsed?.defaultTheme === 'light') {
          return parsed.defaultTheme
        }
      }
    } catch (e) {
      // localStorage might fail in restricted iframe environments
    }
    // Default to dark mode for FoschiDesk_ brand
    return 'dark'
  })

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch (e) {
      // ignore storage error
    }

    const root = document.documentElement
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (theme === 'dark') {
      root.classList.add('dark')
      root.classList.remove('light')
      root.setAttribute('data-theme', 'dark')
      root.style.colorScheme = 'dark'
      metaTheme?.setAttribute('content', '#020617')
    } else {
      root.classList.add('light')
      root.classList.remove('dark')
      root.setAttribute('data-theme', 'light')
      root.style.colorScheme = 'light'
      metaTheme?.setAttribute('content', '#f8fafc')
    }
  }, [theme])

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme)
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
