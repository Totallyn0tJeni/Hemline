/**
 * Colour maths in the OKLab space, where equal distances look about equally
 * different to the eye. That makes "do these two go together?" a fair question.
 */
export interface Lch { l: number; c: number; h: number }
type Triple = [number, number, number]

export const hexToRgb = (hex: string): Triple => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const rgbToHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')

const linear = (v: number) => {
  const s = v / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

export function toLab(hex: string): Triple {
  const [r, g, b] = hexToRgb(hex).map(linear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
export function toLch(hex: string): Lch {
  const [l, a, b] = toLab(hex)
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 }
}
export const distance = (a: string, b: string) => {
  const x = toLab(a), y = toLab(b)
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}
export const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

/** Denim, navy, camel and brown behave as neutrals in clothes, so they count too. */
export const isNeutral = (hex: string) => {
  const { l, c, h } = toLch(hex)
  return c < 0.045 || (h > 225 && h < 285 && c < 0.1 && l < 0.6) || (h > 45 && h < 95 && c < 0.1)
}

/** How well two colours sit together, from 0 to 1. */
export function harmony(a: string, b: string): number {
  const x = toLch(a), y = toLch(b)
  const contrast = Math.min(Math.abs(x.l - y.l), 0.4) / 0.4
  if (isNeutral(a) || isNeutral(b)) return 0.75 + 0.25 * contrast
  const gap = hueGap(x.h, y.h)
  const base = gap < 30 ? 0.8 : gap < 70 ? 0.65 : gap < 140 ? 0.35 : 0.7
  return base + 0.2 * contrast
}

export const COLOUR_FAMILIES = [
  'White and cream', 'Grey', 'Black', 'Brown and tan', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Pink',
] as const
export type ColourFamily = (typeof COLOUR_FAMILIES)[number]

export function familyOf(hex: string): ColourFamily {
  const { l, c, h } = toLch(hex)
  if (l < 0.27 && c < 0.05) return 'Black'
  if (l > 0.9 && c < 0.05) return 'White and cream'
  if (c < 0.03) return 'Grey'
  if (h >= 35 && h < 100 && (c < 0.1 || l < 0.55)) return 'Brown and tan'
  if (h < 15 || h >= 335) return l > 0.65 || h >= 335 ? 'Pink' : 'Red'
  if (h < 38) return l > 0.75 ? 'Pink' : 'Red'
  if (h < 75) return 'Orange'
  if (h < 112) return 'Yellow'
  if (h < 185) return 'Green'
  if (h < 285) return 'Blue'
  return 'Purple'
}

const COVERS = ['#E3E2DF', '#D0D8DE', '#C6CEC2', '#E2D5D3', '#D3D0D9', '#A3ADB5']

/** Quiet papers only, so the clothes bring the colour. The cover takes whichever paper keeps every garment easiest to see. */
export function coverFor(colours: string[]): string {
  if (!colours.length) return COVERS[0]
  let best = COVERS[0], bestScore = -1
  for (const cover of COVERS) {
    const nearest = Math.min(...colours.map((c) => distance(c, cover)))
    if (nearest > bestScore) { best = cover; bestScore = nearest }
  }
  return best
}

const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map(linear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const inkOn = (hex: string) => (luminance(hex) > 0.18 ? '#000000' : '#ffffff')

/** A line colour for drawing details on a garment: darker, or lighter on dark cloth. */
export function seam(hex: string): string {
  const [r, g, b] = hexToRgb(hex)
  return toLch(hex).l < 0.36
    ? rgbToHex(r + 62, g + 62, b + 62)
    : rgbToHex(r * 0.7, g * 0.7, b * 0.7)
}
