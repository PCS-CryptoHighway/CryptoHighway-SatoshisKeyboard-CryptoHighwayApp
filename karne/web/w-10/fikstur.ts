// W-10 fixture: the Server's OWN P10 functions on TODAY's real daily closes (the local API's `/market/klines?interval=1d`,
// which the Server serves from Binance; the raw candles are saved next to the result, so the run can be read again).
// Nothing typed by hand but the player's choices (which pair, which slider step, when): the preview = `ikiliOnizlemesi`
// (the two normalised lines · the window · the lock gate · the live prices = the forming day candle's last close), the
// guesses = `seridenOlc` + `yeniTahmin` (a lock with both series = measured at once) and `denemeUygula` (a missing series
// retried until the cap → VOID; or still waiting), the visible state = `ikiliGorunurDurum`. P10 is `denetimli` on the
// Server (not in `GET /dersler`), so the frame is drawn from this fixture, not from a live campaign.
// Run from the Server checkout (read-only there):
//   cd ../Server && npx tsx ../CryptoHighwayApp-w10/karne/web/w-10/fikstur.ts > ../CryptoHighwayApp-w10/karne/web/w-10/fikstur.json
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const S = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(S, p))
const { ikiliGorunurDurum, ikiliOnizlemesi } = req('src/features/sk-train/kalip.kayit')
const { ikiliSabitleri, seridenOlc, yeniTahmin, denemeUygula, gunSiniriMs } = req('src/features/sk-train/kalip/ikili')
const ders = JSON.parse(fs.readFileSync(path.join(S, 'src/content/sk/train/dersler/p10.json'), 'utf-8'))
const SAB = ders.sabitler
const SB = ikiliSabitleri(SAB)

const API = process.env.SK_API ?? 'http://127.0.0.1:3000'
const COINS = [...new Set([...SB.A_SYMS, ...SB.B_SYMS])] as string[]
const now = Date.now()
const raw: Record<string, any[]> = {}
for (const c of COINS) {
  const r = await fetch(`${API}/market/klines?symbol=${c}&interval=1d&limit=130`).then((x) => x.json())
  raw[c] = (r.data.candles as any[]).map((m) => ({ openTime: m.openTime, open: m.open, high: m.high, low: m.low, close: m.close, volume: m.volume, closeTime: m.closeTime }))
}
const closed = (c: string) => raw[c]!.filter((m) => m.closeTime < now)
const forming = (c: string) => raw[c]!.find((m) => m.closeTime >= now) ?? null
const live = (c: string) => {
  const m = forming(c) ?? closed(c).at(-1)
  return m ? { sembol: `${c}USDT`, fiyat: m.close, zamanMs: now } : null
}
const pencereMs = gunSiniriMs(SB, now)
const coinOf = (sym: string) => sym.replace(/USDT$/, '')
const preview = (a: string, b: string, d: any) =>
  ikiliOnizlemesi({
    dersId: 'P10',
    sabitler: SAB,
    sorgu: { a, b },
    simdiMs: now,
    kapanmisMumlar: async (sym: string, _iv: string, n: number) => closed(coinOf(sym)).slice(-n),
    canli: async (sym: string) => live(coinOf(sym)),
    acikTur: async () => (d ? { durum: 'ACIK', durumVerisi: d } : null),
  })

// A lock `minAgo` minutes before now, on today's window; measured at once (both series in) or missing one series (waits).
type Lock = { id: string; a: string; b: string; adim: number; minAgo: number; missing?: 'a' | 'b'; retries?: number }
function play(locks: Lock[]) {
  const tahminler: any[] = []
  for (const l of locks) {
    const kilitMs = now - l.minAgo * 60_000
    const k = { a: l.a, b: l.b, pencereMs, tahminAdim: l.adim }
    const ser = (m: 'a' | 'b' | undefined) => seridenOlc(SB, m === 'a' ? null : closed(l.a), m === 'b' ? null : closed(l.b), pencereMs)
    let x = yeniTahmin(SB, l.id, tahminler.length + 1, k, kilitMs, ser(l.missing))
    // Retries every DENEME_MS (the Server's worker rhythm); the series stays missing → the cap makes it VOID.
    for (let i = 0; i < (l.retries ?? 0) && x.st === 'bekliyor'; i++) x = denemeUygula(SB, x, ser(l.missing), x.sonDenemeMs + SB.DENEME_MS)
    tahminler.push(x)
  }
  return tahminler.length ? { tahminler } : null
}
const scene = async (ad: string, a: string, b: string, locks: Lock[]) => {
  const d = play(locks)
  return { ad, locks, onizleme: await preview(a, b, d), gorunur: d ? ikiliGorunurDurum(SB, { durumVerisi: d }) : null }
}

// Frame 2 ready (no guess yet) · two measured guesses (frame 3 result) · a guess waiting for a series (BEKLEYEN_VAR) ·
// a VOID guess (the series never came) next to a measured one.
const scenes = [
  await scene('hazir', 'BTC', 'PAXG', []),
  await scene('olculdu', 'ETH', 'SOL', [
    { id: 'g1', a: 'BTC', b: 'ETH', adim: 16, minAgo: 95 },
    { id: 'g2', a: 'BTC', b: 'PAXG', adim: 12, minAgo: 20 },
  ]),
  await scene('bekliyor', 'SOL', 'JUP', [
    { id: 'g1', a: 'BTC', b: 'ETH', adim: 16, minAgo: 95 },
    { id: 'g2', a: 'SOL', b: 'JUP', adim: 6, minAgo: 4, missing: 'b', retries: 2 },
  ]),
  await scene('void', 'ETH', 'PAXG', [
    { id: 'g1', a: 'BTC', b: 'ETH', adim: 16, minAgo: 95 },
    { id: 'g2', a: 'ETH', b: 'JUP', adim: 2, minAgo: 40, missing: 'b', retries: 12 },
    { id: 'g3', a: 'SOL', b: 'PAXG', adim: -10, minAgo: 6 },
  ]),
]
const server = execFileSync('git', ['-C', S, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim()
process.stdout.write(
  JSON.stringify(
    {
      kaynak: { server, api: `${API}/market/klines?symbol=<coin>&interval=1d&limit=130`, cekildiMs: now, cekildi: new Date(now).toISOString(), pencereMs, islevler: 'kalip.kayit.ts ikiliOnizlemesi · ikiliGorunurDurum · kalip/ikili.ts seridenOlc / yeniTahmin / denemeUygula' },
      constants: SAB,
      mumlar: raw,
      scenes,
    },
    null,
    1,
  ) + '\n',
)
