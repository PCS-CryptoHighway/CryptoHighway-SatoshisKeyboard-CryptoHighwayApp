import { describe, expect, it } from 'vitest'
import { createWorkerCore } from '../src/sim/worker-core'

describe('simulation worker protocol', () => {
  it('answers init with ready', () => {
    const core = createWorkerCore()
    expect(core.handle({ type: 'init', worldSeed: 'abc' })).toEqual([{ type: 'ready', worldSeed: 'abc' }])
  })

  it('echoes ping as pong', () => {
    const core = createWorkerCore()
    expect(core.handle({ type: 'ping', id: 7, sent: 12.5 })).toEqual([{ type: 'pong', id: 7, sent: 12.5 }])
  })
})
