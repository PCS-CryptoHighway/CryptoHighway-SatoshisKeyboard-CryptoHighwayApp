// X164 side measurement (X148-web candidate, no product code): after a 1m candle closes, how long does the local game
// server's GET /market/klines (same query TrainChart sends: limit 40) answer without the new candle, when the cache was
// warmed mid-minute? TrainChart re-reads on every "new candle" tick (TICK_MS 250): a stale answer drops the forming
// candle, the next tick is "new" again, and the read repeats. Read-only GETs. Usage: node klines-onbellek.mjs [api]
const API = process.argv[2] ?? 'http://127.0.0.1:3000'
const q = `${API}/market/klines?symbol=BTC&interval=1m&limit=40`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const lastOpen = async () => ((await (await fetch(q)).json()).data.candles.at(-1).openTime)
const untilSec = async (s) => { for (;;) { const d = new Date(); if (d.getUTCSeconds() === s) return; await sleep(100) } }
await untilSec(40)
const warm = await lastOpen()
await untilSec(0)
const minute = Math.floor(Date.now() / 60_000) * 60_000
const rows = []
const t0 = Date.now()
while (Date.now() - t0 < 35_000) {
  const o = await lastOpen()
  rows.push({ msAfterClose: Date.now() - minute, lastOpen: o, hasNewCandle: o >= minute })
  await sleep(250)
}
const stale = rows.filter((r) => !r.hasNewCandle)
const out = { warmLastOpen: warm, minute, requests: rows.length, staleAnswers: stale.length, staleUntilMs: stale.length ? Math.max(...stale.map((r) => r.msAfterClose)) : 0, firstFreshMs: rows.find((r) => r.hasNewCandle)?.msAfterClose ?? null }
console.log(JSON.stringify(out))
