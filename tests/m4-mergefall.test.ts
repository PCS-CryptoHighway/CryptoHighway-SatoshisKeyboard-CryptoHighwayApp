import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createRng } from '@ch/sk-core/core/rng'
import { MF, PAL_TIER, dropKeycap, emptyCells, spawnTier, type MfTile } from '@ch/sk-core/rules/merge-fall'
import { mfReplay, type MfMove } from './fixtures/server/merge-fall-replay.rules'

// W8 · a web Merge Fall game, sent as its move ledger, is rebuilt by the game server to the same board and score.
// The replay is the server's own file at the contract commit (imports pointed at the same rules in @ch/sk-core).

const SHA = '24b2d3c7'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const serverAvailable = existsSync(join(SERVER, '.git')) || existsSync(join(SERVER, 'src'))

describe.skipIf(!serverAvailable)(`the replay fixture is the server's file at ${SHA}`, () => {
  it('differs only in its two import paths', () => {
    const server = execFileSync('git', ['-C', SERVER, 'show', `${SHA}:src/features/sk-merge-fall/replay.rules.ts`], { encoding: 'utf8' })
      .replace("from '../sk-klavye/cosmetics.rules'", "from '@ch/sk-core/rules/cosmetics'")
      .replace("from '../sk-arena/merge-fall.rules'", "from '@ch/sk-core/rules/merge-fall'")
    expect(readFileSync(join(import.meta.dirname, 'fixtures', 'server', 'merge-fall-replay.rules.ts'), 'utf8')).toBe(server)
  })
})

// The screen's own order (MergeFall.tsx start/spawn/lock): the first piece is spawnTier(seed, 0), each next one
// spawnTier(seed, spawnIndex++) from 1; every keycap let go is a move { i, col }, the one that overflows included.
function playLikeTheScreen(seed: number, pick: () => number) {
  let cells: (MfTile | null)[] = emptyCells()
  let next = spawnTier(seed, 0)
  let spawnIndex = 1
  let idCounter = 0
  let piece = next
  next = spawnTier(seed, spawnIndex++)
  const moves: MfMove[] = []
  let score = 0
  let highest = 0
  let pals = 0
  for (;;) {
    const col = pick()
    moves.push({ i: moves.length, col })
    const r = dropKeycap(cells, col, { id: ++idCounter, tier: piece })
    if (!r.placed) break
    cells = r.cells
    highest = Math.max(highest, piece)
    for (const e of r.events) {
      score += e.points
      highest = Math.max(highest, e.toTier)
      if (e.toTier === PAL_TIER) pals += 1
    }
    piece = next
    next = spawnTier(seed, spawnIndex++)
  }
  return { moves, score, highest, pals, cells }
}

describe('a web Merge Fall game replays on the server to the same board', () => {
  it('40 games on server seeds (32-bit), random and lazy columns', () => {
    for (let k = 0; k < 40; k++) {
      const rng = createRng(`mf-${k}`)
      const seed = rng.int(0, 2 ** 32 - 1)
      const lazy = k % 3 === 0
      const g = playLikeTheScreen(seed, () => (lazy ? 2 : rng.int(0, MF.cols - 1)))
      const r = mfReplay(seed, g.moves)
      if (!r.ok) throw new Error(`mf-${k}: ${r.reason} at ${r.at}`)
      expect({ score: r.score, tierMax: r.tierMax, pals: r.pals, keycaps: r.keycaps, overflow: r.overflow }, `mf-${k}`).toEqual({ score: g.score, tierMax: g.highest, pals: g.pals, keycaps: g.moves.length, overflow: true })
      expect(r.cells).toEqual(g.cells)
    }
  })

  it('a ledger counted from 1, or without the overflowing keycap, is not the same game', () => {
    const g = playLikeTheScreen(123_456, () => 1)
    expect(mfReplay(123_456, g.moves.map((m) => ({ ...m, i: m.i + 1 })))).toMatchObject({ ok: false, reason: 'MOVE_OUT_OF_ORDER' })
    const cut = mfReplay(123_456, g.moves.slice(0, -1))
    expect(cut.ok && cut.overflow).toBe(false)
  })
})
