// X166 runner: opens olcum.html in a headless Chrome (CDP), warms the server's klines cache at second 50 of every minute
// with the SAME query the chart sends (as a second player would: key market:klines:BTC:1m:40, TTL = interval/2 = 30 s).
// At :50 the chart's own entry (set by its last read after the previous boundary, ≤ :16 even in a flood) has expired, so the warm read
// SETS a fresh entry that is still served — without the new candle — until :20 of the next minute. Reads the page across
// N boundaries. Per boundary, in [boundary, boundary+30 s]: klines requests · answers without the new candle (stale) ·
// first live tick · first moment the new candle is on the chart · ms the chart had a live tick but not the new candle
// (from 300 ms after the first tick: the chart applies ticks at most every 250 ms).
// Usage: node cdp.mjs <cdp-port> <page-url> <api> <boundaries> <out.json>
import { writeFileSync } from 'node:fs'

const [port, page, api, n = '3', out = 'sonuc.json'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
let id = 0
const waiting = new Map()
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data))
  if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
}
const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
const untilSec = async (s) => { for (;;) { if (new Date().getUTCSeconds() === s) return; await sleep(100) } }
const warm = () => fetch(`${api}/market/klines?symbol=BTC&interval=1m&limit=40`).then((r) => r.json()).then((j) => j.data.candles.at(-1).openTime)

await send('Page.enable')
await untilSec(30)
await send('Page.navigate', { url: page })
const boundaries = []
for (let k = 0; k < Number(n); k++) {
  await untilSec(50)
  const w = await warm()
  await untilSec(0)
  boundaries.push({ minute: Math.floor(Date.now() / 60_000) * 60_000, warmLastOpen: w })
  await sleep(31_000)
}
const r = await send('Runtime.evaluate', { returnByValue: true, expression: 'window.__olcum' })
const o = r.result.result.value
const rows = boundaries.map(({ minute, warmLastOpen }) => {
  const reqs = o.requests.filter((q) => q.t >= minute && q.t < minute + 30_000)
  const samples = o.samples.filter((s) => s.t >= minute && s.t < minute + 30_000)
  const first = samples.find((s) => s.shown)
  const tick = o.ticks.find((t) => t >= minute && t < minute + 30_000)
  const after = tick != null ? samples.filter((s) => s.t >= tick + 300) : []
  const missing = after.filter((s) => !s.shown)
  return {
    minute: new Date(minute).toISOString(),
    warmLastOpen,
    requests: reqs.length,
    staleAnswers: reqs.filter((q) => q.lastOpen != null && q.lastOpen < minute).length,
    firstTickMs: tick != null ? tick - minute : null,
    newCandleFirstMs: first ? first.t - minute : null,
    samplesAfterTick: after.length,
    samplesWithoutNewCandle: missing.length,
    msWithoutNewCandle: missing.length * 250,
  }
})
const res = { page, api, at: new Date().toISOString(), boundaries: rows, allRequests: o.requests.length, requests: o.requests, ticks: o.ticks.length }
writeFileSync(out, JSON.stringify(res, null, 2))
console.log(JSON.stringify(rows))
ws.close()
await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`)
