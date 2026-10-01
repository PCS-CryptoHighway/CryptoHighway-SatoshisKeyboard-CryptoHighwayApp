import { beforeEach, describe, expect, it, vi } from 'vitest'

// The store persists to browser storage; an in-memory stand-in keeps it quiet here.
const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const { useGame } = await import('../src/store/store')
const { DEMO } = await import('@ch/sk-core/config/demo-params')
const { trialIdOf, visiblePath } = await import('@ch/sk-core/rules/trial')

const T0 = Date.parse('2026-09-15T12:03:20Z')
const DAY = 24 * 60 * 60_000
const g = () => useGame.getState()

beforeEach(() => {
  memory.clear()
  useGame.setState(useGame.getInitialState(), true)
  g().connectWallet('passkey', T0)
  // These checks are about what happens long after the first 30 minutes.
  g().endTrial(T0, false)
})

describe('trial replays from the guide', () => {
  it('lends each trial keyboard back for five minutes, once a day', () => {
    expect(g().replayTrial('ancient', T0)).toBe('ok')
    const kb = g().keyboards.find((k) => k.id === trialIdOf('ancient'))!
    expect(kb.trialEndsAt).toBe(T0 + DEMO.trial.replayMs)
    expect(g().equippedId).toBe(kb.id)
    expect(g().terminalMode).toBe('fun')

    // One trial keyboard at a time.
    expect(g().replayTrial('legendary', T0 + 1_000)).toBe('busy')

    // Five minutes later it goes back the way the first 30 minutes did.
    g().endTrialReplay(T0 + DEMO.trial.replayMs)
    expect(g().keyboards.some((k) => k.trialEndsAt != null)).toBe(false)
    expect(g().trialEndShow?.tiers).toEqual(['ancient'])
    expect(g().equippedId).not.toBe(kb.id)

    // Same day: that one is spent, the others are not.
    expect(g().replayTrial('ancient', T0 + DEMO.trial.replayMs)).toBe('used')
    expect(g().replayTrial('legendary', T0 + DEMO.trial.replayMs)).toBe('ok')
    g().endTrialReplay(T0 + 2 * DEMO.trial.replayMs)

    // Tomorrow every keyboard is free again.
    expect(g().replayTrial('ancient', T0 + DAY)).toBe('ok')
  })

  it('costs the presenter nothing: a forced replay never spends the daily one', () => {
    expect(g().replayTrial('legendary', T0, true)).toBe('ok')
    // Forced over a live one: the old keyboard goes, the new one comes.
    expect(g().replayTrial('paragon', T0 + 60_000, true)).toBe('ok')
    expect(g().keyboards.filter((k) => k.trialEndsAt != null).map((k) => k.tier)).toEqual(['paragon'])
    expect(g().trialReplays).toEqual({})
    expect(g().replayTrial('legendary', T0 + 120_000)).toBe('busy')
  })

  it('needs a wallet, like everything else that is kept', () => {
    useGame.setState(useGame.getInitialState(), true)
    expect(g().replayTrial('ancient', T0)).toBe('no-wallet')
  })

  it('keeps a row in the guide for every trial keyboard', () => {
    expect(visiblePath().flatMap((s) => (s.replay ? [s.replay] : []))).toEqual(['paragon', 'ancient', 'legendary'])
  })
})
