// Web Blok 467 · W-5 slice 3 (DERSLER KARAR 135 b: the Arcade's only ledger is the server; KARAR 93 b: no answer →
// OFFLINE; Legacy Systems Transfer: the screen moves to the server before the local path goes). Arcade.tsx draws what
// /sk/arcade answered (store/sunucu/arcade.ts) and nothing of its own:
//   V  the view helpers (screens/arcadeView.ts): the running round from the server's clock-aligned called round · the
//      result strip oldest first, 'void' kept · a history cell from the entry summary · what a settled entry plays and
//      says · when the keys take an entry.
//   M  the ×N on the keys and the cards is the server's own formula (girisKati / sonKat = payoutMultiple ∘ withStake).
//   S  the screen's source: no seeded crowd, no made-up board, no feed of generated players, no in-browser entry or
//      settlement, no local reward column (orkestra decision 467d: the server board pays nothing → no column); the
//      entry POSTs the round the player sees (roundId), a refusal says refusalLine; every web pool card stays.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const view = await import('../src/screens/arcadeView')
const { ARCADE_POOLS } = await import('@ch/sk-core/config/arcade-markets')
const { payoutMultiple, withStake } = await import('@ch/sk-core/rules/arcade')

const ROOT = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')
// The source without its comments, so a guard reads code only.
const code = (path: string) =>
  read(path)
    .split('\n')
    .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
    .join('\n')

const MIN = 60_000
const L = Date.UTC(2026, 9, 24, 12, 0, 0)

describe('V · view helpers', () => {
  it('V1 · the running round: the newest lock that has passed, also when the call skipped a round (12 s lead)', () => {
    // Called round locks in 40 s → the running one locked 20 s ago.
    expect(view.runningRound(L, MIN, L - 40_000)).toEqual({ lockAt: L - MIN, closeAt: L })
    // Called round is the one after next (the next locks in 5 s, under callLeadMs) → still the one locked 55 s ago.
    expect(view.runningRound(L + MIN, MIN, L - 5_000)).toEqual({ lockAt: L - MIN, closeAt: L })
    // Exactly at a lock: that round is running.
    expect(view.runningRound(L + MIN, MIN, L)).toEqual({ lockAt: L, closeAt: L + MIN })
    // A stale answer whose lock has passed: it is the running one.
    expect(view.runningRound(L, MIN, L + 1_000)).toEqual({ lockAt: L, closeAt: L + MIN })
  })

  it('V2 · the strip: oldest first, void kept; no answer → empty (never filled in)', () => {
    const row = (result: string, i: number) => ({ roundId: `r${i}`, lockAt: '', closeAt: '', lockPrice: null, closePrice: null, result, pools: { up: 0, down: 0 }, entries: 1 })
    const answer = { data: { poolId: 'BTC-1m', results: ['down', 'void', 'up', 'up'].map(row), streak: { side: 'down', count: 1 } }, failure: null } as never
    expect(view.stripOf(answer)).toEqual(['up', 'up', 'void', 'down'])
    expect(view.stripOf(undefined)).toEqual([])
    expect(view.stripOf({ data: null, failure: { reason: 'offline' } })).toEqual([])
    expect(view.streakOfAnswer(answer)).toEqual({ side: 'down', count: 1 })
    expect(view.streakOfAnswer(undefined)).toBeNull()
  })

  it('V3 · a history cell: settled → its profit (jackpot marked); void → stake back; locked → running; open → waiting', () => {
    const e = { id: 'e', roundId: 'r', poolId: 'BTC-1m', market: 'BTC', side: 'up', stake: 50, lockAt: '', closeAt: '', outcome: null, payout: null, profit: null, jackpot: null, createdAt: '' } as const
    expect(view.historyCell({ ...e, status: 'SETTLED', outcome: 'win', profit: 40, jackpot: false })).toEqual({ kind: 'settled', outcome: 'win', profit: 40, jackpot: false })
    expect(view.historyCell({ ...e, status: 'SETTLED', outcome: 'win', profit: 400, jackpot: true })).toEqual({ kind: 'settled', outcome: 'win', profit: 400, jackpot: true })
    expect(view.historyCell({ ...e, status: 'SETTLED', outcome: 'loss', profit: -50, jackpot: false })).toEqual({ kind: 'settled', outcome: 'loss', profit: -50, jackpot: false })
    expect(view.historyCell({ ...e, status: 'VOID' })).toEqual({ kind: 'settled', outcome: 'refund', profit: 0, jackpot: false })
    expect(view.historyCell({ ...e, status: 'LOCKED' })).toEqual({ kind: 'running' })
    expect(view.historyCell({ ...e, status: 'OPEN' })).toEqual({ kind: 'waiting' })
  })

  it('V4 · a settled entry: win/jackpot/loss/refund each play and say their line; VOID says arcade:void.metin (the Server arcade group line, the iOS SK desk bytes); not settled → null', () => {
    const base = { poolId: 'BTC-1m', market: 'BTC', side: 'up', stake: 50, lockAt: new Date(L).toISOString(), closeAt: new Date(L + 5 * MIN).toISOString(), remainingMs: 0, live: true, lockPrice: 1, finalPools: { up: 50, down: 50 }, multiple: 2, payout: null, profit: null, jackpot: null, closePrice: 2, refundedGold: false, streakDays: null } as const
    const win = view.settledEffect({ ...base, status: 'SETTLED', outcome: 'win', winningSide: 'up', profit: 50, payout: 100, jackpot: false })
    expect(win).toMatchObject({ effect: 'win', tone: 'good', title: { key: 'arcadeScreen:toast.won' }, body: { key: 'arcadeScreen:toast.wentUp' } })
    expect(win!.title).toMatchObject({ params: { market: 'Bitcoin', n: 5 } })
    expect(view.settledEffect({ ...base, status: 'SETTLED', outcome: 'win', winningSide: 'down', profit: 900, payout: 950, jackpot: true })).toMatchObject({ effect: 'jackpot', profit: 900, body: { key: 'arcadeScreen:toast.wentDown' } })
    expect(view.settledEffect({ ...base, status: 'SETTLED', outcome: 'loss', winningSide: 'down', profit: -50, payout: 0, jackpot: false })).toMatchObject({ effect: 'loss', tone: 'risk', title: { key: 'arcadeScreen:toast.lost' } })
    expect(view.settledEffect({ ...base, status: 'SETTLED', outcome: 'refund', winningSide: null, profit: 0, payout: 50, jackpot: false })).toMatchObject({ effect: null, tone: 'good', title: { key: 'arcadeScreen:toast.refund' }, body: undefined })
    expect(view.settledEffect({ ...base, status: 'VOID', outcome: null, winningSide: null, refundedGold: true })).toEqual({ effect: null, tone: 'good', title: { key: 'arcade:void.metin' }, body: undefined, profit: 0 })
    expect(view.settledEffect({ ...base, status: 'LOCKED', lockPrice: 1, price: 2, multiple: 2, streakDays: null } as never)).toBeNull()
  })

  // Blok 467e (orkestra karar 2): the VOID line already lives in the Server `arcade` group (web copy src/i18n/*/arcade.json,
  // w-ns-ayrim R2: one role, one place), the iOS SK desk's bytes (SKTurMasasi `sk.arcade.void.metin`): no new screen line.
  it('V4b · a VOID result says the Server arcade line, EN and TR shipped; no arcadeScreen copy', async () => {
    const en = (await import('../src/i18n/en/arcade.json')).default as Record<string, string>
    const tr = (await import('../src/i18n/tr/arcade.json')).default as Record<string, string>
    const screen = (await import('../src/i18n/en/arcadeScreen.json')).default as Record<string, string>
    expect(en['void.metin']).toBe('Price could not be measured: stake and gold returned.')
    expect(tr['void.metin']).toBe('Fiyat ölçülemedi: yatırılan ve gold iade edildi.')
    expect(screen['toast.void']).toBeUndefined()
  })

  it('V5 · the keys take an entry only for an answered, live round before its lock, not in it yet, not busy', () => {
    const round = { lockAt: new Date(L).toISOString(), live: true, myEntryId: null }
    expect(view.keysOpen(round, false, L - 1)).toBe(true)
    expect(view.keysOpen(round, false, L)).toBe(false)
    expect(view.keysOpen({ ...round, live: false }, false, L - 1)).toBe(false)
    expect(view.keysOpen({ ...round, myEntryId: 'e1' }, false, L - 1)).toBe(false)
    expect(view.keysOpen(round, true, L - 1)).toBe(false)
    expect(view.keysOpen(null, false, L - 1)).toBe(false)
  })

  it('V6 · minutes of a pool id; an unknown id answers null', () => {
    expect(view.poolMinutes('SOL-15m')).toBe(15)
    expect(view.poolMinutes('NOPE')).toBeNull()
    expect(ARCADE_POOLS.length).toBeGreaterThan(0)
  })
})

// ── M ──
const SERVER = process.env.SK_SERVER_DIR ? resolve(process.env.SK_SERVER_DIR) : join(ROOT, '..', 'Server')
const SERVER_SHA = 'b8b76c6f'
const hasServer = (() => {
  if (!existsSync(join(SERVER, '.git'))) {
    if (process.env.SK_SERVER_DIR) throw new Error(`SK_SERVER_DIR=${process.env.SK_SERVER_DIR} is not a Server checkout`)
    return false
  }
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SERVER_SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()

describe.skipIf(!hasServer)(`M · the ×N is the server's formula (${SERVER_SHA})`, () => {
  const fn = (text: string, name: string) => {
    const at = text.indexOf(`export function ${name}(`)
    expect(at, name).toBeGreaterThanOrEqual(0)
    return text.slice(at, text.indexOf('\n}\n', at) + 2)
  }
  it('M1 · payoutMultiple and withStake are byte-equal to the server; girisKati / sonKat compose them', () => {
    const show = (p: string) => execFileSync('git', ['-C', SERVER, 'show', `${SERVER_SHA}:${p}`], { encoding: 'utf8' })
    const server = show('src/features/sk-arena/arcade.rules.ts')
    const web = read('packages/sk-core/src/rules/arcade.ts')
    for (const name of ['payoutMultiple', 'withStake']) expect(fn(web, name), name).toBe(fn(server, name))
    const tur = show('src/features/sk-arcade/arcade-tur.rules.ts')
    expect(fn(tur, 'girisKati')).toMatch(/return payoutMultiple\(withStake\(pools, side, stake\), side\)/)
    expect(fn(tur, 'sonKat')).toMatch(/return payoutMultiple\(finalPools, side\)/)
    expect(payoutMultiple(withStake({ up: 50, down: 10 }, 'down', 50), 'down')).toBeCloseTo(110 / 60)
  })
})

// ── S ──
describe('S · Arcade.tsx draws the server, nothing of its own', () => {
  const SRC = code('src/screens/Arcade.tsx')

  it('S1 · no seeded crowd, made-up board, generated feed, local result fetch or local reward column', () => {
    for (const bad of [/crowdPools/, /arcadeBoard/, /SIM_CROWD/, /createRng/, /makeHandle/, /fetchRoundResults/, /\bstreakOf\(/, /nextRound|runningRound\(pool\.market/, /rankReward/, /boardRewardLines/, /worldSeed/, /feedLines/, /poolScale/]) {
      expect(SRC, String(bad)).not.toMatch(bad)
    }
  })

  it('S2 · no in-browser entry, ledger or settlement', () => {
    expect(SRC).not.toMatch(/useGame\.getState\(\)\.enterArcade/)
    expect(SRC).not.toMatch(/useGame\(\(s\) => s\.arcade\)/)
    expect(SRC).not.toMatch(/\bsettlement\b/)
    expect(SRC).not.toMatch(/DEMO\.arcade/)
  })

  it('S3 · reads every /sk/arcade answer through the store', () => {
    for (const hook of ['useArcadePools()', 'useArcadeRound(', 'useArcadeResults(', 'useArcadeEntries()', 'useArcadeBoard()', 'useArcadeEntryStatus(']) expect(SRC, hook).toContain(hook)
    expect(SRC).toMatch(/from '\.\.\/store\/sunucu\/arcade'/)
    expect(SRC).toMatch(/serverPool\(/)
    expect(SRC).toMatch(/<ServerLine /)
  })

  it('S4 · the entry POSTs the round on the screen; a refusal says its refusalLine', () => {
    expect(SRC).toMatch(/enterArcade\(\{ roundId: round\.id, side, stake \}\)/)
    expect(SRC).toMatch(/refusalLine\(/)
    expect(SRC).toMatch(/arcade:fiyatYok/)
  })

  it('S5 · X91: the cards are the server list; the design table draws nothing (Server arcade-yayini.ts, iOS SKArcadeKoku)', () => {
    expect(SRC).not.toMatch(/ARCADE_POOLS/)
    expect(SRC).toMatch(/const served = list\?\.data\?\.pools \?\? NO_POOLS/)
    expect(SRC).toMatch(/const visible = served\.filter\(/)
    expect(SRC).toMatch(/useWatchSymbols\(served\.length > 0 \? served\.map\(\(p\) => p\.symbol\) : \[DESK_WITHOUT_LIST\.symbol\]\)/)
    // A stock market out of coverage: the US exchange chip waits for a served stock pool, and no count is written here.
    expect(SRC).toMatch(/served\.some\(\(p\) => p\.stock\) && \(/)
    expect(SRC).toMatch(/list\?\.data \? t\('header\.kicker', \{ n: served\.length \}\) : t\('header\.kickerNoCount'\)/)
    expect(SRC).toMatch(/t\('filter\.all'\)/)
  })

  it('S6 · the board draws the server rows, its "me" and its players; no reward column', () => {
    expect(SRC).toMatch(/board\.rows\.map|rows\.map/)
    expect(SRC).toMatch(/\.me\b/)
    expect(SRC).toMatch(/\.players\b/)
    expect(SRC).not.toMatch(/H2O|gold`/)
  })

  it('S7 · the history and the win streak are the server’s entries and winsInARow', () => {
    expect(SRC).toMatch(/winsInARow/)
    expect(SRC).toMatch(/historyCell\(/)
    expect(SRC).toMatch(/settledEffect\(/)
  })
})
