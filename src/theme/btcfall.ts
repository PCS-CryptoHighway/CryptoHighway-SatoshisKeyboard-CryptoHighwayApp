import { PALETTES } from './palette'
import { THEME, type ThemeId } from './theme'

// BTC Fall canvas colours per theme (src/games/btcfall/render.ts reads only this file).
// The coin materials, the selection ring and the danger red are the Unity MergeFall values
// (ItemDataSO.tierColor, the selection ring, the danger sensor lerp), kept as Unity floats and
// the same in both themes: like the logos they are the coins' identity. The board and the
// light marks (guide line, floating score) come from the theme palette.

type Rgb = readonly [number, number, number]

export type BtcFallColors = {
  board: string
  light: Rgb
  select: Rgb
  selectAlpha: number
  danger: Rgb
  tiers: readonly Rgb[]
}

const UNITY_TIERS: readonly Rgb[] = [
  [0, 1, 0.33333334],
  [1, 0.88235295, 0],
  [0.14901961, 0.6313726, 0.48235294],
  [0.56078434, 0.45882353, 1],
  [0, 1, 0.78431374],
  [0.8784314, 0.24313726, 0.2627451],
  [0, 0.63529414, 1],
  [0.9333334, 0.3529412, 0.003921569],
  [0.8509804, 0, 1],
]

const UNITY: Omit<BtcFallColors, 'board'> = { light: [1, 1, 1], select: [0, 1, 0], selectAlpha: 0.9, danger: [1, 0, 0], tiers: UNITY_TIERS }

export const BTCFALL_COLORS_BY_THEME: Record<ThemeId, BtcFallColors> = {
  ch: { board: PALETTES.ch.ink, ...UNITY },
  amber: { board: PALETTES.amber.ink, ...UNITY },
}

export const BTCFALL_COLORS: BtcFallColors = BTCFALL_COLORS_BY_THEME[THEME]

const channel = (v: number) => Math.round(Math.min(1, v) * 255)

export function rgbaCss([r, g, b]: Rgb, alpha = 1): string {
  return `rgba(${channel(r)}, ${channel(g)}, ${channel(b)}, ${alpha})`
}

// A coin's material, brightened by gain for the merge burst (Particle.Play colour x 1.2).
export function tierCss(tier: number, alpha = 1, gain = 1, colors: BtcFallColors = BTCFALL_COLORS): string {
  const [r, g, b] = colors.tiers[tier - 1] ?? colors.tiers[0]!
  return rgbaCss([r * gain, g * gain, b * gain], alpha)
}

// The danger line lerps from the light colour to the danger red as the sensor timer runs.
export function dangerCss(progress: number, alpha: number, colors: BtcFallColors = BTCFALL_COLORS): string {
  const mix = colors.light.map((w, i) => w + (colors.danger[i]! - w) * progress) as unknown as Rgb
  return rgbaCss(mix, Number(alpha.toFixed(3)))
}
