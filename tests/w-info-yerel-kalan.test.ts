import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// w-info-yerel-kalan (Blok 70) · the last info rows that still read this browser's own state, where the server has a
// contract for it (Server sk-birlesim-6 c87231b6):
// (a) the KEYS token account: open once the server has paid a cutoff record with KEYS in it (kesim.service.ts
//     `dahaOnceKeysAldiMi`: an earlier record with totalKey > 0), read from GET /sk/cutoff/history — never
//     competition.firstKeysPaid. A page with no KEYS record and more pages behind it cannot say: "—".
// (b) the signed records: the server's trade record (GET /sk/terminal/trades) rows that carry a signature — never
//     game.history, which nobody signs.
// No answer → "—".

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
const { INFO_LIVE } = await import('../src/content/info/live')
const { liveT } = await import('../src/content/info/live/lt')

const NOW = Date.UTC(2026, 9, 8, 12)
const SRC = join(import.meta.dirname, '..', 'src')
const read = (p: string) => readFileSync(join(SRC, p), 'utf8')
const block = (file: string, from: string, to: string) => read(file).split(from)[1]!.split(to)[0]!
const A = liveT('liveAccount')
const T = liveT('liveTerminal')

const record = (day: string, total: string) => ({
  windowStart: `${day}T00:00:00.000Z`,
  cutoffAt: `${day}T00:00:00.000Z`,
  scheduled: true,
  lines: [],
  rentKeyUnits: '0',
  shieldKeyUnits: '0',
  totalKeyUnits: total,
  keys: Number(total) / 1e6,
  h2o: 0,
  goldPaid: 0,
  solUsd: null,
  summary: 'x',
  digest: `d-${day}`,
  signature: null,
  signatureKeyId: null,
  signatureVersion: null,
  mutationId: null,
  paidAt: null,
})
const history = (totals: string[], nextCursor: string | null) =>
  api.parseCutoffHistory({ records: totals.map((t, i) => record(`2026-10-0${8 - i}`, t)), nextCursor })!

const trade = (id: string, signed: boolean) => ({ id, signature: signed ? 'sig' : null, signatureKeyId: signed ? 'k1' : null, signatureVersion: signed ? 'v1' : null })

const ctx = () => ({ game: useGame.getState(), now: NOW, quote: () => undefined, server: store.serverProgress() })
const rows = (id: string) => INFO_LIVE[id as keyof typeof INFO_LIVE]!(ctx())
const value = (id: string, i: number) => rows(id)[i]![1]

// This browser's own state, set to what the server never says.
beforeEach(() => {
  useGame.setState({
    competition: { ...useGame.getState().competition, firstKeysPaid: true },
    history: Array.from({ length: 77 }, (_, i) => ({ id: `h-${i}`, closedAt: NOW - i * 60_000 })),
    cutoffs: [],
  } as never)
  store.useIlerleme.setState({ history: undefined })
  useServerTerminal.setState({ trades: undefined })
})
const withHistory = (totals: string[], nextCursor: string | null = null) => store.useIlerleme.setState({ history: { data: history(totals, nextCursor), reason: null } })

describe('(a) the KEYS token account: open once the server paid KEYS at a cutoff', () => {
  it('a record with KEYS: open, on every row that says it', () => {
    withHistory(['0', '2500000'])
    expect(value('wallet.keys', 3)).toBe(A('tokenAccount.open'))
    expect(value('wallet.rent', 0)).toBe(A('tokenAccount.open'))
    expect(value('craft.cutoff', 2)).toBe(T('open'))
  })

  it('every record answered and none with KEYS: not open yet (the browser’s own flag says open)', () => {
    withHistory(['0', '0'])
    expect(value('wallet.keys', 3)).toBe(A('tokenAccount.opensWithReward'))
    expect(value('wallet.rent', 0)).toBe(A('tokenAccount.notOpenYet'))
    expect(value('craft.cutoff', 2)).toBe(T('cutoff.keysLater'))
  })

  it('no KEYS on this page but older pages behind it: the server has not said, "—"', () => {
    withHistory(['0', '0'], '1759795200000')
    expect(value('wallet.keys', 3)).toBe('—')
    expect(value('wallet.rent', 0)).toBe('—')
    expect(value('craft.cutoff', 2)).toBe('—')
  })

  it('no answer: "—"', () => {
    expect(value('wallet.keys', 3)).toBe('—')
    expect(value('wallet.rent', 0)).toBe('—')
    expect(value('craft.cutoff', 2)).toBe('—')
  })
})

describe('(b) the signed records: the server’s trade rows that carry a signature', () => {
  it('counts the signed rows of the server’s page', () => {
    useServerTerminal.setState({ trades: { data: { items: [trade('t1', true), trade('t2', false), trade('t3', true)], next: null, monthCostsUsd: 0 } } as never })
    expect(value('boards.records', 0)).toBe('2')
  })

  it('no answer: "—", never the browser’s 77 unsigned records', () => {
    expect(value('boards.records', 0)).toBe('—')
  })
})

describe('the source reads the server stores only', () => {
  it('no competition.firstKeysPaid, no game.history in these rows', () => {
    expect(read('content/info/live/account.ts')).not.toMatch(/firstKeysPaid/)
    expect(read('content/info/live/terminal.ts')).not.toMatch(/firstKeysPaid/)
    expect(block('content/info/live/terminal.ts', "'boards.records'", "'arcade.page'")).not.toMatch(/game\.history/)
  })
})
