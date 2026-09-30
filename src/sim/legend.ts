import { createRng } from '../core/rng'
import { DAY_MS, utcMidnight } from './competition'
import { makeHandle } from './handles'
import { SIM_CROWD } from './crowd'

// The one Satoshi's Keyboard: any Primal Ancient Legendary plus 21,000,000 key (0.21 KEYS) takes it.
export const LEGEND_PRICE_KEY = 21_000_000
// The keeper's daily shield: 1 KEYS, taken from that day's Craft reward before it is sent.
export const PROTECTION_KEY = 100_000_000

export type KeeperRecord = {
  no: number
  handle: string
  since: number
  until: number | null
  how: string
  palSerial: number
  you: boolean
}

// The demo world's history of the keyboard before the player arrives, newest first.
export function worldKeepers(seed: string, now: number): KeeperRecord[] {
  // KARAR 21: the keyboard's history is the game server's record; without it, no keeper yet.
  if (!SIM_CROWD) return []
  const rng = createRng(`${seed}:legend:keepers`)
  const taken = new Set<string>()
  const today = utcMidnight(now)
  const spans = [41, ...Array.from({ length: 6 }, () => rng.int(3, 64))]
  const records: KeeperRecord[] = []
  let until: number | null = null
  let since = today - spans[0]! * DAY_MS + rng.int(2, 20) * 3_600_000
  for (let i = 0; i < spans.length; i++) {
    const no = spans.length - i
    records.push({
      no,
      handle: makeHandle(rng, taken),
      since,
      until,
      how: no === 1 ? 'First to pay 21,000,000 key with a Primal Ancient Legendary' : `Claimed from Keeper No. ${no - 1} on a vulnerable day`,
      palSerial: rng.int(1, 400),
      you: false,
    })
    until = since
    since = since - (spans[i + 1] ?? 30) * DAY_MS
  }
  return records
}

// The shield is paid only out of a Craft reward; KEYS bought on the market can't buy it.
export function protectionFor(craftRewardKey: number): { protected: boolean; feeKey: number } {
  if (craftRewardKey <= 0) return { protected: false, feeKey: 0 }
  return { protected: true, feeKey: Math.min(PROTECTION_KEY, craftRewardKey) }
}

// PAL owners watching the throne today (demo).
export function contenders(seed: string, now: number): string[] {
  if (!SIM_CROWD) return []
  const rng = createRng(`${seed}:legend:contenders:${utcMidnight(now)}`)
  const taken = new Set<string>()
  return Array.from({ length: rng.int(2, 6) }, () => makeHandle(rng, taken))
}

export function rivalHandle(seed: string, now: number): string | null {
  if (!SIM_CROWD) return null
  return makeHandle(createRng(`${seed}:legend:rival:${Math.floor(now / 60_000)}`))
}

export function daysHeld(r: Pick<KeeperRecord, 'since' | 'until'>, now: number): number {
  return Math.max(0, Math.floor(((r.until ?? now) - r.since) / DAY_MS))
}
