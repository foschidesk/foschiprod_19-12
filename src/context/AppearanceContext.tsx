import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_SITE_APPEARANCE,
  PALETTE_PRESETS,
  resolveActivePaletteColors,
  sanitizeAppearanceConfig,
  type SiteAppearanceConfig,
} from '../types/appearance'
import {
  appearanceService,
  cacheAppearance,
  getCachedAppearance,
} from '../services/appearanceService'

interface AppearanceContextType {
  publishedAppearance: SiteAppearanceConfig
  activeAppearance: SiteAppearanceConfig
  isPreviewing: boolean
  isLoading: boolean
  source: 'database' | 'cache' | 'default'
  tableMissing: boolean
  setPreviewAppearance: (config: SiteAppearanceConfig | null) => void
  saveAppearance: (
    config: SiteAppearanceConfig,
    userId?: string,
  ) => Promise<{ success: boolean; config: SiteAppearanceConfig; tableMissing?: boolean; error?: string }>
  resetAppearance: (
    userId?: string,
  ) => Promise<{ success: boolean; config: SiteAppearanceConfig; tableMissing?: boolean; error?: string }>
  refreshAppearance: () => Promise<void>
}

const AppearanceContext = createContext<AppearanceContextType | undefined>(undefined)

export function applyAppearanceToDOM(rawConfig: SiteAppearanceConfig): void {
  if (typeof document === 'undefined') return
  const config = sanitizeAppearanceConfig(rawConfig)
  const colors = resolveActivePaletteColors(config)
  const root = document.documentElement

  root.setAttribute('data-palette', config.paletteId)
  root.setAttribute('data-radius', config.borderRadius)
  root.setAttribute('data-surface', config.surfaceStyle)
  root.setAttribute('data-grid', config.gridPattern)
  root.setAttribute('data-heading-style', config.headingStyle)
  root.setAttribute('data-font-scale', config.fontScale)
  root.setAttribute('data-cursor-blink', String(config.cursorBlink))

  root.style.setProperty('--primary-400', colors.primary400)
  root.style.setProperty('--primary-500', colors.primary500)
  root.style.setProperty('--primary-600', colors.primary600)
  root.style.setProperty('--primary-700', colors.primary700)
  root.style.setProperty(
    '--primary-gradient',
    `linear-gradient(135deg, ${colors.primary500} 0%, ${colors.primary600} 100%)`,
  )
}

export function getPresetPreviewColors(paletteId: SiteAppearanceConfig['paletteId'], customColors: SiteAppearanceConfig['customColors']) {
  if (paletteId === 'custom') return customColors
  return PALETTE_PRESETS.find((p) => p.id === paletteId)?.colors || DEFAULT_SITE_APPEARANCE.customColors
}

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [publishedAppearance, setPublishedAppearance] = useState<SiteAppearanceConfig>(() =>
    getCachedAppearance(),
  )
  const [previewAppearance, setPreviewAppearanceState] = useState<SiteAppearanceConfig | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [source, setSource] = useState<'database' | 'cache' | 'default'>('cache')
  const [tableMissing, setTableMissing] = useState(false)

  const activeAppearance = previewAppearance ?? publishedAppearance

  useEffect(() => {
    applyAppearanceToDOM(activeAppearance)
  }, [activeAppearance])

  const refreshAppearance = useCallback(async () => {
    setIsLoading(true)
    try {
      const result = await appearanceService.fetchPublished()
      setPublishedAppearance(result.config)
      setSource(result.source)
      setTableMissing(Boolean(result.tableMissing))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshAppearance()
  }, [refreshAppearance])

  const setPreviewAppearance = useCallback((config: SiteAppearanceConfig | null) => {
    setPreviewAppearanceState(config ? sanitizeAppearanceConfig(config) : null)
  }, [])

  const saveAppearance = useCallback(async (draft: SiteAppearanceConfig, userId?: string) => {
    const res = await appearanceService.savePublished(draft, userId)
    setPublishedAppearance(res.config)
    setPreviewAppearanceState(null)
    cacheAppearance(res.config)
    if (res.success) {
      setSource('database')
      setTableMissing(false)
    } else if (res.tableMissing) {
      setSource('cache')
      setTableMissing(true)
    }
    return res
  }, [])

  const resetAppearance = useCallback(
    async (userId?: string) => {
      return saveAppearance(DEFAULT_SITE_APPEARANCE, userId)
    },
    [saveAppearance],
  )

  const value = useMemo<AppearanceContextType>(
    () => ({
      publishedAppearance,
      activeAppearance,
      isPreviewing: previewAppearance !== null,
      isLoading,
      source,
      tableMissing,
      setPreviewAppearance,
      saveAppearance,
      resetAppearance,
      refreshAppearance,
    }),
    [
      publishedAppearance,
      activeAppearance,
      previewAppearance,
      isLoading,
      source,
      tableMissing,
      setPreviewAppearance,
      saveAppearance,
      resetAppearance,
      refreshAppearance,
    ],
  )

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>
}

export function useAppearance(): AppearanceContextType {
  const ctx = useContext(AppearanceContext)
  if (!ctx) {
    throw new Error('useAppearance debe utilizarse dentro de AppearanceProvider')
  }
  return ctx
}
