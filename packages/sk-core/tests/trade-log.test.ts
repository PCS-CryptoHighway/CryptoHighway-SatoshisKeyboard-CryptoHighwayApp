import { describe, expect, it } from 'vitest'
import type { Market } from '../src/config/markets'
import { applyTick } from '../src/rules/candles'
import { closePosition, openPosition } from '../src/rules/perps'
import { sessionSecret, signTrade, verifyTrade } from '../src/rules/trade-log'

const SOL: Market = {
  id: 'SOL',
  symbol: 'SOLUSDT',
  name: 'Solana',
  openFeeBps: 6,
  closeFeeBps: 6,
  impactUsdPerBps: 1_000_000,
  borrowPctPerHour: 0.0018,
  slippageBps: 2,
}

describe('signed trade record', () => {
  it('verifies an untouched record and rejects a changed one', () => {
    const pos = openPosition({ id: 't1', market: SOL, side: 'short', margin: 250, leverage: 5, markPrice: 200, now: 1_000, keyboardId: 'kb' })
    const trade = closePosition(pos, 198, 61_000, 'manual')
    const secret = sessionSecret('world', 'DemoAddress111')
    const signed = signTrade(trade, secret)
    expect(verifyTrade(signed, secret)).toBe(true)
    expect(verifyTrade({ ...signed, pnlNet: signed.pnlNet + 1 }, secret)).toBe(false)
    expect(verifyTrade(signed, sessionSecret('world', 'OtherAddress'))).toBe(false)
  })
})

describe('live candles', () => {
  it('extends the current minute and opens the next one', () => {
    const first = applyTick(undefined, 100, 60_000)!
    expect(first.isNew).toBe(true)
    const higher = applyTick(first.candle, 105, 90_000)!
    expect(higher.candle).toMatchObject({ open: 100, high: 105, low: 100, close: 105 })
    const next = applyTick(higher.candle, 103, 120_000)!
    expect(next).toMatchObject({ isNew: true, candle: { time: 120, open: 103 } })
    expect(applyTick(next.candle, 90, 60_500)).toBeNull()
  })
})
