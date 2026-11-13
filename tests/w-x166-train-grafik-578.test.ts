// X166 — the web Train chart's history merge and «last seen» rule are PINNED to iOS 578 (X148 + X150 · KARAR 97).
// The bug (measured, karne/web/w-x164/olcum/klines-onbellek.json + karne/web/w-x166/olcum/once.json): the server's klines
// cache lives interval/2 (Server klines.service, key symbol:interval:limit). TrainChart re-read the history when a tick
// opened the next candle and replaced its candles with the answer; a stale answer had no new candle, so the next tick
// (250 ms) opened it again and re-read again — a flood of reads at every 1m close and the forming candle dropped.
//   A  iOS's own hand-written tables (tools/numbers/sk_train_grafik_578_guard.py: BIRLESTIR · BIRLESTIR_BEKLENEN ·
//      GORULEN · GORULEN_BEKLENEN, which iOS runs through swiftc against SKTrainGrafigi) run through the web's functions;
//      the web answer must equal iOS's expected answer case by case (same method as RN ios578.mjs).
//   B  the rule itself in iOS SKTrainGrafigi.swift (merged candle's fields · reply's last candle excluded · newer wins,
//      tie → tick): iOS changes the rule → this turns red and the web twin is updated by hand.
//   C  the web wiring: same key + non-empty answer merges, only a key change replaces; «last seen» reads the REPLY's candles
//      and the tick through `lastSeen`, kept in a one-way record; the old `Math.min(closeTime, now)` is gone; a new candle
//      still re-reads the history once.
//   D  the one-way record: an older observation never replaces a newer one.
//   E  the before/after measurements hold what this header says.
// The iOS checkout is read with `git show` (SK_IOS_DIR, SK_IOS_578_REF, default origin/sk). No checkout / no 578 table at
// the ref = red: a pin that cannot be read is not a pass.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lastSeen, mergeHistory, recordSeen, type Candle, type Seen } from '../src/screens/train/chart/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const REF = process.env.SK_IOS_578_REF ?? 'origin/sk'
const TABLE = 'tools/numbers/sk_train_grafik_578_guard.py'
const SWIFT = 'CryptoHighway/SK/Train/SKTrainGrafigi.swift'
const show = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })
  } catch {
    return null
  }
}

type Row = [number, number, number, number, number, number, number]
type Tables = {
  b: { yerel: Row[]; yeni: Row[]; n: number }[]
  bb: Row[][]
  g: { tik: [number, number] | null; mumlar: Row[]; simdi: number }[]
  gb: ([number, number] | null)[]
}
const candle = (r: Row): Candle => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5], closeTime: r[6] })
const row = (c: Candle): Row => [c.time, c.open, c.high, c.low, c.close, c.volume, c.closeTime]

function iosTables(): Tables {
  const src = show(TABLE)
  if (src == null) throw new Error(`${TABLE} is not at iOS ${REF} (${IOS}) — before 578 or no checkout: the pin cannot be read`)
  const i = src.indexOf('A0 = ')
  const j = src.indexOf('\ndef yorumsuz', i)
  if (i < 0 || j < 0) throw new Error(`${TABLE}: table bounds (A0 = … def yorumsuz) not found`)
  const py = `from __future__ import annotations\n${src.slice(i, j)}\nimport json\nprint(json.dumps({"b": BIRLESTIR, "bb": BIRLESTIR_BEKLENEN, "g": GORULEN, "gb": GORULEN_BEKLENEN}))`
  return JSON.parse(execFileSync('python3', ['-I', '-c', py], { encoding: 'utf8' })) as Tables
}

describe('X166 A · iOS 578 tables through the web functions', () => {
  const t = iosTables()

  it('A1 merge: 8 iOS cases, web = iOS expected', () => {
    expect(t.b.length).toBe(8)
    expect(t.bb.length).toBe(t.b.length)
    const out = t.b.map((v) => mergeHistory(v.yerel.map(candle), v.yeni.map(candle), v.n).map(row))
    expect(out).toEqual(t.bb)
  })

  it('A2 last seen: 10 iOS cases, web = iOS expected (tick seconds → ms)', () => {
    expect(t.g.length).toBe(10)
    expect(t.gb.length).toBe(t.g.length)
    const out = t.g.map((v) => {
      const s = lastSeen(v.tik ? { price: v.tik[0], ts: v.tik[1] * 1000 } : null, v.mumlar.map(candle), v.simdi * 1000)
      return s ? [s.price, s.ts] : null
    })
    expect(out).toEqual(t.gb.map((b) => (b ? [b[0], b[1] * 1000] : null)))
  })
})

describe('X166 B · the rule in iOS SKTrainGrafigi.swift', () => {
  const swift = show(SWIFT)
  const body = (sig: string): string | null => {
    if (swift == null) return null
    const i = swift.indexOf(sig)
    if (i < 0) return null
    let d = 0
    for (let k = swift.indexOf('{', i); k < swift.length; k++) {
      if (swift[k] === '{') d++
      else if (swift[k] === '}' && --d === 0) return swift.slice(i, k + 1).replace(/\/\/[^\n]*/g, '').replace(/\s+/g, '')
    }
    return null
  }
  const RULE: [string, [string, string][]][] = [
    [
      'static func gecmisBirlestir(',
      [
        ['extra = local candles newer than the reply’s last open', 'yerel.filter{$0.acilis>sonYeni.acilis}'],
        ['no extra → the reply as is', 'guard!ek.isEmptyelse{returnyeni}'],
        ['merged candle: the local one with the same open', 'yerel.last(where:{$0.acilis==sonYeni.acilis})'],
        ['open from the reply', 'open:sonYeni.open'],
        ['high the largest', 'high:max(sonYeni.high,y.high)'],
        ['low the smallest', 'low:min(sonYeni.low,y.low)'],
        ['close the LOCAL one', 'close:y.close'],
        ['volume the larger', 'hacim:max(sonYeni.hacim,y.hacim)'],
        ['close time from the reply', 'kapanis:sonYeni.kapanis'],
        ['window n', 'birlesik.suffix(n)'],
      ],
    ],
    [
      'static func sonGorulen(',
      [
        ['the reply’s last candle never, a closed one', 'mumlar.dropLast().last(where:{$0.kapanis<=simdi})'],
        ['source close + close time', 'Gozlem(fiyat:$0.close,an:$0.kapanis)'],
        ['newer wins, tie → tick', 'tik.an>=mum.an?tik:mum'],
      ],
    ],
  ]
  for (const [sig, parts] of RULE) {
    it(`B ${sig.trim()} carries the rule`, () => {
      const g = body(sig)
      expect(g, `${SWIFT} @ ${REF}: ${sig} body`).not.toBeNull()
      expect(parts.filter(([, p]) => !g!.includes(p)).map(([n]) => n)).toEqual([])
    })
  }
  it('B the one-way record in iOS (SKGrafikSonNokta.yaz never writes an older moment)', () => {
    const term = show('CryptoHighway/SK/Terminal/SKFiyatGrafigi.swift')
    expect(term, 'SKFiyatGrafigi.swift').not.toBeNull()
    expect(term!.replace(/\s+/g, '')).toContain('ifleteski=noktalar[sembol],an<eski.an{return}')
  })
})

describe('X166 C · TrainChart wiring', () => {
  const raw = readFileSync(join(ROOT, 'src/screens/train/chart/TrainChart.tsx'), 'utf8')
  const src = raw.replace(/\/\/[^\n]*/g, '')
  const run = src.slice(src.indexOf('const run = async'), src.indexOf('void run()'))

  it('C1 the history answer: only a key change replaces; same key + non-empty answer merges', () => {
    expect(run).toMatch(/if\s*\(\s*loadedKeyRef\.current\s*!==\s*key\s*\)\s*candlesRef\.current\s*=\s*r\.candles/)
    expect(run).toMatch(/else\s+if\s*\(\s*r\.candles\.length\s*\)\s*candlesRef\.current\s*=\s*mergeHistory\(\s*candlesRef\.current\s*,\s*r\.candles\s*,\s*candleCount\s*\)/)
    expect(src.match(/candlesRef\.current\s*=\s*r\.candles\b/g)?.length).toBe(1)
  })

  it('C2 last seen: the REPLY’s candles + the tick through lastSeen, into the one-way record; no Math.min(closeTime)', () => {
    expect(run).toMatch(/lastSeen\(\s*tickOf\(\s*getQuote\(\s*symbol\s*\)\s*\)\s*,\s*r\.candles\s*,\s*Date\.now\(\)\s*\)/)
    expect(src).toMatch(/seenRef\.current\s*=\s*\{\s*key\s*,\s*seen:\s*recordSeen\(/)
    expect(src).toMatch(/const\s+shownSeen\s*=\s*recordSeen\(\s*seenRef\.current\.key\s*===\s*key\s*\?\s*seenRef\.current\.seen\s*:\s*null\s*,\s*tickOf\(\s*quote\s*\)\s*\)/)
    expect(src).not.toMatch(/Math\.min\(\s*last\.closeTime/)
  })

  it('C3 a new candle still re-reads the history (spot tick and perp mark): the closed candle settles on the server', () => {
    expect(src.match(/reloadRef\.current\s*\+=\s*1\s*\n\s*setReloadTick\(reloadRef\.current\)/g)?.length).toBe(2)
  })
})

describe('X166 D · one-way record', () => {
  const s = (price: number, ts: number): Seen => ({ price, ts })
  it('D1 newer replaces, older never, equal → the new one (tick after reply), null keeps', () => {
    expect(recordSeen(null, s(1, 10))).toEqual(s(1, 10))
    expect(recordSeen(s(1, 10), s(2, 20))).toEqual(s(2, 20))
    expect(recordSeen(s(2, 20), s(1, 10))).toEqual(s(2, 20))
    expect(recordSeen(s(2, 20), s(3, 20))).toEqual(s(3, 20))
    expect(recordSeen(s(2, 20), null)).toEqual(s(2, 20))
    expect(recordSeen(null, null)).toBeNull()
  })
})

describe('X166 E · measurements (karne/web/w-x166/olcum)', () => {
  type B = { requests: number; staleAnswers: number; firstTickMs: number | null; newCandleFirstMs: number | null; samplesAfterTick: number; samplesWithoutNewCandle: number }
  const read = (f: string) => {
    const p = join(ROOT, 'karne/web/w-x166/olcum', f)
    expect(existsSync(p), p).toBe(true)
    return JSON.parse(readFileSync(p, 'utf8')) as { boundaries: B[] }
  }
  it('E1 before: a stale warmed cache floods reads and drops the forming candle', () => {
    const b = read('once.json').boundaries
    // A boundary whose first answer was fresh (the flood before it kept the chart's own entry alive past the :50 warm)
    // shows nothing; every boundary that met the stale cache flooded and dropped the candle.
    const stale = b.filter((x) => x.staleAnswers > 0)
    expect(stale.length).toBeGreaterThanOrEqual(3)
    expect(stale.every((x) => x.requests > 1 && x.requests === x.staleAnswers + 1 && x.samplesWithoutNewCandle > 0)).toBe(true)
    expect(stale.reduce((n, x) => n + x.requests, 0)).toBeGreaterThan(20)
  })
  it('E2 after: the same warmed cache → 1 read per boundary, the forming candle never leaves', () => {
    const b = read('sonra.json').boundaries
    expect(b.length).toBeGreaterThanOrEqual(3)
    expect(b.map((x) => x.requests)).toEqual(b.map(() => 1))
    expect(b.every((x) => x.staleAnswers === 1)).toBe(true)
    expect(b.every((x) => x.firstTickMs != null && x.samplesAfterTick > 0 && x.samplesWithoutNewCandle === 0)).toBe(true)
  })
})
