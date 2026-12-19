export type PaletteId = 'a' | 'b' | 'c' | 'd' | 'custom'
export type DefaultThemeMode = 'dark' | 'light'
export type BorderRadiusStyle = 'compact' | 'balanced' | 'rounded'
export type SurfaceStyle = 'glass' | 'solid' | 'outlined'
export type GridPatternStyle = 'subtle' | 'vivid' | 'hidden'
export type HeadingStyle = 'sans' | 'tech'
export type FontScaleStyle = 'compact' | 'normal' | 'comfortable'

export interface CustomPaletteColors {
  primary400: string
  primary500: string
  primary600: string
  primary700: string
}

export interface SiteAppearanceConfig {
  paletteId: PaletteId
  customColors: CustomPaletteColors
  defaultTheme: DefaultThemeMode
  borderRadius: BorderRadiusStyle
  surfaceStyle: SurfaceStyle
  gridPattern: GridPatternStyle
  headingStyle: HeadingStyle
  fontScale: FontScaleStyle
  cursorBlink: boolean
  updatedAt?: string
}

export interface PalettePresetDefinition {
  id: Exclude<PaletteId, 'custom'>
  code: string
  name: string
  subtitle: string
  isOfficial?: boolean
  colors: CustomPaletteColors
}

export const PALETTE_PRESETS: PalettePresetDefinition[] = [
  {
    id: 'a',
    code: 'Paleta A',
    name: 'Naranja / Coral',
    subtitle: 'Identidad Oficial FoschiDesk_',
    isOfficial: true,
    colors: {
      primary400: '#fb923c',
      primary500: '#f97316',
      primary600: '#ef4444',
      primary700: '#dc2626',
    },
  },
  {
    id: 'b',
    code: 'Paleta B',
    name: 'Azul / Índigo',
    subtitle: 'Corporativo Cloud & SaaS',
    colors: {
      primary400: '#60a5fa',
      primary500: '#3b82f6',
      primary600: '#6366f1',
      primary700: '#4f46e5',
    },
  },
  {
    id: 'c',
    code: 'Paleta C',
    name: 'Esmeralda / Teal',
    subtitle: 'Fintech, Salud & Automatización',
    colors: {
      primary400: '#4ade80',
      primary500: '#22c55e',
      primary600: '#14b8a6',
      primary700: '#0d9488',
    },
  },
  {
    id: 'd',
    code: 'Paleta D',
    name: 'Púrpura / Pink',
    subtitle: 'IA Generativa & Producto Creativo',
    colors: {
      primary400: '#c084fc',
      primary500: '#a855f7',
      primary600: '#ec4899',
      primary700: '#db2777',
    },
  },
]

export const DEFAULT_SITE_APPEARANCE: SiteAppearanceConfig = {
  paletteId: 'a',
  customColors: { ...PALETTE_PRESETS[0].colors },
  defaultTheme: 'dark',
  borderRadius: 'balanced',
  surfaceStyle: 'glass',
  gridPattern: 'subtle',
  headingStyle: 'sans',
  fontScale: 'normal',
  cursorBlink: true,
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/
const ALLOWED_PALETTES = new Set<PaletteId>(['a', 'b', 'c', 'd', 'custom'])
const ALLOWED_THEMES = new Set<DefaultThemeMode>(['dark', 'light'])
const ALLOWED_RADII = new Set<BorderRadiusStyle>(['compact', 'balanced', 'rounded'])
const ALLOWED_SURFACES = new Set<SurfaceStyle>(['glass', 'solid', 'outlined'])
const ALLOWED_GRIDS = new Set<GridPatternStyle>(['subtle', 'vivid', 'hidden'])
const ALLOWED_HEADINGS = new Set<HeadingStyle>(['sans', 'tech'])
const ALLOWED_SCALES = new Set<FontScaleStyle>(['compact', 'normal', 'comfortable'])

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toLowerCase()
  return fallback
}

export function sanitizeCustomColors(
  input: unknown,
  fallback: CustomPaletteColors = DEFAULT_SITE_APPEARANCE.customColors,
): CustomPaletteColors {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  return {
    primary400: sanitizeHexColor(raw.primary400, fallback.primary400),
    primary500: sanitizeHexColor(raw.primary500, fallback.primary500),
    primary600: sanitizeHexColor(raw.primary600, fallback.primary600),
    primary700: sanitizeHexColor(raw.primary700, fallback.primary700),
  }
}

export function sanitizeAppearanceConfig(input: unknown): SiteAppearanceConfig {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>

  const paletteId: PaletteId = ALLOWED_PALETTES.has(raw.paletteId as PaletteId)
    ? (raw.paletteId as PaletteId)
    : DEFAULT_SITE_APPEARANCE.paletteId

  const defaultTheme: DefaultThemeMode = ALLOWED_THEMES.has(raw.defaultTheme as DefaultThemeMode)
    ? (raw.defaultTheme as DefaultThemeMode)
    : DEFAULT_SITE_APPEARANCE.defaultTheme

  const borderRadius: BorderRadiusStyle = ALLOWED_RADII.has(raw.borderRadius as BorderRadiusStyle)
    ? (raw.borderRadius as BorderRadiusStyle)
    : DEFAULT_SITE_APPEARANCE.borderRadius

  const surfaceStyle: SurfaceStyle = ALLOWED_SURFACES.has(raw.surfaceStyle as SurfaceStyle)
    ? (raw.surfaceStyle as SurfaceStyle)
    : DEFAULT_SITE_APPEARANCE.surfaceStyle

  const gridPattern: GridPatternStyle = ALLOWED_GRIDS.has(raw.gridPattern as GridPatternStyle)
    ? (raw.gridPattern as GridPatternStyle)
    : DEFAULT_SITE_APPEARANCE.gridPattern

  const headingStyle: HeadingStyle = ALLOWED_HEADINGS.has(raw.headingStyle as HeadingStyle)
    ? (raw.headingStyle as HeadingStyle)
    : DEFAULT_SITE_APPEARANCE.headingStyle

  const fontScale: FontScaleStyle = ALLOWED_SCALES.has(raw.fontScale as FontScaleStyle)
    ? (raw.fontScale as FontScaleStyle)
    : DEFAULT_SITE_APPEARANCE.fontScale

  const cursorBlink =
    typeof raw.cursorBlink === 'boolean' ? raw.cursorBlink : DEFAULT_SITE_APPEARANCE.cursorBlink

  const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined

  return {
    paletteId,
    customColors: sanitizeCustomColors(raw.customColors),
    defaultTheme,
    borderRadius,
    surfaceStyle,
    gridPattern,
    headingStyle,
    fontScale,
    cursorBlink,
    ...(updatedAt ? { updatedAt } : {}),
  }
}

export function resolveActivePaletteColors(config: SiteAppearanceConfig): CustomPaletteColors {
  if (config.paletteId === 'custom') {
    return sanitizeCustomColors(config.customColors)
  }
  const preset = PALETTE_PRESETS.find((p) => p.id === config.paletteId)
  return preset ? preset.colors : DEFAULT_SITE_APPEARANCE.customColors
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = sanitizeHexColor(hex, '#f97316').slice(1)
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  let h = 0
  let s = 0
  const l = (max + min) / 2

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0)
        break
      case gn:
        h = (bn - rn) / d + 2
        break
      default:
        h = (rn - gn) / d + 4
        break
    }
    h /= 6
  }

  return [h * 360, s * 100, l * 100]
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360
  const sn = Math.max(0, Math.min(100, s)) / 100
  const ln = Math.max(0, Math.min(100, l)) / 100

  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1))
  const m = ln - c / 2

  let r = 0
  let g = 0
  let b = 0

  if (hn < 60) {
    r = c; g = x; b = 0
  } else if (hn < 120) {
    r = x; g = c; b = 0
  } else if (hn < 180) {
    r = 0; g = c; b = x
  } else if (hn < 240) {
    r = 0; g = x; b = c
  } else if (hn < 300) {
    r = x; g = 0; b = c
  } else {
    r = c; g = 0; b = x
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export function generateHarmonizedPalette(baseHex: string): CustomPaletteColors {
  const safeBase = sanitizeHexColor(baseHex, '#f97316')
  const [r, g, b] = hexToRgb(safeBase)
  const [h, s, l] = rgbToHsl(r, g, b)

  const clampedS = Math.max(45, Math.min(95, s || 78))
  const baseL = Math.max(36, Math.min(62, l))

  return {
    primary400: hslToHex(h - 4, Math.min(98, clampedS + 4), Math.min(72, baseL + 13)),
    primary500: safeBase,
    primary600: hslToHex(h + 14, Math.min(96, clampedS + 2), Math.max(34, baseL - 5)),
    primary700: hslToHex(h + 18, Math.min(92, clampedS), Math.max(26, baseL - 14)),
  }
}

function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA)
  const lumB = getRelativeLuminance(hexB)
  const lighter = Math.max(lumA, lumB)
  const darker = Math.min(lumA, lumB)
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
}
