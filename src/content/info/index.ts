import { ACCOUNT_INFO } from './account'
import { AGENT_INFO } from './agent'
import { ARENA_INFO } from './arena'
import { ARCADE_INFO } from './arcade'
import { BAR_INFO } from './bar'
import { BOARDS_INFO } from './boards'
import { COMMUNITY_INFO } from './community'
import { CRAFT_INFO } from './craft'
import { FORGE_INFO } from './forge'
import { GROWTH_INFO } from './growth'
import { INVENTORY_INFO } from './inventory'
import { LANDING_INFO } from './landing'
import { LEGEND_INFO } from './legend'
import { LFA_INFO } from './lfa'
import { MANIPULATION_INFO } from './manipulation'
import { MERGE_FALL_INFO } from './merge-fall'
import { PACKS_INFO } from './packs'
import { SOCIAL_INFO } from './social'
import { STRIKE_INFO } from './strike'
import { TERMINAL_INFO } from './terminal'
import type { InfoEntry } from './types'
import { WALLET_INFO } from './wallet'

export type { InfoChain, InfoEntry } from './types'

export const INFO = {
  ...LANDING_INFO,
  ...STRIKE_INFO,
  ...WALLET_INFO,
  ...BAR_INFO,
  ...ARCADE_INFO,
  ...TERMINAL_INFO,
  ...FORGE_INFO,
  ...PACKS_INFO,
  ...INVENTORY_INFO,
  ...CRAFT_INFO,
  ...BOARDS_INFO,
  ...ACCOUNT_INFO,
  ...LEGEND_INFO,
  ...COMMUNITY_INFO,
  ...GROWTH_INFO,
  ...MANIPULATION_INFO,
  ...LFA_INFO,
  ...MERGE_FALL_INFO,
  ...ARENA_INFO,
  ...AGENT_INFO,
  ...SOCIAL_INFO,
} satisfies Record<string, InfoEntry>

export type InfoId = keyof typeof INFO
