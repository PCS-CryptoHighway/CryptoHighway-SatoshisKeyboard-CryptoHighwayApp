import { describe, expect, it } from 'vitest'
import { seedHash } from '../src/sim/hash'
import {
  REFLEX,
  affixValue,
  comboMultiplier,
  comboWindowMs,
  dropChance,
  focusClose,
  focusEndPoints,
  focusQuality,
  gradeOf,
  hitPoints,
  lfaBoard,
  loadoutEffects,
  maxTargetsAt,
  passiveValue,
  pickRarity,
  plusChanceBps,
  plusCostGold,
  rarityWeights,
  reflexQuality,
  reforgeAffix,
  rollDrop,
  runGold,
  targetCode,
  targetLifeMs,
  type LfaItemStats,
} from '../src/sim/lfa'
import { visiblePath } from '../src/sim/trial'
import { buildCutoffRecord } from '../src/store/cutoff'

const item = (over: Partial<LfaItemStats> = {}): LfaItemStats => ({ baseId: 'lens', rarity: 'common', plus: 0, roll: 0.5, affix: 'gold', affixRoll: 0.5, ...over })

describe('reflex game', () => {
  it('burns targets shorter and lights more at once as the run goes on', () => {
    expect(targetLifeMs(0)).toBe(REFLEX.lifeStartMs)
    expect(targetLifeMs(REFLEX.runMs)).toBe(REFLEX.lifeEndMs)
    expect(targetLifeMs(0, 10)).toBeCloseTo(REFLEX.lifeStartMs * 1.1)
    expect([maxTargetsAt(0), maxTargetsAt(20_000), maxTargetsAt(40_000)]).toEqual([1, 2, 3])
  })

  it('stretches the combo window with every hit in a row, up to a cap', () => {
    expect(comboWindowMs(0)).toBe(REFLEX.windowStartMs)
    expect(comboWindowMs(10)).toBe(REFLEX.windowStartMs + 400)
    expect(comboWindowMs(1_000)).toBe(REFLEX.windowMaxMs)
    expect(comboMultiplier(40)).toBe(5)
    expect(comboMultiplier(90)).toBe(5)
  })

  it('scores faster hits and bigger combos higher', () => {
    expect(hitPoints(0, 0, 1_000)).toBe(150)
    expect(hitPoints(0, 1_000, 1_000)).toBe(100)
    expect(hitPoints(10, 500, 1_000)).toBe(250)
  })

  it('never lights a key that is already lit', () => {
    const s = seedHash('m7')
    for (let i = 0; i < 50; i++) {
      const a = targetCode(s, i, [])
      expect(targetCode(s, i, [a])).not.toBe(a)
    }
  })
})

describe('drops', () => {
  it('rise with the combo and shift toward rarer items', () => {
    expect(dropChance(10)).toBeCloseTo(0.2)
    expect(dropChance(40)).toBeGreaterThan(dropChance(10))
    expect(dropChance(200, 100)).toBe(0.75)
    for (const w of [rarityWeights(0), rarityWeights(40)]) expect(w.reduce((n, x) => n + x, 0)).toBe(10_000)
    expect(rarityWeights(40)[3]).toBeGreaterThan(rarityWeights(0)[3]!)
    expect(pickRarity(0, 0.99)).toBe('relic')
    expect(pickRarity(0, 0.1)).toBe('common')
  })

  it('give the same drop for the same roll and honor the presenter’s relic', () => {
    const args = { seed: 's', runId: 'r1', index: 3, combo: 30, bonusPct: 0 }
    expect(rollDrop(args)).toEqual(rollDrop(args))
    const forced = rollDrop({ ...args, force: 'relic' })
    expect(forced.kind).toBe('item')
    if (forced.kind === 'item') expect(forced.rarity).toBe('relic')
    let dropped = 0
    for (let i = 0; i < 2_000; i++) if (rollDrop({ ...args, index: i }).kind !== 'none') dropped++
    expect(dropped / 2_000).toBeCloseTo(dropChance(30), 1)
  })
})

describe('LFA items', () => {
  it('scale with rarity and + level', () => {
    expect(passiveValue(item())).toBe(6)
    expect(passiveValue(item({ rarity: 'relic' }))).toBe(12)
    expect(passiveValue(item({ plus: 10 }))).toBe(8.4)
    expect(affixValue(item({ affix: 'window', affixRoll: 1 }))).toBe(80)
  })

  it('get harder and dearer to + as they climb, and reforge into any secondary power', () => {
    expect(plusChanceBps(0)).toBe(9_000)
    expect(plusChanceBps(9)).toBeLessThan(plusChanceBps(3))
    expect(plusChanceBps(10)).toBe(0)
    expect(plusCostGold(4)).toBeGreaterThan(plusCostGold(1))
    expect(reforgeAffix(0, 9_999)).toEqual({ affix: 'gold', affixRoll: 1 })
    expect(reforgeAffix(9_999, 0).affix).toBe('window')
  })

  it('add up in a loadout', () => {
    const e = loadoutEffects([item(), item({ baseId: 'diode', affix: 'window', affixRoll: 0 }), item({ baseId: 'scope', roll: 1 })])
    expect(e.lifePct).toBe(6)
    expect(e.windowMs).toBe(120)
    expect(e.keepLossPct).toBe(1)
    expect(e.goldPct).toBe(20)
  })
})

describe('grades and the focus session', () => {
  it('grades combo quality', () => {
    expect(gradeOf(reflexQuality({ maxCombo: 40, hits: 50, misses: 0, wrong: 0, avgReactionRatio: 0.1 }))).toBe('S')
    expect(gradeOf(reflexQuality({ maxCombo: 5, hits: 10, misses: 10, wrong: 5, avgReactionRatio: 0.8 }))).toBe('C')
    expect(runGold('S', 10)).toBe(22)
    expect(gradeOf(focusQuality({ maxCombo: 6, wins: 8, trades: 10, pnlPct: 2 }))).toBe('S')
  })

  it('grows the focus combo on profit and keeps it on a loss the scope covers', () => {
    expect(focusClose({ combo: 2, pnlNet: 5, balanceBefore: 1_000, keepLossPct: 0, lockOn: false, pointsPct: 0 })).toEqual({ win: true, broke: false, comboAfter: 3, points: 325 })
    expect(focusClose({ combo: 2, pnlNet: 5, balanceBefore: 1_000, keepLossPct: 0, lockOn: true, pointsPct: 0 }).comboAfter).toBe(4)
    expect(focusClose({ combo: 4, pnlNet: -5, balanceBefore: 1_000, keepLossPct: 1, lockOn: false, pointsPct: 0 })).toEqual({ win: false, broke: false, comboAfter: 4, points: 0 })
    expect(focusClose({ combo: 4, pnlNet: -50, balanceBefore: 1_000, keepLossPct: 1, lockOn: false, pointsPct: 0 }).broke).toBe(true)
    expect(focusEndPoints(1.5, 0)).toBe(1_500)
    expect(focusEndPoints(-3, 0)).toBe(0)
  })
})

describe('LFA board and cutoff', () => {
  it('ranks today’s best score and pays H2O and gold, never KEYS', () => {
    const dayStart = Date.parse('2026-09-15T00:00:00Z')
    const board = lfaBoard({ seed: 's', dayKey: '2026-09-15', dayStart, now: dayStart + 12 * 3_600_000, you: { handle: '@me', tier: 'standard', plus: 0, score: 99_000, runs: 1 }, top: 3 })
    expect(board.you?.rank).toBe(1)
    expect(board.rows).toHaveLength(3)
    const record = buildCutoffRecord({
      id: 'c',
      cutoffAt: dayStart + 86_400_000,
      windowStart: dayStart,
      scheduled: true,
      craft: null,
      play: { rank: null, value: null },
      lfa: { rank: 2 },
      weekly: null,
      monthly: null,
      firstKeysPaid: true,
      solUsd: 150,
      craftTrades: 0,
    })
    const line = record.lines.find((l) => l.lane === 'lfa')
    expect(line?.key).toBe(0)
    expect(line?.h2o).toBeGreaterThan(30)
  })

  it('shows the LFA step in the first 30 minutes', () => {
    expect(visiblePath().find((s) => s.id === 'lfa')?.route).toBe('/lfk')
  })
})
