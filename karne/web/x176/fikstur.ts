// X176 fixture (W-8's, + the scorecard): the scorecard = the Server's own `rejimEki.karne` (trainKalipKaydi) on the same reads.
// W-8 fixture: the Server's OWN P09 functions on TODAY's real BTC 15m candles (the local API's `/market/klines`, which
// the Server serves from Binance; the raw candles are saved next to the result, so the run can be read again). Nothing
// typed by hand but the player's three choices (which read, when): the preview = `rejimOnizlemesi` (the box of the last 16
// closed candles · ATR · the lock gate), the reads = `rejimKalibi.ac / kararVer` (the lock) + `ilerlet` on every closed
// candle since (the Server's own sk-train-kalip-p09.test.ts flow), the visible state = `rejimGorunurDurum` at the fetch
// moment with the forming candle's last price. Run from the Server checkout (read-only there):
//   cd ../Server && npx tsx ../CryptoHighwayApp-w8/karne/web/x176/fikstur.ts > ../CryptoHighwayApp-w8/karne/web/x176/fikstur.json
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const S = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(S, p))
const { rejimGorunurDurum, rejimOnizlemesi, trainKalipKaydi } = req('src/features/sk-train/kalip.kayit')
const ek = trainKalipKaydi().find((k: any) => k.id === 'rejim')
const ozet = (okumalar: any[]) => ({ durum: 'ACIK', oyuncuKarari: true, netP1x: null, sonuc: null, durumVerisi: { okumalar } })
const { rejimKalibi, rejimSabitleri, beklenenKutuSonMumMs } = req('src/features/sk-train/kalip/rejim')
const ders = JSON.parse(fs.readFileSync(path.join(S, 'src/content/sk/train/dersler/p09.json'), 'utf-8'))
const SAB = ders.sabitler
const SB = rejimSabitleri(SAB)
const IVMS: number = SB.IVMS

const API = process.env.SK_API ?? 'http://127.0.0.1:3000'
const r = await fetch(`${API}/market/klines?symbol=BTC&interval=15m&limit=200`).then((x) => x.json())
const now = Date.now()
const all = (r.data.candles as any[]).map((c) => ({ openTime: c.openTime, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume, closeTime: c.closeTime }))
const closed = all.filter((m) => m.closeTime < now)
const forming = all.find((m) => m.closeTime >= now) ?? null
if (closed.length < SB.NK + 1 + 30) throw new Error(`only ${closed.length} closed candles`)
const live = (zamanMs: number, fiyat: number) => ({ sembol: SB.SYM, fiyat, zamanMs })
const nowLive = live(now, (forming ?? closed.at(-1)).close)
const oncesi = (t: number) => closed.filter((m) => m.closeTime < t).slice(-(SB.NK + 1))
// A lock 60 s into candle `i` (index from the newest closed): the last closed price before it is the live price then.
const lockAt = (fromEnd: number) => closed[closed.length - fromEnd]!.openTime + 60_000
// `n` = the read's place in the round (the Server's own test: `n: d.okumalar.length + 1`).
const karar = (id: string, rejim: 'TREND' | 'YATAY', t: number, n: number) => rejimKalibi.dogrula(SAB, { id, rejim, kutuSonMumMs: beklenenKutuSonMumMs(SB, t), baglam: { mumlar: oncesi(t), n } })
const gor = (d: any, son: number | null) => ({ kalip: 'rejim', durum: 'ACIK', sembol: SB.SYM, aralik: '15m', karar: {}, durumVerisi: d, acilisMumMs: null, sonIslenenMumMs: son, dolumlar: [], oyuncuKarari: true })

/** The player's locks (id · read · when), then every closed candle up to now through `ilerlet`. */
function play(locks: { id: string; rejim: 'TREND' | 'YATAY'; at: number }[]) {
  let d: any = null
  let son: number | null = null
  let durum = 'ACIK'
  const step = (until: number) => {
    if (!d || durum !== 'ACIK') return
    const from = son == null ? Math.min(...d.okumalar.map((z: any) => z.winStart)) : son + IVMS
    for (const m of closed.filter((c) => c.openTime >= from && c.closeTime < until)) {
      const a = rejimKalibi.ilerlet(SAB, gor(d, son), [m])
      d = a.durumVerisi
      son = m.openTime
      durum = a.durum
      if (durum !== 'ACIK') return
    }
  }
  for (const l of locks) {
    step(l.at)
    const p = oncesi(l.at).at(-1)!.close
    d = d ? rejimKalibi.kararVer(SAB, gor(d, son), karar(l.id, l.rejim, l.at, d.okumalar.length + 1), live(l.at, p), l.at).durumVerisi : rejimKalibi.ac(SAB, karar(l.id, l.rejim, l.at, 1), live(l.at, p)).durumVerisi
  }
  step(now)
  return { d, son, durum }
}
const preview = (d: any) =>
  rejimOnizlemesi({ dersId: 'P09', sabitler: SAB, sorgu: {}, simdiMs: now, kapanmisMumlar: async () => oncesi(now), canli: async () => nowLive, acikTur: async () => (d ? { durum: 'ACIK', durumVerisi: d } : null) })
const scene = async (ad: string, locks: Parameters<typeof play>[0]) => {
  const p = play(locks)
  return { ad, locks: locks.map((l) => ({ ...l, atIso: new Date(l.at).toISOString() })), turDurum: p.durum, onizleme: await preview(p.d), gorunur: p.d ? rejimGorunurDurum(SB, { durumVerisi: p.d, sonIslenenMumMs: p.son }, nowLive) : null, karne: p.d ? ek.karne(SAB, { dersId: 'P09', durum: 'ACIK', baslangicP1x: 0, turlar: [ozet(p.d.okumalar)], dersTurlari: [ozet(p.d.okumalar)] }) : null }
}

// Frame 2 ready (no read yet) · one read scored (frame 3 result) · a running read + the result (SPACE) · three reads (TUR_DOLU).
const L1 = lockAt(24)
const scenes = [
  await scene('hazir', []),
  await scene('birSonuc', [{ id: 'o1', rejim: 'YATAY', at: L1 }]),
  await scene('space', [{ id: 'o1', rejim: 'YATAY', at: L1 }, { id: 'o2', rejim: 'TREND', at: lockAt(2) }]),
  await scene('turDolu', [{ id: 'o1', rejim: 'YATAY', at: L1 }, { id: 'o2', rejim: 'TREND', at: lockAt(10) }, { id: 'o3', rejim: 'YATAY', at: lockAt(3) }]),
]
const server = execFileSync('git', ['-C', S, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim()
process.stdout.write(
  JSON.stringify({ kaynak: { server, api: `${API}/market/klines?symbol=BTC&interval=15m&limit=200`, cekildiMs: now, cekildi: new Date(now).toISOString(), islevler: 'kalip.kayit.ts rejimOnizlemesi · rejimGorunurDurum · kalip/rejim.ts rejimKalibi.ac/kararVer/ilerlet' }, constants: SAB, mumlar: all, scenes }, null, 1) + '\n',
)
