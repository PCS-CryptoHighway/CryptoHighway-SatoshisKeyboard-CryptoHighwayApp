import { fmtDuration, fmtInt, fmtMultiplier, fmtPrice, fmtUsd } from '@ch/sk-core/core/format'
import { payoutMultiple } from '@ch/sk-core/rules/arcade'
import { liveT, lang } from '../../content/info/live/lt'
import type { LiveRows } from '../../content/info/live/types'
import { marketName } from '../arcadeView'

// The onboarding Arcade beat's ⓘ sheets say the beat's own entry on /sk/onboarding/arcade (Info `live`; Blok 467f): its
// round line, the server's lock price and its final pools, the rows the Arcade sheets said before W-5. The Arcade
// screen's sheets say /sk/arcade's entries (content/info/live/terminal.ts).

// The beat's entry as the sheets read it (ArcadeStage stageView): the server's entry and status, times in ms.
export type StageEntry = {
  market: string
  side: 'up' | 'down'
  stake: number
  lockAt: number
  closeAt: number
  lockPrice: number | null
  finalPools: { up: number; down: number } | null
}

const L = liveT('liveTerminal')

export function stageRoundRows(e: StageEntry | undefined, now: number): LiveRows {
  if (!e) return []
  return [
    [L('round.yours'), L('round.line', { market: marketName(e.market), min: fmtInt(Math.round((e.closeAt - e.lockAt) / 60_000), lang()), side: e.side.toUpperCase(), stake: fmtUsd(e.stake, lang()) })],
    e.lockPrice == null ? [L('round.locksIn'), fmtDuration(Math.max(0, e.lockAt - now))] : [L('lockPrice'), `$${fmtPrice(e.lockPrice, lang())}`],
    [L('closesIn'), fmtDuration(Math.max(0, e.closeAt - now))],
  ]
}

export function stagePoolRows(e: StageEntry | undefined): LiveRows {
  const pools = e?.finalPools
  if (!e || !pools) return []
  const side = e.side === 'up' ? pools.up : pools.down
  return [
    [L('pool.last'), fmtUsd(pools.up + pools.down, lang())],
    [L('pool.yourSide', { side: e.side.toUpperCase() }), fmtUsd(side, lang())],
    [L('pool.multiple'), side > 0 ? fmtMultiplier(payoutMultiple(pools, e.side), lang(), { min: 2, max: 2 }) : '—'],
  ]
}
