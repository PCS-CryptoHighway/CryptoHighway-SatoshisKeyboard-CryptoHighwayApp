import { describe, expect, it } from 'vitest'
import { createWorkerCore } from '../src/rules/worker-core'

describe('simulation worker protocol', () => {
  it('answers init with ready', () => {
    const core = createWorkerCore()
    expect(core.handle({ type: 'init', worldSeed: 'abc' })).toEqual([{ type: 'ready', worldSeed: 'abc' }])
  })

  it('echoes ping as pong', () => {
    const core = createWorkerCore()
    expect(core.handle({ type: 'ping', id: 7, sent: 12.5 })).toEqual([{ type: 'pong', id: 7, sent: 12.5 }])
  })

  it('runs a simulation call', () => {
    const core = createWorkerCore()
    const [out] = core.handle({
      type: 'call',
      id: 3,
      req: { kind: 'strikeField', seed: 'abc', minuteKey: 1, marketMovePct: 0.02, playerPnlPct: 0.1, playersLive: 3_000 },
    })
    expect(out.type).toBe('result')
    if (out.type === 'result') expect(out.result).toMatchObject({ strikers: 1_800 })
  })
})
