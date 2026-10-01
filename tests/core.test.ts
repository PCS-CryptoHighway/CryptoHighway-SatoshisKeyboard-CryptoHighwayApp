import { describe, expect, it } from 'vitest'
import { createClock } from '../src/core/clock'

// The other core vectors (rng, format, sha256) run in @ch/sk-core (packages/sk-core/tests/core.test.ts). The game
// clock stays in the web app (src/core/clock.ts): it takes the server time offset (WEB-MIMARI-NOTU §8 row H).

describe('clock', () => {
  it('speeds up and jumps', () => {
    let real = 1_000_000
    const c = createClock(() => real)
    expect(c.now()).toBe(1_000_000)
    c.setSpeed(10)
    real += 1000
    expect(c.now()).toBe(1_010_000)
    c.jump(60_000)
    expect(c.now()).toBe(1_070_000)
    expect(c.isWarped()).toBe(true)
    c.reset()
    expect(c.now()).toBe(real)
  })
})
