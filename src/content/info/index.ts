import { ARCADE_INFO } from './arcade'
import { BAR_INFO } from './bar'
import { LANDING_INFO } from './landing'
import { STRIKE_INFO } from './strike'
import { TERMINAL_INFO } from './terminal'
import type { InfoEntry } from './types'
import { WALLET_INFO } from './wallet'

export type { InfoEntry } from './types'

export const INFO = {
  ...LANDING_INFO,
  ...STRIKE_INFO,
  ...WALLET_INFO,
  ...BAR_INFO,
  ...ARCADE_INFO,
  ...TERMINAL_INFO,
} satisfies Record<string, InfoEntry>

export type InfoId = keyof typeof INFO
