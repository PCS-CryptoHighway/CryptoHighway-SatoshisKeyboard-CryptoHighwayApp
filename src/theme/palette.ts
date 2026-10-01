import { PALETTES, type Palette } from '@ch/sk-core/theme/palette'
import { THEME } from './theme'

// The palette this page wears. The raw colours of every theme live in @ch/sk-core (theme/palette.ts), shared with
// React Native; tests/theme-lint.test.ts holds the rest of the source to zero and tokens.css equal to them.
// Canvas, SVG attributes and chart options read this; class names read the same values as CSS variables from tokens.css.
export { PALETTES, alpha, type Palette } from '@ch/sk-core/theme/palette'

export const palette: Palette = PALETTES[THEME]
