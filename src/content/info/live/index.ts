import { ACCOUNT_LIVE } from './account'
import { AGENT_LIVE } from './agent'
import { FORGE_LIVE } from './forge'
import { GROWTH_LIVE } from './growth'
import { PLAY_LIVE } from './play'
import { TERMINAL_LIVE } from './terminal'
import type { LiveMap } from './types'

export type { LiveCtx, LiveFn, LiveMap, LiveRows } from './types'

export const INFO_LIVE: LiveMap = { ...ACCOUNT_LIVE, ...TERMINAL_LIVE, ...FORGE_LIVE, ...GROWTH_LIVE, ...PLAY_LIVE, ...AGENT_LIVE }
