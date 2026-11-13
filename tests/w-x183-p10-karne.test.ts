// X183 · P10 scorecard (frames 4–5, iOS SKP10Karnesi / SKP10KarneSunum, I-P10b) + X184 · the player strip's P10 pair / count /
// live badge (iOS SKTurDurumu TF 2015 T1 · P10 KUYRUK K2 · K14).
//   K1 iOS's OWN guard `sk_p10_karne_guard.py` is run, not retyped: its pilot oracle `kahin` (EN, written from the pilot
//      `renderK4` / `renderK5`, Swift-independent) and the hand-read TR table `TR_ELLE` are cut from the guard at the iOS ref and
//      executed with python3 -I on iOS's fixture `sk_p10_karne_fikstur.json` (the Server's own `ikiliEki.karne`). The web pure
//      layer (patterns/binary/karne.ts) must give the same cells, words and roles, EN and TR.
//   K2 the guard's literal cases (broken fields · K10 missing numbers · the expired line · K24 day + time · K18 plural · Z1 ·
//      the rounding edges) transcribed; the guard's `davranis` block, iOS's P10-SAF block, the strip rule (SKTurDurumu) and
//      the badge rule (SKDersOynatici `canliSembol`) are pinned by sha — iOS changes a rule → red, re-transcribe.
//   K3 the words: every key the scorecard says = the iOS EN + TR byte (the empty-round plural = the stringsdict forms).
//   K4 drawn: the P10 section EN + TR (ended · running · expired), the player gate (a running campaign shows it only with a
//      guess), the registry line.
//   K5 X184 the strip: label = the played pair, counter = the server's `olculen / boyu` (no round → 0 / ROUND), the live badge
//      follows the pair's first leg; other patterns keep their symbol · interval.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import type { Campaign, LessonDetail, Round } from '../src/api/train'
import { P10Scorecard, p10ScorecardShown } from '../src/screens/train/patterns/BinaryScorecard'
import { COLUMNS, expiredLine, frame4, frame5, hasGuess, ledgerShown, rText, decText, type Cell } from '../src/screens/train/patterns/binary/karne'
import { lockClock } from '../src/screens/train/patterns/BinaryParts'
import { appWords, type Words } from '../src/screens/train/patterns/regime/sunum'
import { SCORECARD_SECTIONS } from '../src/screens/train/scorecard/byPattern'
import { RoundStrip, binaryStrip, liveSymbol } from '../src/screens/train/LessonPlayer'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
// The iOS commit the web mirror was transcribed from (X183 brief: iOS origin/sk c8a314fe).
const REF = process.env.SK_IOS_P10_REF ?? 'c8a314fe'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`iOS ${REF}:${path} cannot be read (${IOS}) - the pin cannot be measured`)
  }
}
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
afterAll(() => setLang('en'))

const GUARD = git('tools/numbers/sk_p10_karne_guard.py')
const KARNE = git('CryptoHighway/SK/Train/SKP10Karnesi.swift')
const SAF = /\/\/ P10-SAF:BAS\n([\s\S]*?)\/\/ P10-SAF:SON/.exec(KARNE)![1]!
const FIX_TEXT = git('tools/numbers/sk_p10_karne_fikstur.json')
type State = { ad: string; karne: Record<string, unknown> }
const FIX = JSON.parse(FIX_TEXT) as { sunucu: string; durumlar: State[] }
const EN = appWords('en')
const TR = appWords('tr')
const WEB_EN = read('src/i18n/en/train.json')

// The guard's oracle block (the columns, the TR table, the helpers, the pilot oracle; up to `def yol`), run as-is on the fixture with the
// web EN catalog (the guard reads the Server's — the web catalog is its mirror).
const ORACLE = GUARD.slice(GUARD.indexOf('SUTUNLAR = ('), GUARD.indexOf('def yol('))
type Oracle = { en: Record<string, { kare4: Record<string, unknown>; kare5: Record<string, unknown>; tahminVar: boolean }>; tr: Record<string, Record<string, unknown>>; rS: string[]; dec: string[] }
const oracle: Oracle = JSON.parse(
  execFileSync(
    'python3',
    [
      '-I',
      '-c',
      [
        'from __future__ import annotations',
        'import json, sys, re',
        'from datetime import datetime, timezone',
        'from decimal import Decimal, ROUND_HALF_UP',
        'from pathlib import Path',
        ORACLE,
        'd = json.load(sys.stdin)',
        'f, en = d["f"], d["en"]',
        'XS = (0.004, -0.004, 0.005, -0.005, 0.125, -0.125, 1, -1, 0.995)',
        'print(json.dumps({"en": {v["ad"]: kahin(v["karne"], en) for v in f["durumlar"]}, "tr": TR_ELLE, "rS": [rS(x) for x in XS], "dec": [dec(x) for x in XS]}, ensure_ascii=False))',
      ].join('\n'),
    ],
    { input: JSON.stringify({ f: FIX, en: JSON.parse(WEB_EN) }), encoding: 'utf8' },
  ),
)

const cell = (c: Cell | null) => (c ? [c.text, c.role] : null)
// The probe's `simdi` = the state's latest lock (that day is «today»); the lock times in UTC.
const latestLock = (k: Record<string, unknown>) => Math.max(0, ...(((k.tur as Record<string, unknown>)?.tahminler as { kilitMs?: number }[] | undefined) ?? []).map((x) => x.kilitMs ?? 0))
const shape = (k: Record<string, unknown>, w: Words, nowMs = latestLock(k)) => {
  const a = frame4(k, w, nowMs, 'UTC')
  const b = frame5(k, w)
  return {
    kare4: {
      tablo: a.table.map((r) => [r.pair, r.cells.map(cell)]),
      tabloBos: a.tableEmpty,
      turRozeti: a.roundBadge,
      defter: a.ledger.map((r) => [r.time, r.pair, cell(r.value), cell(r.result), r.void]),
      defterBos: a.ledgerEmpty,
      voidNotu: a.voidNote,
      isabetOrani: cell(a.hitRate),
      ortFark: cell(a.avgGap),
      void: cell(a.void),
    },
    kare5: { bitti: b.done, puanlanan: cell(b.scored), isabet: cell(b.hits), tembel: cell(b.lazy), ortFark: cell(b.avgGap), kisaUzaklik: cell(b.shortGap), kazandi: cell(b.won), rozet: cell(b.badge), satir: b.line },
    tahminVar: hasGuess(k),
  }
}
const at = (o: unknown, path: string): unknown => path.match(/[^.[\]]+|\[\d+\]/g)!.reduce<unknown>((x, p) => (p.startsWith('[') ? (x as unknown[])[Number(p.slice(1, -1))] : (x as Record<string, unknown>)[p]), o)

describe('K1 the pure layer = iOS guard oracle (EN) + TR_ELLE (TR) on the Server fixture', () => {
  it('the fixture carries the guard\'s nine states', () => {
    expect(new Set(FIX.durumlar.map((d) => d.ad))).toEqual(new Set(['bos', 'ara', 'void', 'kazanan', 'berabere', 'ters', 'sure', 'sifir', 'uzun']))
  })
  for (const s of FIX.durumlar)
    it(`EN ${s.ad}: frame 4 + frame 5 + hasGuess = kahin`, () => {
      expect(shape(s.karne, EN)).toEqual(oracle.en[s.ad])
    })
  it('TR: every hand-read cell of TR_ELLE', () => {
    for (const [ad, fields] of Object.entries(oracle.tr)) {
      const s = FIX.durumlar.find((d) => d.ad === ad)!
      for (const [path, v] of Object.entries(fields)) expect([ad, path, at(shape(s.karne, TR), path)]).toEqual([ad, path, v])
    }
  })
})

describe('K2 the guard\'s literal cases', () => {
  it('pins: the guard\'s behaviour block, P10-SAF, the fixture, the strip and badge rules', () => {
    const davranis = GUARD.slice(GUARD.indexOf('def davranis('), GUARD.indexOf('def kablo('))
    const strip = git('CryptoHighway/SK/Train/SKTurDurumu.swift')
    const turEtiketi = /private var turEtiketi: String\? \{[\s\S]*?\n {4}\}/.exec(strip)![0]
    const sayac = /private var sayac: String \{[\s\S]*?\n {4}\}/.exec(strip)![0]
    const parts = git('CryptoHighway/SK/Train/SKP10Parcalari.swift')
    const serit = /static func seritCifti[\s\S]*?static func rozetCoini[^\n]*\n/.exec(parts)![0]
    const canli = /static func canliSembol[\s\S]*?\n {4}\}/.exec(git('CryptoHighway/SK/Train/SKDersOynatici.swift'))![0]
    expect({ davranis: sha12(davranis), saf: sha12(SAF), fix: sha12(FIX_TEXT), turEtiketi: sha12(turEtiketi), sayac: sha12(sayac), serit: sha12(serit), canli: sha12(canli) }).toEqual({ davranis: '5f91740b47e7', saf: '3b9622991efa', fix: 'cb33b5d69662', turEtiketi: '103d33d76a97', sayac: '5189a7ac59eb', serit: 'f7d6344eb32a', canli: 'c739f9447f2e' })
  })
  const W: Words = { lang: 'en', t: (_k, v) => (v ? Object.values(v).join(' · ') : _k), plural: (k, n, v) => `${k}|${v?.p1}|${n}` }
  const wd: Words = { ...EN, plural: (k, n, v) => `sk.train.${k}|${v?.p1}|${n}` }
  it('broken fields: a broken table row drops, a non-number r «—»; a text guess «—»; a text count → badge «—»', () => {
    const bozuk = {
      tur: { olculen: '5', boyu: 5, isabet: 2, rozet: '??', tahminler: [{ n: 1, kilitMs: 0, a: 'BTC', b: 'ETH', st: 'olculdu', tahmin: 'x', isabet: 'evet' }, { n: 2, a: 'BTC' }] },
      ders: { tablo: [{ a: 'BTC', b: 'ETH', r15: '0.9' }, { a: 1 }], isabetOrani: '1', void: null },
    }
    const a = frame4(bozuk, EN, 0, 'UTC')
    expect(a.table.map((r) => [r.pair, r.cells.map(cell)])).toEqual([['BTC · ETH', COLUMNS.map(() => ['—', 'soluk'])]])
    expect(a.ledger.map((r) => [r.time, r.pair, cell(r.value), cell(r.result), r.void])).toEqual([['00:00', 'BTC · ETH', ['— → —', 'metin'], ['—', 'soluk'], false]])
    expect([a.roundBadge, cell(a.hitRate), cell(a.void)]).toEqual(['—', ['—', 'soluk'], ['—', 'soluk']])
    const b = frame5(bozuk, wd)
    expect([b.done, b.badge]).toEqual([false, null])
    expect(b.line).toBe('sk.train.p10.karne.bos|5|5') // the plural path: key · number text · n
  })
  it('K10: missing numbers in a done round «—» muted; a text hit count → the percent alone', () => {
    const eksik = { tur: { olculen: 5, boyu: 5, isabet: 2, tembel: 1, kazandi: true }, ders: { isabetOrani: 0.5, tahminSayisi: 4, isabet: '2', void: 0 } }
    expect([cell(frame5(eksik, EN).avgGap), cell(frame5(eksik, EN).shortGap)]).toEqual([['—', 'soluk'], ['—', 'soluk']])
    expect(cell(frame4(eksik, EN, 0).hitRate)).toEqual(['50%', 'metin'])
    const paydasiz = { ders: { isabetOrani: 0.25, isabet: 1 } }
    expect([cell(frame4(paydasiz, EN, 0).hitRate), cell(frame4(paydasiz, EN, 0).avgGap)]).toEqual([['25%', 'metin'], ['—', 'soluk']])
  })
  it('the expired line: full · no catalog · another key · no number; hasGuess(null)', () => {
    const sat = { anahtar: 'train:p10.sure.kapandi', degerler: { p1: { tur: 'sayi', deger: 2, ondalik: 0 }, p2: { tur: 'sayi', deger: 14, ondalik: 0 } } }
    // a catalog that has the template (iOS `katalog` «Closed %@ · %@») · one that lacks it (the key comes back)
    const catalog: Words = { ...W, t: (k, v) => (k === 'p10.sure.kapandi' ? (v ? `Closed ${v.p1} · ${v.p2}` : 'Closed %@ · %@') : k) }
    const noCatalog: Words = { ...W, t: (k) => k }
    expect(expiredLine(sat, catalog)).toBe('Closed 2 · 14')
    expect(expiredLine(sat, noCatalog)).toBeNull()
    expect(expiredLine({ ...sat, anahtar: 'train:p09.sure.kapandi' }, catalog)).toBeNull()
    expect(expiredLine({ anahtar: 'train:p10.sure.kapandi', degerler: {} }, catalog)).toBeNull()
    expect(hasGuess(null)).toBe(false)
  })
  it('K24 the lock time: today the time · another day day + time (EN · TR) · the device zone', () => {
    const lock = 1793898420000
    expect(lockClock(lock, 'en', lock + 3_600_000, 'UTC')).toBe('17:07')
    expect(lockClock(lock, 'en', lock + 86_400_000, 'UTC')).toBe('Nov 5 17:07')
    expect(lockClock(lock, 'tr', lock + 86_400_000, 'UTC')).toBe('5 Kas 17:07')
    expect(lockClock(lock + 86_400_000, 'tr', lock + 3_600_000, 'UTC')).toBe('6 Kas 17:07')
    expect(lockClock(lock, 'tr', lock + 3_600_000, 'Europe/Istanbul')).toBe('20:07')
    // the winning ledger read the next day: every row day + time
    const k = FIX.durumlar.find((d) => d.ad === 'kazanan')!.karne
    const rows = frame4(k, EN, latestLock(k) + 86_400_000, 'UTC').ledger
    expect(rows.every((r) => /^[A-Z][a-z]{2} \d{1,2} \d\d:\d\d$/.test(r.time))).toBe(true)
  })
  it('K18 the empty-round plural EN one / other · TR one = other; Z1 the ledger only on an ended campaign', () => {
    const empty = (n: number, w: Words) => frame5({ tur: { olculen: 0, boyu: n } }, w).line
    const cat = JSON.parse(WEB_EN) as Record<string, string>
    expect([empty(1, EN), empty(5, EN)]).toEqual([cat['p10.karne.bos_one']!.replace('{{p1}}', '1'), cat['p10.karne.bos_other']!.replace('{{p1}}', '5')])
    expect([empty(1, TR), empty(5, TR)]).toEqual(['Henüz biten tur yok. Ödül 1 ölçülen tahminden sonra gelir.', 'Henüz biten tur yok. Ödül 5 ölçülen tahminden sonra gelir.'])
    expect([ledgerShown(true), ledgerShown(false)]).toEqual([false, true])
  })
  it('the rounding edges (pilot rS · dec): half away from zero, a zero carries no sign', () => {
    const xs = [0.004, -0.004, 0.005, -0.005, 0.125, -0.125, 1, -1, 0.995]
    expect(xs.map((x) => rText(x, EN))).toEqual(oracle.rS)
    expect(xs.map((x) => rText(x, TR))).toEqual(oracle.rS.map((x) => x.replace('.', ',')))
    expect(xs.map((x) => decText(x, TR))).toEqual(oracle.dec.map((x) => x.replace('.', ',')))
    expect(rText(0.004, EN)).toBe('0.00')
  })
})

describe('K3 the words = iOS EN + TR bytes', () => {
  const said = () => {
    const src = read('src/screens/train/patterns/BinaryScorecard.tsx') + read('src/screens/train/patterns/binary/karne.ts')
    return [...new Set([...src.matchAll(/[`']((?:p10|durum)\.[A-Za-z0-9.]+)[`']/g)].map((m) => m[1]!))].sort()
  }
  const iosLine = (strings: string, k: string) =>
    new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm')
      .exec(strings)
      ?.[1]?.replace(/%1\$@/g, '{{p1}}')
      .replace(/%2\$@/g, '{{p2}}')
      .replace(/%@/g, '{{p1}}') ?? null
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: every key the scorecard says (the empty-round plural from the stringsdict)`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      const dict = git(`CryptoHighway/Localization/${l}.lproj/Localizable.stringsdict`)
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      const keys = said().filter((k) => k !== 'p10.karne.bos')
      expect(keys).toEqual(expect.arrayContaining(['p10.tablo.baslik', 'p10.defter.baslik', 'p10.karne.baslik', 'p10.karne.kazandi', 'p10.isabetOrani', 'durum.suresiDoldu']))
      expect(keys.filter((k) => web[k] == null || web[k] !== iosLine(strings, `sk.train.${k}`)).map((k) => [k, web[k], iosLine(strings, `sk.train.${k}`)])).toEqual([])
      const plural = /<key>sk\.train\.p10\.karne\.bos<\/key>[\s\S]*?<key>one<\/key>\s*<string>([^<]*)<\/string>[\s\S]*?<key>other<\/key>\s*<string>([^<]*)<\/string>/.exec(dict)
      expect(plural).not.toBeNull()
      expect([web['p10.karne.bos_one'], web['p10.karne.bos_other']]).toEqual([plural![1]!.replace(/%1\$@/g, '{{p1}}'), plural![2]!.replace(/%1\$@/g, '{{p1}}')])
    })
  }
})

const campaign = (k: Record<string, unknown>, state: string, gold: number | null = null): Campaign =>
  ({ id: 'c', lessonId: 'P10', state, startP1x: 0, balanceP1x: 0, targetRounds: 1, roundsDone: state === 'ACIK' ? 0 : 1, rounds: [], scorecard: state === 'ACIK' ? null : k, interimScorecard: state === 'ACIK' ? k : null, nextRoundAt: null, reward: gold == null ? null : { gold } }) as unknown as Campaign
const lesson = { id: 'P10', pattern: 'ikili', constants: { ROUND: { value: 5 } }, resultSentences: {} } as unknown as LessonDetail

describe('K4 drawn EN + TR', () => {
  for (const l of ['en', 'tr'] as const)
    it(`${l}: ended (table · ledger · round card · gold) · running (no ledger) · expired (badge + line)`, () => {
      setLang(l)
      const w = appWords(l)
      const k = FIX.durumlar.find((d) => d.ad === 'kazanan')!.karne
      const ended = renderToStaticMarkup(createElement(P10Scorecard, { lesson, campaign: campaign(k, 'BITTI', 12), scorecard: k }))
      for (const key of ['p10.tablo.baslik', 'p10.defter.baslik', 'p10.karne.baslik', 'p10.karne.kazandi', 'p10.karne.evet']) expect(ended).toContain(w.t(key).replace(/'/g, '&#x27;'))
      expect(ended).toContain('data-p10-karne-row="defter"')
      expect(ended).toContain('+12')
      // 375 px frame (X183 kare): the pair is never cut — no `truncate` on a table / ledger row; the ledger row wraps.
      for (const row of ended.match(/data-p10-karne-row="(tablo|defter)"[\s\S]*?<\/div>/g) ?? []) expect(row).not.toContain('truncate')
      expect(ended).toMatch(/flex-wrap[^"]*" data-p10-karne-row="defter"/)
      const ara = FIX.durumlar.find((d) => d.ad === 'ara')!.karne
      const running = renderToStaticMarkup(createElement(P10Scorecard, { lesson, campaign: campaign(ara, 'ACIK'), scorecard: ara }))
      expect(running).not.toContain('data-p10-karne-row="defter"') // Z1: the play surface owns the ledger
      expect(running).toContain(w.t('p10.isabetOrani'))
      // Z1 + the gate: a running campaign with no guess draws no section at all (iOS `tahminVar`).
      const none = { ...ara, tur: { ...(ara.tur as object), tahminler: [] } }
      expect(renderToStaticMarkup(createElement(P10Scorecard, { lesson, campaign: campaign(none, 'ACIK'), scorecard: none }))).toBe('')
      const sure = FIX.durumlar.find((d) => d.ad === 'sure')!.karne
      const exp = renderToStaticMarkup(createElement(P10Scorecard, { lesson, campaign: campaign(sure, 'SURESI_DOLDU'), scorecard: sure }))
      expect(exp).toContain(w.t('durum.suresiDoldu'))
    })
  it('the gate: a running campaign shows the section only with a guess; the registry line; the player gate', () => {
    expect([p10ScorecardShown(true, { tur: { tahminler: [] } }), p10ScorecardShown(true, { tur: { tahminler: [{}] } }), p10ScorecardShown(false, {})]).toEqual([false, true, true])
    expect(SCORECARD_SECTIONS.P10).toBe(P10Scorecard)
    const player = read('src/screens/train/LessonPlayer.tsx')
    expect(player).toMatch(/\(lesson\.pattern !== 'ikili' \|\| hasGuess\(campaign\.interimScorecard\)\)/)
    // I-P17b (iOS SKDersOynatici: `kabulRet` + `SKP17KarneSunum.okunanVar` = the server's `tur.okunan`, P09's `hasRead` field)
    expect(player).toContain("((lesson.pattern !== 'rejim' && lesson.pattern !== 'kabul-ret') || hasRead(campaign.interimScorecard))")
    expect(git('CryptoHighway/SK/Train/SKDersOynatici.swift')).toContain('if ders.kart.kalip == .kabulRet, sefer.durum == .acik, durum.sonKapananTur == nil, SKP17KarneSunum.okunanVar(sefer.araKarne) {')
  })
})

describe('K5 X184 the player strip (iOS SKTurDurumu · SKDersOynatici canliSembol)', () => {
  const g = (tahminler: unknown[], sonCift: { a: string; b: string } | null, olculen = 2, boyu = 5) => ({ tahminler, sayac: { olculen, boyu, isabet: 1, sonCift, sonOlcum: null }, turYeri: null, canli: null })
  const guess = (n: number, a: string, b: string) => ({ id: `t${n}`, n, a, b, pencereMs: 1, kilitMs: 1, tahminAdim: 0, tahmin: 0, deneme: 1, st: 'bekliyor', olcum: null, bolge: null, tahminBolge: 'GEVSEK', isabet: null, fark: null, eksikSeri: null, olay: null })
  const round = (visible: unknown, pattern = 'ikili', symbol = 'BTCUSDT') => ({ pattern, symbol, visible }) as unknown as Round
  it('ikili: the label is the played pair, the counter the server\'s olculen / boyu', () => {
    expect(binaryStrip(round(g([guess(1, 'BTC', 'ETH'), guess(2, 'SOL', 'PAXG')], null)), 5)).toEqual({ n: '2', of: '5', label: 'SOL/PAXG' })
    expect(binaryStrip(round(g([], { a: 'ETH', b: 'PAXG' }, 0, 5)), 5)).toEqual({ n: '0', of: '5', label: 'ETH/PAXG' })
    expect(binaryStrip(round(g([], null, 0, 5)), 5)).toEqual({ n: '0', of: '5', label: null })
  })
  it('no round → 0 / ROUND; an unreadable round state → «—»; no ROUND → «—»', () => {
    expect(binaryStrip(null, 5)).toEqual({ n: '0', of: '5', label: null })
    expect(binaryStrip(round({ broken: true }), 5)).toEqual({ n: '—', of: '—', label: null })
    expect(binaryStrip(null, null)).toEqual({ n: '—', of: '—', label: null })
  })
  it('the live badge: ikili → the pair\'s first leg; else the round\'s symbol; else SEMBOL / SYM; else BTC', () => {
    expect(liveSymbol(round(g([guess(1, 'SOL', 'PAXG')], null)), lesson)).toBe('SOLUSDT')
    expect(liveSymbol(round(g([], { a: 'ETH', b: 'PAXG' })), lesson)).toBe('ETHUSDT')
    expect(liveSymbol(round(g([], null)), { constants: { SYM: { value: 'BTCUSDT' } } } as unknown as LessonDetail)).toBe('BTCUSDT')
    expect(liveSymbol(round(null, 'bolge', 'ETHUSDT'), lesson)).toBe('ETHUSDT')
    expect(liveSymbol(null, { constants: { SEMBOL: { value: 'SOL' } } } as unknown as LessonDetail)).toBe('SOLUSDT')
    expect(liveSymbol(null, null)).toBe('BTCUSDT')
  })
  it('the strip draws the pair for ikili and keeps symbol · interval for the others', () => {
    const src = read('src/screens/train/LessonPlayer.tsx')
    expect(src).toMatch(/binary\.label && <span/)
    expect(src).toMatch(/\{round\.symbol\} · \{intervalLabel\(round\.interval\)\}/)
    expect(src).toMatch(/<LiveHead symbol=\{liveSymbol\(/)
  })
  it('drawn: another pattern\'s round keeps ROUND n / target + symbol · interval (the P10 strip only for ikili)', () => {
    setLang('en')
    const c = { id: 'c', lessonId: 'P09', state: 'ACIK', targetRounds: 4, roundsDone: 1, rounds: [], nextRoundAt: null } as unknown as Campaign
    const r = { id: 'r', seq: 2, pattern: 'rejim', state: 'ACIK', symbol: 'ETHUSDT', interval: '1h', visible: {} } as unknown as Round
    const out = renderToStaticMarkup(createElement(RoundStrip, { campaign: c, round: r, roundSize: 5, failure: null, onDue: () => undefined }))
    expect(out).toContain('ETHUSDT')
    expect(out).toContain(appWords('en').t('durum.turSayaci', { p1: '2', p2: '4' }))
  })
})
