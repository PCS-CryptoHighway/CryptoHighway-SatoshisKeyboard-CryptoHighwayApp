// W-18 · P18 `akis` «Delta reading» (web twin of iOS SKKalipAkis · SKP18Parcalari · SKP18PiyasaTablosu · SKP18Karnesi, I-P18b;
// pilot P18-T095 frames 1-5).
//   T1 the pure gate (patterns/flow/sunum.ts) answers iOS's probe `sk_p18_akis_probe.swift` assertion by assertion (D2: rhythm ·
//      window start · the card-by-itself gate · idem scope · strip axis · backoff). The probe's `SKTrainIstem` assertions (URLError
//      / CancellationError / FirebaseAuth classes) have no web twin: the web's request has no such errors (`apiGet` gives an
//      answer or `offline`). The probe's main, the t9 probe's main, P18-SAF, SKP18Sunum, the strip, the P18 model block,
//      SKKalipAkis, SKP18PiyasaTablosu and SKP18Karnesi are pinned by sha at the iOS ref - iOS changes a case -> red, re-transcribe.
//   T1b the model (iOS SKTrainAkis* / SKTrainP18IzlemeSatiri, t9 probe) on iOS's OWN fixture `sk_p18_t9_fikstur.json`.
//   T1c the bodies (iOS SKTrainAkisIstek, t9 `istek` cases) through the generated Server reader (AkisKarari, strict union).
//   T2 the Server (SK_SERVER_DIR @ SK_SERVER_REF): lesson P18 is `akis` and `denetimli` (K3: written, not playable); the lists.
//   T3 the words: every `p18.*` (and borrowed) key the view says is the iOS EN + TR byte; the SAYAC plural = stringsdict.
//   T4 doctrine: no fetch, no literal colour, no client measure (dX · pX · reading · hit · ATR are the server's), the rhythm.
//   T5 drawn states EN + TR from the Server fixture (karne/web/w-18: the Server's own P18 functions on today's real trades).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { HATA_409, trainFailure } from '../src/api/train'
import { readDecision } from '../src/api/train/akis'
import { FlowView, lessonSetup, transient, type FlowViewProps } from '../src/screens/train/patterns/Flow'
import { MarketTable, P18ScorecardView } from '../src/screens/train/patterns/FlowParts'
import { playablePattern } from '../src/screens/train/parts'
import {
  CARD_STATES,
  CARD_TRY_CAP,
  READINGS,
  VOID_REASONS,
  appWords,
  badgeOf,
  bandText,
  bookText,
  callRatio,
  cardBackoff,
  cardBody,
  cardOpens,
  clock,
  formingText,
  hitText,
  idemScope,
  lazyText,
  marketCount,
  measureRows,
  pickBody,
  pickText,
  readPreview,
  readScorecard,
  readVisible,
  readWatch,
  readingName,
  rhythm,
  shareText,
  short,
  signedPercent,
  stripAxis,
  stripGeometry,
  voidNote,
  windowStart,
  windowText,
  type Visible,
} from '../src/screens/train/patterns/flow/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
// issue 502: iOS origin/sk again (the #214 P16 precedent): an iOS P18 landing turns this red until the web is re-transcribed
// (parity debt stays visible). Was pinned at 3870710f (X216 landed; 11-13: X200, X211/X210, X216 turned the moving ref red).
const REF = process.env.SK_IOS_P18_REF ?? 'origin/sk'
const SREF = process.env.SK_SERVER_REF ?? 'origin/sk'
const show = (dir: string, ref: string, path: string): string => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${dir} ${ref}:${path} cannot be read - the pin cannot be measured`)
  }
}
const git = (p: string) => show(IOS, REF, p)
const server = (p: string) => show(SERVER, SREF, p)
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
afterAll(() => setLang('en'))

const PROBE = git('tools/numbers/sk_p18_akis_probe.swift')
const T9 = git('tools/numbers/sk_p18_t9_probe.swift')
const PARTS = git('CryptoHighway/SK/Train/SKP18Parcalari.swift')
const MODELS = git('CryptoHighway/SK/Train/SKTrainModelleri.swift')
type Case = { ad: string; yanit: unknown }
const FIX = JSON.parse(git('tools/numbers/sk_p18_t9_fikstur.json')) as Record<'kart' | 'izleme' | 'gorunurDurum' | 'karne' | 'onizleme', Case[]>
const fx = (k: keyof typeof FIX, ad: string) => FIX[k].find((c) => c.ad === ad)!.yanit
const EN = appWords('en')
const TR = appWords('tr')
const W = 1762470000000

describe(`T1 the pure gate = iOS probe sk_p18_akis_probe (iOS ${REF})`, () => {
  it('T1a the transcribed blocks are the ones at the ref', () => {
    // iOS db99c796 (X195 + X200 landed): the probe's new D2 claims are transcribed in w-x195-x196-p18-serit R1 (strip, This window)
    // and w-x200-p18-sembol X1b (chips); the P18-SAF block gained seritNoktalari · buPencereGorunur · cipHali · cipDokunusu ·
    // grafikSembolu · acmaSembolu (web: flow/sunum stripPoints · thisWindowShown, Flow chipState / chartSym / sym).
    // iOS dd9a09f9 (X211 8d6f8541 + X210 f77598fa landed): the probe's X211 / X210 claims and the P18-SAF farkHanesi ·
    // farkPayi · secimKaydi · kayitliSecim · secimKaydiSilinir, SKP18Sunum's fark row and SKKalipAkis' choice record are
    // transcribed in w-x208-x211-x212 G2 (flow/sunum DELTA_DIGITS · deltaShare) and w-x210-p18-secim (savedChoice ·
    // choiceRecordCleared, flow/secim, Flow + P18Scorecard).
    // iOS 3870710f (X216 d2439be4): the probe's olusanMetni vectors, the P18-SAF olusanHanesi · olusanMetni and SKP18Sunum's
    // «This window» value are transcribed in w-x216-p18-hane (flow/sunum FORMING_DIGITS · formingText).
    // iOS origin/sk (issue 502): X224 (probe kisaAdet · alinanSatilan · pencereGecerli · fiyatBirimi · cipAlti, t9 `pencere`, the
    // model's SKTrainAkisOlusanPenceresi, SKP18Sunum olcuSatirlari, SKP18Uclusu) is in w-x224-p18-pencere; issues 433 · 435 · 437
    // (SKKalipAkis cagriKapandi, SKP18Sunum rozetSozu / defterSozu `cagriKapandi`) in w-502-saat-kapisi (Flow callClosed,
    // flow/sunum badgeOf / bookText); X347 / X347b the countdown (leftText · leftSpoken); 443 · 446 SKP18PiyasaTablosu (FlowParts
    // MarketTable: the badge wraps under, one natural-width grid); 445 the book (one grid, the unit never split); 454
    // SKP18Karnesi (P18ScorecardView headings in the heading role).
    expect(sha12(PROBE.slice(PROBE.indexOf('static func main()')))).toBe('ffd9f4bf8c65')
    expect(sha12(T9.slice(T9.indexOf('static func main()')))).toBe('6f4f69d0bc08')
    expect(sha12(/\/\/ P18-SAF:BAS[^\n]*\n([\s\S]*?)\/\/ P18-SAF:SON/.exec(PARTS)![1]!)).toBe('63de23efe148')
    const s = PARTS.indexOf('enum SKP18Sunum {')
    expect(sha12(PARTS.slice(s, PARTS.indexOf('// MARK: - Fark şeridi', s)))).toBe('718d73411852')
    expect(sha12(PARTS.slice(PARTS.indexOf('// MARK: - Fark şeridi')))).toBe('43aee019675a')
    const a = MODELS.indexOf('// MARK: - akis (P18)')
    expect(sha12(MODELS.slice(a, MODELS.indexOf('// MARK: - ', a + 10)))).toBe('afc28af27db7')
    expect(sha12(git('CryptoHighway/SK/Train/Kalip/SKKalipAkis.swift'))).toBe('5fb7c4bc30db')
    expect(sha12(git('CryptoHighway/SK/Train/SKP18PiyasaTablosu.swift'))).toBe('d32713a72a4a')
    expect(sha12(git('CryptoHighway/SK/Train/SKP18Karnesi.swift'))).toBe('f8ed5c74d3e5')
  })
  const win = 900_000
  const W0 = Math.floor(1_762_000_200_000 / win) * win
  const close = W0 + win
  it('rhythm (d1 K5): to the close (1…15 s), 2 s for the 30 s after it, then none; only PENCERE / KAYIT', () => {
    for (const d of ['PENCERE', 'KAYIT'] as const) {
      expect(rhythm(d, W0, win, close - 600_000)).toBe(15)
      expect(rhythm(d, W0, win, close - 4_000)).toBe(4)
      expect(rhythm(d, W0, win, close - 200)).toBe(1)
      expect(rhythm(d, W0, win, close)).toBe(2)
      expect(rhythm(d, W0, win, close + 30_000)).toBe(2)
      expect(rhythm(d, W0, win, close + 30_001)).toBeNull()
    }
    for (const d of ['CAGRI', 'KILITLI', 'SECILMEDI', 'VOID', 'unknown'] as const) expect(rhythm(d, W0, win, close + 1_000)).toBeNull()
    expect([rhythm(null, W0, win, close), rhythm('PENCERE', null, win, close), rhythm('PENCERE', W0, null, close), rhythm('PENCERE', W0, 0, close)]).toEqual([null, null, null, null])
  })
  it('window start: inside → W; the edge → the new window', () => {
    expect(windowStart(W0 + 123_456, win)).toBe(W0)
    expect(windowStart(close, win)).toBe(close)
  })
  it('the card by itself (d1 E2): every condition closes it on its own', () => {
    const ac = (open = true, dus = false, active = false, ws: number[] = [], p = W0, d: number[] = []) => cardOpens(open, dus, active, ws, p, new Set(d))
    expect(ac()).toBe(true)
    expect(ac(false)).toBe(false)
    expect(ac(true, true)).toBe(false)
    expect(ac(true, false, true)).toBe(false)
    expect(ac(true, false, false, [W0 - win, W0])).toBe(false)
    expect(ac(true, false, false, [W0 - win])).toBe(true)
    expect(ac(true, false, false, [], W0, [W0])).toBe(false)
    expect(ac(true, false, false, [], 0)).toBe(false)
  })
  it('N1 idem scope: card and pick apart; the scope moves with the action card', () => {
    expect(idemScope('kart', W0, W0)).not.toBe(idemScope('sec', W0, W0))
    expect(idemScope('kart', null, W0 - win)).toBe(idemScope('kart', null, W0 - win))
    expect(idemScope('kart', null, W0 - win)).not.toBe(idemScope('kart', null, W0))
    expect(idemScope('kart', null, null)).not.toBe(idemScope('kart', null, W0))
    expect(idemScope('sec', W0, W0)).toBe(idemScope('sec', W0, W0))
    expect(idemScope('sec', W0, W0)).not.toBe(idemScope('sec', W0 + win, W0 + win))
    expect(idemScope('sec', W0, W0 - win)).toBe(idemScope('sec', W0, W0))
    expect([idemScope(null, W0, W0), idemScope('ac', W0, W0)]).toEqual(['', 'ac'])
  })
  it('strip axis W … W + WIN_MS − 1 min; no WIN_MS → none', () => {
    expect(stripAxis(W0, win)).toEqual([W0, W0 + 840_000])
    expect(stripAxis(W0, null)).toBeNull()
    expect(stripAxis(W0, 60_000)).toBeNull()
  })
  it('566 backoff: 2 · 4 · 8 s on a transient answer; at the cap / a lasting answer / no try → none; cap 4', () => {
    expect([cardBackoff(true, 1), cardBackoff(true, 2), cardBackoff(true, 3)]).toEqual([2, 4, 8])
    expect(cardBackoff(true, CARD_TRY_CAP)).toBeNull()
    expect(CARD_TRY_CAP).toBe(4)
    expect(cardBackoff(false, 1)).toBeNull()
    expect(cardBackoff(true, 0)).toBeNull()
    expect([transient('offline'), transient(null), transient('WINDOW_CLOSED'), transient('INVALID_DECISION')]).toEqual([true, false, false, false])
  })
})

describe('T1b the model = iOS SKTrainAkis* (t9 probe, case by case)', () => {
  it('watch: symbol · ATR (null) · candles · strip hole → null · forming minute · verdict / break union; empty', () => {
    const d = readWatch(fx('izleme', 'dolu'))!
    expect(d).toHaveLength(2)
    expect([d[0]!.sembol, d[0]!.atr, d[1]!.atr, d[1]!.olusan, d[1]!.mumlar.length, d[1]!.hukumler.length]).toEqual(['BTCUSDT', 412.75, null, null, 0, 0])
    expect(d[0]!.mumlar[1]).toEqual({ dakikaMs: W + 60000, o: 98280.25, h: 98310, l: 98260.5, c: 98301.75 })
    expect([d[0]!.serit.length, d[0]!.serit[1]!.birikimli, d[0]!.serit[2]!.birikimli]).toEqual([3, 35.5, null])
    expect(d[0]!.olusan).toEqual({ dakikaMs: W + 180000, birikimli: -12.25 })
    expect(d[0]!.hukumler).toEqual([{ kind: 'hukum', W: W - 900000, sym: 'BTCUSDT', okuma: 'A', dX: -0.31, pX: 0.12 }, { kind: 'kesik', W: W - 1800000, sym: 'BTCUSDT' }])
    expect(readWatch(fx('izleme', 'bos'))).toEqual([])
    expect(readWatch(null)).toBeNull()
  })
  it('visible PENCERE · KAYIT · CAGRI · empty = the raw case', () => {
    const p = readVisible(fx('gorunurDurum', 'pencere'))!
    expect([p.etkinKart?.durum, p.etkinKart?.sonKararMs, p.etkinKart?.bant, p.etkinKart?.deneme, p.etkinKart?.seri.length, p.etkinKart?.seri[2]?.birikimli, p.etkinKart?.W, p.son, p.kartlar.length, p.turYeri]).toEqual(['PENCERE', null, null, null, 3, null, W, null, 0, null])
    expect(readVisible(fx('gorunurDurum', 'kayit'))!.etkinKart).toMatchObject({ durum: 'KAYIT', deneme: { n: 3, tavan: 10 } })
    const c = readVisible(fx('gorunurDurum', 'cagri'))!
    expect(c.etkinKart).toMatchObject({ durum: 'CAGRI', sonKararMs: W + 1020000, bant: { fiyatAlt: 98100.5, fiyatUst: 98400.25, farkAlt: -120.5, farkUst: 120.5 } })
    expect([c.son?.secim, c.son?.isabet, c.son?.ol.okuma, c.son?.ol.dX, c.son?.ol.alinan, c.son?.ol.satilan, c.son?.ol.atr]).toEqual(['A', false, 'H', 0.42, 812.5, 331.25, 412.75])
    expect(c.kartlar.map((k) => k.durum)).toEqual(['KILITLI', 'SECILMEDI', 'VOID'])
    expect([c.kartlar[0]!.isabet, c.kartlar[1]!.secim, c.kartlar[1]!.okuma, c.kartlar[2]!.voidNeden, c.kartlar[2]!.okuma, c.turYeri]).toEqual([true, null, 'D', 'nodata', null, { turNo: 2, yer: 4 }])
    const b = readVisible(fx('gorunurDurum', 'bos'))!
    expect([b.etkinKart, b.son, b.kartlar]).toEqual([null, null, []])
    expect([readVisible(null), readVisible([])]).toEqual([null, null])
  })
  it('tolerance: a new reading / card state → unknown (the DTO stays, no name made up); absent optional keys; a bad turYeri → null; a broken count → null', () => {
    const g = clone(fx('gorunurDurum', 'cagri')) as { kartlar: Record<string, unknown>[]; turYeri: unknown; etkinKart: Record<string, unknown> }
    g.kartlar[0]!.okuma = '·yeni·'
    g.kartlar[1]!.durum = '·yeni·'
    const d = readVisible(g)!
    expect([d.kartlar[0]!.okuma, readingName(d.kartlar[0]!.okuma, EN), d.kartlar[1]!.durum]).toEqual(['unknown', '—', 'unknown'])
    const h = clone(fx('gorunurDurum', 'kayit')) as Record<string, Record<string, unknown> | unknown>
    delete (h.etkinKart as Record<string, unknown>).sonKararMs
    delete (h.etkinKart as Record<string, unknown>).bant
    delete h.son
    h.turYeri = { turNo: 'x' }
    const e = readVisible(h)!
    expect([e.etkinKart?.sonKararMs, e.etkinKart?.bant, e.son, e.turYeri]).toEqual([null, null, null, null])
    const z = clone(fx('gorunurDurum', 'cagri')) as { etkinKart: Record<string, unknown> }
    z.etkinKart.W = 'x'
    expect(readVisible(z)).toBeNull()
  })
  it('scorecard ara · bitti: puan null; tur counts, lazy, picks, market, not picked, VOID; ders sefer + sentence; SURESI_DOLDU + its line', () => {
    const a = readScorecard(fx('karne', 'ara'))!
    expect([a.tur.sayilan, a.tur.isabet, a.tur.tembel, a.tur.kazandi, a.tur.cumle, a.tur.secim.A, a.tur.secim.D.n, a.tur.piyasa, a.tur.secilmedi, a.tur.void, a.tur.rozet, a.tur.sureSatiri]).toEqual([3, 2, { okuma: 'H', isabet: 2 }, null, null, { n: 2, isabet: 1 }, 0, { H: 2, A: 1, D: 0, B: 0 }, 1, { n: 2, nodata: 1, offline: 1 }, null, null])
    expect([a.ders.sefer, a.ders.sayilan, a.ders.cumle?.[0]?.anahtar]).toEqual([2, 9, 'train:p18.karne.baslik'])
    const b = readScorecard(fx('karne', 'bitti'))!
    expect([b.tur.rozet, b.tur.sureSatiri?.anahtar, b.tur.cumle, b.tur.tembel, b.tur.kazandi, b.ders.sefer, b.ders.cumle]).toEqual(['SURESI_DOLDU', 'train:p18.sure.kapandi', null, null, null, 0, null])
    const odd = clone(fx('karne', 'bitti')) as { tur: Record<string, unknown> }
    odd.tur.rozet = 'YENI'
    odd.tur.cumle = [{ bozuk: 1 }]
    odd.tur.puan = 7
    expect(readScorecard(odd)).toMatchObject({ tur: { rozet: null, cumle: null } })
    const bad = clone(fx('karne', 'ara')) as { tur: Record<string, unknown> }
    bad.tur.sayilan = 1.5
    expect(readScorecard(bad)).toBeNull()
  })
  it('preview: the verdicts (break included) · the server share · an empty one → null · an older Server without the share', () => {
    const d = readPreview(fx('onizleme', 'dolu'))!
    expect([d.kalip, d.piyasa?.length, d.piyasa?.[1], d.piyasa?.[2]]).toEqual(['akis', 3, { kind: 'kesik', W: W - 900000, sym: 'ETHUSDT' }, { kind: 'hukum', W: W - 900000, sym: 'SOLUSDT', okuma: 'D', dX: -1, pX: 2.4 }])
    expect([d.piyasaPayi?.D, d.piyasaPayi?.B, d.piyasaPayi?.H]).toEqual([0.5, 0.5, 0])
    const b = readPreview(fx('onizleme', 'bos'))!
    expect([b.piyasa, b.piyasaPayi]).toEqual([null, null])
    const old = clone(fx('onizleme', 'dolu')) as Record<string, unknown>
    delete old.piyasaPayi
    expect(readPreview(old)).toMatchObject({ piyasaPayi: null })
    expect(readPreview(old)?.piyasa).toHaveLength(3)
  })
  it('reading names: the four `p18.okuma.<code>` keys only', () => {
    expect(READINGS.map((o) => readingName(o, EN))).toEqual([EN.t('p18.okuma.H'), EN.t('p18.okuma.A'), EN.t('p18.okuma.D'), EN.t('p18.okuma.B')])
    expect([readingName('unknown', EN), readingName(null, EN)]).toEqual(['—', '—'])
  })
})

describe('T1c the bodies = iOS SKTrainAkisIstek (the generated Server reader, AkisKarari)', () => {
  it('four picks only islem + okuma; the card only islem + sym (no W); an unknown reading / malformed symbol not sent', () => {
    const picks = READINGS.map(pickBody)
    expect(picks.every((p) => p != null && Object.keys(p).sort().join() === 'islem,okuma' && readDecision(p) != null)).toBe(true)
    expect(cardBody('BTCUSDT')).toEqual({ islem: 'kart', sym: 'BTCUSDT' })
    expect(readDecision(cardBody('BTCUSDT'))).not.toBeNull()
    expect([pickBody('unknown'), cardBody('btcusdt'), cardBody('B'), cardBody('BTC-USDT'), cardBody('A'.repeat(21))]).toEqual([null, null, null, null, null])
    expect(cardBody('AB')).not.toBeNull()
  })
})

// W-18 · dosya sınırı dışı, orkestra izni 11-13: only 409 KART_ACIK and PENCERE_KULLANILDI (the general unknown 409 is X175's).
describe('T1d 409 KART_ACIK · PENCERE_KULLANILDI = iOS SKTrainHatasi.kartAcik / .pencereKullanildi (api/train.ts · parts.tsx)', () => {
  const SERVIS = git('CryptoHighway/SK/Train/SKTrainServisi.swift')
  it('the iOS lines are the ones at the ref (sinifla 409 cases · metinAnahtari)', () => {
    expect(sha12(SERVIS.split('\n').filter((l) => /pencereKullanildi|PENCERE_KULLANILDI|kartAcik|KART_ACIK/.test(l)).map((l) => `${l}\n`).join(''))).toBe('fe14ae34f2cc')
  })
  for (const code of ['KART_ACIK', 'PENCERE_KULLANILDI'] as const) {
    it(`${code}: its own failure and catalog line; not transient (no retry, 0 more tries); the key is released`, () => {
      const f = trainFailure({ ok: false, reason: 'refused', status: 409, code } as never)
      expect(f).toBe(code)
      expect(transient(f)).toBe(false)
      expect(cardBackoff(transient(f), 1)).toBeNull()
      // X175: the named 409s are one table (api/train.ts HATA_409); parts.tsx says each one's own catalogue line.
      expect(HATA_409).toContain(code)
      expect(read('src/screens/train/parts.tsx')).toMatch(/if \(isHata409\(f\) \|\| f === 'INVALID_DECISION'\) return t\(`hata\.\$\{f\}`\)/)
      expect(EN.t(`hata.${code}`)).not.toBe(`hata.${code}`)
      expect(trainFailure({ ok: false, reason: 'refused', status: 400, code } as never)).not.toBe(code)
    })
  }
  it('the idempotency key: only a lost request keeps it (store openRound)', () => {
    expect(read('src/store/sunucu/train.ts')).toMatch(/const f = trainFailure\(r\)\n[^\n]*\n\s*if \(f !== 'offline'\) pendingKey\.current = null/)
  })
})

describe(`T2 the Server (${SREF})`, () => {
  const lesson = JSON.parse(server('src/content/sk/train/dersler/p18.json')) as { kalip: string; durum: string; sabitler: Record<string, { deger: unknown }> }
  const schema = server('src/features/sk-train/train.schema.ts')
  const listOf = (name: string) => JSON.parse(new RegExp(`export const ${name} = (\\[[^\\]]*\\])`).exec(schema)?.[1]?.replace(/'/g, '"') ?? 'null') as string[] | null
  const constants = () => Object.fromEntries(Object.entries(lesson.sabitler).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }]))
  it('lesson P18 is `akis`; the constants the view reads', () => {
    expect(lesson.kalip).toBe('akis')
    expect(lessonSetup(constants())).toEqual({ symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'], winMs: 900_000, callS: 60, pFlat: 0.3, dFlat: 0.1 })
  })
  it('K3: `denetimli` → not in the playable set (the registry line: w-train-x81); the vector exists', () => {
    expect(JSON.parse(server('tests/sk/train/vektorler/p18.json')).kalip ?? 'akis').toBe('akis')
    expect(playablePattern('akis')).toBe(lesson.durum === 'yayinda')
  })
  it('the names = the Server lists', () => {
    expect(listOf('AKIS_OKUMALARI')).toEqual([...READINGS])
    expect(listOf('AKIS_KART_DURUMLARI')).toEqual([...CARD_STATES])
    expect(listOf('AKIS_VOID_NEDENLERI')).toEqual([...VOID_REASONS])
  })
})

describe('T3 the words = iOS EN + TR bytes', () => {
  const said = () => {
    const src = ['Flow.tsx', 'FlowParts.tsx', 'flow/sunum.ts'].map((f) => read(`src/screens/train/patterns/${f}`)).join('\n')
    return [...new Set([...src.matchAll(/\b(?:t|plural)\(\s*[`']((?:p\d\d|hata|durum)\.[A-Za-z.]+)[`']/g)].map((m) => m[1]!))].sort()
  }
  const iosLine = (strings: string, k: string) =>
    new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm')
      .exec(strings)?.[1]
      ?.replace(/%1\$@/g, '{{p1}}')
      .replace(/%2\$@/g, '{{p2}}')
      .replace(/%@/g, '{{p1}}')
      .replace(/%%/g, '%') ?? null
  for (const l of ['en', 'tr'] as const) {
    const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
    const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
    it(`${l}: every key the view says (the plural by its forms)`, () => {
      const keys = said().filter((k) => k !== 'p18.sayac') // p18.siradaki (X200) included: iOS db99c796 says it
      expect(keys.length).toBeGreaterThan(30)
      expect(keys.filter((k) => web[k] == null || web[k] !== iosLine(strings, `sk.train.${k}`)).map((k) => [k, web[k], iosLine(strings, `sk.train.${k}`)])).toEqual([])
    })
    it(`${l}: the keys written with a template (okuma · void) and the OFFLINE badge = iOS bytes`, () => {
      const keys = [...READINGS.map((o) => `p18.okuma.${o}`), 'p18.void.nodata', 'p18.void.offline']
      expect(keys.filter((k) => web[k] !== iosLine(strings, `sk.train.${k}`))).toEqual([])
      expect(web['p07.cevrimdisiKisa']).toBe(iosLine(strings, 'sk.rozet.cevrimdisi'))
    })
    it(`${l}: the SAYAC plural = the iOS stringsdict forms`, () => {
      const dict = git(`CryptoHighway/Localization/${l}.lproj/Localizable.stringsdict`)
      const i = dict.indexOf('<key>sk.train.p18.sayac</key>')
      expect(i).toBeGreaterThanOrEqual(0)
      const body = dict.slice(i, dict.indexOf('</dict>\n\t</dict>', i))
      const form = (c: string) => new RegExp(`<key>${c}</key>\\s*<string>([^<]*)</string>`).exec(body)?.[1]?.replace(/%(?:\d+\$)?@/g, '{{p1}}') ?? null
      expect({ one: web['p18.sayac_one'], other: web['p18.sayac_other'] }).toEqual({ one: form('one'), other: form('other') })
    })
  }
})

describe('T4 doctrine', () => {
  const strip = (s: string) => s.replace(/\/\/[^\n]*/g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*\*[\s\S]*?\*\//g, '')
  const view = strip(read('src/screens/train/patterns/Flow.tsx'))
  const parts = strip(read('src/screens/train/patterns/FlowParts.tsx'))
  const pure = strip(read('src/screens/train/patterns/flow/sunum.ts'))
  it('requests only through api/train.ts; no literal colour; one TrainChart', () => {
    for (const f of [view, parts, pure]) {
      expect(f).not.toMatch(/\bfetch\(|\/sk\/train|lightweight-charts/)
      expect(f).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    }
    expect(view.match(/<TrainChart /g)?.length).toBe(1)
  })
  it('KARAR 61 · 146: no client measure — dX, pX, the reading, the hit, ATR and the bands are only read', () => {
    // X224: the window volume is the server's own field (X223 `pencere.hacim`, KARAR 158) — read, never measured here
    expect((view + parts + pure).replace(/\b(?:pencere|p)\.hacim\b|`hacim`/g, '')).not.toMatch(/takerAlis|hacim|akisOkuma|wilder|\/ atr\b|\(alinan - satilan\)/)
    expect(view + parts + pure).not.toMatch(/isabet\s*=\s*[^=>]|okuma\s*===\s*.*secim/)
    // The market table only COUNTS the server's verdict rows.
    expect(/export function marketCount[\s\S]*?\n\}/.exec(pure)![0]).not.toMatch(/dX|pX/)
  })
  it('the rhythm: short while PENCERE / KAYIT, else 15 s; only open + in front; the card gate from the effect key', () => {
    expect(view).toMatch(/rhythm\(active\?\.durum \?\? null, active\?\.W \?\? null, setup\.winMs, Date\.now\(\)\) \?\? LONG_RHYTHM_S/)
    expect(view).toContain('if (!open || !front) return')
    expect(view).toContain('cardOpens(open, readFailed, active != null, cardsW, win, tried.current)')
  })
})

// ── T5 the frames ────────────────────────────────────────────────────────────────────────────────────────────────────
type Scene = { ad: string; gorunur: unknown; izleme: unknown; onizleme: unknown; karne: unknown }
const SRV = JSON.parse(read('karne/web/w-18/fikstur.json')) as { kaynak: { cekildiMs: number; W0: number }; constants: Record<string, { deger: unknown }>; scenes: Scene[] }
const SETUP = lessonSetup(Object.fromEntries(Object.entries(SRV.constants).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }])))
const scene = (ad: string) => SRV.scenes.find((s) => s.ad === ad)!
const NOW = SRV.kaynak.cekildiMs
const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/\s+/g, ' ')
function draw(lng: 'en' | 'tr', over: Partial<FlowViewProps>): string {
  setLang(lng)
  const p: FlowViewProps = {
    setup: SETUP, campaignOpen: true, g: null, watch: null, selected: null, onSelect: () => {}, readFailed: false, openFailure: null, busy: false, onPick: () => {},
    pickFailure: null, closedW: null, preview: null, nowMs: NOW, chart: false, ...over,
  }
  return renderToStaticMarkup(createElement(FlowView, p))
}
const fromScene = (ad: string): Partial<FlowViewProps> => {
  const s = scene(ad)
  return { g: s.gorunur ? readVisible(s.gorunur) : null, watch: readWatch(s.izleme), preview: readPreview(s.onizleme) }
}

describe('T5 drawn states (the Server fixture: its own functions on today\'s real trades)', () => {
  it('the scenes decode', () => {
    for (const s of SRV.scenes) {
      expect(readWatch(s.izleme), s.ad).not.toBeNull()
      expect(readPreview(s.onizleme), s.ad).not.toBeNull()
      if (s.gorunur) expect(readVisible(s.gorunur), s.ad).not.toBeNull()
      if (s.karne) expect(readScorecard(s.karne), s.ad).not.toBeNull()
    }
  })
  it('(4) the watch, no card (EN): DELTA WATCH · 0 WINDOWS · chips · the strip · This window = the forming minute · no call yet · the market table', () => {
    const f = fromScene('bos')
    const h = draw('en', f)
    const t = textOf(h)
    expect(t).toContain('DELTA WATCH')
    expect(t).toContain(EN.plural('p18.sayac', 0, { p1: '0' }))
    expect(h.match(/data-p18-chips/g)).toHaveLength(1)
    expect(h).toContain('data-p18-strip="on"')
    // X224 (iOS d2cb76cb): «This window» is the pilot card (W-18's fixture predates X223: no window → «—» rows)
    expect(h).toContain('data-p18-window-card="empty"')
    expect(t).toContain(`${EN.t('p18.buPencere')} ${EN.t('p18.olcu.fiyat')} —`)
    expect(h).toContain('data-p18-mode="noCall"')
    expect(h).toContain('data-p18-market="on"')
  })
  it('(1) loading and (2) OFFLINE (TR): the loading card; the OFFLINE badge + the lesson line', () => {
    expect(draw('tr', {})).toContain('data-p18-mode="loading"')
    const o = draw('tr', { ...fromScene('bos'), readFailed: true })
    expect(textOf(o)).toContain(TR.t('p18.cevrimdisi'))
    expect(textOf(o)).toContain('ÇEVRİMDIŞI')
  })
  it('(5) the window runs (EN): WINDOW RUNNING badge · «WINDOW hh:mm · BTC» · the countdown to the close · FILLING on the strip', () => {
    const f = fromScene('pencere')
    const h = draw('en', f)
    const k = f.g!.etkinKart!
    expect(h).toContain('data-p18-active="PENCERE"')
    expect(textOf(h)).toContain(EN.t('p18.pencereSuruyor'))
    expect(textOf(h)).toContain(windowText(k.W, k.sym, EN))
    expect(textOf(h)).toContain(EN.t('p18.doluyor'))
    expect(h).toContain('data-p18-countdown')
  })
  it('(6) the record awaited (TR): «deneme 3 / 10» from the server', () => {
    const h = draw('tr', fromScene('kayit'))
    expect(h).toContain('data-p18-active="KAYIT"')
    expect(textOf(h)).toContain(TR.t('p18.deneme', { p1: '3', p2: '10' }))
  })
  it('(7) the call (EN): READING CALL · the four keys in READS order · the band line · the instruction; (8) the last locked card; the book + its VOID footnote', () => {
    const f = fromScene('cagri')
    const h = draw('en', f)
    const t = textOf(h)
    expect(h).toContain('data-p18-active="CAGRI"')
    expect([...h.matchAll(/data-p18-read="(\w)"/g)].map((m) => m[1])).toEqual(['H', 'A', 'D', 'B'])
    expect(t).toContain(bandText(0.3, 0.1, EN)!)
    expect(t).toContain(EN.t('p18.secTalimat'))
    const son = f.g!.son!
    expect(h).toContain(`data-p18-last="${son.isabet ? 'hit' : 'miss'}"`)
    expect(t).toContain(measureRows(son.ol, 'en').alinanSatilan)
    expect(h).toContain('data-p18-book="5"')
    expect([...h.matchAll(/data-p18-book-row="(\w+)"/g)].map((m) => m[1])).toEqual(['CAGRI', 'KILITLI', 'SECILMEDI', 'VOID', 'KILITLI'])
    expect(h).toContain('data-p18-void-note="nodata"')
  })
  it('the call answers: WINDOW_CLOSED → one line in place of the keys; a refusal above the keys (loss)', () => {
    const f = fromScene('cagri')
    const c = draw('en', { ...f, closedW: f.g!.etkinKart!.W })
    expect(c).toContain('data-p18-closed')
    expect(c).not.toContain('data-p18-keys')
    const r = draw('en', { ...f, pickFailure: 'INVALID_DECISION' })
    expect(r.indexOf('data-p18-pick-answer')).toBeLessThan(r.indexOf('data-p18-keys'))
    expect(r).toMatch(/text-ember[^>]*data-p18-pick-answer/)
  })
  it('the card-open answer: one muted line under the mode card; a closed campaign: no chips, no mode card', () => {
    expect(draw('en', { ...fromScene('bos'), openFailure: 'offline' })).toContain('data-p18-open-answer="offline"')
    const h = draw('en', { ...fromScene('cagri'), campaignOpen: false })
    expect(h).not.toContain('data-p18-chips')
    expect(h).not.toContain('data-p18-active')
  })
  it('frame 4 market table (TR): READING · N · SHARE from the server share; the badge = full windows; unreadable → «—»', () => {
    setLang('tr')
    const p = readPreview(scene('bos').onizleme)!
    const c = marketCount(p.piyasa)!
    const h = renderToStaticMarkup(createElement(MarketTable, { preview: p, w: TR }))
    expect(textOf(h)).toContain(TR.plural('p18.sayac', c.tam, { p1: c.tam.toLocaleString('tr-TR') }))
    for (const o of READINGS) expect(textOf(h)).toContain(shareText(p.piyasaPayi![o], 'tr'))
    expect(c.tam + c.kesik).toBe(p.piyasa!.length)
    const e = renderToStaticMarkup(createElement(MarketTable, { preview: null, w: TR }))
    expect(e).toContain('data-p18-market="empty"')
  })
  it('frame 5 scorecard (EN, the Server\'s karne): HIT RATE hit / counted · LAZY PICK · the picks ↔ the market · NOT PICKED · VOID + footnote; iOS bitti: EXPIRED + its line', () => {
    setLang('en')
    const k = readScorecard(scene('cagri').karne)!
    const h = renderToStaticMarkup(createElement(P18ScorecardView, { scorecard: scene('cagri').karne as Record<string, unknown>, open: true, w: EN }))
    const t = textOf(h)
    expect(t).toContain(hitText(k.tur.isabet, k.tur.sayilan, 'en'))
    expect(t).toContain(lazyText(k.tur.tembel, EN))
    for (const o of READINGS) expect(t).toContain(pickText(k.tur.secim[o], EN))
    expect(t).toContain(EN.t('p18.karne.sayilan', { p1: String(k.tur.sayilan) }))
    expect(t).toContain(voidNote('nodata', EN))
    const b = renderToStaticMarkup(createElement(P18ScorecardView, { scorecard: fx('karne', 'bitti') as Record<string, unknown>, open: false, w: EN }))
    expect(b).toContain('data-p18-expired')
    expect(textOf(b)).toContain('EXPIRED')
    expect(renderToStaticMarkup(createElement(P18ScorecardView, { scorecard: {}, open: true, w: EN }))).toContain('data-p18-scorecard="empty"')
  })
  it('mutation gaps: badge dot · signed price · the count of iOS dolu · unknown VOID reason · lazy words · window-start break · scale', () => {
    expect(badgeOf('KAYIT', EN)?.dot).toBe(false)
    expect(measureRows({ dX: 0, pX: 0.57, alinan: 1, satilan: 1, atr: 1, okuma: 'B' }, 'en').fiyat).toBe('+0.57')
    expect(marketCount(readPreview(fx('onizleme', 'dolu'))!.piyasa)).toEqual({ okuma: { H: 0, A: 0, D: 1, B: 1 }, kesik: 1, tam: 2 })
    const g = clone(fx('gorunurDurum', 'cagri')) as { kartlar: Record<string, unknown>[] }
    g.kartlar[2]!.voidNeden = '·yeni·'
    expect(readVisible(g)!.kartlar[2]!.voidNeden).toBe('unknown')
    expect(lazyText({ okuma: 'H', isabet: 2 }, EN)).toBe(`${EN.t('p18.okuma.H')} · 2`)
    expect(lazyText(null, EN)).toBe('—')
    expect(stripGeometry([{ dakikaMs: 840_000, birikimli: 3 }, { dakikaMs: 900_000, birikimli: 0 }], null, null, 900_000).d.match(/[ML]/g)).toEqual(['M', 'M'])
    expect(stripGeometry([{ dakikaMs: 840_000, birikimli: 3 }, { dakikaMs: 900_000, birikimli: 4 }], null, null, null).d.match(/[ML]/g)).toEqual(['M', 'L'])
    expect(stripGeometry([{ dakikaMs: 0, birikimli: 0 }, { dakikaMs: 60_000, birikimli: 10 }], null, null, null, 100, 64, 0, 4).d).toBe('M0 32 L100 6.5')
  })
  it('mutation gaps: the drawn view — the watch line with a card only in its WINDOW (X195) · OFFLINE first · the counter counts locked cards · BREAK row only when one · EXPIRED only when sent', () => {
    // X195 (iOS SKP18Kapi.buPencereGorunur): the forming minute shows while the card is in its WINDOW, not once it is called.
    expect(textOf(draw('en', fromScene('pencere')))).toContain(EN.t('p18.buPencere'))
    expect(textOf(draw('en', fromScene('cagri')))).not.toContain(EN.t('p18.buPencere'))
    // X195: the Server sends the WINDOW card `seri: []` (measured only at the close) — the strip still draws, from the watch.
    expect(readVisible(scene('pencere').gorunur)!.etkinKart!.seri).toEqual([])
    expect(draw('en', fromScene('pencere'))).toContain('data-p18-strip="on"')
    const o = draw('en', { ...fromScene('cagri'), readFailed: true })
    expect(o).toContain('data-p18-mode="offline"')
    expect(o).not.toContain('data-p18-active')
    const locked = readVisible(scene('cagri').gorunur)!.kartlar.filter((k) => k.durum === 'KILITLI').length
    expect(locked).toBeLessThan(readVisible(scene('cagri').gorunur)!.kartlar.length)
    expect(textOf(draw('en', fromScene('cagri')))).toContain(EN.plural('p18.sayac', locked, { p1: String(locked) }))
    setLang('en')
    const withBreak = renderToStaticMarkup(createElement(MarketTable, { preview: readPreview(fx('onizleme', 'dolu')), w: EN }))
    expect(withBreak).toContain('data-p18-market-row="kesik"')
    const noBreak = readPreview(fx('onizleme', 'dolu'))!
    const clean = renderToStaticMarkup(createElement(MarketTable, { preview: { ...noBreak, piyasa: noBreak.piyasa!.filter((r) => r.kind === 'hukum') }, w: EN }))
    expect(clean).not.toContain('data-p18-market-row="kesik"')
    expect(renderToStaticMarkup(createElement(P18ScorecardView, { scorecard: scene('cagri').karne as Record<string, unknown>, open: true, w: EN }))).not.toContain('data-p18-expired')
  })
  it('the pure words: book roles, badge, VOID footnotes, measure rows, percent, share, ratio, strip geometry', () => {
    const bk = (o: Partial<Parameters<typeof bookText>[0]>) => bookText({ W, sym: 'BTCUSDT', durum: 'KILITLI', okuma: 'H', secim: 'H', isabet: true, voidNeden: null, ...o }, EN)
    expect(bk({})).toEqual({ text: `${EN.t('p18.okuma.H')} · HIT`, role: 'kazanc' })
    expect(bk({ isabet: false })).toEqual({ text: `${EN.t('p18.okuma.H')} · MISS`, role: 'zarar' })
    expect(bk({ isabet: null })).toEqual({ text: EN.t('p18.okuma.H'), role: 'metin' })
    expect(bk({ durum: 'VOID', voidNeden: 'nodata' }).text).toBe(EN.t('durum.void'))
    expect(bk({ durum: 'VOID', voidNeden: 'offline' }).text).toBe(EN.t('p12.void'))
    expect(bk({ durum: 'SECILMEDI' })).toEqual({ text: EN.t('p03.secilmedi'), role: 'soluk' })
    expect(bk({ durum: 'CAGRI' }).role).toBe('amber')
    expect(bk({ durum: 'unknown' }).text).toBe('—')
    expect([badgeOf('PENCERE', EN)?.dot, badgeOf('KAYIT', EN)?.text, badgeOf('CAGRI', EN)?.role, badgeOf('KILITLI', EN)]).toEqual([true, EN.t('p15.kayitBekleniyor'), 'amber', null])
    expect([voidNote('offline', TR), voidNote(null, TR), voidNote('unknown', TR)]).toEqual([TR.t('p18.void.offline'), TR.t('durum.void'), TR.t('durum.void')])
    expect(measureRows({ dX: 0.4213, pX: -1.234, alinan: 812.5, satilan: 331.25, atr: 412.75, okuma: 'H' }, 'tr')).toEqual({ fiyat: '-1,23', fark: '+%42', alinanSatilan: '812 / 331', atr: '$412,75' })
    expect([signedPercent(0, 'en'), signedPercent(-3.04, 'en'), signedPercent(0.04, 'en')]).toEqual(['0%', '-3%', '0%'])
    expect([shareText(0.3, 'en'), shareText(0.3, 'tr'), shareText(1.2, 'en'), shareText(null, 'en')]).toEqual(['30%', '%30', '—', '—'])
    expect([callRatio(30.2, 60), callRatio(-5, 60), callRatio(90, 60), callRatio(null, 60), callRatio(10, 0)]).toEqual([31 / 60, 0, 1, null, null])
    expect([formingText({ dakikaMs: 1, birikimli: 5.5 }, 'en'), formingText({ dakikaMs: 1, birikimli: null }, 'en'), formingText(null, 'en')]).toEqual(['+5.50', '—', '—'])
    expect([short('BTCUSDT'), short('JUP')]).toEqual(['BTC', 'JUP'])
    expect(clock(W, 'Europe/Istanbul')).toBe('02:00')
    const g = stripGeometry([{ dakikaMs: 0, birikimli: 0 }, { dakikaMs: 60_000, birikimli: 10 }, { dakikaMs: 120_000, birikimli: null }, { dakikaMs: 180_000, birikimli: -5 }, { dakikaMs: 300_000, birikimli: -6 }], { alt: -2, ust: 2 }, null, 900_000, 100, 64, 0, 4)
    expect(g.broken).toBe(true)
    expect(g.d.split(' ').filter((x) => /^[ML]/.test(x)).map((x) => x[0])).toEqual(['M', 'L', 'M', 'M'])
    expect(g.zeroY).toBe(32)
    expect(g.band!.h).toBeGreaterThan(0)
    expect(stripGeometry([{ dakikaMs: 900_000, birikimli: 3 }, { dakikaMs: 960_000, birikimli: 4 }, { dakikaMs: 1_800_000, birikimli: 0 }], null, null, 900_000).d.match(/[ML]/g)).toEqual(['M', 'L', 'M'])
  })
})

export type { Visible }
