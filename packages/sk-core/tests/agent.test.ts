import { describe, expect, it } from 'vitest'
import { parseCommand } from '../src/rules/agent'

const ctx = { lang: 'en' as const, leverage: 5, keyboardName: "Satoshi's Keyboard Paragon +30" }

describe('keyboard AI commands', () => {
  it('fills an order without opening it', () => {
    const out = parseCommand('long sol 250', ctx)
    expect(out.action).toEqual({ type: 'prefill', marketId: 'SOL', side: 'long', margin: 250 })
    expect(out.reply).toContain('I never pull the trigger')
  })

  it('explains that leverage comes from the keyboard', () => {
    const out = parseCommand('short btc 50x', ctx)
    expect(out.action).toMatchObject({ type: 'prefill', marketId: 'BTC', side: 'short' })
    expect(out.reply).toContain('opens at 5.0x, not 50x')
  })

  it('sets triggers and arms close', () => {
    expect(parseCommand('tp 210', ctx).action).toEqual({ type: 'triggers', tp: 210 })
    expect(parseCommand('trail 1%', ctx).action).toEqual({ type: 'triggers', trailPct: 1 })
    expect(parseCommand('close', ctx).action).toEqual({ type: 'close' })
  })
})
