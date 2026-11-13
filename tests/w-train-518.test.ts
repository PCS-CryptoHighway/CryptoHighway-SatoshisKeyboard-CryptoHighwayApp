// Web Blok 518 · TRAIN on the web: the Lessons root, the lesson list, the player shell and P02 (iOS SK/Train twin).
//   T1 the parsers read the server's DTOs (Server train.schema.ts · sinyal.service.ts) and refuse a broken answer
//   T2 the failure classes are iOS SKTrainHatasi.sinifla's (codeless 404 = closed, never OFFLINE)
//   T3 the shared words: interval label, PnL sign, ⓘ id only when the catalog has it, round-end sound
//   T4 wiring: routes, the nav entry, the pattern registry (P02 written, the other twelve the honest fallback)
//   T5 the texts: the server's `train` group verbatim; the screen's own lines (trainScreen) are Server bytes too
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  PATTERNS,
  lessonsPath,
  parseCampaign,
  parseHome,
  parseLessonDetail,
  parseLessons,
  parseOpenSignals,
  parsePaths,
  trainFailure,
} from '../src/api/train'
import { endedSound, lastClosedRound } from '../src/store/sunucu/train'
import { fmtLeft, intervalLabel, lessonInfoId, pnlOf } from '../src/screens/train/parts'
import { setLang } from '../src/i18n'

const ROOT = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))

const card = (over: Record<string, unknown> = {}) => ({
  id: 'P02',
  baslik: 'Pick your risk',
  vaat: 'Last 30 trades.',
  kalip: 'sinyal-seferi',
  tur: 'KARAR',
  yol: 'temel',
  sure: { aralik: '15m', tur: 30 },
  kaynakIzleri: ['AA0000AA'],
  oyuncuDurumu: 'acik',
  kosul: null,
  ...over,
})
const path = (over: Record<string, unknown> = {}) => ({
  id: 'temel',
  ad: 'Foundations',
  sira: 1,
  dersler: [{ id: 'P02', oyuncuDurumu: 'acik' }],
  kapanis: 'P02',
  biten: 1,
  yayindaki: 4,
  kilitli: false,
  kosul: null,
  rozet: null,
  ...over,
})
const round = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  sira: 1,
  kalip: 'sinyal-seferi',
  durum: 'KAPANDI',
  sembol: 'BTCUSDT',
  aralik: '15m',
  acilisMumMs: 1,
  kapanisMumMs: 2,
  karar: { yon: 'LONG' },
  sonuc: { brutP1x: 120 },
  netP1x: 100,
  ucretP1x: 20,
  oyuncuKarari: true,
  kararAni: null,
  kapatan: 'SUNUCU',
  sinyalId: null,
  olusturuldu: '2026-10-27T10:00:00.000Z',
  kapandi: '2026-10-27T10:15:00.000Z',
  dolumlar: [{ zaman: '2026-10-27T10:00:01.000Z', fiyat: '81108.11', adet: '0.0123', yon: 'BUY', ucretP1x: 10, kaynak: 'binance' }],
  gorunurDurum: null,
  ...over,
})
const campaign = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  dersId: 'P02',
  durum: 'ACIK',
  baslangicP1x: 0,
  bakiyeP1x: 100,
  hedefTur: 30,
  bitenTur: 1,
  acildi: '2026-10-27T10:00:00.000Z',
  bitti: null,
  turlar: [round()],
  karne: null,
  siradakiTur: '2026-10-27T10:30:00.000Z',
  ...over,
})

describe('T1 parsers read the server DTOs', () => {
  it('GET /home: today, paths in order, counters, masterclass, pulse', () => {
    const h = parseHome({
      data: {
        bugununDersi: card(),
        yollar: [path({ id: 'ileri', sira: 2 }), path()],
        sayaclar: { bitenDers: 3, karneOrtalamasi: 72.4, dailyStreak: 0 },
        ustalik: { acik: false, kosul: 'Opens after…', yayindakiDers: 0 },
        nabiz: { bekleyenKarne: 0, acikSinyal: 1 },
      },
    })
    expect(h?.today?.length).toEqual({ interval: '15m', rounds: 30 })
    expect(h?.paths.map((p) => p.id)).toEqual(['temel', 'ileri'])
    expect(h?.counters).toEqual({ lessonsDone: 3, scorecardAvg: 72.4, dailyStreak: 0 })
  })
  it('null where the server says null; a wrong type breaks the answer (never guessed)', () => {
    const base = { bugununDersi: null, yollar: [], sayaclar: { bitenDers: 0, karneOrtalamasi: null, dailyStreak: 0 }, ustalik: { acik: true, kosul: null, yayindakiDers: 0 }, nabiz: { bekleyenKarne: 0, acikSinyal: 0 } }
    expect(parseHome({ data: base })?.today).toBeNull()
    expect(parseHome({ data: { ...base, sayaclar: { ...base.sayaclar, karneOrtalamasi: '72' } } })).toBeNull()
    // X81: a pattern this build doesn't know keeps the page (RN X66); a value that isn't text is still malformed.
    expect(parseHome({ data: { ...base, bugununDersi: card({ kalip: 'yeni-kalip' }) } })?.today?.pattern).toBe('yeni-kalip')
    expect(parseHome({ data: { ...base, bugununDersi: card({ kalip: 7 }) } })).toBeNull()
    expect(parseLessons({ data: [card({ sure: null })] })?.[0]?.length).toBeNull()
    expect(parsePaths({ data: { yollar: [path({ rozet: { id: 'b', kazanildi: true } })], ustalik: base.ustalik } })?.paths[0]?.badge).toEqual({ id: 'b', earned: true })
  })
  it('the lesson detail adds how-it-works and traced constants', () => {
    const d = parseLessonDetail({ ...card(), nasilCalisir: ['a', 'b'], sabitler: { MIN_N: { deger: 5, kaynakIzi: 'AA0000AA' } } })
    expect(d?.howItWorks).toEqual(['a', 'b'])
    expect(d?.constants.MIN_N).toEqual({ value: 5, trace: 'AA0000AA' })
  })
  it('the campaign: rounds by sequence, optional reward, fills kept as text', () => {
    const c = parseCampaign(campaign({ turlar: [round({ id: 'r2', sira: 2, durum: 'ACIK', netP1x: null, sonuc: null, kapandi: null }), round()], odul: { gold: 25, rozetId: null, sezon: 1 } }))
    expect(c?.rounds.map((r) => r.seq)).toEqual([1, 2])
    expect(c?.reward?.gold).toBe(25)
    expect(c?.rounds[0]?.fills[0]?.amount).toBe('0.0123')
    expect(lastClosedRound(c!)?.id).toBe('r1')
    expect(parseCampaign(campaign({ durum: 'DONE' }))?.state).toBe('DONE')
    expect(parseCampaign(campaign({ durum: 7 }))).toBeNull()
  })
  it('P02 open signals: previews or null, risk or null, cutoff options, measure', () => {
    const offer = {
      tur: round({ durum: 'BEKLIYOR', netP1x: null, sonuc: null, kapandi: null }),
      sinyal: { id: 'g', dersId: 'P02', sembol: 'BTCUSDT', aralik: '15m', mumMs: 1, yon: 'SHORT', pencereBitis: '2026-10-27T10:15:00.000Z', kural: { n: 20 }, olusturuldu: '2026-10-27T10:00:00.000Z' },
      kisiselBitis: '2026-10-27T10:15:00.000Z',
      kalanMs: 60_000,
      kesme: 'close',
      bakiyeP1x: 100_000,
      canli: null,
      onizleme: null,
      risk: null,
      kesmeSecenekleri: [],
      olcum: { n: 2, gereken: null },
      kisiselSure: null,
    }
    const [s] = parseOpenSignals({ data: [offer] }) ?? []
    expect(s?.previews).toBeNull()
    expect(s?.risk).toBeNull()
    expect(s?.measure).toEqual({ n: 2, needed: null })
    const live = parseOpenSignals({
      data: [{ ...offer, canli: { fiyat: 81000.5, zaman: 'x' }, risk: { min: 0.5, max: 3, adim: 0.5, cipler: [1, 2], son: 2 }, onizleme: [{ riskYuzde: 2, riskP1x: 2000, sl: 80000, tp: 83000, adet: 0.012, stopNetP1x: -2010, hedefNetP1x: 3980, stopUcretP1x: 10, kaldiracKati: 1.2 }] }],
    })?.[0]
    expect(live?.previews?.[0]?.stopNetP1x).toBe(-2010)
    expect(live?.risk?.last).toBe(2)
  })
  it('the list path filters on the server', () => {
    expect(lessonsPath(null)).toBe('/sk/train/dersler')
    expect(lessonsPath('temel')).toBe('/sk/train/dersler?yol=temel')
  })
})

describe('T2 failure classes (iOS SKTrainHatasi.sinifla)', () => {
  it('codeless 404 is the closed flag; coded 404 is not found; 409/400 codes are their own line', () => {
    expect(trainFailure({ ok: false, reason: 'closed', status: 404 })).toBe('closed')
    expect(trainFailure({ ok: false, reason: 'closed', status: 404, code: 'LESSON_NOT_FOUND' })).toBe('notFound')
    expect(trainFailure({ ok: false, reason: 'refused', status: 409, code: 'MARKET_OFFLINE' })).toBe('MARKET_OFFLINE')
    expect(trainFailure({ ok: false, reason: 'refused', status: 409, code: 'LESSON_LOCKED' })).toBe('LESSON_LOCKED')
    expect(trainFailure({ ok: false, reason: 'refused', status: 400, code: 'INVALID_DECISION' })).toBe('INVALID_DECISION')
    expect(trainFailure({ ok: false, reason: 'signed-out' })).toBe('account')
    expect(trainFailure({ ok: false, reason: 'refused', status: 409, code: 'ACCOUNT_REQUIRED' })).toBe('account')
    expect(trainFailure({ ok: false, reason: 'offline' })).toBe('offline')
    expect(trainFailure({ ok: false, reason: 'refused', status: 409, code: 'LESSON_NOT_READY' })).toBe('notReady')
    expect(trainFailure({ ok: false, reason: 'refused', status: 403, code: 'ACCOUNT_LINK_REQUIRED' })).toBe('account')
    expect(trainFailure({ ok: false, reason: 'malformed', status: 200 })).toBe('offline')
  })
})

describe('T3 shared words', () => {
  it('interval label EN/TR, unknown forms untouched', () => {
    expect(intervalLabel('15m', 'en')).toBe('15M')
    expect(intervalLabel('15m', 'tr')).toBe('15DK')
    expect(intervalLabel('1h', 'tr')).toBe('1SA')
    expect(intervalLabel('weird', 'tr')).toBe('weird')
  })
  it('PnL: signed, zero unsigned; countdown m:ss', () => {
    setLang('en')
    expect(pnlOf(75)).toBe('+$0.75')
    expect(pnlOf(-75)).toBe('-$0.75')
    expect(pnlOf(0)).toBe('$0.00')
    expect(fmtLeft(65_000)).toBe('1:05')
    expect(fmtLeft(-1)).toBe('0:00')
  })
  it('ⓘ only when the catalog has the lesson page', () => {
    expect(lessonInfoId('P02')).toBe('train.ders.p02')
    expect(lessonInfoId('Z99')).toBeUndefined()
  })
  it('round-end sound: the newest ended round, net sign; misses are a soft dismiss', () => {
    const before = parseCampaign(campaign({ turlar: [round({ durum: 'ACIK', netP1x: null, sonuc: null, kapandi: null })] }))!
    expect(endedSound(before, parseCampaign(campaign())!)).toBe('win')
    expect(endedSound(before, parseCampaign(campaign({ turlar: [round({ netP1x: -5 })] }))!)).toBe('loss')
    expect(endedSound(before, parseCampaign(campaign({ turlar: [round({ durum: 'KACIRILDI_GECERLI', netP1x: null })] }))!)).toBe('dismiss')
    expect(endedSound(null, parseCampaign(campaign())!)).toBeNull()
  })
})

describe('T4 wiring', () => {
  it('routes and the nav entry', () => {
    const r = read('src/router.tsx')
    for (const p of ["path: '/train'", "path: '/train/lessons'", "path: '/train/lessons/$id'"]) expect(r).toContain(p)
    expect(read('src/components/layout/AppBar.tsx')).toContain("{ to: '/train', labelKey: 'trainScreen:title' }")
  })
  it('the registry names every pattern; P02, tp-sl-tur (P01, Blok 579), cagri (P03, W-3), bolge (P04, W-4) zamana-yayma (P06, W-5) likidite (P07, W-6) tasfiye (P08, W-7) rejim (P09, W-8) and ikili (P10, W-10) kabul-ret (P17, W-17) and itki (P16, W-16; written, not playable while the Server keeps them `denetimli`) are written, the rest (sikisma, P15) is the fallback', () => {
    const reg = read('src/screens/train/patterns/index.tsx')
    for (const p of PATTERNS) expect(reg).toContain(p.includes('-') ? `'${p}':` : `${p}:`)
    expect(reg).toMatch(/'sinyal-seferi': SignalCampaign/)
    expect(reg).toMatch(/'tp-sl-tur': TpSlTur/)
    expect(reg).toMatch(/cagri: Breakout,/)
    expect(reg).toMatch(/bolge: Zones,/)
    expect(reg).toMatch(/'zamana-yayma': ZamanaYayma,/)
    expect(reg).toMatch(/likidite: Liquidity,/)
    expect(reg).toMatch(/tasfiye: Liquidation,/)
    expect(reg).toMatch(/rejim: Regime,/)
    expect(reg).toMatch(/ikili: Binary,/)
    expect(reg).toMatch(/akis: Flow,/)
    expect(reg).toMatch(/'kabul-ret': AcceptReject,/)
    expect(reg).toMatch(/itki: Impulse,/)
    expect(reg.match(/: null,/g)).toHaveLength(1) // landing 11-13: W-16 itki + W-17 kabul-ret both written; only sikisma (P15) is the fallback
    expect(reg).toMatch(/sikisma: null,/)
  })
  it('the patterns are the server list (when a Server checkout is next to the web one)', () => {
    const f = join(SERVER, 'src/features/sk-train/kalip.arayuz.ts')
    if (!existsSync(f)) return void process.stderr.write(`w-train-518 T4: NOT MEASURED - no Server checkout at ${SERVER}\n`)
    const m = /TRAIN_KALIPLARI\s*=\s*\[([^\]]*)\]/.exec(readFileSync(f, 'utf8'))
    expect(m, 'TRAIN_KALIPLARI').not.toBeNull()
    expect([...m![1]!.matchAll(/'([^']+)'/g)].map((x) => x[1])).toEqual([...PATTERNS])
  })
  // The "seen" contract's behaviour is measured in tests/w-train-518-seen.test.ts (fake timers, three mutations).
  it('the signal view reads through the visibility-bound loop', () => {
    expect(read('src/store/sunucu/train.ts')).toMatch(/return pollOpenSignals\(document, wait, apply\)/)
    expect(read('src/screens/train/patterns/SignalCampaign.tsx')).toMatch(/useOpenSignals\(/)
  })
  // 518-d1: a new session (or another lesson) must not see the last campaign: everything is reset and late answers dropped.
  it('the player forgets its campaign on a session or lesson change', () => {
    const s = read('src/store/sunucu/train.ts')
    expect(s).toMatch(/useEffect\(\(\) => subscribeSession\(reset\), \[reset\]\)/)
    for (const x of ['ref.current = null', 'pendingKey.current = null', 'resumed.current = false', 'setCampaign(null)', 'gen.current += 1']) expect(s).toContain(x)
    expect(s.match(/if \(g !== gen\.current\)/g)?.length).toBe(4)
    expect(s).toMatch(/subscribeSession\(\(\) => \{\n\s+setAnswer\(undefined\)/)
  })
})

describe('T5 the texts are the server groups, verbatim', () => {
  it('train is mirrored by info-tr-al and checked by the parity test; cip and m3 are not copied (KARAR 57 d, Blok 131 B1)', () => {
    const copies = /const UI_COPIES = \[([^\]]*)\]/.exec(read('scripts/info-tr-al.ts'))?.[1] ?? ''
    const groups = /const SERVER_GROUPS = \[([^\]]*)\]/.exec(read('tests/i18n-parite.test.ts'))?.[1] ?? ''
    expect(copies).toContain("'train'")
    expect(groups).toContain("'train'")
    for (const g of ['cip', 'm3']) expect(copies).not.toContain(`'${g}'`)
  })
  // Every trainScreen line except the four unit words and `kart.oynanmiyor` (the web's own sentence, TR read 264) is the
  // Server's own byte (cip · m3 · terminal groups).
  const FROM_SERVER: Record<string, [string, string]> = {
    title: ['cip', 'train'], signal: ['cip', 'signal'], openLong: ['m3', 'piyasa.bilet.longAc'], openShort: ['m3', 'piyasa.bilet.shortAc'],
    entry: ['m3', 'piyasa.grafik.giris'], buy: ['m3', 'piyasa.emir.al'], sell: ['m3', 'piyasa.emir.sat'], ledgerEmpty: ['m3', 'durum.bos'], replayEmpty: ['m3', 'piyasa.grafik.bos'], you: ['m3', 'piyasa.sen'], 'p07.makas': ['m3', 'piyasa.defter.makas'],
    sl: ['terminal', 'sl'], tp: ['terminal', 'tp'], size: ['terminal', 'k.size'], long: ['terminal', 'long'], short: ['terminal', 'short'],
  }
  it('trainScreen lines equal the Server bytes (when a Server checkout is next to the web one)', () => {
    for (const lang of ['en', 'tr']) {
      const screen = JSON.parse(read(`src/i18n/${lang}/trainScreen.json`)) as Record<string, string>
      // rateLimited: iOS errors.backend.rateLimited (no Server copy; byte-pinned to iOS in w-train-p05 Q4, Blok 580)
      // p07.tahminGir_one/_other: iOS stringsdict sk.train.p07.tahminGir (no Server copy; byte-pinned in w-train-p07 L3b, W-6)
      // p07.karne.puan_one/_other: iOS stringsdict sk.train.p07.karne.puan (no Server copy; byte-pinned in w-train-p07-karne K4, X170)
      // requestRefused · serverError: iOS errors.http.badRequest · errors.backend.internal (no Server copy; byte-pinned in w-train-p09 T3, W-8)
      expect(Object.keys(screen).sort()).toEqual([...Object.keys(FROM_SERVER), 'kart.oynanmiyor', 'p07.karne.puan_one', 'p07.karne.puan_other', 'p07.tahminGir_one', 'p07.tahminGir_other', 'rateLimited', 'requestRefused', 'serverError', 'unit.d', 'unit.h', 'unit.m', 'unit.s'].sort())
      for (const [k, [g, sk]] of Object.entries(FROM_SERVER)) {
        const f = join(SERVER, 'src/content/sk/i18n', lang, `${g}.json`)
        if (!existsSync(f)) {
          process.stderr.write(`w-train-518 T5: NOT MEASURED - ${f} missing\n`)
          continue
        }
        expect(screen[k], `${lang} ${k}`).toBe((JSON.parse(readFileSync(f, 'utf8')) as Record<string, string>)[sk])
      }
    }
  })
  it('the Train screens use no hand-written catalog of their own', () => {
    for (const f of ['src/screens/Train.tsx', 'src/screens/train/LessonList.tsx', 'src/screens/train/LessonPlayer.tsx', 'src/screens/train/patterns/SignalCampaign.tsx']) {
      const keys = [...read(f).matchAll(/\bt\('([a-zA-Z]+):/g)].map((m) => m[1])
      for (const ns of keys) expect(['train', 'trainScreen', 'account', 'appbar', 'common', 'arcade', 'ors'], `${f} ${ns}`).toContain(ns)
    }
  })
})
