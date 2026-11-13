// Web W-1 (Blok 579): P01 plays in the browser — iOS SKKalipTpSlTur's P01 kip and SKP01Parcalari's twin.
//   P1 the pure presenter against the iOS guard's OWN table (tools/numbers/sk_p01_sunum_547_guard.py GIRDI → BEKLENEN,
//      read with git show): trail · its look · the two constants · ticket · button · elapsed; the pulse period and dot size
//   P2 the kip comes from the constants only, in iOS's order; P12's forbidden names are iOS's list
//   P3 the Server: the four tp-sl-tur lessons' constants pick their kips; P01's grid is the Server's `izgara` and every
//      value passes its `izgaradaMi`; the round body is `{tpAtr, slAtr}` only (P01OyuncuGovdesiSemasi)
//   P4 the Server's P01 vectors (tests/sk/train/vektorler/p01.json): the ticket of every case lays SL : TP as b : a and puts
//      the exit on the level; the campaign's ten closes make the pilot's 7 wins / 3 losses on the trail
//   P5 the preview loop's steps (429 · lasting · back-off) and the drawn rows, EN + TR, from a Server-shaped answer
//   P6 doctrine: the kip never reads the lesson's name; one home for `/onizleme`; no literal colour; no second chart
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import type { LessonDetail, Round } from '../src/api/train'
import type { P01OnizlemeDto, TpSlGorunurDurum } from '../src/api/train-sozlesme'
import { readPreview, readVisible } from '../src/api/train/tp-sl-tur'
import { P12_FORBIDDEN, grid, tpSlKip, tpSlPlayable } from '../src/screens/train/patterns/tp-sl-tur/kip'
import { OPEN_FILL, PULSE_LOW, PULSE_MS, elapsedSeconds, p01Button, pressable, roundTrail, ticket, trailLook, type P01Button, type PreviewState } from '../src/screens/train/patterns/tp-sl-tur/P01Parts'
import { PreviewRows, freshEvent, previewStep, previewWaitMs } from '../src/screens/train/patterns/tp-sl-tur/P01'
import { OpenRound } from '../src/screens/train/patterns/tp-sl-tur/shared'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'c5b8db01' // iOS sk (Blok 579 brief: c5b8db01 or later)
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const SOURCE = JSON.parse(readFileSync(join(ROOT, 'src/content/info/source.json'), 'utf8')) as { server: { commit: string } }
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const git = (dir: string, ref: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
const notMeasured = (why: string) => void process.stderr.write(`w-train-p01: NOT MEASURED - ${why}\n`)
const r4 = (x: number) => Math.round(x * 10_000) / 10_000

afterAll(() => setLang('en'))

// ── P1 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type Guard = {
  g: { turIzi: [number, number[], boolean][]; izGorunumu: string[]; bilet: (number | null)[][]; tus: { acik: boolean; biten: number; hedef: number | null; tur: boolean; girisMs: number | null; oniz: PreviewState }[]; gecen: [number, number][] }
  b: { turIzi: string[][]; izGorunumu: [string | null, number, string][]; sabit: [number, number]; bilet: ([number, number, number | null] | null)[]; tus: unknown[][]; gecen: number[] }
}
// The guard's two tables are Python literals (`[O] * 6`, `dict(...)`): Python evaluates exactly that block, nothing else.
function guardTables(): Guard | null {
  const src = git(IOS, IOS_REF, 'tools/numbers/sk_p01_sunum_547_guard.py')
  if (src === null) return null
  const m = /\nGIRDI = \{[\s\S]*?\nBEKLENEN = \{[\s\S]*?\n\}\n/.exec(src)
  if (!m) throw new Error('sk_p01_sunum_547_guard.py: GIRDI … BEKLENEN block not found')
  const out = execFileSync('python3', ['-I', '-c', `import json\n${m[0]}\nprint(json.dumps({"g": GIRDI, "b": BEKLENEN}))`], { encoding: 'utf8' })
  return JSON.parse(out) as Guard
}
const buttonRow = (b: P01Button): unknown[] =>
  b.kind === 'baslat' || b.kind === 'kapali' ? [b.kind, b.n, pressable(b)] : b.kind === 'acik' ? ['acik', b.n, b.entryMs, pressable(b)] : [b.kind, pressable(b)]

describe('P1 the pure presenter = the iOS guard table', () => {
  it(`every case (iOS ${IOS_REF} sk_p01_sunum_547_guard)`, () => {
    const t = guardTables()
    if (!t) return notMeasured(`no 547 guard at ${IOS} @ ${IOS_REF}`)
    let cases = 0
    t.g.turIzi.forEach(([n, nets, open], i) => (cases++, expect(roundTrail(n, nets, open), `turIzi[${i}]`).toEqual(t.b.turIzi[i])))
    t.g.izGorunumu.forEach((a, i) => {
      cases++
      const l = trailLook(a as Parameters<typeof trailLook>[0])
      expect([l.fill, r4(l.fillOpacity), l.stroke], `izGorunumu[${i}]`).toEqual(t.b.izGorunumu[i])
    })
    expect([OPEN_FILL, PULSE_LOW]).toEqual(t.b.sabit)
    t.g.bilet.forEach(([e, tp, sl, p], i) => {
      cases++
      const b = ticket(e, tp, sl, p)
      expect(b && [r4(b.slShare), r4(b.entry), b.price == null ? null : r4(b.price)], `bilet[${i}]`).toEqual(t.b.bilet[i])
    })
    t.g.tus.forEach((v, i) => {
      cases++
      expect(buttonRow(p01Button({ campaignOpen: v.acik, roundsDone: v.biten, targetRounds: v.hedef, running: v.tur, entryMs: v.girisMs, preview: v.oniz })), `tus[${i}]`).toEqual(t.b.tus[i])
    })
    t.g.gecen.forEach(([a, b], i) => (cases++, expect(elapsedSeconds(a, b), `gecen[${i}]`).toBe(t.b.gecen[i])))
    expect(cases).toBe(34)
  })
  it('the pulse is the Train LIVE badge period; the dot is 14 pt', () => {
    const badge = git(IOS, IOS_REF, 'CryptoHighway/SK/Bilesen/SKCanliRozeti.swift')
    const parts = git(IOS, IOS_REF, 'CryptoHighway/SK/Train/SKP01Parcalari.swift')
    if (!badge || !parts) return notMeasured('no SKCanliRozeti / SKP01Parcalari')
    expect(Number(/static let trainNabizPeriyodu: Double = ([\d.]+)/.exec(badge)?.[1]) * 1000).toBe(PULSE_MS)
    expect(parts).toMatch(/static let cap: CGFloat = 14\b/)
    expect(read('src/screens/train/patterns/tp-sl-tur/P01Parts.tsx')).toMatch(/h-3\.5 w-3\.5 rounded-full/) // 14 px
  })
})

// ── P2 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const c = (o: Record<string, number | string>): LessonDetail['constants'] => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value, trace: 'T' }]))
describe('P2 the kip is the constants (KARAR 149)', () => {
  it("iOS's order and P12's forbidden names", () => {
    const src = git(IOS, IOS_REF, 'CryptoHighway/SK/Train/Kalip/SKKalipTpSlTur.swift')
    if (!src) return notMeasured('no SKKalipTpSlTur.swift')
    const list = /static let p12YasakAdlar = \[([^\]]+)\]/.exec(src)?.[1]
    expect([...list!.matchAll(/"([A-Z_]+)"/g)].map((m) => m[1])).toEqual([...P12_FORBIDDEN])
    const body = src.slice(src.indexOf('private var kip: Kip? {'))
    const at = (s: string) => body.indexOf(s)
    expect(at('"TP_SL_MIN"')).toBeLessThan(at('"STOP_MIN"'))
    expect(at('"STOP_MIN"')).toBeLessThan(at('Self.p12Kipi(s)'))
    expect(at('Self.p12Kipi(s)')).toBeLessThan(at('"FLAG_MS"'))
  })
  it('an older P11 constant set is never drawn as P01; nothing known → null', () => {
    expect(tpSlKip(c({ STOP_MIN: 0.5, STOP_MAX: 3, STOP_ADIM: 0.25, TP_KAT: 2, IVLER: '1m,15m', IV: '15m' }))?.kind).toBe('p11')
    expect(tpSlKip(c({ SL_ATR: 1, TP_KAT: 2, ELLE_KAPANIS: 1, FLAG_MS: 1 }))?.kind).toBe('p05') // a P05 name → not P12
    expect(tpSlKip(c({ TP_SL_MIN: 1, TP_SL_MAX: 0.5, TP_SL_ADIM: 0.25 }))).toBeNull()
    expect(tpSlKip(c({}))).toBeNull()
    expect(grid(0.5, 3, 0.25, 9)?.defaultIndex).toBe(0) // a default off the grid → the first step (iOS `?? 0`)
  })
})

// ── P3 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type ServerLesson = { kalip: string; durum: string; sabitler: Record<string, { deger: number | string; kaynakIzi: string }> }
const serverLesson = (id: string): ServerLesson | null => {
  const t = git(SERVER, SOURCE.server.commit, `src/content/sk/train/dersler/${id}.json`)
  return t === null ? null : (JSON.parse(t) as ServerLesson)
}
const constantsOf = (l: ServerLesson): LessonDetail['constants'] => Object.fromEntries(Object.entries(l.sabitler).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }]))
describe('P3 the Server', () => {
  it(`the four tp-sl-tur lessons pick their kips; P01 and P05 play (Server ${SOURCE.server.commit.slice(0, 8)})`, () => {
    const want: Record<string, string> = { p01: 'p01', p05: 'p05', p11: 'p11', p12: 'p12' }
    for (const [id, kip] of Object.entries(want)) {
      const l = serverLesson(id)
      if (!l) return notMeasured(`no ${id}.json at ${SERVER}`)
      expect(l.kalip, id).toBe('tp-sl-tur')
      expect(tpSlKip(constantsOf(l))?.kind, id).toBe(kip)
      expect(tpSlPlayable(constantsOf(l)), id).toBe(id === 'p01' || id === 'p05') // P05 since Blok 580
    }
    expect(serverLesson('p01')!.durum).toBe('yayinda')
  })
  it("P01's grid is the Server's `izgara`; every value is on its `izgaradaMi`; the body is {tpAtr, slAtr}", () => {
    const src = git(SERVER, SOURCE.server.commit, 'src/features/sk-train/kalip/tp-sl-tur.ts')
    const l = serverLesson('p01')
    if (!src || !l) return notMeasured('no tp-sl-tur.ts / p01.json')
    expect(src).toMatch(/const n = Math\.round\(\(MAX - MIN\) \/ ADIM\)\n\s*return Array\.from\(\{ length: n \+ 1 \}, \(_, i\) => MIN \+ i \* ADIM\)/)
    expect(src).toMatch(/P01OyuncuGovdesiSemasi = z\.object\(\{ tpAtr: sonlu, slAtr: sonlu \}\)\.strict\(\)/)
    const [MIN, MAX, ADIM, DEF] = ['TP_SL_MIN', 'TP_SL_MAX', 'TP_SL_ADIM', 'TP_SL_VARSAYILAN'].map((k) => l.sabitler[k]!.deger as number)
    const k = tpSlKip(constantsOf(l))
    if (k?.kind !== 'p01') throw new Error('P01 kip')
    expect(k.grid.values).toEqual(Array.from({ length: Math.round((MAX - MIN) / ADIM) + 1 }, (_, i) => MIN + i * ADIM))
    expect(k.grid.values[k.grid.defaultIndex]).toBe(DEF)
    for (const v of k.grid.values) expect(Math.abs((v - MIN) / ADIM - Math.round((v - MIN) / ADIM))).toBeLessThan(1e-9)
    // the view sends exactly the two fields (no ATR, no price)
    expect(read('src/screens/train/patterns/tp-sl-tur/P01.tsx')).toMatch(/player\.openRound\('tp-sl-tur', \{ tpAtr: tpKat, slAtr: slKat \}\)/)
  })
})

// ── P4 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type Vaka = { ad: string; a: number; b: number; beklenen: { plan: { entry: number; tp: number; sl: number }; cikis: { neden: string; fiyat: number } | null; kapanis: { net: number } } }
describe('P4 the Server P01 vectors', () => {
  const raw = git(SERVER, SOURCE.server.commit, 'tests/sk/train/vektorler/p01.json')
  const v = raw === null ? null : (JSON.parse(raw) as { vakalar: Vaka[]; sefer: { turVakalari: Vaka[]; pilot: { stats: { n: number; w: number; l: number } } } })
  it('every case: SL : TP shares are b : a, the exit sits on its level', () => {
    if (!v) return notMeasured(`no p01 vectors at ${SERVER}`)
    const all = [...v.vakalar, ...v.sefer.turVakalari]
    expect(all.length).toBe(20)
    let exits = 0
    for (const x of all) {
      const p = x.beklenen.plan
      const exit = x.beklenen.cikis
      const b = ticket(p.entry, p.tp, p.sl, exit?.fiyat ?? null)!
      expect(b, x.ad).not.toBeNull()
      expect(b.slShare, x.ad).toBeCloseTo(x.b / (x.a + x.b), 9)
      // TP fills AT the level (KARAR 42 c) → 1; SL from the triggering trade, at or past the level → clipped 0; no exit → no mark
      expect(b.price, x.ad).toBe(exit == null ? null : exit.neden === 'TP' ? 1 : exit.neden === 'SL' ? 0 : b.price)
      if (exit) exits++
    }
    expect(exits).toBeGreaterThanOrEqual(17)
  })
  it("the campaign's ten closes → the pilot's wins and losses on the trail", () => {
    if (!v) return notMeasured(`no p01 vectors at ${SERVER}`)
    const cents = v.sefer.turVakalari.map((x) => Math.round(x.beklenen.kapanis.net * 100))
    const trail = roundTrail(v.sefer.pilot.stats.n, cents, false)
    expect(trail.filter((x) => x === 'kazanc').length).toBe(v.sefer.pilot.stats.w)
    expect(trail.filter((x) => x === 'kayip').length).toBe(v.sefer.pilot.stats.l)
  })
})

// ── P5 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// A Server-shaped preview from the vector's first case (entry, ATR, plan; the grid's options at entry ± k × ATR as the
// Server's `p01Onizleme` writes them). A fixture of the answer's shape, read through the generated reader.
function vectorPreview(): P01OnizlemeDto | null {
  const raw = git(SERVER, SOURCE.server.commit, 'tests/sk/train/vektorler/p01.json')
  if (raw === null) return null
  const x = (JSON.parse(raw) as { vakalar: Array<{ giris: { fiyat: number }; atr: { wilder: number; mumSayisi: number; sonMumMs: number }; beklenen: { plan: Record<string, number>; basaBas: { d: number; p: number; x: number } } }> }).vakalar[0]!
  const p = x.beklenen.plan
  const cent = (d: number) => Math.round(d * 100)
  const steps = Array.from({ length: 11 }, (_, i) => 0.5 + i * 0.25)
  return readPreview.P01({
    ders: 'P01', sembol: 'BTCUSDT', tpAtr: 1, slAtr: 1, kaydirici: { min: 0.5, max: 3, adim: 0.25, varsayilan: 1 },
    canli: { fiyat: x.giris.fiyat, zaman: '2026-09-30T00:10:07.999Z' },
    atr: { deger: x.atr.wilder, aralik: '15m', mumSayisi: x.atr.mumSayisi, sonMumMs: x.atr.sonMumMs },
    plan: { giris: p.entry!, tp: p.tp!, sl: p.sl!, adet: p.qty!, hedefNetP1x: cent(p.nTp!), stopNetP1x: cent(p.nSl!), rrBrut: p.rrG!, rrNet: p.rrN!, ucretTpP1x: cent(p.fTp!), ucretSlP1x: cent(p.fSl!), basaBas: x.beklenen.basaBas },
    secenekler: { tp: steps.map((k) => ({ kat: k, fiyat: x.giris.fiyat + k * x.atr.wilder })), sl: steps.map((k) => ({ kat: k, fiyat: x.giris.fiyat - k * x.atr.wilder })) },
  })
}
describe('P5 the preview loop and the drawn rows', () => {
  it('one answer → what is drawn, what comes next', () => {
    const ok = previewStep({ ok: true, data: {} as P01OnizlemeDto })
    expect([ok.next, ok.failure]).toEqual(['tick', null])
    expect(previewStep({ ok: false, reason: 'refused', status: 429 })).toEqual({ preview: null, failure: { state: 'sinirli', failure: null }, next: 'tick' })
    expect(previewStep({ ok: false, reason: 'signed-out' }).next).toBe('stop')
    expect(previewStep({ ok: false, reason: 'refused', status: 409, code: 'CAMPAIGN_CLOSED' }).next).toBe('stop')
    expect(previewStep({ ok: false, reason: 'closed', status: 404, code: 'CAMPAIGN_NOT_FOUND' }).next).toBe('stop')
    const off = previewStep({ ok: false, reason: 'offline' })
    expect([off.next, off.failure?.state]).toEqual(['backoff', 'ulasilamadi'])
    expect([previewWaitMs(0), previewWaitMs(1), previewWaitMs(9)]).toEqual([5_000, 5_000, 30_000])
    // the table the button reads: 429 still starts, a lasting failure closes the key
    expect(p01Button({ campaignOpen: true, roundsDone: 2, targetRounds: 10, running: false, entryMs: null, preview: 'sinirli' })).toEqual({ kind: 'baslat', n: 3 })
  })
  it('the Server-shaped preview passes the generated reader and draws its rows, EN + TR', () => {
    const o = vectorPreview()
    if (!o) return notMeasured('no p01 vectors')
    const html = (l: 'en' | 'tr', tp = 1) => (setLang(l), renderToStaticMarkup(createElement(PreviewRows, { preview: o, failure: null, tpKat: tp, slKat: 1, step: 0.25, atrN: 14 })))
    const en = html('en')
    for (const s of ['STOP-LOSS', '$82,642.67 · -$100.00', 'TAKE-PROFIT', '$83,029.35 · +$7.66', 'FEE · $46.12 · STOP-LOSS', 'FEE · $46.23 · TAKE-PROFIT', 'RISK : REWARD', '1 : 1.00', '1 : 0.08', 'BREAK-EVEN MOVE', 'ATR · 14 CANDLES', '$193.338']) expect(en, s).toContain(s)
    const tr = html('tr')
    for (const s of ['ZARAR DURDUR', '$82.642,67', 'KÂR AL', 'ÜCRET · $46,12', 'ATR · 14 MUM', '$193,338']) expect(tr, s).toContain(s)
    // a step the answer is not for: the plan rows wait for the next tick (no stale plan), the ATR row stays
    const moved = html('en', 1.25)
    expect(moved).not.toContain('RISK : REWARD')
    expect(moved).toContain('ATR · 14 CANDLES')
    // no live price → the one OFFLINE line, no number
    setLang('en')
    const off = renderToStaticMarkup(createElement(PreviewRows, { preview: { ...o, canli: null, atr: null, plan: null, secenekler: null }, failure: null, tpKat: 1, slKat: 1, step: 0.25, atrN: 14 }))
    expect(off).toContain('OFFLINE')
    expect(off).not.toContain('$')
  })
  it('a running round: side, steps, entry fill, plan, LIVE RESULT — from `gorunurDurum`', () => {
    setLang('en')
    const g: TpSlGorunurDurum | null = readVisible({
      ders: 'P01', faz: 'pozisyon', sembol: 'BTCUSDT', yon: 'LONG', atr: 193.34, giris: 82836.01, girisMs: 1790645407999, tp: 83029.35, sl: 82642.67, bitisMs: null, pencereBitisMs: null, baslangic: null, iz: null,
      plan: { hedefNetP1x: 766, stopNetP1x: -10000, rrBrut: 1, rrNet: 0.0766, basaBas: { d: 165.84, p: 0.2002, x: 0.8578 } },
      canli: { fiyat: 82900, zamanMs: 1790645500000, acik: { brutP1x: 1780, ucretP1x: 4613, netP1x: -2833, R: null }, simdiGirersen: null, birakSonrasiAtr: null },
      iv: null, ucretOrani: null, kapatIstegiMs: null, olay: null,
    })
    expect(g).not.toBeNull()
    const round: Round = { id: 'r1', seq: 1, pattern: 'tp-sl-tur', state: 'ACIK', symbol: 'BTCUSDT', interval: '15m', decision: { ders: 'P01', tpAtr: 1, slAtr: 1, atr: 193.34 }, result: null, netP1x: null, feeP1x: 2307, createdAt: 'x', closedAt: null, fills: [{ at: 'x', price: '82836.01', amount: '0.27869412', side: 'BUY', feeP1x: 2307, source: 'aggTrade' }], visible: g }
    const html = renderToStaticMarkup(createElement(OpenRound, { round, visible: g, atrN: 14 }))
    for (const s of ['LONG', 'BTCUSDT', '1x ATR', 'ENTRY', '$82,836.01', 'SIZE', '0.27869412', 'FEE · $23.07', 'R:R · NET', 'LIVE RESULT', '+$17.80', '-$28.33']) expect(html, s).toContain(s)
    // no live numbers from the server: OFFLINE + «the round waits» (this test's feed is not live)
    const none = renderToStaticMarkup(createElement(OpenRound, { round, visible: { ...g!, canli: null }, atrN: 14 }))
    expect(none).toContain('OFFLINE · no live price')
    expect(none).toContain('The round waits')
  })
  it('the event toast: only a fresh event, never on the first read', () => {
    const e = { anahtar: 'train:p01.olay.tpVurdu', degerler: {} }
    expect(freshEvent(null, [{ id: 'a', event: e }])).toBeNull()
    expect(freshEvent([{ id: 'a', event: null }], [{ id: 'a', event: e }])?.id).toBe('a')
    expect(freshEvent([{ id: 'a', event: e }], [{ id: 'a', event: e }])).toBeNull()
  })
})

// ── P6 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('P6 doctrine', () => {
  const files = ['kip.ts', 'P01.tsx', 'P01Parts.tsx', 'index.tsx'].map((f) => [f, read(`src/screens/train/patterns/tp-sl-tur/${f}`)] as const)
  it("the kip never reads the lesson's name; the view asks through the one preview home", () => {
    const kip = read('src/screens/train/patterns/tp-sl-tur/kip.ts')
    expect(kip).not.toMatch(/['"]P(01|05|11|12)['"]|\.id\b/)
    for (const [f, s] of files) expect(s, f).not.toMatch(/apiGet|apiPost|\/sk\/train|\/onizleme|createChart|#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    expect(read('src/api/train.ts').match(/\/onizleme/g)).toHaveLength(1)
  })
  it('a P05 · P11 · P12 lesson does not START here; P01 does', () => {
    expect(read('src/screens/train/LessonPlayer.tsx').match(/playableLesson\(lesson\)/g)).toHaveLength(3)
  })
})
