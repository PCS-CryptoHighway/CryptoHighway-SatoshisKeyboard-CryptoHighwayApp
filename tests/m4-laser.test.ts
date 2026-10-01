import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createRng } from '@ch/sk-core/core/rng'
import { seedHash } from '@ch/sk-core/rules/hash'
import { LFA_AFFIXES, LFA_BASES, REFLEX, TARGET_CODES, type LfaAffixId } from '@ch/sk-core/rules/lfa'
import { LaserRun, type LaserLoadoutItem } from '../src/screens/lfa/laserRun'
import { replayLaser } from './fixtures/server/laser-replay.rules'

// W8 · a LASER run played on the web replays on the game server to the same numbers. The replay below is the
// server's own file (Server sk-lfk/laser-replay.rules.ts at the contract commit, import lines pointed at the same
// rules in @ch/sk-core); the first test proves the copy is the server's, line for line.

export const M4_CONTRACT_SHA = '24b2d3c7'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const serverAvailable = existsSync(join(SERVER, '.git')) || existsSync(join(SERVER, 'src'))
const FIXTURE = join(import.meta.dirname, 'fixtures', 'server', 'laser-replay.rules.ts')

const IMPORTS: Array<[string, string]> = [
  ["from '../sk-arena/lfa.rules'", "from '@ch/sk-core/rules/lfa'"],
  ["from '../sk-cekirdek/hash.rules'", "from '@ch/sk-core/rules/hash'"],
]

describe.skipIf(!serverAvailable)(`the replay fixture is the server's file at ${M4_CONTRACT_SHA}`, () => {
  it('differs from the server only in its two import paths', () => {
    let server = execFileSync('git', ['-C', SERVER, 'show', `${M4_CONTRACT_SHA}:src/features/sk-lfk/laser-replay.rules.ts`], { encoding: 'utf8' })
    for (const [from, to] of IMPORTS) server = server.replace(from, to)
    expect(readFileSync(FIXTURE, 'utf8')).toBe(server)
  })
})

const AFFIXES = Object.keys(LFA_AFFIXES) as LfaAffixId[]

function randomLoadout(rng: ReturnType<typeof createRng>): LaserLoadoutItem[] {
  const n = rng.int(0, 3)
  return Array.from({ length: n }, (_, k) => ({
    id: `item-${k}-${rng.int(0, 1e6)}`,
    baseId: LFA_BASES[rng.int(0, LFA_BASES.length - 1)]!.id,
    rarity: (['common', 'rare', 'epic', 'relic'] as const)[rng.int(0, 3)]!,
    plus: rng.int(0, 10),
    roll: rng.next(),
    affix: AFFIXES[rng.int(0, AFFIXES.length - 1)]!,
    affixRoll: rng.next(),
  }))
}

type Style = { skill: number; wrongRate: number; frameMs: [number, number]; powers: boolean; edge: boolean }

// A player at a screen: frames at an uneven rate, presses on lit targets after a human reaction, wrong keys, powers.
function play(seedText: string, style: Style) {
  const rng = createRng(seedText)
  const seed = `srv-${rng.int(0, 1e9)}`
  const runId = `run-${rng.int(0, 1e9)}`
  const loadout = randomLoadout(rng)
  const forceFirstItem = rng.next() < 0.5
  const run = new LaserRun({ seed, runId, targetSeed: seedHash(`${seed}:${runId}`), loadout, forceFirstItem })
  let t = 0
  let powerAt = rng.range(2_000, 20_000)
  let fired = 0
  while (run.advance(t)) {
    const step = rng.range(style.frameMs[0], style.frameMs[1])
    // Presses land between frames, at their own moments.
    const pressAt = t + rng.next() * step
    const lit = run.targets
    if (lit.length > 0 && rng.next() < style.skill) {
      const tg = lit[rng.int(0, lit.length - 1)]!
      // An edge player presses right at a target's last moment: the target has faded by then (fade first).
      const at = style.edge && rng.next() < 0.2 ? tg.bornAt + tg.life : Math.max(pressAt, tg.bornAt + rng.range(120, tg.life * 1.1))
      if (at < t + step) run.press(tg.code, at)
    } else if (rng.next() < style.wrongRate) {
      run.press(TARGET_CODES[rng.int(0, TARGET_CODES.length - 1)]!, pressAt)
    }
    if (style.powers && loadout.length > 0 && t >= powerAt && fired < 4) {
      run.power(loadout[rng.int(0, loadout.length - 1)]!.id, pressAt)
      powerAt += rng.range(3_000, 12_000)
      fired += 1
    }
    t += step
  }
  return { seed, runId, loadout, forceFirstItem, ...run.finish() }
}

const STYLES: Record<string, Style> = {
  steady: { skill: 0.9, wrongRate: 0.02, frameMs: [8, 9], powers: true, edge: false },
  jittery: { skill: 0.7, wrongRate: 0.1, frameMs: [4, 40], powers: true, edge: true },
  slow: { skill: 0.3, wrongRate: 0.3, frameMs: [16, 34], powers: false, edge: true },
  ace: { skill: 1, wrongRate: 0, frameMs: [6, 7], powers: true, edge: false },
}

describe('a web LASER run replays on the server to the same numbers', () => {
  for (const [name, style] of Object.entries(STYLES)) {
    it(`${name} player, 25 runs`, () => {
      for (let k = 0; k < 25; k++) {
        const r = play(`${name}-${k}`, style)
        const server = replayLaser({ seed: r.seed, runId: r.runId, ledger: r.ledger, loadout: r.loadout, forceFirstItem: r.forceFirstItem, serverElapsedMs: REFLEX.runMs + 1_800 })
        if (!server.ok) throw new Error(`${name}-${k}: ${server.reason} at ${server.atMs}: ${server.detail}`)
        expect({ points: server.points, hits: server.hits, misses: server.misses, wrong: server.wrong, maxCombo: server.maxCombo, grade: server.grade, gold: server.gold, spawned: server.spawned }, `${name}-${k}`).toEqual({
          points: r.summary.points,
          hits: r.summary.hits,
          misses: r.summary.misses,
          wrong: r.summary.wrong,
          maxCombo: r.summary.maxCombo,
          grade: r.summary.grade,
          gold: r.summary.gold,
          spawned: r.summary.spawned,
        })
        expect(server.drops, `${name}-${k} drops`).toEqual(r.summary.drops)
        expect(server.avgReactionRatio).toBeCloseTo(r.summary.avgReactionRatio, 12)
      }
    })
  }

  it('the runs actually hit, miss, combo and drop (the comparison is not over empty runs)', () => {
    const r = play('steady-0', STYLES.steady!)
    expect(r.summary.hits).toBeGreaterThan(50)
    expect(r.summary.maxCombo).toBeGreaterThanOrEqual(10)
    expect(r.summary.drops.length).toBeGreaterThan(0)
    const j = play('jittery-3', STYLES.jittery!)
    expect(j.summary.misses + j.summary.wrong).toBeGreaterThan(0)
  })

  it('the ledger keeps the server limits: events before runMs, endedMs = runMs, at most 3 powers', () => {
    for (let k = 0; k < 10; k++) {
      const r = play(`limits-${k}`, STYLES.jittery!)
      const times = [...r.ledger.hits.map((h) => h.tMs), ...r.ledger.misses, ...r.ledger.powers.map((p) => p.tMs)]
      expect(times.every((x) => x >= 0 && x < REFLEX.runMs)).toBe(true)
      expect(r.ledger.endedMs).toBe(REFLEX.runMs)
      expect(r.ledger.powers.length).toBeLessThanOrEqual(3)
    }
  })

  it('a hit the server would call dead is never written: a press at the fade moment is a wrong key', () => {
    const run = new LaserRun({ seed: 's', runId: 'r', targetSeed: seedHash('s:r'), loadout: [], forceFirstItem: false })
    run.advance(300)
    const tg = run.targets[0]!
    expect(run.press(tg.code, tg.bornAt + tg.life)).toBe('wrong')
    const { ledger } = run.finish()
    expect(ledger.hits).toEqual([])
    expect(replayLaser({ seed: 's', runId: 'r', ledger, loadout: [] }).ok).toBe(true)
  })
})
