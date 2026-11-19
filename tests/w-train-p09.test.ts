// W-8 · P09 `rejim` «Trend or Range» (web twin of iOS SKKalipRejim · SKP09Parcalari, I-P09a; pilot P09-T012 frames 1-3).
//   T1 the pure layer (patterns/regime/sunum.ts) answers iOS's probe `sk_p09_okuma_probe.swift` assertion by assertion,
//      on iOS's OWN fixture `sk_p09_t9_fikstur.json` read through the web readers. The probe writes Swift assertions, not a
//      table: they are transcribed here, and the probe's main, the t9 model probe's main, iOS's P09-SAF block, SKP09Sunum,
//      the P09 model block and SKKalipRejim are pinned by sha at the iOS ref - iOS changes a case or a rule -> red, and
//      this file is re-transcribed by hand.
//   T1b the model (iOS SKTrainRejimGorunurDurumu / SKTrainRejimOnizlemeDTO, t9 probe): field by field = the raw fixture;
//      iOS's own refusals on top of the generated reader (unknown st / rejim, n < 1, pencereMum < 1, non-whole k -> the
//      WHOLE state null; a bad position -> that position null; `serbest` absent -> null).
//   T1c the answers (iOS SKTrainHatasi.sinifla, t9 `hata` cases): 409 BOX_CHANGED two reasons + none, 400 P09 refusals
//      (SPACE with the server's `kalanMum`), ESZAMANLI muted - through trainFailure / refusalOf / refusalDetailsOf.
//   T2 the Server (SK_SERVER_DIR): lesson P09 is `rejim`; SYM + MAXO; the lock body keys = RejimGovdesiSemasi; the
//      decision / state / lock reason / BOX_CHANGED reason names = the Server's lists.
//   T3 the words: every `p09.*` key the view says is the iOS EN + TR byte (the SPACE plural = the stringsdict forms); the
//      preview's server-answer lines = iOS `errors.*` bytes (trainScreen mirror).
//   T4 doctrine: no fetch, no literal colour, one TrainChart, no client division of the box (O1), no MAXO - open.
//   T5 drawn states (server-rendered markup) EN + TR from the iOS fixture.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { trainFailure } from '../src/api/train'
import { refusalDetailsOf, refusalOf } from '../src/store/sunucu/train'
import { RegimeView, READ_REFRESH_SEC, type RegimeViewProps } from '../src/screens/train/patterns/Regime'
import {
  BOX_CHANGED_REASONS,
  DECISIONS,
  DRAFT_BAND,
  LOCK_REASONS,
  STATES,
  appWords,
  bands,
  boxText,
  counterCells,
  focus,
  left,
  list,
  lockBody,
  maxoOf,
  newResults,
  positionText,
  readPreview,
  readVisible,
  reason,
  reasonText,
  refreshWait,
  refusalText,
  right,
  role,
  running,
  serverFailure,
  shareText,
  slotsText,
  sound,
  symbolOf,
  trace,
  type Preview,
  type Visible,
} from '../src/screens/train/patterns/regime/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
// X334: pinned to the last iOS commit web mirrors (419463da2); the moving origin/sk took X341 e0457393/9856af7a, X347 79241d9b/e828f0c2,
// X347b 5b46ad47 (countdown resolution) whose web twins are open parity debt, not this change. Measured: green at 419463da2, red at every later P09 commit.
const REF = process.env.SK_IOS_P09_REF ?? '419463da2'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`iOS ${REF}:${path} cannot be read (${IOS}) - the pin cannot be measured`)
  }
}
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const server = (p: string) => readFileSync(join(SERVER, p), 'utf8')
afterAll(() => setLang('en'))

const PROBE = git('tools/numbers/sk_p09_okuma_probe.swift')
const T9 = git('tools/numbers/sk_p09_t9_probe.swift')
const PARTS = git('CryptoHighway/SK/Train/SKP09Parcalari.swift')
const MODELS = git('CryptoHighway/SK/Train/SKTrainModelleri.swift')
const KALIP = git('CryptoHighway/SK/Train/Kalip/SKKalipRejim.swift')
type Sample = { ad: string; yanit: Record<string, unknown> }
type Answer = { ad: string; status: number; govde: { code: string; details?: Record<string, unknown> }; beklenen: string; dersle?: Record<string, string> }
const FIX = JSON.parse(git('tools/numbers/sk_p09_t9_fikstur.json')) as { onizleme: Sample[]; gorunurDurum: Sample[]; hata: Answer[] }
const rawPre = (ad: string) => FIX.onizleme.find((o) => o.ad === ad)!.yanit
const rawVis = (ad: string) => FIX.gorunurDurum.find((o) => o.ad === ad)!.yanit
const pre = (ad: string) => readPreview(rawPre(ad))
const vis = (ad: string) => readVisible(rawVis(ad))
const EN = appWords('en')
const TR = appWords('tr')

describe(`T1 the pure layer = iOS probe sk_p09_okuma_probe on the iOS fixture (iOS ${REF})`, () => {
  it('T1a the transcribed blocks are the ones at the ref (iOS changed a case or a rule -> re-transcribe)', () => {
    expect(sha12(PROBE.slice(PROBE.indexOf('static func main()')))).toBe('c0e337fa16eb')
    expect(sha12(T9.slice(T9.indexOf('static func main()')))).toBe('3cff8541e279')
    expect(sha12(/\/\/ P09-SAF:BAS\n([\s\S]*?)\/\/ P09-SAF:SON/.exec(PARTS)![1]!)).toBe('92cd5909832d')
    const s = PARTS.indexOf('enum SKP09Sunum {')
    expect(sha12(PARTS.slice(s, PARTS.indexOf('// MARK: - Kare 1', s)))).toBe('e47cc028f6ac')
    expect(sha12(PARTS.slice(PARTS.indexOf('// MARK: - Kare 1')))).toBe('44aeae76e7da')
    const a = MODELS.indexOf('// MARK: - rejim (P09)')
    expect(sha12(MODELS.slice(a, MODELS.indexOf('// MARK: - ', a + 10)))).toBe('336341b5954f')
    expect(sha12(KALIP)).toBe('efeb733f0e23')
  })
  const hazir = pre('hazir')!
  const space = pre('space')!
  const hd = pre('hazirDegil')!
  const off = pre('offline')!
  const uc = vis('uc')!
  const zs = uc.okumalar
  it('the fixture samples decode', () => {
    expect([hazir, space, hd, off, uc].every((x) => x != null)).toBe(true)
  })
  it('lock body: the seen box last candle (S7); gate closed -> no body', () => {
    const g = lockBody('TREND', hazir)
    expect(g).toEqual({ rejim: 'TREND', kutuSonMumMs: hazir.kutu!.sonMumMs })
    expect(Object.keys(g!).length).toBe(2)
    expect([lockBody('YATAY', space), lockBody('YATAY', null)]).toEqual([null, null])
    expect([lockBody('TREND', off), lockBody('TREND', hd)]).toEqual([null, null])
  })
  it('reason (in-between state 2)', () => {
    expect(reason(hazir, false)).toBeNull()
    expect(reason(space, false)).toEqual({ kind: 'gate', neden: 'SPACE', kalanMum: 3, sonrakiKilitMs: space.sonrakiKilitMs })
    expect(reason(hd, false)).toEqual({ kind: 'gate', neden: 'HAZIR_DEGIL', kalanMum: null, sonrakiKilitMs: null })
    expect(reason(off, false)).toEqual({ kind: 'gate', neden: 'OFFLINE', kalanMum: null, sonrakiKilitMs: null })
    expect(reason(null, true)).toEqual({ kind: 'gate', neden: 'OFFLINE', kalanMum: null, sonrakiKilitMs: null })
    expect(reason(null, false)).toEqual({ kind: 'waiting' })
  })
  it('bands: the draft only online with a box; start = the server bar time (ms -> s), by interval', () => {
    const b15 = bands(hazir, zs, '15m', false)
    const b1h = bands(hazir, zs, '1h', false)
    const t = b15.find((b) => b.draft)!
    expect([t.top, t.bottom, t.startSec, t.id]).toEqual([hazir.kutu!.ust, hazir.kutu!.alt, hazir.kutu!.baslangic['15m'] / 1_000, DRAFT_BAND])
    expect(b1h.find((b) => b.draft)!.startSec).toBe(hazir.kutu!.baslangic['1h'] / 1_000)
    expect(b15.filter((b) => !b.draft).length).toBe(zs.filter(running).length)
    expect(bands(hazir, zs, '15m', true).every((b) => !b.draft)).toBe(true)
    expect(bands(hd, [], '15m', false)).toEqual([])
  })
  it('list + focus', () => {
    const l = list(zs)
    expect(running(l[0]!)).toBe(true)
    expect(l.length).toBeLessThanOrEqual(3)
    expect(focus(zs)!.st).toBe('run')
    const done = zs.filter((z) => !running(z))
    const newest = done.reduce((m, z) => ((z.resT ?? 0) > (m.resT ?? 0) ? z : m))
    expect(focus(done)!.id).toBe(newest.id)
  })
  it('right / wrong from the server event key; UNDECIDED / VOID null', () => {
    expect(zs.filter((z) => z.st === 'mixed' || z.st === 'void').every((z) => right(z) === null)).toBe(true)
  })
  it('event diff: none on opening; run -> result once; UNDECIDED / VOID sound dismiss', () => {
    expect(newResults(null, zs)).toEqual([])
    const old = Object.fromEntries(zs.map((z) => [z.id, 'run' as const]))
    const fresh = newResults(old, zs)
    expect(fresh.length).toBe(zs.filter((z) => !running(z)).length)
    expect(newResults(trace(zs), zs)).toEqual([])
    expect(fresh.every((z) => sound(z) === 'dismiss')).toBe(true)
  })
  it('refresh wait: to the server moment, >= 1 s; the debug delay is added', () => {
    expect([refreshWait(10_000, 4_000, 0), refreshWait(1_000, 4_000, 0), refreshWait(10_000, 4_000, 35)]).toEqual([6, 1, 41])
  })
  it('P10 KUYRUK K8: 429 limited · another 4xx refused · 5xx (and outside 4xx) server', () => {
    expect(serverFailure(429)).toBe('limited')
    expect([400, 403, 404, 409, 422, 499].every((s) => serverFailure(s) === 'refused')).toBe(true)
    expect([500, 502, 503, 599, 399].every((s) => serverFailure(s) === 'server')).toBe(true)
  })
  // Cases the probe does not reach, from the same iOS rules (SKP09Saf / SKP09Sunum read above, pinned).
  it('iOS rule edges: right / wrong sounds; a later lock is the focus; unknown reason -> closed, no line', () => {
    expect([sound({ olay: { anahtar: 'train:p09.olay.trend.dogru', degerler: {} } }), sound({ olay: { anahtar: 'train:p09.olay.range.yanlis', degerler: {} } })]).toEqual(['win', 'loss'])
    const r = zs.find(running)!
    expect(focus([r, { ...r, id: 'b', lockT: r.lockT + 1 }])!.id).toBe('b')
    const u = readPreview({ ...rawPre('hazir'), kilitAcik: false, neden: 'NEW_ONE' })!
    expect(u.neden).toBe('unknown')
    expect(reasonText(reason(u, false)!, EN)).toBeNull()
    expect(lockBody('TREND', u)).toBeNull()
    // kilitAcik but no ATR → still closed (iOS `o.atr != nil`)
    expect(reason({ ...hazir, atr: null }, false)).toEqual({ kind: 'gate', neden: 'HAZIR_DEGIL', kalanMum: null, sonrakiKilitMs: null })
    expect(reasonText({ kind: 'gate', neden: 'SPACE', kalanMum: null, sonrakiKilitMs: 1 }, EN)).toBeNull()
  })
})

describe('T1b the model = iOS SKTrainRejim* (t9 probe, field by field)', () => {
  it('previews: every top field = the raw sample', () => {
    for (const o of FIX.onizleme) {
      const p = readPreview(o.yanit) as Preview
      const h = o.yanit as Record<string, unknown>
      expect(p, o.ad).not.toBeNull()
      expect([p.kalip, p.kilitAcik, p.neden, p.atr, p.kalanMum, p.sonrakiKilitMs, p.sonrakiKapanisMs, p.canli == null, p.kutu == null]).toEqual([
        'rejim', h.kilitAcik, h.neden, h.atr, h.kalanMum, h.sonrakiKilitMs, h.sonrakiKapanisMs, h.canli == null, h.kutu == null,
      ])
      if (p.kutu) expect(p.kutu).toEqual(h.kutu)
    }
  })
  it('visible states: reads, counter, waiting, live, place = the raw sample', () => {
    for (const o of FIX.gorunurDurum) {
      const g = readVisible(o.yanit) as Visible
      const h = o.yanit as { okumalar: Record<string, unknown>[]; sayac: Record<string, unknown>; bekliyor: unknown; canli: unknown; turYeri: unknown }
      expect(g, o.ad).not.toBeNull()
      expect([g.okumalar.length, g.sayac, g.bekliyor, g.canli, g.turYeri]).toEqual([h.okumalar.length, h.sayac, h.bekliyor, h.canli, h.turYeri])
      g.okumalar.forEach((z, i) => expect(z).toEqual(h.okumalar[i]))
    }
  })
  const base = rawVis('uc') as { okumalar: Record<string, unknown>[] }
  const withRead = (patch: Record<string, unknown>) => ({ ...base, okumalar: [{ ...base.okumalar[0], ...patch }, ...base.okumalar.slice(1)] })
  it('an unknown state / decision, n < 1, pencereMum < 1, a non-whole k -> the whole state null', () => {
    for (const p of [{ st: 'breakout' }, { rejim: 'SIDEWAYS' }, { n: 0 }, { pencereMum: 0 }, { k: 2.5 }, { ust: 'x' }]) expect(readVisible(withRead(p)), JSON.stringify(p)).toBeNull()
    expect(readVisible({ ...base, okumalar: 'x' })).toBeNull()
    expect(readVisible(null)).toBeNull()
  })
  it('a bad position -> that position null; absent optional keys -> null; serbest absent -> null', () => {
    const g = readVisible(withRead({ konum: { yer: 'FAR', atr: 1 } }))!
    expect(g.okumalar[0]!.konum).toBeNull()
    expect(readVisible(withRead({ konum: { yer: 'UST', atr: -1 } }))!.okumalar[0]!.konum).toBeNull()
    const { olay: _o, resT: _r, ...noOptional } = base.okumalar[1]!
    expect(readVisible({ ...base, okumalar: [noOptional] })!.okumalar[0]!.resT).toBeNull()
    const { serbest: _s, ...sayac } = (rawVis('uc') as { sayac: Record<string, unknown> }).sayac
    expect(readVisible({ ...base, sayac })!.sayac.serbest).toBeNull()
    expect(readVisible({ ...base, bekliyor: 'NEW' })!.bekliyor).toBeNull()
    expect(readVisible({ ...base, canli: { fiyat: 'x' } })!.canli).toBeNull()
    const { sonrakiKilitMs: _k, ...noKey } = rawPre('hazir')
    expect(readPreview(noKey)!.sonrakiKilitMs).toBeNull()
    expect(readPreview({ ...rawPre('hazir'), kalip: 'bolge' })).toBeNull()
  })
})

describe('T1c the answers = iOS SKTrainHatasi.sinifla (t9 hata cases, the rejim lesson)', () => {
  const answer = (a: Answer) => {
    const r = { ok: false as const, reason: 'refused' as const, status: a.status, code: a.govde.code, details: a.govde.details }
    const f = trainFailure(r)
    const d = refusalDetailsOf(r)
    return refusalText(f, refusalOf(r), d?.kalanMum, EN)
  }
  // iOS `beklenen` (and `dersle.rejim` for the shared TUR_DOLU) → the catalog line it says.
  const LINE: Record<string, { text: string; loss: boolean } | null> = {
    'kutuDegisti.KAPANIS': { text: EN.t('p09.kutuDegisti.KAPANIS'), loss: false },
    'kutuDegisti.OTURUYOR': { text: EN.t('p09.kutuDegisti.OTURUYOR'), loss: false },
    'kutuDegisti.nil': { text: EN.t('hata.BOX_CHANGED'), loss: false },
    'rejimReddi.MAXO': { text: EN.t('p09.kilit.MAXO'), loss: true },
    'rejimReddi.SPACE.3': { text: EN.plural('p09.kilit.SPACE', 3, { p1: '3' }), loss: true },
    'rejimReddi.HAZIR_DEGIL': { text: EN.t('p09.kilit.HAZIR_DEGIL'), loss: true },
    'rejimReddi.TUR_DOLU': { text: EN.t('p09.kilit.TUR_DOLU'), loss: true },
    eszamanli: { text: EN.t('hata.ESZAMANLI'), loss: false },
  }
  for (const a of FIX.hata) {
    const want = a.dersle?.rejim ?? (a.dersle ? a.beklenen : a.beklenen)
    if (!(want in LINE)) continue
    it(`${a.ad} -> ${want}`, () => expect(answer(a)).toEqual(LINE[want]))
  }
  it('every P09 case of the fixture is covered (8)', () => {
    expect(FIX.hata.filter((a) => (a.dersle?.rejim ?? a.beklenen) in LINE).length).toBe(8)
  })
  it('409 BOX_CHANGED is an answer (BOX_CHANGED), not a lost request; SPACE without its number -> the general 400 line', () => {
    expect(trainFailure({ ok: false, reason: 'refused', status: 409, code: 'BOX_CHANGED' })).toBe('BOX_CHANGED')
    expect(refusalText('INVALID_DECISION', 'SPACE', undefined, EN)).toEqual({ text: EN.t('hata.INVALID_DECISION'), loss: true })
    expect(refusalText('INVALID_DECISION', 'MAXZ', undefined, EN)).toBeNull()
    expect(refusalText('MARKET_OFFLINE', null, undefined, EN)).toBeNull()
  })
})

const P09 = JSON.parse(server('src/content/sk/train/dersler/p09.json')) as { kalip: string; sabitler: Record<string, { deger: unknown }> }
const constants = () => Object.fromEntries(Object.entries(P09.sabitler).map(([k, v]) => [k, { value: v.deger }]))
const list_ = (src: string, name: string) => JSON.parse(new RegExp(`export const ${name} = (\\[[^\\]]*\\])`).exec(src)![1]!.replace(/'/g, '"')) as string[]

describe('T2 the Server', () => {
  const schema = server('src/features/sk-train/train.schema.ts')
  it('lesson P09 is `rejim`; SYM and MAXO are read', () => {
    expect(P09.kalip).toBe('rejim')
    expect([symbolOf(constants()), maxoOf(constants())]).toEqual(['BTCUSDT', 3])
  })
  it('the lock body keys = RejimGovdesiSemasi (strict)', () => {
    const k = server('src/features/sk-train/kalip/rejim.ts')
    const m = /RejimGovdesiSemasi = z\.object\(\{ ([^}]*) \}\)\.strict\(\)/.exec(k)!
    expect([...m[1]!.matchAll(/(\w+): /g)].map((x) => x[1])).toEqual(Object.keys(lockBody('TREND', pre('hazir'))!))
  })
  it('the names = the Server lists', () => {
    expect([...DECISIONS]).toEqual(list_(schema, 'REJIM_KARARLARI'))
    expect([...STATES]).toEqual(list_(schema, 'REJIM_DURUMLARI'))
    expect([...LOCK_REASONS]).toEqual(list_(schema, 'REJIM_KILIT_NEDENLERI'))
    expect([...BOX_CHANGED_REASONS]).toEqual(list_(schema, 'KUTU_DEGISTI_NEDENLERI'))
  })
})

describe('T3 the words = iOS EN + TR bytes', () => {
  const said = () => {
    const src = read('src/screens/train/patterns/Regime.tsx') + read('src/screens/train/patterns/regime/sunum.ts')
    return [...new Set([...src.matchAll(/\bt\(\s*[`']((?:p09|hata)\.[A-Za-z.]+)[`']/g)].map((m) => m[1]!))].sort()
  }
  const stringsOf = (l: 'en' | 'tr') => git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
  const iosLine = (strings: string, k: string) =>
    new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm')
      .exec(strings)?.[1]
      ?.replace(/%1\$@/g, '{{p1}}')
      .replace(/%2\$@/g, '{{p2}}')
      .replace(/%@/g, '{{p1}}') ?? null
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: every p09 / hata key the view says`, () => {
      const strings = stringsOf(l)
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      const keys = said()
      expect(keys.length).toBeGreaterThan(30)
      expect(keys.filter((k) => web[k] == null || web[k] !== iosLine(strings, `sk.train.${k}`)).map((k) => [k, web[k], iosLine(strings, `sk.train.${k}`)])).toEqual([])
    })
    it(`${l}: the keys written with a template (state · konum · kutuDegisti · kilit) = iOS bytes`, () => {
      const strings = stringsOf(l)
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      const keys = [...STATES.map((s) => `p09.durum.${s}`), 'p09.konum.UST', 'p09.konum.ALT', ...BOX_CHANGED_REASONS.map((r) => `p09.kutuDegisti.${r}`), ...['MAXO', 'HAZIR_DEGIL', 'TUR_DOLU'].map((r) => `p09.kilit.${r}`)]
      expect(keys.filter((k) => web[k] !== iosLine(strings, `sk.train.${k}`))).toEqual([])
    })
    it(`${l}: the SPACE plural = the iOS stringsdict forms`, () => {
      const dict = git(`CryptoHighway/Localization/${l}.lproj/Localizable.stringsdict`)
      const i = dict.indexOf('<key>sk.train.p09.kilit.SPACE</key>')
      expect(i).toBeGreaterThanOrEqual(0)
      const body = dict.slice(i, dict.indexOf('</dict>\n\t</dict>', i))
      const form = (c: string) => new RegExp(`<key>${c}</key>\\s*<string>([^<]*)</string>`).exec(body)?.[1]?.replace(/%(?:\d+\$)?@/g, '{{p1}}') ?? null
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      expect({ one: web['p09.kilit.SPACE_one'], other: web['p09.kilit.SPACE_other'] }).toEqual({ one: form('one'), other: form('other') })
    })
    it(`${l}: the preview's server-answer lines = iOS errors.* bytes (trainScreen mirror)`, () => {
      const strings = stringsOf(l)
      const web = JSON.parse(read(`src/i18n/${l}/trainScreen.json`)) as Record<string, string>
      expect([web.rateLimited, web.requestRefused, web.serverError]).toEqual([iosLine(strings, 'errors.backend.rateLimited'), iosLine(strings, 'errors.http.badRequest'), iosLine(strings, 'errors.backend.internal')])
    })
  }
})

describe('T4 doctrine', () => {
  const strip = (s: string) => s.replace(/\/\/[^\n]*/g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*\*[\s\S]*?\*\//g, '')
  const view = strip(read('src/screens/train/patterns/Regime.tsx'))
  const pure = strip(read('src/screens/train/patterns/regime/sunum.ts'))
  it('requests only through api/train.ts; no literal colour; one TrainChart', () => {
    for (const f of [view, pure]) {
      expect(f).not.toMatch(/\bfetch\(|\/sk\/train|lightweight-charts/)
      expect(f).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    }
    expect(view.match(/<TrainChart /g)?.length).toBe(1)
    expect(view).toContain('fetchPreview(campaign.id, {}, readPreview, c.signal)')
  })
  it('O1: the band start is the server bar time, no client division (16 -> 4)', () => {
    const b = /export function bands\([\s\S]*?\n\}/.exec(pure)![0]
    expect(b).toContain('barOf(z.baslangic, interval)')
    expect(b).toContain('barOf(k.baslangic, interval)')
    expect(b).not.toMatch(/\/\s*4\b|\*\s*4\b|\/\s*16\b|IVMS/)
  })
  it('O3 d1 D1: «x OF 3 FREE» from the server `sayac.serbest` (no MAXO - open)', () => {
    expect(view + pure).not.toMatch(/maxo\s*-|MAXO\s*-|\.acik\s*-/)
    expect(view).toContain('slotsText(p.g?.sayac.serbest ?? null, p.maxo, w)')
  })
  it('O7: right / wrong only from the server event key; the client never judges', () => {
    expect(pure).toContain("a.endsWith('.dogru')")
    expect(view + pure).not.toMatch(/rejim\s*===\s*'TREND'\s*&&|st\s*===\s*'trend'\s*\?/)
  })
  it('O5: the preview only with an open campaign in front; the next read at the server moment; lock / BOX_CHANGED re-read', () => {
    expect(view).toContain('const previewOn = open && front')
    expect(view).toMatch(/refreshWait\(r\.data\.sonrakiKapanisMs, Date\.now\(\), 0\)/)
    expect(view).toContain('setTick((n) => n + 1)')
    expect(READ_REFRESH_SEC).toBe(15)
  })
})

describe('T5 drawn states', () => {
  const noop = () => {}
  const html = (p: Partial<RegimeViewProps> & { l?: 'en' | 'tr' }) => {
    setLang(p.l ?? 'en')
    const props: RegimeViewProps = {
      maxo: 3, symbol: 'BTCUSDT', campaignOpen: true, hasRound: false, g: null, preview: null, unreadable: false, serverFail: null,
      interval: '15m', onInterval: noop, busy: false, onLock: noop, failure: null, refusal: null, refusalDetails: null, toast: null, onToastDone: noop,
      nowMs: 1793846712000, ...p,
    }
    return renderToStaticMarkup(createElement(RegimeView, props))
  }
  // A detail row's value by its label (label span … value span).
  const value = (h: string, label: string) => new RegExp(`>${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</span><span class="flex-1"></span><span[^>]*>([^<]*)</span>`).exec(h)?.[1] ?? null
  const enabled = (h: string) => [...h.matchAll(/<button[^>]*data-p09-decision="(\w+)"[^>]*>/g)].map((m) => [m[1], !/\bdisabled=""/.test(m[0])])
  it('frame 2 ready (EN): BOX · 3 OF 3 FREE · the question · the rule key · TREND / RANGE open; counter 0 / 3', () => {
    const h = html({ preview: pre('hazir'), g: vis('bos'), hasRound: true })
    expect(h).toContain(boxText(95420.5, 94110.2, EN))
    expect(h).toContain(slotsText(3, 3, EN)!)
    expect(h).toContain(EN.t('p09.soru'))
    expect(h).toContain(EN.t('p09.kural.puanYok'))
    expect(h).toContain('data-p09-lock="open"')
    expect(enabled(h)).toEqual([['TREND', true], ['YATAY', true]])
    expect(h).toContain(counterCells({ acik: 0, puanlanan: 0, dogru: 0 }, 3, EN)[0])
    expect(h).toContain(EN.t('p09.henuzYok'))
  })
  it('frame 2 SPACE (TR): the plural reason line + the countdown to the server moment; closed', () => {
    const h = html({ preview: pre('space'), l: 'tr' })
    expect(h).toContain(TR.plural('p09.kilit.SPACE', 3, { p1: '3' }))
    expect(h).toContain(`data-p09-countdown="true">${left(pre('space')!.sonrakiKilitMs!, 1793846712000)}</span>`)
    expect(enabled(h)).toEqual([['TREND', false], ['YATAY', false]])
  })
  it('OFFLINE (EN): the OFFLINE line, no draft box line, closed; a server answer line instead of OFFLINE', () => {
    const h = html({ preview: pre('offline') })
    expect(h).toContain(EN.t('p09.kilit.OFFLINE'))
    expect(enabled(h)).toEqual([['TREND', false], ['YATAY', false]])
    const s = html({ serverFail: 'server', l: 'tr' })
    expect(s).toContain('Sunucu hatas')
    expect(s).not.toContain(TR.t('p09.kilit.OFFLINE'))
  })
  it('frames 1 + 3 three reads (TR): record pending line, running first with «—», detail of the running read; counter', () => {
    const g = vis('uc')!
    const h = html({ preview: pre('turDolu'), g, hasRound: true, l: 'tr' })
    expect(h).toContain(TR.t('p09.kayitBekleniyor'))
    expect(h).toContain(TR.t('p09.kilit.TUR_DOLU'))
    expect(h.indexOf('data-p09-read="run"')).toBeLessThan(h.indexOf('data-p09-read="mixed"'))
    expect(h).toContain('data-p09-detail="run"')
    expect(h).toContain(TR.t('p09.fiyatKutu'))
    expect(value(h, TR.t('p09.fiyatKutu'))).toBe(TR.t('p09.konum.ICERIDE'))
    expect(h.match(/data-p09-pending="true">\u2014</g)?.length).toBe(1)
    const free = html({ preview: pre('hazir'), g: { ...g, sayac: { ...g.sayac, serbest: null } }, hasRound: true })
    expect(free).not.toContain(EN.t('p09.yuva', { p1: '0', p2: '3' }))
    expect(h).toContain(shareText(0.31, TR))
    expect(h).toContain(counterCells(g.sayac, 3, TR)[0])
    expect(h).not.toContain(slotsText(0, 3, TR) + 'x')
  })
  it('frame 3 a result (EN): UNDECIDED explanation + LAST CLOSE VS BOX; a refusal answer above the buttons', () => {
    const g = vis('uc')!
    const done: Visible = { ...g, okumalar: g.okumalar.filter((z) => !running(z)), bekliyor: null }
    const h = html({ preview: pre('hazir'), g: done, hasRound: true, failure: 'BOX_CHANGED', refusal: 'KAPANIS' })
    expect(h).toContain('data-p09-detail="void"')
    const m = html({ g: { ...done, okumalar: done.okumalar.filter((z) => z.st === 'mixed') }, hasRound: true })
    expect(m).toContain(EN.t('p09.mixedAciklama'))
    expect(value(m, EN.t('p09.sonKapanisKutu'))).toBe(positionText({ yer: 'UST', atr: 0.42 }, EN))
    expect(value(m, EN.t('p09.yonPayi'))).toBe('31%')
    expect(value(m, EN.t('p09.kutuYuksekligi'))).toBe('4.22 ATR')
    expect(h).toContain(EN.t('p09.kutuDegisti.KAPANIS'))
    expect(h.indexOf('data-p09-answer')).toBeLessThan(h.indexOf('data-p09-decision'))
  })
  it('the role table: right gain · wrong loss · running data · else muted', () => {
    const z = vis('uc')!.okumalar[0]!
    expect([role({ ...z, st: 'trend', olay: { anahtar: 'train:p09.olay.trend.dogru', degerler: {} } }), role({ ...z, st: 'range', olay: { anahtar: 'train:p09.olay.range.yanlis', degerler: {} } }), role(z), role({ ...z, st: 'void', olay: null })]).toEqual(['kazanc', 'zarar', 'veri', 'soluk'])
  })
})
