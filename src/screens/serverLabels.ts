// Lines whose key is built from a value (a side, a close reason) and that the Server catalog owns (Blok 114,
// tests/w-ns-ayrim.test.ts L1): the Server groups `arcade`, `events`, `terminal` are copies, the screens' own lines are
// `arcadeScreen`, `eventsScreen`, `terminalScreen`. One role, one place: the screens read these keys, never a web copy.
import type { CloseReason } from '@ch/sk-core/rules/perps'

export const arcadeSideKey = (side: 'up' | 'down'): string => `arcade:${side}`

export const eventSideKey = (side: 'yes' | 'no'): string => (side === 'yes' ? 'events:evet' : 'events:hayir')

// The Server's `sebep.*` lines name every close reason the Server knows; `strike-timer` is the web's own (Strike).
const CLOSE_REASON: Record<CloseReason, string> = {
  manual: 'terminal:sebep.manual',
  liquidation: 'terminal:sebep.liquidation',
  'stop-loss': 'terminal:sebep.sl',
  'take-profit': 'terminal:sebep.tp',
  'trailing-stop': 'terminal:sebep.trail',
  'trial-ended': 'terminal:sebep.trialEnded',
  'legend-lost': 'terminal:sebep.legendLost',
  'strike-timer': 'terminalScreen:history.reason.strike-timer',
}

export const closeReasonKey = (reason: CloseReason): string => CLOSE_REASON[reason]
