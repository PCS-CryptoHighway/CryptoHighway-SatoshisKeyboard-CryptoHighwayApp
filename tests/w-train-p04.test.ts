// Web W-4: P04 `bolge` plays in the browser — iOS SKKalipBolge and SKBolgeSunum's twin (pilot P04-T013).
//   Z1 the pure presenter (zones/sunum.ts) against the iOS 545 probe's OWN hand-written tables (read from
//      tools/numbers/sk_train_p04_545_probe.swift by git show, the Swift literals turned into data): event · sound · pulse ·
//      band set + roles + fills (+ no candles) · window start · draft side · closeness / move away · focus · lock · touch
//      candle; the diff rule («once») case by case; the Server's side = the client's draft side on two log scales
//   Z2 the iOS 536-i probe: the state word / role table (VOID = the round's VOID role); the Server-shaped fixture zones pass
//      the generated reader, their states, and every event sentence EN + TR byte-equal to the iOS expected; the counter
//      examples draw no sentence
//   Z3 the Server: P04 is `bolge` and live; its constants; the drawing body `{cizim: {a, b, dokunus}}`; the four refusal
//      reasons are Server BolgeRetNedeni + TUR_DOLU and each has its EN + TR line
//   Z4 the drawn states, EN + TR: zones (wait · eval · held), the focus card, the empty list, NO LIVE PRICE, the refusal lines,
//      the K4 round table, the character line; the OFFLINE veil
//   Z5 doctrine: no request from the view, no literal colour, one chart, the drawing's price from the chart's scale only
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { parseCampaign, type Campaign, type LessonDetail, type Round } from '../src/api/train'
import { readVisible } from '../src/api/train/bolge'
import type { Player } from '../src/store/sunucu/train'
import { refusalOf } from '../src/store/sunucu/train'
import { sentenceText } from '../src/screens/train/scorecard/TeacherLine'
import { useTrainWords } from '../src/screens/train/parts'
import { DrawFailure, FocusCard, ZoneRoundTable, ZoneRows, Zones, remainingText, runningZoneRound, tableRows, tracesOf } from '../src/screens/train/patterns/Zones'
import { DRAFT_DASH, FILL_DRAFT, PULSE_N, PULSE_S, STATE_ROLE, STATE_WORD, TOAST_S, ZONE_EVENTS, bands, closeness, draftSideY, drawLocked, eventOf, focus, moveAway, newEvents, pulseAmber, pulseMode, soundOf, toPlay, toastEvent, touchCandle, windowStartMs, type Trace, type Zone } from '../src/screens/train/patterns/zones/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? '17ca8332' // iOS origin/sk at W-4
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
const notMeasured = (why: string) => void process.stderr.write(`w-train-p04: NOT MEASURED - ${why}\n`)

afterAll(() => setLang('en'))

// A Swift array literal of tuples in the probe → data (`(a, b)` → [a, b] · `.S` → "S" · nil → null · `.nan` → NaN · 1_000 → 1000).
function swiftTable(src: string, name: string): unknown[] {
  const i = src.indexOf(`let ${name}: `)
  if (i < 0) throw new Error(`probe: no table ${name}`)
  const s = src.indexOf('= [', i) + 2
  let depth = 0
  let e = s
  for (; e < src.length; e++) {
    if (src[e] === '[') depth++
    else if (src[e] === ']' && --depth === 0) break
  }
  const lit = src
    .slice(s, e + 1)
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\(/g, '[')
    .replace(/\)/g, ']')
    .replace(/(\d)_(?=\d)/g, '$1')
    .replace(/\.nan\b/g, '"NaN"')
    .replace(/(^|[^\w"])\.([A-Za-z]\w*)/g, '$1"$2"')
    .replace(/\bnil\b/g, 'null')
    .replace(/,\s*\]/g, ']')
  return JSON.parse(lit, (_k, v) => (v === 'NaN' ? NaN : v)) as unknown[]
}
const probe545 = () => git(IOS, IOS_REF, 'tools/numbers/sk_train_p04_545_probe.swift')
const fixture545 = (): { bolgeler: unknown[] } | null => {
  const s = git(IOS, IOS_REF, 'tools/numbers/sk_train_p04_545_fikstur.json')
  return s == null ? null : JSON.parse(s)
}
const zonesOfFixture = (raw: unknown[]): Zone[] => readVisible({ bolgeler: raw, turYeri: null, canli: null })!.bolgeler

// ── Z1 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe(`Z1 the pure presenter = the iOS 545 probe tables (iOS ${IOS_REF})`, () => {
  it('event · sound · pulse · durations', () => {
    const src = probe545()
    if (!src) return notMeasured(`no 545 probe at ${IOS} @ ${IOS_REF}`)
    const ev = swiftTable(src, 'olayTablosu') as Array<[string, string | null]>
    expect(ev.length).toBe(7)
    for (const [st, e] of ev) expect(eventOf(st), st).toBe(e)
    const snd = swiftTable(src, 'sesTablosu') as Array<[string, string, string]>
    expect(ZONE_EVENTS.length).toBe(snd.length)
    for (const [e, s, h] of snd) expect(soundOf(e as never), e).toEqual({ sound: s, haptic: h })
    expect(src).toMatch(/SKBolgeSunum\.vurusSuresi == 1\.2 && SKBolgeSunum\.vurusTekrari == 2 && SKBolgeSunum\.toastSuresi == 4\.5/)
    expect([PULSE_S, PULSE_N, TOAST_S]).toEqual([1.2, 2, 4.5])
    expect([pulseMode(true, false), pulseMode(true, true), pulseMode(false, false)]).toEqual(['twoPulses', 'oneChange', 'oneChange'])
    for (const [t, b] of swiftTable(src, 'amber') as Array<[number, number | null]>) {
      const r = pulseAmber(t)
      if (b == null) expect(r, String(t)).toBeNull()
      else expect(r!, String(t)).toBeCloseTo(b, 9)
    }
  })
  it('band set, roles, fills; window start; no candles → watched only; draft .22 / [4,3]', () => {
    const src = probe545()
    const f = fixture545()
    if (!src || !f) return notMeasured('no 545 probe / fixture')
    const z = zonesOfFixture(f.bolgeler)
    expect(z.map((x) => x.id)).toEqual(['w1', 'w2', 'e1', 'e2', 'h1', 'b1', 'v1', 'x1'])
    const bas = Number(/bak\(bas == ([\d_]+),/.exec(src)![1]!.replace(/_/g, ''))
    expect(windowStartMs(1_761_801_000_000, 300, 40)).toBe(bas)
    expect(windowStartMs(1, null, 40)).toBeNull()
    const want = swiftTable(src, 'beklenenBant') as Array<[string, string, number]>
    const got = bands(z, bas)
    expect(got.map((b) => b.id)).toEqual(want.map((w) => w[0]))
    for (const [b, w] of got.map((b, i) => [b, want[i]!] as const)) {
      expect([b.role, b.fill, b.dashed], b.id).toEqual([w[1], w[2], false])
      const k = z.find((x) => x.id === b.id)!
      expect([b.top, b.bottom]).toEqual([Math.max(k.y0, k.y1), Math.min(k.y0, k.y1)])
    }
    const noCandles = JSON.parse(/let mumsuz = [^\n]*\n\s*bak\(mumsuz == (\[[^\]]*\])/.exec(src)![1]!) as string[]
    expect(bands(z, null).map((b) => b.id)).toEqual(noCandles)
    expect([FILL_DRAFT, [...DRAFT_DASH]]).toEqual([0.22, [4, 3]])
  })
  it('draft side (Server bolgeYargisi) · closeness · move away · focus · lock · touch candle', () => {
    const src = probe545()
    const f = fixture545()
    if (!src || !f) return notMeasured('no 545 probe / fixture')
    for (const [b0, s0, c, e] of swiftTable(src, 'taraf') as Array<[number, number, number | null, string | null]>) expect(draftSideY(b0, s0, c), `${b0},${s0},${c}`).toBe(e)
    for (const [u, far, e] of swiftTable(src, 'olcek') as Array<[number | null, number | null, number | null]>) expect(closeness(u, far), `${u}/${far}`).toBe(e)
    for (const [b, aw, e] of swiftTable(src, 'uzak') as Array<[number | null, number | null, number | null]>) expect(moveAway(b, aw), `${b}/${aw}`).toBe(e)
    for (const [c, o, e] of swiftTable(src, 'kilit') as Array<[boolean, boolean, boolean]>) expect(drawLocked(c, o), `${c}/${o}`).toBe(e)
    for (const [t, a, b, e] of swiftTable(src, 'dm') as Array<[number, number | null, number | null, number | null]>) expect(touchCandle(t, a, b), `${t}`).toBe(e)
    const z = zonesOfFixture(f.bolgeler)
    const ids = (re: RegExp) => re.exec(src)![1]
    expect(focus(z)?.id).toBe(ids(/odak\(z\)\?\.id == "(\w+)"/))
    expect(focus(z.filter((x) => x.st !== 'eval'))?.id).toBe(ids(/odak\(degmesiz\)\?\.id == "(\w+)"/))
    expect(focus(z.filter((x) => x.st === 'wait' || x.st === 'void' || x.st === 'expired'))?.id).toBe(ids(/odak\(bekleyen\)\?\.id == "(\w+)"/))
    expect(focus([])).toBeNull()
    // D6b: on two log scales the client's draft side equals the Server's `side` for every fixture zone (at its lock price)
    for (const [h, lo, hi] of [[240, 59000, 67000], [480, 50000, 80000]] as const) {
      const y = (p: number) => h - ((Math.log(p) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * h
      for (const b of z) expect(draftSideY(y(b.y0), y(b.y1), y(b.lockP)), `${b.id} ${lo}`).toBe(b.side)
    }
  })
  it('the event diff, once (the probe D3 cases)', () => {
    const iz = (id: string, st: string, o: Partial<Trace> = {}): Trace => ({ id, roundId: 't1', st, touchT: null, resT: null, roundEnded: false, ...o })
    const o1 = [iz('A', 'wait'), iz('B', 'eval', { touchT: 1 })]
    expect(newEvents(null, o1)).toEqual([])
    expect(newEvents(o1, o1)).toEqual([])
    expect(newEvents([iz('A', 'wait')], [iz('A', 'wait'), iz('C', 'eval', { touchT: 7 })])).toEqual([])
    expect(newEvents(o1, [iz('A', 'eval', { touchT: 5 }), iz('B', 'eval', { touchT: 1 })])).toEqual([{ zoneId: 'A', event: 'degdi', sounds: true }])
    expect(newEvents([iz('B', 'eval', { touchT: 1 })], [iz('B', 'held', { touchT: 1, resT: 9, roundEnded: true })])).toEqual([{ zoneId: 'B', event: 'tuttu', sounds: false }])
    expect(newEvents([iz('B', 'eval', { touchT: 1, roundEnded: true })], [iz('B', 'held', { touchT: 1, resT: 9, roundEnded: true })])[0]?.sounds).toBe(true)
    expect(newEvents([iz('V', 'void')], [iz('V', 'void', { resT: 3 })])).toEqual([{ zoneId: 'V', event: 'void', sounds: true }])
    expect(newEvents([iz('A', 'eval', { touchT: 1 })], [iz('A', 'wait', { touchT: 1 })])).toEqual([])
    const two = newEvents([iz('A', 'wait'), iz('B', 'eval', { touchT: 1 })], [iz('A', 'eval', { touchT: 4 }), iz('B', 'broken', { touchT: 1, resT: 8 })])
    expect(two.map((e) => e.event)).toEqual(['degdi', 'kirildi'])
    expect(toPlay(two)).toBe('kirildi')
    const quietLast = [{ zoneId: 'A', event: 'degdi' as const, sounds: true }, { zoneId: 'B', event: 'tuttu' as const, sounds: false }]
    expect(toPlay(quietLast)).toBe('degdi')
    expect(toastEvent(quietLast)?.zoneId).toBe('B')
    expect([toPlay([]), toastEvent([])]).toEqual([null, null])
    // the probe holds the same cases (a renamed rule there must be renamed here)
    const src = probe545()
    if (src) for (const s of ['yeniOlaylar(eski: nil, yeni: o1).isEmpty', 'sesCalar: false', 'calinacak(ikili) == .kirildi', 'toastOlayi(sessizSon)?.bolgeId == "B"']) expect(src, s).toContain(s)
  })
})

// ── Z2 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe(`Z2 the iOS 536-i probe: state table, fixture zones, event sentences EN + TR`, () => {
  it('state word and role (Server BOLGE_DURUMLARI order; VOID muted like the round VOID)', () => {
    const src = git(IOS, IOS_REF, 'tools/numbers/sk_train_bolge_536i_probe.swift')
    if (!src) return notMeasured('no 536-i probe')
    const words = Object.fromEntries([...src.matchAll(/"(\w+)": \("sk\.train\.([\w.]+)", "[^"]*"\)/g)].map((m) => [m[1], m[2]]))
    const roles = Object.fromEntries([...src.slice(src.indexOf('let beklenenRol')).split('\n').slice(0, 3).join('\n').matchAll(/"(\w+)": "(\w+)"/g)].map((m) => [m[1], m[2]]))
    expect(Object.keys(STATE_WORD)).toEqual(['wait', 'eval', 'held', 'broken', 'flat', 'expired', 'void'])
    expect(STATE_WORD).toEqual(words)
    expect(STATE_ROLE).toEqual(roles)
    for (const l of ['en', 'tr']) {
      const cat = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      for (const k of Object.values(STATE_WORD)) expect(cat[k], `${l} ${k}`).toBeTruthy()
    }
  })
  it('the fixture zones read, keep their states, and draw the iOS sentence byte for byte; counter examples draw none', () => {
    const s = git(IOS, IOS_REF, 'tools/numbers/sk_train_bolge_536i_fikstur.json')
    if (!s) return notMeasured('no 536-i fixture')
    const f = JSON.parse(s) as { sablonlar: Record<'en' | 'tr', Record<string, string>>; ornekler: Array<{ ad: string; gorunur: unknown; beklenen: { st: string[]; en: Array<string | null>; tr: Array<string | null> } }>; karsiOrnekler: Array<{ ad: string; olay: unknown; sablonEkle?: Record<string, string>; sablonSil?: boolean }> }
    let n = 0
    for (const o of f.ornekler) {
      const g = readVisible(o.gorunur)
      expect(g, o.ad).not.toBeNull()
      expect(g!.bolgeler.map((z) => z.st), o.ad).toEqual(o.beklenen.st)
      for (const l of ['en', 'tr'] as const) {
        setLang(l)
        g!.bolgeler.forEach((z, i) => {
          expect(z.olay ? sentenceText(z.olay, f.sablonlar[l]) : null, `${o.ad} ${l} #${i + 1}`).toBe(o.beklenen[l][i])
          n++
        })
      }
    }
    expect(n).toBe(18)
    setLang('en')
    for (const k of f.karsiOrnekler) {
      const row = readVisible({ bolgeler: [{ ...(f.ornekler[0]!.gorunur as { bolgeler: Record<string, unknown>[] }).bolgeler[0], olay: k.olay }], turYeri: null, canli: null })!.bolgeler[0]!.olay!
      const tpl = { ...f.sablonlar.en, ...(k.sablonEkle ?? {}) }
      if (k.sablonSil) delete (tpl as Record<string, string>)[row.anahtar]
      expect(sentenceText(row, tpl), k.ad).toBeNull()
    }
  })
})

// ── Z3 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Z3 the Server', () => {
  it(`P04 is the live \`bolge\` lesson; its constants; the drawing body; the refusal reasons (Server ${SOURCE.server.commit.slice(0, 8)})`, () => {
    const l = git(SERVER, SOURCE.server.commit, 'src/content/sk/train/dersler/p04.json')
    const src = git(SERVER, SOURCE.server.commit, 'src/features/sk-train/kalip/bolge.ts')
    if (!l || !src) return notMeasured('no p04.json / bolge.ts')
    const d = JSON.parse(l) as { kalip: string; durum: string; sabitler: Record<string, { deger: number | string }> }
    expect([d.kalip, d.durum]).toEqual(['bolge', 'yayinda'])
    for (const k of ['SYM', 'IV', 'K', 'AWAY', 'FAR', 'TAPH', 'MINGAP']) expect(d.sabitler[k], k).toBeDefined()
    expect(src).toMatch(/export type BolgeRetNedeni = 'MAXZ' \| 'FIYATI_KAPSIYOR' \| 'FIYATA_YAKIN'/)
    expect(src).toMatch(/kararHatasi\('Round is full', \{ neden: 'TUR_DOLU' \}\)/)
    expect(src).toMatch(/cizim/)
    const view = read('src/screens/train/patterns/Zones.tsx')
    expect(view).toMatch(/player\.openRound\('bolge', \{ cizim: \{ a, b, dokunus: tap \} \}\)/)
    expect(view).toMatch(/const P04_REASONS = \['MAXZ', 'FIYATI_KAPSIYOR', 'FIYATA_YAKIN', 'TUR_DOLU'\] as const/)
    for (const lg of ['en', 'tr']) {
      const cat = JSON.parse(read(`src/i18n/${lg}/train.json`)) as Record<string, string>
      for (const r of ['MAXZ', 'FIYATI_KAPSIYOR', 'FIYATA_YAKIN', 'TUR_DOLU']) expect(cat[`p04.ret.${r}`], `${lg} ${r}`).toBeTruthy()
    }
    // the refusal's reason reaches the view only from a 400 INVALID_DECISION
    expect(refusalOf({ ok: false, reason: 'http', status: 400, code: 'INVALID_DECISION', details: { neden: 'MAXZ' } } as never)).toBe('MAXZ')
    expect(refusalOf({ ok: false, reason: 'http', status: 409, code: 'MARKET_OFFLINE', details: { neden: 'MAXZ' } } as never)).toBeNull()
  })
})

// ── Z4 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const NOW = Date.now()
const lesson = { id: 'P04', pattern: 'bolge', constants: { SYM: { value: 'BTCUSDT' }, IV: { value: '5m' }, K: { value: 6 }, AWAY: { value: 1 }, FAR: { value: 4 }, TAPH: { value: 0.25 }, MINGAP: { value: 0.25 } }, resultSentences: { tuttu: '{{zone}} held.' } } as unknown as LessonDetail
const player = (refusal: string | null = null) => ({ failure: null, refusal, busy: false, openRound: async () => null, decide: async () => null }) as unknown as Player
const sefer = (extra: Record<string, unknown>, turlar: unknown[] = []): Campaign =>
  parseCampaign({ id: 'c4', dersId: 'P04', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: null, bitenTur: 0, acildi: new Date(NOW - 600_000).toISOString(), turlar, karne: null, araKarne: null, siradakiTur: null, ...extra })!
const tur = (o: Record<string, unknown>) => ({ id: 't', sira: 1, kalip: 'bolge', durum: 'ACIK', sembol: 'BTCUSDT', aralik: '5m', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: 'x', kapandi: null, dolumlar: [], gorunurDurum: null, ...o })

describe('Z4 the drawn states', () => {
  it('zones EN + TR: wait (distance · bar · time left) · eval (touched · move away · scoring n/K) · held; the focus card', () => {
    const f = fixture545()
    if (!f) return notMeasured('no fixture')
    const raw = f.bolgeler as Array<Record<string, unknown>>
    const pick = (id: string) => ({ ...raw.find((z) => z.id === id)!, bitisMs: raw.find((z) => z.id === id)!.bitisMs == null ? null : NOW + 3_723_000 })
    const g = { bolgeler: [pick('w2'), pick('e1'), pick('h1')], turYeri: null, canli: { fiyat: 64600, zamanMs: NOW } }
    const c = sefer({}, [tur({ gorunurDurum: g })])
    expect(runningZoneRound(c)?.id).toBe('t')
    expect(tracesOf(c).map((x) => x.st)).toEqual(['wait', 'eval', 'held'])
    const en = (setLang('en'), renderToStaticMarkup(createElement(Zones, { lesson, campaign: c, player: player() })))
    for (const s of ['WATCHING YOUR ZONES', 'R2', 'RESISTANCE', 'WAITING', 'ZONE R2', '$65,500.00 – $65,600.00', 'EARLIER TURNS · 1', 'DISTANCE TO FIRST TOUCH', '$900.00 · 1.5x ATR', 'TIME LEFT · 1:02:0', 'R3', 'SCORING', 'TOUCHED', '$64,987.50', 'MOVE AWAY FROM THE EDGE', '0.25 / 1.00 ATR', 'HELD IF IT REACHES', '$64,880.00', 'BROKEN IF A CLOSE PASSES', 'SCORING · 2/6 CANDLES', 'S5', 'HELD', 'The sentence comes after 3 tested zones', 'Tested so far: 1.', 'Drag up or down on the chart to draw a zone.', 'A single tap draws a 0.25 ATR zone.', 'OPEN']) expect(en, s).toContain(s)
    const tr = (setLang('tr'), renderToStaticMarkup(createElement(Zones, { lesson, campaign: c, player: player() })))
    for (const s of ['BÖLGELERİN İZLENİYOR', 'DİRENÇ', 'BÖLGE R2', '$65.500,00 – $65.600,00', 'ÖNCEKİ DÖNÜŞ · 1', 'İLK DEĞMEYE UZAKLIK', '$900,00 · 1,5x ATR', 'KALAN SÜRE', 'PUANLANIYOR', 'DEĞDİ', 'KENARDAN UZAKLAŞMA', '0,25 / 1,00 ATR', 'TUTMA EŞİĞİ', 'KIRILMA KAPANIŞI', 'PUANLANIYOR · 2/6 MUM', 'TUTTU', 'Şimdiye dek sınanan: 1.']) expect(tr, s).toContain(s)
    // the focus card = the scored zone (e1 is the only eval here), big value + big bar
    expect(en).toMatch(/data-p04-focus/)
    setLang('en')
    const wait = renderToStaticMarkup(createElement(FocusCard, { zone: readVisible(g)!.bolgeler[0]!, far: 4, away: 1 }))
    expect(wait).toContain('1.50 ATR · $900.00')
  })
  it('the empty list; waiting without a distance and no fresh price → the one NO LIVE PRICE line; the OFFLINE veil', () => {
    setLang('en')
    const empty = renderToStaticMarkup(createElement(Zones, { lesson, campaign: sefer({}), player: player() }))
    for (const s of ['NO ZONES YET', 'Your locked zones and their distance to price show here.', 'WAITING']) expect(empty, s).toContain(s)
    const f = fixture545()!
    const w = { ...(f.bolgeler as Array<Record<string, unknown>>)[0]!, uzaklik: null }
    const g = readVisible({ bolgeler: [w], turYeri: null, canli: null })!
    const html = renderToStaticMarkup(createElement(ZoneRows, { zone: g.bolgeler[0]!, live: null, far: 4, away: 1, closesOf: 6, sentences: {} }))
    expect(html).not.toContain('DISTANCE TO FIRST TOUCH')
    expect(html).toMatch(/role="status"/)
    // a running round whose server price is not fresh → the drawing is locked: the veil and its line, no drawing surface
    const locked = renderToStaticMarkup(createElement(Zones, { lesson, campaign: sefer({}, [tur({ gorunurDurum: { bolgeler: [w], turYeri: null, canli: null } })]), player: player() }))
    expect(locked).toContain('OFFLINE. Drawing is locked until live data returns.')
    expect(locked).not.toContain('data-train-chart-draw')
  })
  it('the refusal lines EN + TR (MINGAP in FIYATA_YAKIN; ESZAMANLI muted; else the one failure line)', () => {
    const words = (l: 'en' | 'tr') => (setLang(l), null)
    const html = (l: 'en' | 'tr', reason: string | null, failure = 'INVALID_DECISION') =>
      (words(l), renderToStaticMarkup(createElement(function W() { return createElement(DrawFailure, { failure: failure as never, reason, minGap: 0.25, words: useWordsShim() }) })))
    expect(html('en', 'FIYATA_YAKIN')).toContain('Too close to the live price. Leave at least 0.25 ATR.')
    expect(html('en', 'FIYATA_YAKIN')).toContain('text-ember')
    expect(html('tr', 'FIYATA_YAKIN')).toContain('Canlı fiyata çok yakın. En az 0,25 ATR boşluk bırak.')
    expect(html('en', 'MAXZ')).toContain('The open-zone limit is reached.')
    expect(html('tr', 'TUR_DOLU')).toContain('Bu tur zaten dolu. Yeniden çiz.')
    expect(html('en', 'ESZAMANLI')).toContain('The campaign changed in the meantime.')
    expect(html('en', 'ESZAMANLI')).not.toContain('text-ember')
    expect(html('en', null, 'MARKET_OFFLINE')).toContain('OFFLINE')
  })
  it('the K4 round table: the server\'s sonuc.bolgeler, EN + TR; a broken row drops', () => {
    const round = { id: 'k', seq: 1, pattern: 'bolge', state: 'KAPANDI', symbol: 'BTCUSDT', interval: '5m', decision: {}, result: { bolgeler: [{ ad: 'S1', side: 'S', st: 'held', turns: 2, wAtr: 0.4, dAtr: 1.8 }, { ad: 'R2', side: 'R', st: 'broken', turns: 0, wAtr: 0.12, dAtr: null }, { ad: 'X', side: 'Q', st: 'held', turns: 1 }] }, netP1x: 0, feeP1x: 0, createdAt: 'x', closedAt: 'y', fills: [], visible: null } as Round
    expect(tableRows(round).map((r) => r.name)).toEqual(['S1', 'R2'])
    const en = (setLang('en'), renderToStaticMarkup(createElement(ZoneRoundTable, { round })))
    for (const s of ['ZONE', 'TALL', 'GAP', 'TURNS', 'RESULT', 'S1', '0.40', '1.8', 'HELD', 'R2', '0.12', '—', 'BROKEN', 'TALL · GAP IN ATR AT LOCK']) expect(en, s).toContain(s)
    const tr = (setLang('tr'), renderToStaticMarkup(createElement(ZoneRoundTable, { round })))
    for (const s of ['BÖLGE', 'BOY', 'ARA', 'DÖN.', 'SONUÇ', '0,40', 'TUTTU', 'KIRILDI', 'BOY · ARA KİLİTTE, ATR']) expect(tr, s).toContain(s)
    expect([remainingText(0.4), remainingText(3723), remainingText(-1)]).toEqual(['0:01', '1:02:03', '0:00'])
    // registered: the scorecard's round part draws it above gross → fee → net for a closed P04 round
    expect(read('src/screens/train/scorecard/Scorecard.tsx')).toMatch(/\{round\.pattern === 'bolge' && <ZoneRoundTable round=\{round\} \/>\}\n\s*<RoundResult/)
  })
})

// The words helper (the test renders DrawFailure inside a component that calls the hook).
const useWordsShim = () => useTrainWords()

// ── Z5 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Z5 doctrine', () => {
  it('no request, no literal colour, one chart; the price comes from the chart scale; the pure layer has no React', () => {
    for (const f of ['Zones.tsx', 'zones/sunum.ts']) {
      const s = read(`src/screens/train/patterns/${f}`)
      expect(s, f).not.toMatch(/apiGet|apiPost|fetch\(|\/sk\/train|\/market\/|createChart|#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    }
    const view = read('src/screens/train/patterns/Zones.tsx')
    expect(view.match(/<TrainChart /g)).toHaveLength(1)
    // the drawing's prices: only the chart's own `priceAt` (DragEvent.price), never computed from pixels here
    expect(view).toMatch(/startPrice: e\.price/)
    expect(view).not.toMatch(/\.y0\s*[-+*/]|\.y1\s*[-+*/]|tutmaEsigi\s*[-+*/]|\/\s*100\b/)
    expect(read('src/screens/train/patterns/zones/sunum.ts')).not.toMatch(/from 'react'|useState|className/)
  })
})
