// Web W-5: P06 `zamana-yayma` plays in the browser — iOS SKKalipZamanaYayma, SKP06Parcalari and SKP06Karnesi's twin
// (pilot P06-Y012).
//   Y1 the scorecard (kare 4): the pure layer against the iOS I-P06b guard's OWN inputs and hand-written expected table
//      (tools/numbers/sk_ikiplan_karne_p06b_guard.py `GIRDI` · `BEKLENEN`, read by git show and evaluated as data),
//      EN + TR, every field; the `fiyat(_:dil:hane:)` vectors; the Server's OWN campaign scorecard on its real vector S3
//      (karne/web/w-5/fikstur.json, made by the Server's functions) = the iOS guard's S3 case
//   Y2 the setup and the kip from the Server's lesson files: P06 is `zamana-yayma` and live, its segments and defaults are
//      its constants; P14's constants are the P14 kip (skeleton here), P06's are not; START's body = Server
//      ZamanaYaymaKarariSemasi, LEAVE's = ZamanaYaymaTurIciKarariSemasi
//   Y3 kare 3 on the Server's gorunurDurum (the same vector halfway): rows EN + TR, no live price → VALUE and NET «—» dim
//      (the fills stay); the quantity digits = iOS SKIkiPlanSaf's table; the counter (duration · WAITING FOR PRICE · ENDING…)
//   Y4 the drawn states EN + TR: setup (segments from the constants, summary «—» without a preview, the lock order), the
//      summary from a preview of the same choice only, the running campaign, LEAVE's two taps, the scorecard section, P14 → skeleton
//   Y5 every iOS P06 word (sk.train.yayma.* · ikiplan.* · etiket.ucret in the three iOS files) = the web catalog, EN + TR
//   Y6 doctrine: no request in the view but the preview, no literal colour, no upper-casing, one chart per state, no money math
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { parseCampaign, type Campaign, type LessonDetail } from '../src/api/train'
import { readPreview, readVisible } from '../src/api/train/zamana-yayma'
import type { Player } from '../src/store/sunucu/train'
import { PatternSlot } from '../src/screens/train/patterns'
import { playableLesson } from '../src/screens/train/parts'
import { P06Scorecard } from '../src/screens/train/patterns/zamana-yayma/IkiPlanTablosu'
import { leaveStep, previewNext } from '../src/screens/train/patterns/zamana-yayma/P06'
import {
  appWords,
  baseSymbol,
  counterText,
  durationText,
  feeLabel,
  intervalLong,
  liveRows,
  lockReason,
  p14Kip,
  previewOffline,
  priceAt,
  qtyDigits,
  scorecardOf,
  setupOf,
  spreadGap,
  summaryRows,
  type Scorecard,
  type TableRow,
} from '../src/screens/train/patterns/zamana-yayma/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? '7b9f4774' // iOS origin/sk at W-5
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const serverFile = (p: string): string | null => {
  try {
    return readFileSync(join(SERVER, p), 'utf8')
  } catch {
    return null
  }
}
const notMeasured = (why: string) => void process.stderr.write(`w-train-p06: NOT MEASURED - ${why}\n`)
// The Server's own output on its real vector (karne/web/w-5/fikstur.ts): gorunurDurum halfway (with and without a live price) + the campaign scorecard.
const FIX = JSON.parse(read('karne/web/w-5/fikstur.json')) as { gorunur: unknown; gorunurCanliYok: unknown; karne: Record<string, unknown>; netP1x: number }
const git = (dir: string, ref: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
afterAll(() => setLang('en'))

// The guard's data block (from `def plan(` up to `def oku(`: helper builders, inputs, expected) evaluated by python3 alone
// (-I: no site, no cwd import) and handed back as JSON — the iOS file's own literals, nothing retyped here.
type Guard = { GIRDI: { karne: { dil: 'en' | 'tr'; ucretOrani: number | null; karne: Record<string, unknown> }[]; fiyat: [number, 'en' | 'tr', number][] }; BEKLENEN: { karne: (Record<string, unknown> | null)[]; fiyat: string[] } }
function p06bGuard(): Guard {
  const src = git(IOS, IOS_REF, 'tools/numbers/sk_ikiplan_karne_p06b_guard.py')
  if (src == null) throw new Error(`iOS ${IOS_REF}: sk_ikiplan_karne_p06b_guard.py not readable`)
  const a = src.indexOf('\ndef plan(')
  const b = src.indexOf('\ndef oku(')
  if (a < 0 || b < a) throw new Error('p06b guard: data block not found')
  const code = `${src.slice(a, b)}\nimport json, sys\nsys.stdout.write(json.dumps({"GIRDI": GIRDI, "BEKLENEN": BEKLENEN}))\n`
  return JSON.parse(execFileSync('python3', ['-I', '-c', code], { encoding: 'utf8' })) as Guard
}
// The probe's output shape (sk_ikiplan_karne_p06b_probe.swift): cells as [text, role], rows as [label, text, role, text, role].
const rows = (r: TableRow[]) => r.map((x) => [x.label, x.now.text, x.now.role, x.spread.text, x.spread.role])
const probeShape = (k: Scorecard | null) =>
  k && { rozet: k.badge, ondeEtiketi: k.aheadLabel, onde: k.ahead && [k.ahead.text, k.ahead.role], fark: k.gap, alt: k.sub, ust: rows(k.top), alt2: rows(k.bottom), dipTepe: k.lowHigh, secim: k.pick, secimAnahtari: k.pickKey }

describe(`Y1 the scorecard = the iOS I-P06b guard table (iOS ${IOS_REF})`, () => {
  const g = p06bGuard()
  it('every case, every field, EN + TR', () => {
    expect(g.GIRDI.karne.length).toBe(g.BEKLENEN.karne.length)
    expect(g.BEKLENEN.karne.length).toBeGreaterThanOrEqual(8)
    g.GIRDI.karne.forEach((c, i) => {
      const got = probeShape(scorecardOf(c.karne, c.ucretOrani, appWords(c.dil)))
      const want = g.BEKLENEN.karne[i]
      if (want == null) return expect({ i, got }).toEqual({ i, got: null })
      for (const f of Object.keys(want)) expect({ i, f, v: (got as Record<string, unknown> | null)?.[f] }).toEqual({ i, f, v: want[f] })
    })
  })
  it('the price with the caller’s digits', () => {
    expect(g.GIRDI.fiyat.map(([n, l, d]) => priceAt(n, l, d))).toEqual(g.BEKLENEN.fiyat)
  })
  it('the Server’s own scorecard on its vector S3 draws the iOS S3 case (the ledger gap 1439 → +$14.39, NET in the same cent)', () => {
    const i = g.GIRDI.karne.findIndex((c) => (c.karne.plan as { plan?: { tutar?: number } } | undefined)?.plan?.tutar === 10000 && c.dil === 'en' && (c.karne.defterFarki as { farkP1x?: number } | undefined)?.farkP1x === 1439)
    expect(i, 'the iOS S3 case').toBeGreaterThanOrEqual(0)
    expect(FIX.karne.defterFarki).toEqual({ farkP1x: 1439, onde: 'spread' })
    const got = probeShape(scorecardOf(FIX.karne, 0.001, appWords('en'))) as Record<string, unknown>
    const want = g.BEKLENEN.karne[i]!
    for (const f of Object.keys(want)) expect({ f, v: got[f] }).toEqual({ f, v: want[f] })
  })
})

// ── Y2 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type LessonFile = { kalip: string; durum: string; sabitler: Record<string, { deger: number | string | boolean }> }
const lessonFile = (id: string): LessonFile | null => {
  const s = serverFile(`src/content/sk/train/dersler/${id}.json`)
  return s == null ? null : (JSON.parse(s) as LessonFile)
}
const constantsOf = (f: LessonFile): LessonDetail['constants'] => Object.fromEntries(Object.entries(f.sabitler).map(([k, v]) => [k, { value: v.deger, trace: 'x' }]))

describe('Y2 the setup and the kip = the Server lesson files', () => {
  it('P06 is `zamana-yayma` and live; the segments and the defaults are its constants', () => {
    const f = lessonFile('p06')
    if (!f) return notMeasured(`no Server checkout at ${SERVER}`)
    expect([f.kalip, f.durum]).toEqual(['zamana-yayma', 'yayinda'])
    const k = setupOf(constantsOf(f))!
    const list = (key: string) => String(f.sabitler[key]!.deger).split(',')
    expect(k.symbols).toEqual(list('SEMBOLLER'))
    expect(k.amounts).toEqual(list('TUTARLAR').map(Number))
    expect(k.slices).toEqual(list('PARCALAR').map(Number))
    expect(k.intervals).toEqual(list('ARALIKLAR'))
    expect([k.defaultSymbol, k.defaultAmount, k.defaultSlices, k.defaultInterval, k.setupInterval, k.setupCandles]).toEqual(['CFG_SYM', 'CFG_AMOUNT', 'CFG_N', 'CFG_IV', 'KUR_MUM_IV', 'KUR_MUM_N'].map((x) => f.sabitler[x]!.deger))
    expect(p14Kip(Object.keys(f.sabitler))).toBe(false)
    expect(playableLesson({ id: 'P06', pattern: 'zamana-yayma', constants: constantsOf(f) })).toBe(true)
    // one constant unreadable → no setup (nothing made up)
    const broken = { ...constantsOf(f), TUTARLAR: { value: '1000,abc', trace: 'x' } }
    expect(setupOf(broken)).toBeNull()
    expect(setupOf({ ...constantsOf(f), KUR_MUM_N: { value: 24.5 } })).toBeNull()
  })
  it('P14 is the P14 kip (by its constants, not its id): not playable here, the skeleton', () => {
    const f = lessonFile('p14')
    if (!f) return notMeasured(`no Server checkout at ${SERVER}`)
    expect(f.kalip).toBe('zamana-yayma')
    expect(p14Kip(Object.keys(f.sabitler))).toBe(true)
    expect(playableLesson({ id: 'P06', pattern: 'zamana-yayma', constants: constantsOf(f) })).toBe(false)
  })
  it('the bodies are the Server schemas: START {sembol, tutar, parca, aralik, secim} · LEAVE {eylem: "birak"}', () => {
    const z = serverFile('src/features/sk-train/kalip/zamana-yayma.ts')
    if (!z) return notMeasured('no Server zamana-yayma.ts')
    const body = /export const ZamanaYaymaKarariSemasi = z\s*\.object\(\{([\s\S]*?)\}\)/.exec(z)?.[1] ?? ''
    const fields = [...body.matchAll(/^\s*(\w+):/gm)].map((m) => m[1])
    expect(fields).toEqual(['sembol', 'tutar', 'parca', 'aralik', 'secim'])
    expect(z).toMatch(/ZamanaYaymaTurIciKarariSemasi = z\.object\(\{ eylem: z\.literal\('birak'\) \}\)/)
    const v = read('src/screens/train/patterns/zamana-yayma/P06.tsx')
    expect(v).toContain("player.openRound('zamana-yayma', { sembol: plan.sembol, tutar: plan.tutar, parca: plan.parca, aralik: plan.aralik, secim: pick })")
    expect(v).toContain("player.decide(round.id, { eylem: 'birak' })")
  })
})

// ── Y3 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const cells = (r: TableRow[]) => r.map((x) => [x.label, x.now.text, x.now.role, x.spread.text, x.spread.role])
describe('Y3 kare 3 on the Server’s gorunurDurum (vector S3 halfway)', () => {
  const g = readVisible.P06(FIX.gorunur)!
  const off = readVisible.P06(FIX.gorunurCanliYok)!
  it('the Server’s answer passes the generated reader; slice 8 of 14, the next slice moment', () => {
    expect(g).not.toBeNull()
    expect(off).not.toBeNull()
    expect([g.parca, g.toplamParca, g.siradakiParcaMs != null, g.canli != null, off.canli]).toEqual([8, 14, true, true, null])
  })
  it('rows EN + TR (the pilot rule: avg at the price digits, quantity at the coin digits, the fee label from FEE)', () => {
    const en = appWords('en')
    expect(cells(liveRows(g, true, feeLabel(0.001, en), en))).toEqual([
      ['AVG + FEE', '$119.089', 'metin', '$118.936', 'metin'],
      ['SOL', '84.055', 'metin', '48.093', 'metin'],
      ['CASH', '$0.00', 'metin', '$4,285.71', 'metin'],
      ['VALUE', '$9,973.94', 'metin', '$9,992.43', 'metin'],
      ['FEE · 0.1%', '$10.00', 'metin', '$5.71', 'metin'],
      ['NET P/L', '-$36.06', 'zarar', '-$13.29', 'zarar'],
      ['WORST', '-$36.06', 'zarar', '-$13.29', 'zarar'],
    ])
    expect(spreadGap(g, true, 'en')).toEqual({ text: '+$22.77', role: 'veri' })
    const tr = appWords('tr')
    expect(cells(liveRows(g, true, feeLabel(0.001, tr), tr)).map((r) => r.slice(0, 2))).toEqual([
      ['ORT. + ÜCRET', '$119,089'],
      ['SOL', '84,055'],
      ['NAKİT', '$0,00'],
      ['DEĞER', '$9.973,94'],
      ['ÜCRET · %0,1', '$10,00'],
      ['NET K/Z', '-$36,06'],
      ['EN KÖTÜ', '-$36,06'],
    ])
  })
  it('no live price (the server’s null, or the client cannot read): VALUE and NET «—» dim, the fills stay; the gap «—»', () => {
    const en = appWords('en')
    const rows = cells(liveRows(off, false, feeLabel(0.001, en), en))
    expect(rows[3]).toEqual(['VALUE', '—', 'soluk', '—', 'soluk'])
    expect(rows[5]).toEqual(['NET P/L', '—', 'soluk', '—', 'soluk'])
    expect(rows[2]).toEqual(['CASH', '$0.00', 'metin', '$4,285.71', 'metin'])
    expect(rows[6]![1]).not.toBe('—')
    // a server live price with a failed read is gated the same (iOS `canliVar = g.canli != nil && okumaHatasi == nil`)
    expect(cells(liveRows(g, false, feeLabel(0.001, en), en))[3]).toEqual(['VALUE', '—', 'soluk', '—', 'soluk'])
    expect(cells(liveRows(g, false, feeLabel(0.001, en), en))[5]).toEqual(['NET P/L', '—', 'soluk', '—', 'soluk'])
    expect(spreadGap(g, false, 'en')).toEqual({ text: '—', role: 'soluk' })
    expect(spreadGap(off, true, 'en')).toEqual({ text: '—', role: 'soluk' })
  })
  it('the quantity digits = iOS SKIkiPlanSaf (pilot SYMS.q); USDT dropped', () => {
    const src = git(IOS, IOS_REF, 'CryptoHighway/SK/Train/SKP06Parcalari.swift')
    if (!src) return notMeasured('no SKP06Parcalari.swift')
    const table = Object.fromEntries([...src.matchAll(/case "(\w+)": return (\d+)/g)].map((m) => [m[1], Number(m[2])]))
    expect(table).toEqual({ BTC: 6, ETH: 5, SOL: 3 })
    for (const [s, d] of Object.entries(table)) expect(qtyDigits(`${s}USDT`)).toBe(d)
    expect(src).toMatch(/default: return 6/)
    expect(qtyDigits('DOGEUSDT')).toBe(6)
    expect([baseSymbol('BTCUSDT'), baseSymbol('BTC')]).toEqual(['BTC', 'BTC'])
  })
  it('the counter: pilot sure() (no seconds above an hour), WAITING FOR PRICE at zero with a slice due, ENDING… until the round closes', () => {
    const en = appWords('en')
    const tr = appWords('tr')
    const H = 3_600_000
    expect([59_999, 61_000, H - 1, H, 23 * H + 59 * 60_000 + 59_000, 6 * 24 * H + 23 * H + 59 * 60_000 + 59_000, -5, NaN].map((x) => durationText(x, en))).toEqual(['00:59', '01:01', '59:59', '01:00', '23:59', '6d 23:59', '00:00', '00:00'])
    expect(durationText(6 * 24 * H, tr)).toBe(tr.t('ikiplan.gun', { p1: '6', p2: '00:00' })) // the catalog's day form (Y5: = iOS)
    const T = 1_000_000
    expect(counterText({ siradakiParcaMs: T + 61_000, planBitisMs: T + 9 * H, turBitisMs: null }, T, en)).toBe('01:01')
    expect(counterText({ siradakiParcaMs: T, planBitisMs: T + 9 * H, turBitisMs: null }, T + 5, en)).toBe('WAITING FOR PRICE')
    expect(counterText({ siradakiParcaMs: null, planBitisMs: T, turBitisMs: null }, T + 5, en)).toBe('ENDING…')
    expect(counterText({ siradakiParcaMs: null, planBitisMs: T, turBitisMs: T + 3 }, T + 5, en)).toBe('00:00')
    expect([intervalLong('1d', en), intervalLong('4h', en), intervalLong('1h', tr), intervalLong('1m', tr), intervalLong('2w', en)]).toEqual(['1 DAY', '4 HOURS', '1 SAAT', '1 DK', '2w'])
  })
})

// ── Y4 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const P06_CONSTANTS = (() => {
  const f = lessonFile('p06')
  return f ? constantsOf(f) : { FEE: { value: 0.001, trace: 'x' }, TUTARLAR: { value: '1000,5000,10000', trace: 'x' }, PARCALAR: { value: '4,7,10,14', trace: 'x' }, ARALIKLAR: { value: '1m,1h,4h,1d', trace: 'x' }, SEMBOLLER: { value: 'BTCUSDT,ETHUSDT,SOLUSDT', trace: 'x' }, CFG_SYM: { value: 'BTCUSDT', trace: 'x' }, CFG_AMOUNT: { value: 5000, trace: 'x' }, CFG_N: { value: 7, trace: 'x' }, CFG_IV: { value: '1d', trace: 'x' }, KUR_MUM_IV: { value: '1h', trace: 'x' }, KUR_MUM_N: { value: 24, trace: 'x' } }
})()
const lesson = (constants: LessonDetail['constants'] = P06_CONSTANTS) => ({ id: 'P06', pattern: 'zamana-yayma', constants, resultSentences: { piyasaninVerdigi: 'The market gave both plans the same prices.', genelHukumYok: 'One campaign is not a rule.' } }) as unknown as LessonDetail
const player = (failure: string | null = null) => ({ failure, refusal: null, busy: false, lockedCondition: null, openRound: async () => null, decide: async () => null }) as unknown as Player
const sefer = (turlar: unknown[] = [], extra: Record<string, unknown> = {}): Campaign =>
  parseCampaign({ id: 'c6', dersId: 'P06', durum: 'ACIK', baslangicP1x: 0, bakiyeP1x: 0, hedefTur: 1, bitenTur: 0, acildi: '2026-11-13T00:00:00.000Z', turlar, karne: null, araKarne: null, siradakiTur: null, ...extra })!
const tur = (o: Record<string, unknown>) => ({ id: 't6', sira: 1, kalip: 'zamana-yayma', durum: 'ACIK', sembol: 'SOLUSDT', aralik: '1m', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: 'x', kapandi: null, dolumlar: [], gorunurDurum: null, ...o })
const html = (l: 'en' | 'tr', c: Campaign, p = player(), le = lesson()) => (setLang(l), renderToStaticMarkup(createElement(PatternSlot, { lesson: le, campaign: c, player: p })))

describe('Y4 the drawn states', () => {
  it('setup EN + TR: the segments from the constants, the summary «—» without a preview, the feed not live → OFFLINE first', () => {
    const en = html('en', sefer())
    for (const s of ['SET UP YOUR CAMPAIGN', '7 × 1D', 'COIN', 'BTC', 'ETH', 'SOL', 'LAST 24H · 1H CANDLES', 'AMOUNT · VIRTUAL $', '$1,000.00', '$5,000.00', '$10,000.00', 'SLICES', '14', 'EVERY', '1M', '4H', 'ALL NOW', 'SPREAD', 'FEE · EACH PLAN', 'SCHEDULE', 'CAMPAIGN ENDS', 'YOUR PICK · BOTH STILL GO ON', 'START BOTH PLANS', 'OFFLINE: no live price, START waits.']) expect(en, s).toContain(s)
    expect(en).toMatch(/data-p06-start[^>]*disabled|disabled[^>]*data-p06-start/)
    expect(en.match(/data-p06-summary[\s\S]*?<\/div><\/div>/)?.[0].match(/—/g)?.length ?? 0).toBeGreaterThanOrEqual(5)
    const tr = html('tr', sefer())
    for (const s of ['SEFERİNİ KUR', 'TUTAR · SANAL $', 'PARÇA', 'ARALIK', 'HEPSİ ŞİMDİ', 'PARÇALI', 'İKİ PLANI BAŞLAT', '$10.000,00']) expect(tr, s).toContain(s)
    // the lock order: running → feed → pick
    expect([lockReason(true, false, true, null), lockReason(false, false, false, 'now'), lockReason(false, true, true, 'now'), lockReason(false, true, false, null), lockReason(false, true, false, 'spread')]).toEqual(['suruyorSatir', 'cevrimdisi', 'cevrimdisi', 'secimYok', null])
  })
  it('the summary comes from a preview of THE SAME choice only; its live price null for the chosen coin → OFFLINE', () => {
    const o = readPreview.P06({ kalip: 'zamana-yayma', plan: { sembol: 'BTCUSDT', tutar: 5000, parca: 7, aralik: '1d' }, varsayilan: { sembol: 'BTCUSDT', tutar: 5000, parca: 7, aralik: '1d' }, secenekler: { semboller: ['BTCUSDT'], tutarlar: [5000], parcalar: [7], araliklar: ['1d'] }, hepsiSimdiUsd: 5000, parcaUsd: 714.2857142857143, ucret: { now: 5, spread: 4.999999999999999 }, ucretOrani: 0.001, aralikMs: 86_400_000, bitisMs: Date.UTC(2026, 10, 20, 12, 0), canli: { BTCUSDT: { fiyat: 84604.65, zamanMs: 1 }, ETHUSDT: null } })!
    expect(o).not.toBeNull()
    const en = appWords('en')
    const rows = summaryRows(o, { sembol: 'BTCUSDT', tutar: 5000, parca: 7, aralik: '1d' }, en)
    expect(rows.map((r) => [r.label, r.value]).slice(0, 4)).toEqual([
      ['ALL NOW', '$5,000.00 at START'],
      ['SPREAD', '7 × $714.29'],
      ['FEE · EACH PLAN', '-$5.00'],
      ['SCHEDULE', 'now, then every 1 DAY'],
    ])
    expect(rows[4]!.value.startsWith('≈ ')).toBe(true)
    expect(summaryRows(o, { sembol: 'BTCUSDT', tutar: 1000, parca: 7, aralik: '1d' }, en).every((r) => r.value === '—')).toBe(true)
    expect(summaryRows(null, { sembol: 'BTCUSDT', tutar: 5000, parca: 7, aralik: '1d' }, en).every((r) => r.value === '—')).toBe(true)
    expect([previewOffline(o, 'BTCUSDT'), previewOffline(o, 'ETHUSDT'), previewOffline(o, 'SOLUSDT'), previewOffline(null, 'BTCUSDT')]).toEqual([false, true, false, false])
    expect(previewNext({ ok: false, status: 429, code: 'RATE_LIMITED' } as never).next).toBe('tick')
    expect(previewNext({ ok: false, status: 404, code: 'CAMPAIGN_NOT_FOUND' } as never).next).toBe('stop')
    expect(previewNext({ ok: false, reason: 'network' } as never).next).toBe('backoff')
    expect(previewNext({ ok: false, status: 409, code: 'CAMPAIGN_CLOSED' } as never).next).toBe('stop')
    expect(previewNext({ ok: false, reason: 'signed-out' } as never).next).toBe('stop')
  })
  it('a running round whose gorunurDurum is not readable: the setup, locked, RUNNING', () => {
    const en = html('en', sefer([tur({ gorunurDurum: { bozuk: true } })]))
    for (const s of ['RUNNING', 'Both plans are running.']) expect(en, s).toContain(s)
  })
  it('the running campaign EN + TR: SLICE n/N, the counter, LIVE, the table with the pick, the gap, SINCE START, LEAVE, the waiting line', () => {
    const c = sefer([tur({ gorunurDurum: FIX.gorunur })])
    const en = html('en', c)
    for (const s of ['SOL · $10,000.00 · 14 × 1M', 'SLICE 8 / 14', 'NEXT SLICE IN', 'LIVE SOL', 'ALL NOW', 'SPREAD', 'YOUR PICK', 'AVG + FEE', '$4,285.71', 'NET P/L', 'SPREAD VS ALL NOW', '+$22.77', 'SINCE START', 'LEAVE CAMPAIGN', 'Ends ', "The sentence comes when your campaign ends, from both plans&#x27; real fills."]) expect(en, s).toContain(s)
    expect(en).toContain('data-p06-leave="first"')
    // LEAVE: two taps (the first asks again within 3 s), the view goes through the one step
    expect([leaveStep(false), leaveStep(true)]).toEqual(['ask', 'send'])
    expect(read('src/screens/train/patterns/zamana-yayma/P06.tsx')).toMatch(/if \(leaveStep\(confirm\) === 'ask'\) \{\n\s+setConfirm\(true\)\n\s+timer\.current = setTimeout\(\(\) => setConfirm\(false\), LEAVE_CONFIRM_MS\)\n\s+return/)
    expect(en).not.toContain('data-p06-setup')
    // the pick badge sits in the SPREAD column (the third cell of its row)
    expect(/<span class="text-right"><\/span><span class="text-right"><span[^>]*>YOUR PICK/.test(en)).toBe(true)
    const tr = html('tr', c)
    for (const s of ['PARÇA 8 / 14', 'CANLI SOL', 'SEÇİMİN', 'SEFERİ BIRAK', 'PARÇALI']) expect(tr, s).toContain(s)
    // a failed read → the live cells dim
    const failed = html('en', c, player('offline'))
    expect(failed).not.toContain('$9,973.94')
    expect(failed).toContain('$4,285.71')
  })
  it('the scorecard section EN + TR (kare 4): ahead + gap, the table, YOUR PICK, the notes from the server’s `not[]` with the lesson’s templates', () => {
    const c = sefer([], { durum: 'BITTI', karne: FIX.karne })
    setLang('en')
    const en = renderToStaticMarkup(createElement(P06Scorecard, { lesson: lesson(), campaign: c, scorecard: FIX.karne }))
    for (const s of ['AHEAD AT THE FINISH', 'SOL · 14 × 1M', 'SPREAD', '+$14.39', 'on $10,000 · end price $118.58', 'FINAL VALUE', 'BREAK-EVEN MOVE', 'WORST MOMENT', 'CAMPAIGN LOW–HIGH', '$118.58 – $118.97 · 0.33%', 'YOUR PICK', 'The market gave both plans the same prices.', 'One campaign is not a rule.']) expect(en, s).toContain(s)
    setLang('tr')
    const tr = renderToStaticMarkup(createElement(P06Scorecard, { lesson: lesson(), campaign: c, scorecard: FIX.karne }))
    for (const s of ['BİTİŞTE ÖNDE', 'PARÇALI', '+$14,39', 'SEFER DİP–TEPE', 'SEÇİMİN']) expect(tr, s).toContain(s)
    setLang('en')
    expect(renderToStaticMarkup(createElement(P06Scorecard, { lesson: lesson(), campaign: c, scorecard: { netP1x: 0 } }))).toBe('')
  })
  it('P14 constants on the same pattern → the P14 view (W-14), never the P06 setup; unreadable constants → the honest skeleton', () => {
    const f = lessonFile('p14')
    if (f) {
      const h = html('en', sefer(), player(), lesson(constantsOf(f)))
      expect(h).toContain('data-p14-setup')
      expect(h).not.toContain('data-p06-setup')
    }
    expect(html('en', sefer(), player(), lesson({}))).toContain('NOT PLAYABLE IN THE BROWSER YET')
  })
})

// ── Y5 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe(`Y5 every iOS P06 word = the web catalog, EN + TR (iOS ${IOS_REF})`, () => {
  it('the keys of SKKalipZamanaYayma · SKP06Parcalari · SKP06Karnesi, byte for byte (placeholders %@ → {{pN}})', () => {
    const files = ['CryptoHighway/SK/Train/Kalip/SKKalipZamanaYayma.swift', 'CryptoHighway/SK/Train/SKP06Parcalari.swift', 'CryptoHighway/SK/Train/SKP06Karnesi.swift'].map((p) => git(IOS, IOS_REF, p))
    if (files.some((x) => x == null)) return notMeasured('iOS P06 files not readable')
    const keys = [...new Set(files.join('\n').match(/"sk\.train\.(?:yayma|ikiplan|etiket)\.[\w.]+"/g)!.map((k) => k.slice(1, -1)))].sort()
    expect(keys.length).toBeGreaterThanOrEqual(55)
    for (const lang of ['en', 'tr'] as const) {
      const strings = git(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/Localizable.strings`)!
      const ios = Object.fromEntries([...strings.matchAll(/^"([^"]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)].map((m) => [m[1], m[2]!.replace(/\\"/g, '"')]))
      const web = JSON.parse(read(`src/i18n/${lang}/train.json`)) as Record<string, string>
      for (const k of keys) {
        let n = 0
        const want = ios[k]!.replace(/%(\d)\$@/g, (_m, d: string) => `{{p${d}}}`).replace(/%@/g, () => `{{p${++n}}}`).replace(/%%/g, '%')
        expect({ lang, k, v: web[k.slice('sk.train.'.length)] }).toEqual({ lang, k, v: want })
      }
    }
  })
})

// ── Y6 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Y6 doctrine', () => {
  const dir = 'src/screens/train/patterns/zamana-yayma/'
  const src = ['P06.tsx', 'IkiPlanTablosu.tsx', 'sunum.ts', 'kip.ts', 'index.tsx'].map((f) => [f, read(dir + f)] as const)
  const code = (s: string) => s.replace(/\/\/[^\n]*/g, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
  it('no request but the preview (through api/train.ts); no literal colour; no upper-casing', () => {
    for (const [f, s] of src) {
      expect({ f, fetch: /\bfetch\(|apiGet|apiPost|XMLHttpRequest/.test(code(s)) }).toEqual({ f, fetch: false })
      expect({ f, hex: /#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(code(s)) }).toEqual({ f, hex: false })
      expect({ f, upper: /toUpperCase|toLocaleUpperCase/.test(s) }).toEqual({ f, upper: false })
    }
    expect(src.find(([f]) => f === 'P06.tsx')![1]).toMatch(/fetchPreview\(campaign\.id, \{ sembol: p\.sembol, tutar: p\.tutar, parca: p\.parca, aralik: p\.aralik \}, readPreview\.P06, ctl\.signal\)/)
  })
  it('one chart per state (setup · running), no money math (amount, slices, fees, nets are the server’s)', () => {
    const v = code(src.find(([f]) => f === 'P06.tsx')![1])
    const setup = v.slice(v.indexOf('function SetupCard'), v.indexOf('function LiveCampaign'))
    const run = v.slice(v.indexOf('function LiveCampaign'))
    expect([setup.match(/<TrainChart /g)?.length, run.match(/<TrainChart /g)?.length]).toEqual([1, 1])
    for (const [f, s] of src) {
      const c = code(s)
      expect({ f, m: c.match(/\b(?:tutar|parca|amount|slices|ucret|net|nakit|deger|ort|adet|fark|hepsiSimdiUsd|parcaUsd)\b\s*[*+]|[*+]\s*\b(?:tutar|parca|ucret|net|nakit|deger|ort|adet)\b/g) }).toEqual({ f, m: null })
    }
  })
})
