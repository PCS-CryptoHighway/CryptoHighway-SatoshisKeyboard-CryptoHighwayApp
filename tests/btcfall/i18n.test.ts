import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BTCFALL_KEYS, t } from '../../src/games/btcfall/i18n'
import { POWERS } from '../../src/games/btcfall/rules'

describe('btcfall catalog', () => {
  it('has every key the screen asks for', () => {
    const src = readFileSync('src/games/btcfall/BtcFall.tsx', 'utf8')
    const used = [...src.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]!)
    expect(used.length).toBeGreaterThan(10)
    for (const key of used) expect(BTCFALL_KEYS, key).toContain(key)
    for (const p of POWERS) {
      expect(BTCFALL_KEYS).toContain(`powers.${p.id}`)
      expect(BTCFALL_KEYS).toContain(`powers.${p.id}.what`)
    }
  })

  it('fills parameters and leaves unknown keys visible', () => {
    expect(t('hud.tier', { n: 4 })).toBe('TIER 4')
    expect(t('no.such.key')).toBe('no.such.key')
  })

  it('never names a coin brand in copy (the logo is the identity)', () => {
    const text = BTCFALL_KEYS.map((k) => t(k)).join(' ')
    expect(text).not.toMatch(/\b(bitcoin|doge|dogecoin|ether|ethereum|solana|tether|ripple|pepe|neo)\b/i)
  })
})
