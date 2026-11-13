// W-9 fixture: the Server's OWN P02 functions on TODAY's real BTC 15m candles (the local API's `/market/klines`, served
// from Binance; the raw candles are saved with the result). Nothing typed by hand but the player's one decision (2 % risk at
// the signal's close): the signal = `sinyalBul` at the newest closed candle that broke its 20-candle channel (its real
// channel top/dip · level · ATR), the entry = `girisOnizlemesi` (stop · target · size), the open trade's visible state =
// `p02GorunurDurum` with the forming candle's last price (the live result by the Server's `fill`). Run from the Server
// checkout (read-only there):
//   cd ../Server && npx tsx ../CryptoHighwayApp-w9/karne/web/w-9/fikstur.ts > ../CryptoHighwayApp-w9/karne/web/w-9/fikstur.json
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const S = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(S, p))
const P = req('src/features/sk-train/kalip/sinyal-seferi')
const SAB = P.P02_SABITLERI
const A = P.p02Ayari(SAB)

const API = process.env.SK_API ?? 'http://127.0.0.1:3000'
const r = await fetch(`${API}/market/klines?symbol=BTC&interval=15m&limit=200`).then((x) => x.json())
const now = Date.now()
const all = (r.data.candles as any[]).map((c) => ({ openTime: c.openTime, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume, closeTime: c.closeTime }))
const closed = all.filter((m) => m.closeTime < now)
const forming = all.find((m) => m.closeTime >= now) ?? null
// The newest closed candle the Server's rule calls a signal (scan back from now).
let sig: any = null
for (let i = closed.length; i > A.n + 2 && !sig; i--) sig = P.sinyalBul(SAB, closed.slice(0, i), closed[i - 1]!.closeTime + 1)
if (!sig) throw new Error('no breakout in the last 200 candles')
const bakiyeP1x = A.startP1x
const teklif = { yon: sig.yon, atr: sig.atr, bakiyeP1x }
const risk = 2
const on = P.girisOnizlemesi(SAB, teklif, risk, sig.kapanis)
const t0 = sig.kapanisMs + 60_000
const giris = { fiyat: sig.kapanis, sl: on.sl, tp: on.tp, adet: on.adet, atr: sig.atr, riskYuzde: risk, riskUsd: on.riskP1x / 100, t0Ms: t0, bitisMs: t0 + A.holdMs }
const lastPrice = (forming ?? closed.at(-1)).close
const gorunur = P.p02GorunurDurum(SAB, { giris }, { yon: sig.yon, kisiselBitisMs: sig.pencereBitisMs }, { fiyat: lastPrice, zamanMs: now })
const server = execFileSync('git', ['-C', S, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim()
const out = {
  kaynak: { cekildi: new Date(now).toISOString(), cekildiMs: now, server, api: `${API}/market/klines?symbol=BTC&interval=15m&limit=200`, karar: `riskYuzde ${risk} at the signal close` },
  sabitler: { SYM: A.sym, IV: A.iv, TOTAL: A.total, PER_DAY: A.perDay, N: A.n },
  sinyal: { ...sig, kural: { n: A.n, kanalTepe: sig.kanalTepe, kanalDip: sig.kanalDip, seviye: sig.seviye, kapanis: sig.kapanis, atr: sig.atr, atrN: A.atrN } },
  onizleme: on,
  gorunur,
  fill: { fiyat: String(sig.kapanis), adet: String(on.adet), ucretP1x: P.isaretliP1x(A.fee * on.adet * sig.kapanis) },
  mumlar: all,
}
process.stdout.write(JSON.stringify(out, null, 1) + '\n')
