import { supabase, isSupabaseConfigured } from './supabase'
import {
  DEFAULT_SITE_APPEARANCE,
  sanitizeAppearanceConfig,
  type SiteAppearanceConfig,
} from '../types/appearance'

export const APPEARANCE_STORAGE_KEY = 'foschidesk_site_appearance'

interface SiteAppearanceRow {
  id: string
  palette_id: string
  custom_colors: Record<string, unknown>
  default_theme: string
  border_radius: string
  surface_style: string
  grid_pattern: string
  heading_style: string
  font_scale: string
  cursor_blink: boolean
  updated_at?: string | null
}

function mapRowToConfig(row: SiteAppearanceRow): SiteAppearanceConfig {
  return sanitizeAppearanceConfig({
    paletteId: row.palette_id,
    customColors: row.custom_colors,
    defaultTheme: row.default_theme,
    borderRadius: row.border_radius,
    surfaceStyle: row.surface_style,
    gridPattern: row.grid_pattern,
    headingStyle: row.heading_style,
    fontScale: row.font_scale,
    cursorBlink: row.cursor_blink,
    updatedAt: row.updated_at || undefined,
  })
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  const code = String(error.code || '')
  const msg = String(error.message || '').toLowerCase()
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('site_appearance_settings') && (msg.includes('does not exist') || msg.includes('could not find'))
  )
}

export function getCachedAppearance(): SiteAppearanceConfig {
  try {
    if (typeof window === 'undefined') return DEFAULT_SITE_APPEARANCE
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY)
    if (!raw) return DEFAULT_SITE_APPEARANCE
    const parsed = JSON.parse(raw)
    return sanitizeAppearanceConfig(parsed)
  } catch {
    return DEFAULT_SITE_APPEARANCE
  }
}

export function cacheAppearance(config: SiteAppearanceConfig): void {
  try {
    if (typeof window === 'undefined') return
    const safe = sanitizeAppearanceConfig(config)
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(safe))
  } catch {
    // Ignore storage quota or restricted iframe errors
  }
}

export const appearanceService = {
  async fetchPublished(): Promise<{
    config: SiteAppearanceConfig
    source: 'database' | 'cache' | 'default'
    tableMissing?: boolean
  }> {
    const cached = getCachedAppearance()
    const hasCache =
      typeof window !== 'undefined' && Boolean(window.localStorage.getItem(APPEARANCE_STORAGE_KEY))

    if (!isSupabaseConfigured) {
      return {
        config: hasCache ? cached : DEFAULT_SITE_APPEARANCE,
        source: hasCache ? 'cache' : 'default',
      }
    }

    try {
      const { data, error } = await supabase
        .from('site_appearance_settings')
        .select(
          'id, palette_id, custom_colors, default_theme, border_radius, surface_style, grid_pattern, heading_style, font_scale, cursor_blink, updated_at'
        )
        .eq('id', 'global')
        .maybeSingle()

      if (error) {
        if (isMissingTableError(error)) {
          return {
            config: hasCache ? cached : DEFAULT_SITE_APPEARANCE,
            source: hasCache ? 'cache' : 'default',
            tableMissing: true,
          }
        }
        return {
          config: hasCache ? cached : DEFAULT_SITE_APPEARANCE,
          source: hasCache ? 'cache' : 'default',
        }
      }

      if (!data) {
        return {
          config: hasCache ? cached : DEFAULT_SITE_APPEARANCE,
          source: hasCache ? 'cache' : 'default',
        }
      }

      const config = mapRowToConfig(data as SiteAppearanceRow)
      cacheAppearance(config)
      return { config, source: 'database' }
    } catch {
      return {
        config: hasCache ? cached : DEFAULT_SITE_APPEARANCE,
        source: hasCache ? 'cache' : 'default',
      }
    }
  },

  async savePublished(
    draft: SiteAppearanceConfig,
    userId?: string,
  ): Promise<{
    success: boolean
    config: SiteAppearanceConfig
    tableMissing?: boolean
    error?: string
  }> {
    const safe = sanitizeAppearanceConfig(draft)
    const nowIso = new Date().toISOString()
    const withTimestamp: SiteAppearanceConfig = { ...safe, updatedAt: nowIso }

    if (!isSupabaseConfigured) {
      cacheAppearance(withTimestamp)
      return {
        success: true,
        config: withTimestamp,
      }
    }

    const rowPayload: Record<string, unknown> = {
      id: 'global',
      palette_id: safe.paletteId,
      custom_colors: safe.customColors,
      default_theme: safe.defaultTheme,
      border_radius: safe.borderRadius,
      surface_style: safe.surfaceStyle,
      grid_pattern: safe.gridPattern,
      heading_style: safe.headingStyle,
      font_scale: safe.fontScale,
      cursor_blink: safe.cursorBlink,
      updated_at: nowIso,
      ...(userId ? { updated_by: userId } : {}),
    }

    try {
      const { data, error } = await supabase
        .from('site_appearance_settings')
        .upsert([rowPayload], { onConflict: 'id' })
        .select(
          'id, palette_id, custom_colors, default_theme, border_radius, surface_style, grid_pattern, heading_style, font_scale, cursor_blink, updated_at'
        )
        .single()

      if (error) {
        if (isMissingTableError(error)) {
          cacheAppearance(withTimestamp)
          return {
            success: false,
            config: withTimestamp,
            tableMissing: true,
            error:
              'La tabla site_appearance_settings aún no existe en Supabase. Se guardó una vista local; ejecutá la migración 019 para publicarla globalmente.',
          }
        }
        return {
          success: false,
          config: safe,
          error: error.message || 'No se pudo guardar la configuración de apariencia.',
        }
      }

      const saved = data ? mapRowToConfig(data as SiteAppearanceRow) : withTimestamp
      cacheAppearance(saved)
      return {
        success: true,
        config: saved,
      }
    } catch (err) {
      return {
        success: false,
        config: safe,
        error: err instanceof Error ? err.message : 'Error de red al guardar apariencia.',
      }
    }
  },
}
