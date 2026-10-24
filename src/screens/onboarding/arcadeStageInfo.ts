import { ARCADE_MARKET_BY_ID } from '@ch/sk-core/config/arcade-markets'
import { fmtDuration, fmtInt, fmtMultiplier, fmtPrice, fmtUsd } from '@ch/sk-core/core/format'
import { payoutMultiple } from '@ch/sk-core/rules/arcade'
import { liveT, lang } from '../../content/info/live/lt'
import type { LiveRows } from '../../content/info/live/types'
import type { ArcadeEntry } from '../../store/store'

// The onboarding Arcade beat plays its own round in this browser until it is bound to /sk/onboarding/arcade/* (Blok
// 467e, DEVIR §467e). Its ⓘ sheets say that round (Info `live`), the rows the Arcade sheets said before W-5; the Arcade
// screen's sheets say the server's entries (content/info/live/terminal.ts).

const L = liveT('liveTerminal')

export function stageRoundRows(e: ArcadeEntry | undefined, now: number): LiveRows {
  if (!e) return []
  return [
    [L('round.yours'), L('round.line', { market: ARCADE_MARKET_BY_ID[e.market].name, min: fmtInt(Math.round((e.closeAt - e.lockAt) / 60_000), lang()), side: e.side.toUpperCase(), stake: fmtUsd(e.stake, lang()) })],
    e.lockPrice == null ? [L('round.locksIn'), fmtDuration(Math.max(0, e.lockAt - now))] : [L('lockPrice'), `$${fmtPrice(e.lockPrice, lang())}`],
    [L('closesIn'), fmtDuration(Math.max(0, e.closeAt - now))],
  ]
}

export function stagePoolRows(e: ArcadeEntry | undefined): LiveRows {
  const pools = e?.finalPools
  if (!e || !pools) return []
  const side = e.side === 'up' ? pools.up : pools.down
  return [
    [L('pool.last'), fmtUsd(pools.up + pools.down, lang())],
    [L('pool.yourSide', { side: e.side.toUpperCase() }), fmtUsd(side, lang())],
    [L('pool.multiple'), side > 0 ? fmtMultiplier(payoutMultiple(pools, e.side), lang(), { min: 2, max: 2 }) : '—'],
  ]
}
