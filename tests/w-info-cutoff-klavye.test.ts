import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// w-info-cutoff-klavye (Blok 67) · the info sheets' live rows for the cutoff records and the trial keyboards read the
// SAME server answers the screens draw: GET /sk/cutoff/history (the Profile screen's records), GET /sk/path `trial`
// (`keyboards`: the trial keyboards still held), and for the trial's end the terminal's open positions and the forge
// shelf's own keyboards (store/sunucu/*). One role, one counter (DERSLER Kural 3). Without the server's answer a row
// reads "—"; it never falls back to this browser's own records (game.cutoffs) or keyboards (game.keyboards).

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
const api = await import('../src/api/ilerleme')
const store = await import('../src/store/sunucu/ilerleme')
const { useServerTerminal } = await import('../src/store/sunucu/terminal')
const { useEconomy } = await import('../src/store/sunucu/ekonomi')
const { INFO_LIVE } = await import('../src/content/info/live')
const { lang } = await import('../src/content/info/live/lt')
const { fmtAgoT } = await import('../src/i18n/ago')
const { fmtAmount, fmtClock, fmtKeys, fmtLeverageText } = await import('@ch/sk-core/core/format')
const { leverageOf } = await import('@ch/sk-core/rules/keyboard')

const NOW = Date.UTC(2026, 9, 8, 12)
const MIN = 60_000
const SRC = join(import.meta.dirname, '..', 'src')
const read = (p: string) => readFileSync(join(SRC, p), 'utf8')
const block = (file: string, from: string, to: string) => read(file).split(from)[1]!.split(to)[0]!

// The server's records, newest first (kesim.service.ts kesimDto).
const record = (day: string, o: { total: string; rent: string; h2o: number; gold: number; summary: string; paidAt: string | null }) => ({
  windowStart: `${day}T00:00:00.000Z`,
  cutoffAt: `${day}T00:00:00.000Z`,
  scheduled: true,
  lines: [],
  grossKeyUnits: o.total,
  rentKeyUnits: o.rent,
  shieldKeyUnits: '0',
  totalKeyUnits: o.total,
  keys: Number(o.total) / 1e6,
  h2o: o.h2o,
  goldQty: o.gold,
  goldPaid: o.gold,
  solUsd: 150,
  craftTrades: 0,
  summary: o.summary,
  digest: `d-${day}`,
  signature: null,
  signatureKeyId: null,
  signatureVersion: null,
  mutationId: null,
  paidAt: o.paidAt,
})
const serverHistory = api.parseCutoffHistory({
  records: [
    record('2026-10-08', { total: '2500000', rent: '1300', h2o: 3.5, gold: 12, summary: 'Ranked #4 · 2.50 KEYS', paidAt: '2026-10-08T00:00:05.000Z' }),
    record('2026-10-07', { total: '0', rent: '0', h2o: 0, gold: 0, summary: 'No reward', paidAt: null }),
  ],
  nextCursor: null,
})!

const kb = (id: string, tier: string, plus: number, name: string, trialEndsAt: string | null) => ({ id, tier, plus, name, trialEndsAt })
const ENDS = new Date(NOW + 20 * MIN).toISOString()
const serverGuide = api.parseGuide({
  trial: {
    startedAt: new Date(NOW - 10 * MIN).toISOString(),
    endsAt: ENDS,
    remainingMs: 20 * MIN,
    ending: false,
    ended: false,
    unlocked: [{ tier: 'paragon', plus: 30, atMs: 0 }],
    next: { tier: 'legendary', plus: 0, atMs: 20 * MIN },
    keyboards: [kb('kb-paragon', 'paragon', 30, 'Paragon +30', ENDS), kb('kb-ancient', 'ancient', 0, 'Ancient Server', ENDS)],
    replay: { allowedToday: true, tier: null, tiers: [] },
  },
  steps: [{ id: 'forge', title: 'Forge', body: '', route: null, current: true, replay: null }],
  progress: { done: 4, total: 12 },
  week: [],
  tutorials: [],
  serverNow: new Date(NOW).toISOString(),
})!

const ctx = () => ({ game: useGame.getState(), now: NOW, quote: () => undefined, server: store.serverProgress() })
const rows = (id: string) => INFO_LIVE[id as keyof typeof INFO_LIVE]!(ctx())
const value = (id: string, i: number) => rows(id)[i]![1]

// This browser's own records and keyboards, set to values the server never says: none of them may reach a row.
const LOCAL = 'LOCAL-77'
beforeEach(() => {
  const localKb = (id: string, trialEndsAt: number | null) => ({ id, tier: 'pal', plus: 7, trialEndsAt, legend: false, keysSpent: 0, nft: null })
  useGame.setState({
    cutoffs: Array.from({ length: 7 }, (_, i) => ({ h2o: 77, totalKey: 77_000_000, rentKey: 77_000, gold: 77, summary: LOCAL, cutoffAt: NOW - (i + 1) * 77 * MIN, confirmMs: 77_000 })),
    keyboards: [localKb('trial-paragon', NOW + 77 * MIN), ...Array.from({ length: 6 }, (_, i) => localKb(`l-${i}`, i < 3 ? NOW + 77 * MIN : null))],
    positions: Array.from({ length: 7 }, (_, i) => ({ id: `lp-${i}`, keyboardId: 'trial-paragon', margin: 0 })),
    // Web Blok 149 (w-saat-yilsonu): the run's world pinned to NOW's. windowStart followed the run's (shifted) clock and
    // craft.cutoff / boards.play counted the days to it: "77 days" on 2026-12-24 matched /77/. A fixed worldSeed too.
    worldSeed: 'w-info-cutoff-klavye',
    competition: { ...useGame.getState().competition, windowStart: Date.UTC(2026, 9, 8), firstKeysPaid: true },
    trialStartedAt: NOW - 77 * MIN,
    trialEndedAt: null,
  } as never)
  store.useIlerleme.setState({ streak: undefined, guide: undefined, quests: undefined, history: undefined })
  useServerTerminal.setState({ positions: undefined, manipPositions: undefined })
  useEconomy.setState({ items: undefined })
})
const withServer = () => {
  store.useIlerleme.setState({ history: { data: serverHistory, reason: null }, guide: { data: serverGuide, reason: null } })
  useServerTerminal.setState({
    positions: { data: [{ id: 'p1', keyboard: { id: 'kb-paragon' } }, { id: 'p2', keyboard: { id: 'kb-own-1' } }, { id: 'p3', keyboard: null }] as never },
    // KARAR 75 (b), w-kaynak-2: the trial closes manipulation positions too; the server answered none open.
    manipPositions: { data: [] },
  })
  useEconomy.setState({
    items: { data: { keyboards: [kb('kb-paragon', 'paragon', 30, 'Paragon +30', ENDS), kb('kb-own-1', 'rare', 2, 'Rare +2', null), kb('kb-own-2', 'epic', 0, 'Epic', null)] } as never, failure: null },
  })
}

const CUTOFF_ROWS: Array<[string, number]> = [
  ['bar.h2o', 1],
  ['wallet.keys', 2],
  ['wallet.rent', 1],
  ['wallet.activity', 0],
  ['wallet.activity', 1],
  ['craft.cutoff', 1],
  ['boards.play', 1],
  ['boards.records', 1],
]
const TRIAL_IDS = ['strike.trial', 'trial.unlock', 'trial.end']

describe('the cutoff rows say what the Profile screen says: the server’s records', () => {
  it('won at cutoffs, rent paid, reward transfers: sums of the server’s records', () => {
    withServer()
    expect(value('bar.h2o', 1)).toBe(`${fmtAmount(3.5, lang(), 2)} H2O`)
    expect(value('wallet.keys', 2)).toBe(fmtKeys(2_500_000, lang()))
    expect(value('wallet.rent', 1)).toBe(fmtKeys(1300, lang()))
    expect(value('wallet.activity', 0)).toBe('1')
    expect(value('wallet.activity', 1)).toContain(fmtAgoT(12 * 60 * MIN))
  })

  it('the last cutoff: the server’s newest record, its reward and its gold', () => {
    withServer()
    // Blok 103 (KARAR 52 i): the reward line from the record's numbers in the app language, as the ceremony and
    // Profile draw it — not the Server's English `summary` with KEYS at two decimals.
    expect(value('craft.cutoff', 1)).toBe(`+${fmtKeys(2_500_000, lang())} · +${fmtAmount(3.5, lang(), 2)} H2O · +${fmtAmount(12, lang(), 2)} gold`)
    expect(value('boards.play', 1)).toContain(fmtAmount(3.5, lang()))
    expect(value('boards.play', 1)).toContain(fmtAmount(12, lang()))
    expect(value('boards.records', 1)).toContain(fmtAgoT(12 * 60 * MIN))
  })

  it('an answered empty history is "none yet", not "—"', () => {
    store.useIlerleme.setState({ history: { data: { records: [], nextCursor: null }, reason: null } })
    expect(value('craft.cutoff', 1)).not.toBe('—')
    expect(value('bar.h2o', 1)).toBe(`${fmtAmount(0, lang(), 2)} H2O`)
  })
})

describe('the trial keyboard rows say what the guide says: the server’s trial keyboards', () => {
  it('the First Strike’s Paragon on loan: the server’s keyboard and clock', () => {
    withServer()
    expect(value('strike.trial', 0)).toBe(fmtClock(20 * MIN))
    expect(value('strike.trial', 1)).toBe(fmtLeverageText(leverageOf('paragon', 30), lang()))
  })

  it('the newest unlock: the server’s last trial keyboard, by the server’s name', () => {
    withServer()
    expect(value('trial.unlock', 0)).toBe('Ancient Server')
    expect(value('trial.unlock', 1)).toBe(fmtLeverageText(leverageOf('ancient', 0), lang()))
    expect(value('trial.unlock', 2)).toBe(fmtClock(20 * MIN))
  })

  it('the trial’s end: its clock, its keyboards, the positions open on them and the player’s own keyboards', () => {
    withServer()
    expect(value('trial.end', 0)).toBe(fmtClock(20 * MIN))
    expect(value('trial.end', 1)).toBe('2')
    expect(value('trial.end', 2)).toBe('1')
    expect(value('trial.end', 3)).toBe('2')
  })

  it('no row carries this browser’s own records or keyboards', () => {
    withServer()
    for (const id of [...new Set(CUTOFF_ROWS.map(([x]) => x)), ...TRIAL_IDS]) for (const [, v] of rows(id)) expect(v, id).not.toMatch(/77|LOCAL/)
  })
})

describe('without the server’s answer: "—", never the browser’s own', () => {
  it('every cutoff row', () => {
    for (const [id, i] of CUTOFF_ROWS) expect(value(id, i), `${id}[${i}]`).toBe('—')
  })

  it('every trial keyboard row', () => {
    for (const id of TRIAL_IDS) expect(value(id, 0), id).toBe('—')
  })

  it('the trial answered, positions and the shelf not: those two rows "—"', () => {
    store.useIlerleme.setState({ guide: { data: serverGuide, reason: null } })
    expect(value('trial.end', 1)).toBe('2')
    expect(value('trial.end', 2)).toBe('—')
    expect(value('trial.end', 3)).toBe('—')
  })
})

describe('the source reads the server stores only', () => {
  it('no local cutoff record or trial keyboard in these rows', () => {
    expect(read('content/info/live/account.ts')).not.toMatch(/game\.cutoffs/)
    expect(read('content/info/live/terminal.ts')).not.toMatch(/game\.cutoffs/)
    const local = /game\.keyboards|game\.positions|manip\.positions|trialStartedAt|trialEndedAt|TRIAL_PARAGON_ID|DEMO\.trial/
    expect(block('content/info/live/account.ts', "'strike.trial'", "'wallet.connect'")).not.toMatch(local)
    expect(block('content/info/live/growth.ts', "'trial.unlock'", "'streak.page'")).not.toMatch(local)
    expect(read('store/sunucu/ilerleme.ts')).toMatch(/cutoffs: s\.history\?\.data\?\.records \?\? null/)
  })
})
