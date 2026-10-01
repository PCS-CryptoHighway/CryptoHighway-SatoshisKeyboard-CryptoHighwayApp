import { TIER_COLORS_BY_THEME, type TierColorSet } from '@ch/sk-core/theme/tiers'
import { THEME } from './theme'

// Keyboard materials for the theme this page wears; every theme's values live in @ch/sk-core (theme/tiers.ts).
export { TIER_COLORS_BY_THEME, type TierColors, type TierColorSet } from '@ch/sk-core/theme/tiers'

export const TIER_COLORS: TierColorSet = TIER_COLORS_BY_THEME[THEME]
