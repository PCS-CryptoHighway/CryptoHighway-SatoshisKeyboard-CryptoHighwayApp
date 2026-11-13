// Web W-12: P12 `tp-sl-tur` (kip P12, «Loss mirror») — iOS SKKalipTpSlTur's P12 kip, SKP12Parcalari and SKP12Karnesi's twin
// (pilot P12-T067). The lesson is `denetimli` on the Server (TRAIN-ESLIK K3): written and tested, NOT in the playable set
// until the Server lists it; the frames come from the Server's own output (karne/web/w-12/fikstur.json).
//   Y1 the scorecard (mirror + ledger): the pure layer against the iOS I-P12b guard's OWN oracle (`kahin`, git show +
//      python3 -I on the iOS fixture, EN, every field of the eleven cases) + its hand-written TR table + the probe's broken
//      inputs; the Server's own scorecard (its functions here) carries the same `sonTur` as the iOS I-P12a fixture
//   Y2 the kip from the Server's lesson files (iOS sk_p12_elle_guard K): p01 · p05 · p11 · p12 · P12 with a forbidden name ·
//      ELLE_KAPANIS 0 · SL_ATR 0 · no TP_KAT; K3; START `{}` = Server P12OyuncuGovdesiSemasi · CLOSE NOW = P12KapatKarariSemasi
//   Y3 the hand-close table (iOS sk_p12_elle_guard H): the open state · the one lock · the decision's answer · «afterwards»
//      on the Server's three closed hand rounds
//   Y4 kare 2 on the Server's preview (real candles) EN + TR · Y5 kare 3 tickets (open · closing · OFFLINE · closed)
//   Y6 the drawn states (SSR) · Y7 every iOS P12 word = the web catalog · Y8 doctrine and the fixture's pinned lines
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { parseCampaign, type Campaign, type LessonDetail } from '../src/api/train'
import { readPreview, readVisible } from '../src/api/train/tp-sl-tur'
import type { Player } from '../src/store/sunucu/train'
import { PatternSlot } from '../src/screens/train/patterns'
import { playableLesson } from '../src/screens/train/parts'
import { SCORECARD_SECTIONS } from '../src/screens/train/scorecard/byPattern'
import { PLAYABLE_KIPS, tpSlKip, tpSlPlayable } from '../src/screens/train/patterns/tp-sl-tur/kip'
import { lastFinished } from '../src/screens/train/patterns/tp-sl-tur/P12'
import { p11Words } from '../src/screens/train/patterns/tp-sl-tur/P11Parts'
import {
  P12Scorecard,
  afterSeconds,
  closedTicket,
  decisionAnswer,
  ledger,
  ledgerHead,
  lastRound,
  lastRoundLine,
  mirror,
  openState,
  openTicket,
  pairOpen,
  previewLines,
  previewNote,
  previewState,
} from '../src/screens/train/patterns/tp-sl-tur/P12Parts'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? '1731cd52' // iOS origin/sk at W-12 (Train files = 8c359da5)
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const serverFile = (p: string): string | null => {
  try {
    return readFileSync(join(SERVER, p), 'utf8')
  } catch {
    return null
  }
}
const notMeasured = (why: string) => void process.stderr.write(`w-train-p12: NOT MEASURED - ${why}\n`)
const git = (dir: string, ref: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
afterAll(() => setLang('en'))

type Obj = Record<string, unknown>
const FIX = JSON.parse(read('karne/web/w-12/fikstur.json')) as {
  durum: string
  constants: Record<string, { deger: number | string }>
  sentences: { en: Record<string, string>; tr: Record<string, string> }
  onizleme: { dolu: unknown; offline: unknown; atrYok: unknown }
  gorunur: { acik: Obj; kapatIstegi: Obj; offline: Obj }
  girisDolumu: Obj
  kapanan: Record<'sonraCozuldu' | 'izleniyor' | 'sonraVoid', { tur: Obj & { sonuc: Obj; netP1x: number; dolumlar: Obj[] }; karne: Obj }>
}
const constants: LessonDetail['constants'] = Object.fromEntries(Object.entries(FIX.constants).map(([k, v]) => [k, { value: v.deger, trace: 'x' }]))
const en = p11Words('en')
const tr = p11Words('tr')

// ── Y1 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type C = { text: string; role: string }
const cell = (c: C) => [c.text, c.role]
const r3 = (x: number) => Math.round(x * 1000) / 1000
function probeShape(k: Obj, o: { target: number | null; open: boolean; entryMs: number | null; nowMs: number; fee: number | null }, w = en) {
  const m = mirror(k, o.target, o.fee, w)
  const d = ledger(k, { target: o.target, openOn: o.open, entryMs: o.entryMs, nowMs: o.nowMs }, w)
  const i = d.rows.findIndex((r) => r.open)
  return {
    rozet: m.badge,
    tutmaKazanc: cell(m.heldWin),
    tutmaKayip: cell(m.heldLoss),
    kazancSayisi: m.wins,
    kayipSayisi: m.losses,
    cubuk: [r3(m.barWin), r3(m.barLoss)],
    oran: cell(m.ratio),
    elle: cell(m.hand),
    elleKazancTp: cell(m.handWinTp),
    elleKayipSl: cell(m.handLossSl),
    net: cell(m.net),
    ucretEtiketi: m.feeLabel,
    ucret: cell(m.fee),
    defter: d.rows.map((r) => r.cells.map(cell)),
    acikSatir: i < 0 ? null : i + 1,
    altSatir: d.footer,
  }
}
type IosFix = { acikGorunur: Obj; durumlar: { ad: string; durum: string; karne: Obj }[] }
type Oracle = { HEDEF: number; SURE: string; TR_ELLE: Record<string, Record<string, unknown>>; en: Record<string, Record<string, unknown>> }
// The guard's own oracle: `HEDEF`/`SURE`, the TR table, and from `def sayi_mi(` to `def yol(` (helpers + `kahin`), evaluated by
// python3 alone (-I) on the iOS fixture with the iOS EN strings and stringsdict.
function p12Oracle(fx: string, strings: string, stringsdict: string): Oracle {
  const src = git(IOS, IOS_REF, 'tools/numbers/sk_p12_karne_guard.py')
  if (src == null) throw new Error(`iOS ${IOS_REF}: sk_p12_karne_guard.py not readable`)
  const cut = (a: string, b: string) => {
    const i = src.indexOf(a)
    const j = src.indexOf(b, i)
    if (i < 0 || j < i) throw new Error(`p12 guard: ${a} … ${b} not found`)
    return src.slice(i, j)
  }
  const code = [
    'from __future__ import annotations',
    'import json, sys, re, plistlib',
    'from decimal import ROUND_HALF_UP, Decimal',
    cut('\nHEDEF = ', '\n# Server `ilerleme.service.ts`'),
    cut('\nTR_ELLE = {', '\ndef yorumsuz('),
    cut('\ndef sayi_mi(', '\ndef yol('),
    'd = json.loads(sys.stdin.read())',
    'f = json.loads(d["fx"])',
    'en = {m.group(1): m.group(2).replace(\'\\\\"\', \'"\') for m in re.finditer(r\'^"([^"]+)"\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)";\', d["strings"], re.M)}',
    'sd = plistlib.loads(d["stringsdict"].encode())',
    'cogul = {a: sd.get(a, {}).get("n", {}) for a in ("sk.train.p12.turSayisi", "sk.train.p12.kalan")}',
    'out = {x["ad"]: kahin(x["karne"], x["durum"] == "ACIK", en, cogul) for x in f["durumlar"]}',
    'sys.stdout.write(json.dumps({"HEDEF": HEDEF, "SURE": SURE, "TR_ELLE": TR_ELLE, "en": out}))',
  ].join('\n')
  return JSON.parse(execFileSync('python3', ['-I', '-c', code], { encoding: 'utf8', input: JSON.stringify({ fx, strings, stringsdict }) })) as Oracle
}
const at = (o: unknown, p: string): unknown => p.split(/\.|\[(\d+)\]/).filter(Boolean).reduce<unknown>((x, k) => (x as Record<string, unknown>)?.[k], o)

describe(`Y1 the scorecard = the iOS I-P12b guard (iOS ${IOS_REF})`, () => {
  const fxText = git(IOS, IOS_REF, 'tools/numbers/sk_p12_karne_fikstur.json')
  const strings = git(IOS, IOS_REF, 'CryptoHighway/Localization/en.lproj/Localizable.strings')
  const dict = git(IOS, IOS_REF, 'CryptoHighway/Localization/en.lproj/Localizable.stringsdict')
  if (!fxText || !strings || !dict) throw new Error(`iOS ${IOS_REF}: P12 fixture or catalog not readable`)
  const fx = JSON.parse(fxText) as IosFix
  const g = p12Oracle(fxText, strings, dict)
  const entryMs = fx.acikGorunur.girisMs as number
  const nowMs = entryMs + 3_720_000
  const shape = (x: IosFix['durumlar'][number], w = en) => {
    const s: Record<string, unknown> = probeShape(x.karne, { target: g.HEDEF, open: x.durum === 'ACIK', entryMs, nowMs, fee: 0.001 }, w)
    return s
  }
  it('every case, every field, EN (the oracle) — eleven cases, ten rows each', () => {
    expect(fx.durumlar.length).toBe(11)
    for (const x of fx.durumlar) {
      const want = g.en[x.ad]!
      const got = shape(x)
      got.bekleme = waitingOf(x, en)
      for (const f of Object.keys(want)) expect({ ad: x.ad, f, v: got[f] }).toEqual({ ad: x.ad, f, v: want[f] })
      expect((got.defter as unknown[]).length).toBe(g.HEDEF)
    }
  })
  it('the hand-written TR table (Onay 226 / 232 bytes); the teacher sentence rows are TeacherLine’s, not this section', () => {
    expect(g.SURE).toBe('1:02:00')
    let n = 0
    for (const [ad, fields] of Object.entries(g.TR_ELLE)) {
      const x = fx.durumlar.find((y) => y.ad === ad)!
      const got = shape(x, tr)
      got.bekleme = waitingOf(x, tr)
      for (const [f, v] of Object.entries(fields)) {
        if (f.startsWith('katalog')) continue
        n++
        expect({ ad, f, v: at(got, f) }).toEqual({ ad, f, v })
      }
    }
    expect(n).toBe(19)
  })
  it('the probe’s broken inputs: text n, unknown exit and after, a huge and a fractional i, no target, a huge target, no entry', () => {
    const bad = probeShape({ n: 'x', turlar: [{ i: 1, res: 'BE', sureS: 'a', netP1x: null }, { i: 2, res: 'HAND', sureS: 61, netP1x: 0, sonra: 'XX' }, { i: 1e12, res: 'TP' }, { i: 2.5, res: 'TP' }] }, { target: 10, open: true, entryMs, nowMs, fee: null })
    expect([bad.rozet, bad.acikSatir]).toEqual(['—', 3])
    expect(bad.defter[0]).toEqual([['1', 'soluk'], ['—', 'soluk'], ['—', 'soluk'], ['—', 'soluk'], ['—', 'soluk']])
    expect(bad.defter[1]).toEqual([['2', 'soluk'], ['HAND', 'veri'], ['1:01', 'metin'], ['$0.00', 'soluk'], ['—', 'soluk']])
    expect(bad.defter.length).toBe(10)
    expect([bad.elle, bad.net, bad.cubuk, bad.ucretEtiketi]).toEqual([['—', 'soluk'], ['—', 'soluk'], [0, 0], 'FEE · —'])
    const free = probeShape({ n: 2, turlar: [{ i: 1 }, { i: 2 }] }, { target: null, open: true, entryMs, nowMs, fee: 0.001 })
    expect([free.defter.length, free.acikSatir, free.rozet]).toEqual([3, 3, '2'])
    expect(ledger({ n: 0 }, { target: 1_000_000, openOn: false, entryMs: null, nowMs }, en).rows.length).toBe(100)
    // «rounds left» is the server's `kalan`, never target − n (here they differ on purpose)
    expect(ledger({ n: 3, kalan: 5 }, { target: 10, openOn: false, entryMs: null, nowMs }, en).footer).toBe('5 rounds left. The ledger keeps your rounds across days.')
    expect(ledger({ n: 3 }, { target: 10, openOn: false, entryMs: null, nowMs }, en).footer).toBeNull()
    expect(probeShape({ n: 0 }, { target: 10, open: true, entryMs: null, nowMs, fee: 0.001 }).defter[0]).toEqual([['1', 'soluk'], ['open', 'veri'], ['—', 'soluk'], ['…', 'soluk'], ['—', 'soluk']])
    const held = (ms: number) => mirror({ n: 1, hw: ms, hl: null }, 10, 0.001, en).heldWin.text
    expect([held(1e300), held(59_999)]).toEqual(['277777:46:40', '0:59'])
    expect(mirror({ n: 1, hw: -5, hl: 10 }, 10, 0.001, en).heldWin.text).toBe('0:00')
  })
  it('the Server’s own scorecard (its functions here) carries the same `sonTur` as the iOS I-P12a fixture (Server 02c05f58)', () => {
    const ios = git(IOS, IOS_REF, 'tools/numbers/sk_p12a_fikstur.json')
    if (!ios) return notMeasured('no sk_p12a_fikstur.json')
    const a = JSON.parse(ios) as { kapanan: { ad: string; sonTur: Obj; tur: { sonuc: Obj; netP1x: number } }[] }
    for (const x of a.kapanan) {
      const mine = FIX.kapanan[x.ad as keyof typeof FIX.kapanan]
      expect({ ad: x.ad, s: mine.karne.sonTur }).toEqual({ ad: x.ad, s: x.sonTur })
      expect({ ad: x.ad, net: mine.tur.netP1x, res: mine.tur.sonuc.res }).toEqual({ ad: x.ad, net: x.tur.netP1x, res: x.tur.sonuc.res })
    }
  })
})
const waitingOf = (x: IosFix['durumlar'][number], w: typeof en) => {
  const said = Array.isArray(x.karne.cumle) && (x.karne.cumle as unknown[]).length > 0
  if (x.durum !== 'ACIK' || said) return null
  return `${w.t('p01.karakter.bekliyor', { p1: '10' })}\n${w.t('p01.karakter.sayac', { p1: String(Number(x.karne.n ?? 0)), p2: '10' })}`
}

// ── Y2 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type LessonFile = { kalip: string; durum: string; sabitler: Record<string, { deger: number | string | boolean }> }
const lessonFile = (id: string): LessonFile | null => {
  const s = serverFile(`src/content/sk/train/dersler/${id}.json`)
  return s == null ? null : (JSON.parse(s) as LessonFile)
}
const constantsOf = (s: LessonFile['sabitler']): LessonDetail['constants'] => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { value: v.deger, trace: 'x' }]))

describe('Y2 the kip, the bodies and the playable set = the Server', () => {
  it('the kip from the Server’s real lesson constants (iOS sk_p12_elle_guard K): p01 · p05 · p11 · p12, and P12’s variants', () => {
    const f = Object.fromEntries(['p01', 'p05', 'p11', 'p12'].map((id) => [id, lessonFile(id)]))
    if (Object.values(f).some((x) => x == null)) return notMeasured(`no Server checkout at ${SERVER}`)
    const kind = (s: LessonFile['sabitler']) => tpSlKip(constantsOf(s))?.kind ?? 'nil'
    expect(['p01', 'p05', 'p11', 'p12'].map((id) => kind(f[id]!.sabitler))).toEqual(['p01', 'p05', 'p11', 'p12'])
    const p12 = f.p12!.sabitler
    expect(p12).toEqual(FIX.constants)
    expect(kind({ ...p12, ELLE_KAPANIS: { deger: 0 } })).toBe('nil')
    expect(kind({ ...p12, SL_ATR: { deger: 0 } })).toBe('nil')
    expect(kind(Object.fromEntries(Object.entries(p12).filter(([k]) => k !== 'TP_KAT')))).toBe('nil')
    const forbidden = /static let p12YasakAdlar = \[([^\]]*)\]/.exec(git(IOS, IOS_REF, 'CryptoHighway/SK/Train/Kalip/SKKalipTpSlTur.swift') ?? '')
    const names = forbidden ? [...forbidden[1]!.matchAll(/"([A-Z0-9_]+)"/g)].map((m) => m[1]!) : []
    expect(names.length).toBe(10)
    for (const a of names) expect({ a, k: kind({ ...p12, [a]: { deger: a === 'IVLER' ? '1m,15m' : 1 } }) }).toEqual({ a, k: a === 'FLAG_MS' ? 'p05' : 'nil' })
  })
  it('K3: P12 is `denetimli` on the Server → not playable here; its scorecard section is written', () => {
    expect(lessonFile('p12')?.durum ?? FIX.durum).toBe('denetimli')
    expect(PLAYABLE_KIPS).not.toContain('p12')
    expect(tpSlPlayable(constants)).toBe(false)
    expect(playableLesson({ id: 'P12', pattern: 'tp-sl-tur', constants } as LessonDetail)).toBe(false)
    expect(SCORECARD_SECTIONS.P12).toBe(P12Scorecard)
  })
  it('START sends `{}` (P12OyuncuGovdesiSemasi .strict) · CLOSE NOW `{islem:"kapat"}` (P12KapatKarariSemasi) · HOLD sends nothing', () => {
    const v = read('src/screens/train/patterns/tp-sl-tur/P12.tsx')
    expect(v).toContain("player.openRound('tp-sl-tur', {})")
    expect(v).toContain("player.decide(r.id, { islem: 'kapat' })")
    expect(v).toContain("onHold={() => playTrain('action')}")
    expect(v.match(/player\.decide\(/g)?.length).toBe(1)
    const s = serverFile('src/features/sk-train/kalip/tp-sl-tur.ts')
    if (!s) return notMeasured('no Server tp-sl-tur.ts')
    expect(s).toContain('export const P12OyuncuGovdesiSemasi = z.object({}).strict()')
    expect(s).toContain("export const P12KapatKarariSemasi = z.object({ islem: z.literal('kapat') }).strict()")
  })
})

// ── Y3 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Y3 the hand-close table (iOS sk_p12_elle_guard H)', () => {
  it('the open state: a 409 OFFLINE answer first · no server live → feed live: read from the record, else OFFLINE · a request → CLOSING', () => {
    expect([
      openState({ closeRequestMs: null, live: true, feedLive: false, offlineAnswer: false }),
      openState({ closeRequestMs: 5, live: true, feedLive: true, offlineAnswer: false }),
      openState({ closeRequestMs: 5, live: false, feedLive: true, offlineAnswer: false }),
      openState({ closeRequestMs: null, live: false, feedLive: false, offlineAnswer: false }),
      openState({ closeRequestMs: null, live: true, feedLive: true, offlineAnswer: true }),
    ]).toEqual(['acik', 'kapaniyor', 'kayitOkunuyor', 'cevrimdisi', 'cevrimdisi'])
  })
  it('ONE lock for CLOSE NOW and HOLD: open ∧ not busy; the in-between states lock both', () => {
    expect([pairOpen(true, 'acik', false), pairOpen(true, 'acik', true), pairOpen(false, 'acik', false)]).toEqual([true, false, false])
    expect((['kapaniyor', 'kayitOkunuyor', 'cevrimdisi'] as const).map((s) => pairOpen(true, s, false))).toEqual([false, false, false])
  })
  it('the decision’s answer: accepted · ROUND_CLOSED refresh (no line) · MARKET_OFFLINE the OFFLINE state · any other a line', () => {
    expect([decisionAnswer(null), decisionAnswer('ROUND_CLOSED'), decisionAnswer('MARKET_OFFLINE'), decisionAnswer('offline')]).toEqual(['kabul', 'yenile', 'cevrimdisi', 'hata'])
  })
  it('«afterwards» on the Server’s three closed hand rounds: reached + seconds · on watch · could not be read; not HAND / unknown → none', () => {
    const k = FIX.kapanan
    const t1 = (x: keyof typeof k) => k[x].tur.sonuc.t1 as number
    const c = k.sonraCozuldu.karne.sonTur as Obj
    const want = Math.floor(((c.sonraMs as number) - t1('sonraCozuldu')) / 1000)
    expect(lastRound(c, t1('sonraCozuldu'))).toEqual({ kind: 'vardi', i: 1, cikis: c.cikis, level: c.sonra, seconds: want })
    const z = k.izleniyor.karne.sonTur as Obj
    expect(lastRound(z, t1('izleniyor'))).toEqual({ kind: 'izleniyor', i: 1, cikis: z.cikis, tp: z.tp, sl: z.sl })
    expect(lastRound(k.sonraVoid.karne.sonTur as Obj, t1('sonraVoid'))).toEqual({ kind: 'okunamadi', i: 1 })
    expect(lastRound({ ...c, res: 'TP' }, 1)).toEqual({ kind: 'yok' })
    expect(lastRound({ ...c, sonra: 'XX' }, 1)).toEqual({ kind: 'yok' })
    expect(lastRound(c, null)).toEqual({ kind: 'vardi', i: 1, cikis: c.cikis, level: c.sonra, seconds: null })
    expect([afterSeconds(1_000, 2_000), afterSeconds(62_999, 1_000)]).toEqual([null, 61])
    expect(lastRoundLine(lastRound(c, t1('sonraCozuldu')), en).text).toMatch(/^Round 1: closed by hand at \$77,474\.01; price reached SL \d+:\d\d later\.$/)
    expect(lastRoundLine(lastRound(z, 1), en)).toEqual({ text: 'Round 1: closed by hand at $77,474.01. TP $77,776.25 and SL $77,295.53 are on watch.', role: 'veri' })
    expect(lastRoundLine({ kind: 'okunamadi', i: 1 }, tr).role).toBe('vurgu')
    expect(lastRoundLine({ kind: 'yok' }, en)).toEqual({ text: 'No hand close yet.', role: 'soluk' })
  })
})

// ── Y4 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Y4 kare 2 on the Server’s preview (real candles)', () => {
  const full = readPreview.P12(FIX.onizleme.dolu)!
  it('the rows EN + TR: STOP · TP · RISK AT SL · FEE % (both exits) · ATR', () => {
    const e = previewLines(full, 0.001, 14, en)
    expect([e.stop, e.tp, e.risk, e.feeLabel, e.fee, e.atrLabel, e.atr]).toEqual([
      { text: '$85,993.50', role: 'zarar' },
      { text: '$86,703.04', role: 'amber' },
      { text: '-$100.00', role: 'zarar' },
      'FEE · 0.1%',
      { text: 'TP -$42.31 · SL -$42.14', role: 'zarar' },
      'ATR · 14 CANDLES',
      { text: '$236.51', role: 'metin' }, // fiyatBasamagi: 1…1000 → two digits (KARAR 154 a; iOS SKSanalDolar.fiyat)
    ])
    const t = previewLines(full, 0.001, 14, tr)
    expect([t.stop.text, t.feeLabel, t.fee.text, t.atr.text]).toEqual(['$85.993,50', 'ÜCRET · %0,1', 'TP -$42,31 · SL -$42,14', '$236,51'])
  })
  it('no live price → OFFLINE (plan «—», the ATR stays) · no candles → LOADING · the note under the rows', () => {
    const off = readPreview.P12(FIX.onizleme.offline)!
    const noAtr = readPreview.P12(FIX.onizleme.atrYok)!
    expect([previewState(full, null), previewState(off, null), previewState(noAtr, null), previewState(null, 'kalici'), previewState(null, null)]).toEqual(['canli', 'fiyatYok', 'bekleniyor', 'kalici', 'bekleniyor'])
    expect([previewNote(full), previewNote(off), previewNote(noAtr), previewNote(null)]).toEqual(['start', 'fiyatYok', null, null])
    const o = previewLines(off, 0.001, 14, en)
    expect([o.stop.text, o.risk.text, o.fee.text, o.atr.text]).toEqual(['—', '—', '—', '$236.51'])
    expect(previewLines(noAtr, 0.001, 14, en).atr).toEqual({ text: '—', role: 'soluk' })
    // a live price and an ATR but no plan: still LOADING (START waits for the server's plan)
    expect(previewState({ ...full, plan: null }, null)).toBe('bekleniyor')
  })
})

// ── Y5 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const fillOf = (d: Obj) => parseCampaign(campaignJson([tur({ dolumlar: [d] })]))!.rounds[0]!.fills[0]!
const tur = (o: Obj) => ({ id: 't12', sira: 1, kalip: 'tp-sl-tur', durum: 'ACIK', sembol: 'BTCUSDT', aralik: '1s', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: 'x', kapandi: null, dolumlar: [], gorunurDurum: null, ...o })
const campaignJson = (turlar: unknown[] = [], extra: Obj = {}) => ({ id: 'c12', dersId: 'P12', durum: 'ACIK', baslangicP1x: 0, bakiyeP1x: 0, hedefTur: 10, bitenTur: 0, acildi: '2026-11-13T00:00:00.000Z', turlar, karne: null, araKarne: null, siradakiTur: null, ...extra })
const sefer = (turlar: unknown[] = [], extra: Obj = {}): Campaign => parseCampaign(campaignJson(turlar, extra))!

describe('Y5 kare 3 tickets on the Server’s round (its gorunurDurum, its fill DTO, its closed `sonuc`)', () => {
  const fill = fillOf(FIX.girisDolumu)
  const vis = (g: Obj) => readVisible(g)!
  const now = (FIX.gorunur.acik.girisMs as number) + 3_720_000
  it('open: the ticket, HELD from the server’s entry, LIVE RESULT · NET from the server, the decision note; EN + TR', () => {
    const b = openTicket(vis(FIX.gorunur.acik), fill, 'acik', now, en)
    expect([b.entry, b.tp, b.sl, b.size, b.held, b.fee, b.route, b.net.text, b.net.role, b.note, b.noteTone]).toEqual(['$77,455.77', '$77,776.25', '$77,295.53', '0.317471', '1:02:00', '$24.59', 'OPEN', '-$49.18', 'zarar', 'Close now or hold. Both are your call; the ledger only records the time.', 'soluk'])
    const t = openTicket(vis(FIX.gorunur.acik), fill, 'acik', now, tr)
    expect([t.entry, t.size, t.fee, t.net.text]).toEqual(['$77.455,77', '0,317471', '$24,59', '-$49,18'])
  })
  it('after CLOSE NOW (the server’s kapatIstegiMs): CLOSING, the closing note; OFFLINE: no number, the round-waits note', () => {
    const k = vis(FIX.gorunur.kapatIstegi)
    expect(k.kapatIstegiMs).not.toBeNull()
    const b = openTicket(k, fill, openState({ closeRequestMs: k.kapatIstegiMs, live: k.canli != null, feedLive: false, offlineAnswer: false }), now, en)
    expect([b.route, b.note, b.noteTone]).toEqual(['CLOSING', 'Closing at the next live trade…', 'vurgu'])
    const off = vis(FIX.gorunur.offline)
    const s = openState({ closeRequestMs: null, live: off.canli != null, feedLive: false, offlineAnswer: false })
    const o = openTicket(off, fill, s, now, en)
    expect([s, o.net.text, o.note]).toEqual(['cevrimdisi', '—', 'No data. The round waits; missed trades are read when data returns.'])
    // the server's live is there but a 409 OFFLINE answer came: no number either (the gate is the state, not the field)
    expect(openTicket(vis(FIX.gorunur.acik), fill, 'cevrimdisi', now, en).net.text).toBe('—')
    expect(openTicket(vis(FIX.gorunur.acik), fill, 'kayitOkunuyor', now, en).net.text).toBe('—')
  })
  it('the last closed hand round: HAND CLOSE, HELD from `sureS`, NET, «Closed at … Gross …, fee …»; EN + TR', () => {
    const c = FIX.kapanan.sonraCozuldu.tur
    const f = fillOf(c.dolumlar[0]!)
    const b = closedTicket(c.sonuc, c.netP1x, f, en)
    expect([b.badge, b.badgeTone, b.entry, b.held, b.route, b.net.text, b.note]).toEqual(['HAND CLOSE', 'loss', '$77,455.77', '5:00', 'HAND', '-$43.40', 'Closed at $77,474.01. Gross +$5.79, fee -$49.19.'])
    const t = closedTicket(c.sonuc, c.netP1x, f, tr)
    expect([t.badge, t.route, t.note]).toEqual(['ELLE KAPANDI', 'ELLE', '$77.474,01 fiyatından kapandı. Brüt +$5,79, ücret -$49,19.'])
  })
})

// ── Y6 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const lesson = (c: LessonDetail['constants'] = constants) => ({ id: 'P12', pattern: 'tp-sl-tur', constants: c, resultSentences: FIX.sentences.en }) as unknown as LessonDetail
const player = (busy = false) => ({ failure: null, refusal: null, busy, lockedCondition: null, openRound: async () => null, decide: async () => null }) as unknown as Player
const html = (l: 'en' | 'tr', c: Campaign, le = lesson(), p = player()) => (setLang(l), renderToStaticMarkup(createElement(PatternSlot, { lesson: le, campaign: c, player: p })))
const pair = (h: string) => (h.match(/<button[^>]*data-p12-pair="[a-z]+"[^>]*>/g) ?? []).map((b) => / disabled=""/.test(b))
const acikTur = (g: Obj) => tur({ gorunurDurum: g, dolumlar: [FIX.girisDolumu] })

describe('Y6 the drawn states', () => {
  it('before a round EN + TR: the rows «—» until the preview, LOADING, «Last round, afterwards» → no hand close yet; no pair', () => {
    const e = html('en', sefer())
    for (const s of ['STOP · 1 ATR', 'TAKE PROFIT · 2R', 'RISK AT SL · NET', 'FEE · 0.1%', 'ATR · 14 CANDLES', 'LOADING', 'Last round, afterwards', 'No hand close yet.']) expect(e, s).toContain(s)
    expect(e).toContain('data-train-p12')
    expect(pair(e)).toEqual([])
    expect(e).not.toContain('Loss mirror') // the mirror's one home is the scorecard
    const t = html('tr', sefer())
    for (const s of ['YÜKLENİYOR', 'Son tur, sonrası']) expect(t, s).toContain(s)
  })
  it('a running round with the server’s live: the ticket, OPEN, the pair open; busy → both locked; after CLOSE NOW: CLOSING, both locked', () => {
    const e = html('en', sefer([acikTur(FIX.gorunur.acik)]))
    for (const s of ['Round ticket', 'ENTRY · LONG', '$77,455.77', 'HELD', 'LIVE RESULT · NET', '-$49.18', 'CLOSE NOW', 'HOLD', 'Close now. Fills at the first live trade after your tap.']) expect(e, s).toContain(s)
    expect(pair(e)).toEqual([false, false])
    expect(pair(html('en', sefer([acikTur(FIX.gorunur.acik)]), lesson(), player(true)))).toEqual([true, true])
    const k = html('en', sefer([acikTur(FIX.gorunur.kapatIstegi)]))
    expect(k).toContain('Closing at the next live trade…')
    expect(k.match(/CLOSING/g)?.length).toBeGreaterThanOrEqual(2) // the card badge and the route
    expect(pair(k)).toEqual([true, true])
  })
  it('the last finished round: VOID → its line (closed + 1) · closed → its ticket; the campaign full → the ledger-full line', () => {
    const c = FIX.kapanan.sonraCozuldu.tur
    const closed = tur({ id: 'a', sira: 1, durum: 'KAPANDI', netP1x: c.netP1x, sonuc: c.sonuc, dolumlar: c.dolumlar })
    const v = sefer([closed, tur({ id: 'b', sira: 2, durum: 'VOID' })], { bitenTur: 1 })
    expect(lastFinished(v)).toEqual({ void: 2 })
    // two VOIDs in a row: the line's number is closed + 1 (VOID spends no ledger row), not the round's seq
    expect(lastFinished(sefer([closed, tur({ id: 'b', sira: 2, durum: 'VOID' }), tur({ id: 'c', sira: 3, durum: 'VOID' })], { bitenTur: 1 }))).toEqual({ void: 2 })
    expect(html('en', v)).toContain('Round 2 void: the missed trades could not be read.')
    const k = sefer([closed], { bitenTur: 1 })
    expect(html('en', k)).toContain('Closed at $77,474.01. Gross +$5.79, fee -$49.19.')
    expect(html('en', sefer([closed], { bitenTur: 10 }))).toContain('Your ledger is full. Read it before the next campaign.')
  })
  it('«Last round, afterwards» from the scorecard’s `sonTur` + the round’s t1 (the Server’s campaign)', () => {
    const c = FIX.kapanan.izleniyor
    const closed = tur({ id: 'a', sira: 1, durum: 'KAPANDI', netP1x: c.tur.netP1x, sonuc: c.tur.sonuc, dolumlar: c.tur.dolumlar })
    expect(html('en', sefer([closed], { bitenTur: 1, araKarne: c.karne }))).toContain('Round 1: closed by hand at $77,474.01. TP $77,776.25 and SL $77,295.53 are on watch.')
  })
  it('the scorecard section EN + TR: the mirror, the ledger (the running round open), the waiting line', () => {
    const k = FIX.kapanan.sonraCozuldu
    const closed = tur({ id: 'a', sira: 1, durum: 'KAPANDI', netP1x: k.tur.netP1x, sonuc: k.tur.sonuc, dolumlar: k.tur.dolumlar })
    const c = sefer([closed, acikTur(FIX.gorunur.acik)], { bitenTur: 1, araKarne: k.karne })
    setLang('en')
    const e = renderToStaticMarkup(createElement(P12Scorecard, { lesson: lesson(), campaign: c, scorecard: k.karne }))
    for (const s of ['Loss mirror', '1 / 10', 'HELD · WINS', 'HELD · LOSSES', '5:00', '1 round', 'CLOSED BY HAND', 'HAND LOSS → SL LATER', '1 / 1', 'NET RESULT', '-$43.40', 'FEE · 0.1%', '-$49.19', 'Round ledger', 'AFTER', 'open', '9 rounds left. The ledger keeps your rounds across days.', 'The sentence comes after round 10']) expect(e, s).toContain(s)
    setLang('tr')
    const t = renderToStaticMarkup(createElement(P12Scorecard, { lesson: lesson(), campaign: c, scorecard: k.karne }))
    for (const s of ['Kayıp aynası', 'ELLE', 'açık', 'ÜCRET · %0,1']) expect(t, s).toContain(s)
    expect(ledgerHead(en)).toEqual(['#', '⇥', 'HELD', 'NET', 'AFTER'])
  })
})

// ── Y7 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe(`Y7 every iOS P12 word = the web catalog, EN + TR (iOS ${IOS_REF})`, () => {
  it('the sk.train.p12.* keys of SKKalipTpSlTur · SKP12Parcalari · SKP12Karnesi, byte for byte; the plurals from stringsdict', () => {
    const files = ['CryptoHighway/SK/Train/Kalip/SKKalipTpSlTur.swift', 'CryptoHighway/SK/Train/SKP12Parcalari.swift', 'CryptoHighway/SK/Train/SKP12Karnesi.swift'].map((p) => git(IOS, IOS_REF, p))
    if (files.some((x) => x == null)) return notMeasured('iOS P12 files not readable')
    const plural = new Set(['sk.train.p12.turSayisi', 'sk.train.p12.kalan', 'sk.train.p12.cumle.izleniyor'])
    const keys = [...new Set(files.join('\n').match(/"sk\.train\.p12\.[\w.]+"/g)!.map((k) => k.slice(1, -1)))].sort()
    expect(keys.length).toBeGreaterThanOrEqual(40)
    for (const lang of ['en', 'tr'] as const) {
      const strings = git(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/Localizable.strings`)!
      const ios = Object.fromEntries([...strings.matchAll(/^"([^"]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)].map((m) => [m[1], m[2]!.replace(/\\"/g, '"')]))
      const web = JSON.parse(read(`src/i18n/${lang}/train.json`)) as Record<string, string>
      for (const k of keys) {
        if (plural.has(k)) continue
        let n = 0
        const want = ios[k]!.replace(/%(\d)\$@/g, (_m, d: string) => `{{p${d}}}`).replace(/%@/g, () => `{{p${++n}}}`).replace(/%%/g, '%')
        expect({ lang, k, v: web[k.slice('sk.train.'.length)] }).toEqual({ lang, k, v: want })
      }
      const dict = git(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/Localizable.stringsdict`)!
      for (const key of ['sk.train.p12.turSayisi', 'sk.train.p12.kalan']) {
        const block = dict.slice(dict.indexOf(`<key>${key}</key>`))
        for (const form of ['one', 'other'] as const) {
          const m = new RegExp(`<key>${form}</key>\\s*<string>([^<]*)</string>`).exec(block)
          expect({ lang, key, form, v: web[`${key.slice('sk.train.'.length)}_${form}`] }).toEqual({ lang, key, form, v: m![1]!.replace(/%1\$@/g, '{{p1}}') })
        }
      }
    }
  })
})

// ── Y8 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Y8 doctrine', () => {
  const dir = 'src/screens/train/patterns/tp-sl-tur/'
  const src = ['P12.tsx', 'P12Parts.tsx'].map((f) => [f, read(dir + f)] as const)
  const code = (s: string) => s.replace(/\/\/[^\n]*/g, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
  it('no request but the preview and the two decisions; no literal colour; no upper-casing; no Turkish letters; no money math', () => {
    for (const [f, s] of src) {
      expect({ f, fetch: /\bfetch\(|apiGet|apiPost|XMLHttpRequest/.test(code(s)) }).toEqual({ f, fetch: false })
      expect({ f, hex: /#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(code(s)) }).toEqual({ f, hex: false })
      expect({ f, upper: /toUpperCase|toLocaleUpperCase/.test(s) }).toEqual({ f, upper: false })
      expect({ f, tr: /[çğıöşüÇĞİÖŞÜ]/.test(s) }).toEqual({ f, tr: false })
      expect({ f, math: /\*\s*100\b|\/\s*100\b/.test(code(s)) }).toEqual({ f, math: false })
      expect({ f, line: /<Line[ >]/.test(s) }).toEqual({ f, line: false })
    }
  })
  it('the rules P12 shares with P11 come from ONE home, tp-sl-tur/shared (X181; no copy)', () => {
    const p = read(dir + 'P12Parts.tsx')
    expect(p).toMatch(/import \{[^}]*openRowNo[^}]*waitingLine[^}]*\} from '\.\/shared'/)
    expect(p).not.toMatch(/function (openRowNo|waitingLine|StatusLine)\b|const (MAX_ROWS|MAX_SECONDS) =/)
    // X181: P12 takes nothing from P11Parts; P11Parts holds none of the shared definitions (it re-exports them).
    expect(p + read(dir + 'P12.tsx')).not.toMatch(/from '\.\/P11Parts'/)
    const p11 = read(dir + 'P11Parts.tsx')
    expect(p11).not.toMatch(/function (openRowNo|waitingLine|StatusLine)\b|const (MAX_ROWS|MAX_SECONDS|DASH|EMPTY|ROLE_CLASS|money|p11Words) =/)
    expect(read(dir + 'shared.tsx')).toMatch(/export function openRowNo[\s\S]*export function waitingLine[\s\S]*export function StatusLine/)
  })
  it('the ledger is ONE grid and HELD is never cut (a round held for hours, 375 px frame 1); the preview failure is P01’s FailureLine', () => {
    const p = read(dir + 'P12Parts.tsx')
    expect(p).toContain("const LEDGER_GRID = 'grid grid-cols-[16px_44px_minmax(54px,max-content)_minmax(0,1fr)_44px]")
    setLang('en')
    const k = FIX.kapanan.sonraCozuldu
    const h = renderToStaticMarkup(createElement(P12Scorecard, { lesson: lesson(), campaign: sefer([], { bitenTur: 1, araKarne: k.karne }), scorecard: { ...k.karne, turlar: [{ i: 1, res: 'HAND', sureS: 45_296, netP1x: 1, sonra: null }] } }))
    expect(h.match(/data-p12-ledger/g)?.length).toBe(1)
    expect(h).toMatch(/<span class="whitespace-nowrap text-right text-fg">12:34:56<\/span>/)
    expect(read(dir + 'P12.tsx')).toContain('<FailureLine failure={previewFailure.failure}>{w.failure(previewFailure.failure)}</FailureLine>')
  })
  it('one chart; the mirror and the ledger only in the scorecard section; the registry lines; P12 not in PLAYABLE_KIPS', () => {
    const v = read(dir + 'P12.tsx')
    expect(v.match(/<TrainChart /g)?.length).toBe(1)
    expect(v).not.toMatch(/P12Mirror|P12Scorecard|ledger\(/)
    expect(read(dir + 'index.tsx')).toMatch(/case 'p12':\n\s+return <P12 \{\.\.\.props\} \/>/)
    expect(read('src/screens/train/scorecard/byPattern.tsx')).toContain('  P12: P12Scorecard,')
    expect(read(dir + 'kip.ts')).toContain("export const PLAYABLE_KIPS: ReadonlyArray<TpSlKip['kind']> = ['p01', 'p05']")
  })
  it('the fixture’s fill lines = the Server’s `dolumVerisi` byte for byte (tur.service is not imported: it loads Redis)', () => {
    const f = read('karne/web/w-12/fikstur.ts')
    expect(f).not.toMatch(/req\('src\/features\/sk-train\/tur\.service'\)/)
    const s = serverFile('src/features/sk-train/tur.service.ts')
    if (!s) return notMeasured('no Server tur.service.ts')
    const body = /export const dolumVerisi = \(d: KalipDolumu\) => \(\{\n([\s\S]*?)\n\}\);/.exec(s)?.[1]
    expect(body).toBeTruthy()
    expect(f).toContain(body!.replace(/;$/, ''))
  })
})
