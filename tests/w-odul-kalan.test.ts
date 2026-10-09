// W-odul-kalan (2026-10-08, Blok 88): what Blok 85 measured and left out, parts 2 and 3 (part 1, the gold column, is
// in tests/w-tahta-odul.test.ts O4).
//   I1 a cosmetic's kind word and its line are read from the catalog: the Turkish page draws Turkish for every kind
//      and every cosmetic (the pack and streak ones too); EN stays the sk-core / Server English byte for byte.
//   I2 the kind words follow the approved Server info-tr sentence (inventory.cosmetics "Klavye görünümleri,
//      animasyonlar, rozetler, çerçeveler ve profil resimleri") — one word per kind on every surface.
//   I3 no screen draws sk-core's English cosmetic tables (`KIND_LABEL`, `.blurb`) directly (role rule: Inventory and
//      Packs both draw them).
//   I4 the web cosmetic catalog is the Server's (`sk-klavye/cosmetics.rules.ts`): ids, kinds, rarities, names, lines.
//   C1 the local cutoff record (store/cutoff.ts, run only by the presenter panel; the game draws the Server's record)
//      is the Server's `buildCutoffRecord` (sk-kesim/kesim.rules.ts) field for field over a matrix of inputs: lines
//      (lane, label, rank, value, key, H2O, gold, share), rent, shield, totals, summary and the digest its
//      signature is made from.
//   C2 the window rules it closes periods with (`closesWeek`, `closesMonth`, `nextCutoffAt`, `utcMidnight`, `weekKey`,
//      `monthKey`) and the
//      rent and shield it charges (`rentInKeys`, `protectionFor`) are the Server's numbers.
// The Server source is read from git (`SK_SERVER_DIR`, default ../Server; `SK_SERVER_REF`, default origin/sk); no
// Server checkout (CI) = ⚪ not measured (skipped).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { COSMETICS, COSMETIC_BY_ID, KIND_LABEL, STREAK_COSMETICS, type CosmeticKind } from '@ch/sk-core/rules/cosmetics'
import { sha256Hex } from '@ch/sk-core/core/sha256'
import { demoMintAddress } from '@ch/sk-core/rules/nft'
import { closesMonth, closesWeek, monthKey, nextCutoffAt, utcMidnight, weekKey } from '@ch/sk-core/rules/competition'
import { rentInKeys } from '@ch/sk-core/rules/rewards'
import { protectionFor } from '@ch/sk-core/rules/legend'
import { resources, setLang } from '../src/i18n'
import { cosmeticBlurb, cosmeticKindLabel } from '../src/screens/cosmeticText'
import { serverNote, serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const SRC = resolve(ROOT, 'src')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const PRESENT = serverPresent(SERVER)
const NOTE = PRESENT ? serverNote(SERVER, REF) : ''

const KINDS = Object.keys(KIND_LABEL) as CosmeticKind[]
const ALL = [...COSMETICS, ...STREAK_COSMETICS]

// ── I · cosmetics ─────────────────────────────────────────────────────────────────────────────────────────────────

describe('I1 · a cosmetic’s kind and line come from the catalog', () => {
  it('EN is sk-core’s English, byte for byte', () => {
    setLang('en')
    for (const k of KINDS) expect(cosmeticKindLabel(k), k).toBe(KIND_LABEL[k])
    for (const c of ALL) expect(cosmeticBlurb(c.id), c.id).toBe(c.blurb)
  })

  it('TR has its own line for every kind and every cosmetic, none pending', () => {
    setLang('tr')
    for (const k of KINDS) expect(cosmeticKindLabel(k), k).not.toBe(KIND_LABEL[k])
    for (const c of ALL) {
      const tr = cosmeticBlurb(c.id)
      expect(tr, c.id).toBeTruthy()
      expect(tr, c.id).not.toBe(c.blurb)
    }
    const pending = (JSON.parse(readFileSync(resolve(SRC, 'i18n/tr-pending.json'), 'utf8')) as Record<string, string[]>).common ?? []
    expect(pending.filter((k) => k.startsWith('cosmetic.'))).toEqual([])
    setLang('en')
  })

  it('the Inventory card’s "<rarity> · <kind>" line wraps, never cut ("Destansı · Klavye görünümü" is 184 px, the card 162)', () => {
    const src = readFileSync(resolve(SRC, 'screens/Inventory.tsx'), 'utf8')
    const line = src.split('\n').findIndex((l) => l.includes("t('cosmetic.subtitle'"))
    expect(line).toBeGreaterThan(0)
    expect(src.split('\n')[line - 1]).not.toMatch(/\btruncate\b/)
  })

  it('an id this build does not know has no line (the server’s name still shows)', () => {
    expect(cosmeticBlurb('not-a-cosmetic')).toBeUndefined()
  })
})

describe('I2 · one Turkish word per kind, the approved Server info-tr one', () => {
  it('Klavye görünümü · Animasyon · Rozet · Çerçeve · Profil resmi', () => {
    const tr = resources.tr.common!
    expect(KINDS.map((k) => tr[`cosmetic.kind.${k}`])).toEqual(['Klavye görünümü', 'Animasyon', 'Rozet', 'Çerçeve', 'Profil resmi'])
    expect(resources.tr.info!['inventory.cosmetics.what']).toBe('Klavye görünümleri, animasyonlar, rozetler, çerçeveler ve profil resimleri.')
  })
})

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? sourceFiles(p) : /\.(ts|tsx)$/.test(name) ? [p] : []
  })
}

describe('I3 · no screen draws sk-core’s English cosmetic tables', () => {
  it('KIND_LABEL and a cosmetic’s .blurb are read only through the catalog', () => {
    const bad = sourceFiles(SRC)
      .filter((f) => !f.endsWith('screens/cosmeticText.ts'))
      .flatMap((f) => {
        const src = readFileSync(f, 'utf8')
        return [/import \{[^}]*\bKIND_LABEL\b[^}]*\} from '@ch\/sk-core\/rules\/cosmetics'/.test(src) ? `${relative(SRC, f)} KIND_LABEL` : '', /COSMETIC_BY_ID\[[^\]]+\]\??\.blurb/.test(src) ? `${relative(SRC, f)} .blurb` : ''].filter(Boolean)
      })
    expect(bad).toEqual([])
  })
})

// ── Server source ─────────────────────────────────────────────────────────────────────────────────────────────────

type Rec = Record<string, unknown> & { lines: { lane: string }[]; digest?: string; totalKey: number; h2o: number; gold: number; id: string }
type ServerSide = {
  COSMETICS: typeof COSMETICS
  STREAK_COSMETICS: typeof STREAK_COSMETICS
  KIND_LABEL: typeof KIND_LABEL
  buildCutoffRecord: (a: Record<string, unknown>) => Rec
  closesWeek: typeof closesWeek
  closesMonth: typeof closesMonth
  nextCutoffAt: typeof nextCutoffAt
  utcMidnight: typeof utcMidnight
  weekKey: typeof weekKey
  monthKey: typeof monthKey
  rentInKeys: typeof rentInKeys
  protectionFor: typeof protectionFor
}
let tmp = ''
let server: ServerSide | null = null

beforeAll(async () => {
  if (!PRESENT) return
  tmp = mkdtempSync(join(tmpdir(), 'w-odul-kalan-'))
  const tar = execFileSync('git', ['-C', SERVER, 'archive', REF, 'src/features'], { maxBuffer: 1 << 30 })
  execFileSync('tar', ['-x', '-C', tmp], { input: tar })
  const from = async (p: string) => (await import(join(tmp, 'src/features', p))) as Partial<ServerSide>
  server = Object.assign({}, await from('sk-klavye/cosmetics.rules.ts'), await from('sk-kesim/kesim.rules.ts'), await from('sk-ilerleme/rewards.rules.ts'), await from('sk-topluluk/legend.rules.ts'), await from('sk-topluluk/competition.rules.ts')) as ServerSide
}, 60_000)

afterAll(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true })
})

describe.skipIf(!PRESENT)('I4 · the cosmetic catalog is the Server’s', () => {
  it('pack and streak cosmetics, kind words', () => {
    expect(COSMETICS).toEqual(server!.COSMETICS)
    expect(STREAK_COSMETICS).toEqual(server!.STREAK_COSMETICS)
    expect(KIND_LABEL).toEqual(server!.KIND_LABEL)
    expect(Object.keys(COSMETIC_BY_ID).length).toBe(ALL.length)
  })
})

// ── C · the cutoff record ─────────────────────────────────────────────────────────────────────────────────────────

const { buildCutoffRecord } = await import('../src/store/cutoff')

const lane = (rank: number | null, value: number, reward: number) => ({ you: rank == null ? null : { rank, value, handle: 'you', tier: 'standard', plus: 0, trades: 3, you: true }, yourReward: reward, rows: [] })
const craft = (k: number) => ({
  tradeAvg: lane(k % 3 === 0 ? null : 1 + k, 4.25 - k, k % 3 === 0 ? 0 : 120.5 / (1 + k)),
  account: lane(2 + k, 1.5 + k / 3, 60.25 / (2 + k)),
  team: { you: k % 2 ? { rank: 3 + k, name: `Team ${k}`, score: 7.5 - k, teamId: k, members: 6, you: true } : null, yourShare: k % 2 ? 0.25 : 0, yourReward: k % 2 ? 31.4 : 0, rows: [], ranked: 40, topFive: [] },
})
const period = (k: number) => ({ tradeAvg: lane(5 + k, 2.2, 40.5 / (5 + k)), account: lane(k % 2 ? null : 9, 0.8, k % 2 ? 0 : 12.1) })

// Every lane on and off, rent due and paid, the keeper's shield, ranks across the paid top 100 and past it.
const INPUTS = Array.from({ length: 24 }, (_, k) => ({
  id: `cutoff-${k}`,
  cutoffAt: Date.UTC(2026, 9, 1 + k),
  windowStart: Date.UTC(2026, 9, k),
  scheduled: k % 4 !== 3,
  craft: k % 5 === 4 ? null : craft(k),
  play: { rank: k % 6 === 5 ? null : [1, 2, 7, 33, 100, 101][k % 6]!, value: k % 6 === 5 ? null : 3.5 - k },
  arcade: k % 2 ? { rank: 1 + k * 4 } : undefined,
  manip: k % 3 === 1 ? { rank: 2 + k } : { rank: null },
  lfa: k % 4 === 2 ? { rank: 1 + k } : undefined,
  mergeFall: k % 3 === 0 ? { rank: 5 * (k + 1) } : undefined,
  arena: k % 5 === 1 ? { rank: 99 + (k % 3) } : undefined,
  weekly: k % 7 === 6 ? period(k) : null,
  monthly: k % 11 === 10 ? period(k) : null,
  firstKeysPaid: k % 2 === 0,
  solUsd: 140 + k * 3.7,
  craftTrades: k % 4,
  forced: false,
  keeper: k % 3 === 2,
}))
// The keeper's 1 KEYS shield on a reward under 1 KEYS, rent due: the shield is taken after the rent, so these are the
// inputs where "after rent" and "gross" differ (a big reward hits the 1 KEYS cap either way).
const SMALL = [0.4, 0.8, 1.2, 2.5].map((keys, k) => ({
  ...INPUTS[0]!,
  id: `cutoff-small-${k}`,
  craft: { tradeAvg: lane(40 + k, 1.1, keys), account: lane(null, 0, 0), team: { you: null, yourShare: 0, yourReward: 0, rows: [], ranked: 40, topFive: [] } },
  play: { rank: 7, value: 1 },
  firstKeysPaid: false,
  keeper: true,
}))
INPUTS.push(...SMALL)
// Server 113 (KARAR 84 F-2): the summary names the gold given (rounded). A lone rank-100 Play lane pays 0.48 gold:
// the record keeps 0.48, the wallet gets 0 and the line names no gold.
const GOLD_UNDER_HALF = ['arena', 'lfa'].map((laneId, k) => ({
  ...INPUTS[0]!,
  id: `cutoff-gold-${k}`,
  craft: null,
  play: { rank: null, value: null },
  arcade: undefined,
  manip: { rank: null },
  mergeFall: undefined,
  weekly: null,
  monthly: null,
  [laneId]: { rank: 100 },
}))
INPUTS.push(...GOLD_UNDER_HALF)

describe.skipIf(!PRESENT)('C1 · the local cutoff record is the Server’s', () => {
  it('field for field, every input', () => {
    for (const input of INPUTS) {
      const mine = buildCutoffRecord(input as Parameters<typeof buildCutoffRecord>[0]) as unknown as Rec
      const theirs = server!.buildCutoffRecord(input)
      // The web record shows its digest as a demo signature (`txSignature`, `confirmMs`); the Server signs the digest.
      // So the web's signature must be the one made from the Server's digest.
      const { txSignature, confirmMs, ...rest } = mine as Rec & { txSignature: string; confirmMs: number }
      const { digest, ...theirRest } = theirs
      expect(rest, `${input.id} ${NOTE}`).toEqual(theirRest)
      expect(digest, input.id).toBe(sha256Hex(`${theirs.id}:${theirs.totalKey}:${theirs.h2o}:${theirs.gold}`))
      expect(txSignature, input.id).toBe(demoMintAddress(`${digest}:a`) + demoMintAddress(`${digest}:b`))
      expect(confirmMs, input.id).toBe(400 + (parseInt(digest!.slice(0, 4), 16) % 1_600))
    }
  })

  it('the matrix reaches every lane, the rent, the shield and the empty summary', () => {
    const all = INPUTS.map((i) => server!.buildCutoffRecord(i) as Rec & { lines: { lane: string }[]; rentKey: number; protectionKey: number; summary: string })
    const lanes = new Set(all.flatMap((r) => r.lines.map((l) => l.lane)))
    expect([...lanes].sort(), NOTE).toEqual(['account', 'arcade', 'arena', 'lfa', 'manip', 'mergeFall', 'monthlyAccount', 'monthlyTradeAvg', 'play', 'team', 'tradeAvg', 'weeklyAccount', 'weeklyTradeAvg'])
    expect(all.some((r) => r.rentKey > 0), NOTE).toBe(true)
    expect(all.some((r) => r.protectionKey > 0), NOTE).toBe(true)
    // A shield under the 1 KEYS cap, rent due: where after-rent and gross differ.
    expect(all.some((r) => r.rentKey > 0 && r.protectionKey > 0 && r.protectionKey < 100_000_000), NOTE).toBe(true)
    // A gold under one half: kept in the record, not named in the line.
    expect(all.some((r) => (r as Rec & { gold: number }).gold > 0 && (r as Rec & { gold: number }).gold < 0.5 && !/gold/.test(r.summary)), NOTE).toBe(true)
    const none = server!.buildCutoffRecord({ ...INPUTS[0]!, craft: null, play: { rank: null, value: null }, arcade: undefined, manip: undefined, mergeFall: undefined, weekly: null, monthly: null })
    expect(none.summary, NOTE).toBe((buildCutoffRecord({ ...INPUTS[0]!, craft: null, play: { rank: null, value: null }, arcade: undefined, manip: undefined, mergeFall: undefined, weekly: null, monthly: null } as Parameters<typeof buildCutoffRecord>[0]) as unknown as Rec).summary)
  })
})

describe.skipIf(!PRESENT)('C2 · window, rent and shield rules are the Server’s numbers', () => {
  it('closesWeek, closesMonth, nextCutoffAt, utcMidnight, weekKey, monthKey over two years of hours', () => {
    // Every midnight (where a cutoff lands and a week or a month can close) and an off-hour on every day.
    const start = Date.UTC(2026, 0, 1)
    const times = Array.from({ length: 2 * 366 }, (_, d) => start + d * 86_400_000).flatMap((m) => [m, m + 3_600_000 * 7 + 13_000, m - 1])
    expect(times.filter((t) => closesWeek(t)).length).toBeGreaterThan(100)
    expect(times.filter((t) => closesMonth(t)).length).toBe(25) // 2026-01-01 … 2028-01-01
    for (const t of times) {
      expect(closesWeek(t), `closesWeek ${t}`).toBe(server!.closesWeek(t))
      expect(closesMonth(t), `closesMonth ${t}`).toBe(server!.closesMonth(t))
      expect(nextCutoffAt(t), `nextCutoffAt ${t}`).toBe(server!.nextCutoffAt(t))
      expect(utcMidnight(t), `utcMidnight ${t}`).toBe(server!.utcMidnight(t))
      expect(weekKey(t), `weekKey ${t}`).toBe(server!.weekKey(t))
      expect(monthKey(t), `monthKey ${t}`).toBe(server!.monthKey(t))
    }
  })

  it('rentInKeys and protectionFor', () => {
    for (const sol of [0, 1, 99.5, 150, 240.37, 1_000]) for (const keysUsd of [0.05, 0.1, 1]) expect(rentInKeys(sol, keysUsd), `${sol} ${keysUsd}`).toBe(server!.rentInKeys(sol, keysUsd))
    for (const key of [0, 1, 999_999, 1_000_000, 1_000_001, 2_500_000, 123_456_789]) expect(protectionFor(key), `${key}`).toEqual(server!.protectionFor(key))
  })
})
