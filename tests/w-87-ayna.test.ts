// W-87-ayna (2026-10-08, Blok 98) · the web mirror of Server Blok 87 (folded into Server Blok 95, `sk-birlesim-8`
// 881e7bd9): why a position closed, and what a board row pays.
//   K1 the server closes a manipulation position for four reasons (manip-market.rules `MANIP_KAPANIS_SEBEPLERI`:
//      manual · liquidation · trial-ended · legend-lost) and a terminal trade for the terminal's (terminal.adapter
//      `TerminalKapanisSebebi`); the web reads every one of them: a single `legend-lost` row used to drop the whole
//      list (positions, trade page) as "not the contract".
//   K2 the closed manipulation row says why with the server's m3 words (`piyasa.pozisyon.kapandi · likide ·
//      denemeBitti · klavyeKaybedildi`, stored upper case), EN and TR byte for byte, one helper for the four; the
//      terminal's history word for `legend-lost` is the server's `sebep.legendLost`.
//   K3 the local engine: losing the Keeper's keyboard closes its manipulation positions as `legend-lost` (the server's
//      rule, manip.service pozisyonuEfsaneKaybiIleKapat), never as a trial's end.
//   T1 a board row (GET /sk/boards) carries the server's own `reward` {key,h2o,gold} (kesim.service BoardSatiri);
//      the Leaderboards row draws that, not a local table; a row without it draws no reward (no local stand-in).
//      Arcade's board (/sk/arcade/board) has no reward on the server yet: its table stays, held by w-tahta-odul O1.
// The Server is read from git (`SK_SERVER_DIR`, default ../Server; `SK_SERVER_REF`, default origin/sk); no Server
// checkout (CI) = ⚪ not measured (skipped).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeReasonKey } from '../src/screens/serverLabels'
import { serverNote, serverPresent } from './helpers/server'

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const { setLang, t: tGlobal } = await import('../src/i18n')
const { MANIP_CLOSE_REASONS, parseManipPositions } = await import('../src/api/manip')
const { CLOSE_REASONS, parseTradePage } = await import('../src/api/terminal')
const { parseLaneBoard } = await import('../src/api/sk')
const { laneBoardView } = await import('../src/store/crowd')
const { useGame } = await import('../src/store/store')
// The one helper the Manipulation screen draws a closed row's word from (missing before this slice = red, not a crash).
const manipCloseLabel = (await import('../src/screens/manipCloseText').catch(() => null))?.manipCloseLabel ?? ((_: string) => '')
const { boardRewardText } = await import('../src/screens/boardRewardText')

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const PRESENT = serverPresent(SERVER)
const NOTE = PRESENT ? serverNote(SERVER, REF) : ''
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${REF}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const catalog = (lang: 'en' | 'tr', group: string) => JSON.parse(show(`src/content/sk/i18n/${lang}/${group}.json`)) as Record<string, string>

let tmp = ''
let manipReasons: readonly string[] = []

beforeAll(async () => {
  if (!PRESENT) return
  tmp = mkdtempSync(join(tmpdir(), 'w-87-ayna-'))
  const tar = execFileSync('git', ['-C', SERVER, 'archive', REF, 'src/features'], { maxBuffer: 1 << 30 })
  execFileSync('tar', ['-x', '-C', tmp], { input: tar })
  manipReasons = ((await import(join(tmp, 'src/features/sk-piyasa/manip-market.rules.ts'))) as { MANIP_KAPANIS_SEBEPLERI: readonly string[] }).MANIP_KAPANIS_SEBEPLERI
}, 60_000)

afterAll(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true })
  setLang('en')
})

const manipRow = (closeReason: string | null) => ({ id: `m-${closeReason}`, instrument: 'KEYS', status: closeReason === 'liquidation' ? 'LIQUIDATED' : 'CLOSED', keyboard: null, closeReason })

describe.skipIf(!PRESENT)('K1 · every close reason the server writes is read', () => {
  it('manipulation: the web list is the server’s four', () => {
    expect(manipReasons, NOTE || 'manip-market.rules.ts has no MANIP_KAPANIS_SEBEPLERI').toBeDefined()
    expect(manipReasons, NOTE).toContain('legend-lost')
    expect([...MANIP_CLOSE_REASONS].sort(), NOTE).toEqual([...manipReasons].sort())
  })

  it('manipulation: a legend-lost row no longer drops the list', () => {
    expect(manipReasons, NOTE || 'manip-market.rules.ts has no MANIP_KAPANIS_SEBEPLERI').toBeDefined()
    const list = parseManipPositions({ positions: manipReasons.map(manipRow) })
    expect(list?.map((p) => p.closeReason), NOTE).toEqual([...manipReasons])
  })

  it('terminal: every TerminalKapanisSebebi is a web close reason', () => {
    const src = show('src/features/sk-terminal/terminal.adapter.ts')
    const union = /export type TerminalKapanisSebebi\s*=\s*([^\n]+)/.exec(src)?.[1] ?? ''
    const theirs = [...union.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]!)
    expect(theirs).toContain('legend-lost')
    for (const r of theirs) expect(CLOSE_REASONS, r).toContain(r)
  })

  it('terminal: a legend-lost trade no longer drops the page', () => {
    const trade = {
      id: 't1', marketId: 'BTC', side: 'long', mode: 'fun', openedAt: '2026-10-08T10:00:00.000Z', closedAt: '2026-10-08T11:00:00.000Z', reason: 'legend-lost',
      leverage: 2, marginUsd: 10, sizeUsd: 20, entryPrice: 1, exitPrice: 1, payoutUsd: 10, pnlNetUsd: 0, pnlPct: 0, gross: 0, breakEvenMovePct: 0, movePct: 0,
      costs: { open: 0, impact: 0, slippage: 0, borrow: 0, close: 0, total: 0 }, atr15m: null, signature: null, signatureKeyId: null, signatureVersion: null,
    }
    const page = parseTradePage({ items: [trade], next: null, monthCostsUsd: 0 })
    expect(page?.items.map((x) => x.reason)).toEqual(['legend-lost'])
  })
})

// The m3 role (Server Blok 87): the closed row's word, per reason.
const M3: Record<string, string> = { manual: 'piyasa.pozisyon.kapandi', liquidation: 'piyasa.pozisyon.likide', 'trial-ended': 'piyasa.pozisyon.denemeBitti', 'legend-lost': 'piyasa.pozisyon.klavyeKaybedildi' }

describe.skipIf(!PRESENT)('K2 · the closed row says why with the server’s words', () => {
  for (const lang of ['en', 'tr'] as const) {
    it(`manipulation, ${lang}: the four reasons = m3, byte for byte`, () => {
      const m3 = catalog(lang, 'm3')
      setLang(lang)
      expect(manipReasons, NOTE || 'manip-market.rules.ts has no MANIP_KAPANIS_SEBEPLERI').toBeDefined()
      for (const r of manipReasons) {
        expect(M3[r], `${r} ${NOTE}`).toBeDefined()
        expect(m3[M3[r]!], `${lang} ${M3[r]} ${NOTE}`).toBeTruthy()
        expect(manipCloseLabel(r as Parameters<typeof manipCloseLabel>[0]), `${lang} ${r}`).toBe(m3[M3[r]!])
      }
    })

    it(`terminal history, ${lang}: legend-lost and trial-ended = sebep.*`, () => {
      const term = catalog(lang, 'terminal')
      setLang(lang)
      // Blok 114: the record reads the Server key itself (serverLabels.ts closeReasonKey), no web copy in between.
      expect(tGlobal(closeReasonKey('legend-lost'))).toBe(term['sebep.legendLost'])
      expect(tGlobal(closeReasonKey('trial-ended'))).toBe(term['sebep.trialEnded'])
    })
  }

  it('the Manipulation screen draws the row from the one helper, no reason literal of its own', () => {
    const src = readFileSync(resolve(ROOT, 'src/screens/Manipulation.tsx'), 'utf8')
    expect(src).toMatch(/manipCloseLabel\(/)
    expect(src).not.toMatch(/positions\.(trialEnded|liquidated|closed)\b/)
  })
})

describe('K3 · losing the Keeper’s keyboard closes its manipulation positions as legend-lost', () => {
  beforeEach(() => {
    memory.clear()
    useGame.setState(useGame.getInitialState(), true)
    useGame.setState({ worldSeed: 'w-87-ayna' })
  })

  it('the closed row is legend-lost, the position is gone', () => {
    const T0 = Date.UTC(2026, 9, 8, 12)
    useGame.setState((s) => ({
      keyboards: [...s.keyboards, { ...s.keyboards[0]!, id: 'pal-1', tier: 'pal', serial: 7, legend: true, trialEndsAt: null }],
      legend: { chain: [{ no: 1, handle: 'you', since: T0 - 1, until: null, how: 'test', palSerial: 7, you: true }], botProtected: false, playerProtectedUntil: null },
      manip: {
        ...s.manip,
        positions: [{ id: 'mp-1', instrumentId: 'KEYS', side: 'long', margin: 10, leverage: 1, notional: 10, qty: 1, entry: 10, liq: 0, openedAt: T0 - 1, gold: 0, keyboardId: 'pal-1', keyboardName: 'pal' }],
      },
    }))
    expect(useGame.getState().loseThrone('rival', 8, T0)).toBe(true)
    const s = useGame.getState()
    expect(s.manip.positions).toEqual([])
    expect(s.manip.closed[0]?.reason).toBe('legend-lost')
  })
})

describe('T1 · a board row draws the server’s own reward', () => {
  const row = (rank: number, reward?: unknown) => ({ rank, userId: `u${rank}`, handle: `h${rank}`, score: 1, you: rank === 2, ...(reward === undefined ? {} : { reward }) })
  const board = (rows: unknown[], me: unknown = null) => ({ lane: 'play', lanes: ['play'], window: 'today', windowStart: 'x', cutoffAt: 'y', frozen: false, source: 's', players: rows.length, rows, me })

  it('the parser keeps `reward` and the view carries it', () => {
    const b = parseLaneBoard(board([row(1, { key: 0, h2o: 12.5, gold: 3 }), row(2, { key: 0, h2o: 0, gold: 0 })], row(2, { key: 0, h2o: 0, gold: 0 })))
    expect(b?.rows[0]?.reward).toEqual({ key: 0, h2o: 12.5, gold: 3 })
    const v = laneBoardView(b!)
    expect(v.rows[0]?.reward).toEqual({ key: 0, h2o: 12.5, gold: 3 })
    expect(v.you?.reward).toEqual({ key: 0, h2o: 0, gold: 0 })
  })

  it('a row without `reward` (a server before Blok 87) is kept, with no reward', () => {
    const b = parseLaneBoard(board([row(1)]))
    expect(b?.rows[0]?.reward).toBeNull()
  })

  it('a malformed reward is not the contract', () => {
    expect(parseLaneBoard(board([row(1, { key: 'x', h2o: 0, gold: 0 })]))).toBeNull()
  })

  it('Leaderboards reads the row’s reward, not the local table', () => {
    const src = readFileSync(resolve(ROOT, 'src/screens/Leaderboards.tsx'), 'utf8')
    expect(src).not.toMatch(/rankReward/)
    expect(src).toMatch(/\.reward\b/)
    expect(boardRewardText({ key: 0, h2o: 12.5, gold: 3 })).not.toBe('')
  })
})
