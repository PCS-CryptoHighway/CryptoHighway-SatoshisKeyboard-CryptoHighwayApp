// W-12: P12 on the vitrin page at 375 and 1500, EN + TR (VIEW = the real view against the local API, signed out; the FIXTURE
// sections = the Server's own P12 flow), real CDP clicks (HOLD → no request; CLOSE NOW → the server's answer), 15 s of
// headless perf, the pilot P12-T067 beside it, and the orkestra's two measurements:
//   A  the shared AccountGate line (VIEW, signed out): is it cut? 5 widths × 3 runs × 3 moments, with the font state
//   B  the fixture lines above the live chart: is it X169's root? the klines request (a start time or not) + its answer
//      (last candle, low/high) against the fixture round's prices and date
// Usage: node karne/web/w-12/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9612', origin = 'http://localhost:5612/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-12'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const FIX = JSON.parse(readFileSync(join(out, 'fikstur.json'), 'utf8'))

async function tab() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const events = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
    else if (m.method) events.push(m)
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  return { send, close, events }
}
const value = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result?.value
async function shoot(send, file, width) {
  const [sw, sh] = await value(send, '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]')
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 14000), scale: 1 } })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}
async function click(send, selector) {
  const at = await value(send, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, disabled: !!e.disabled } })()`)
  if (!at) return { clicked: false, why: 'not found' }
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, pointerType: 'mouse' })
  return { clicked: true, disabled: at.disabled }
}
const LT = "window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) } catch {}"
const text = (sel) => `(document.querySelector('${sel}')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 900)`
const CUT = "[...document.querySelectorAll('[data-vitrin] span, [data-vitrin] p')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText.slice(0, 40))"
const GATE_IN = (sec) => `(() => { const b = document.querySelector('[data-section=${sec}] [data-account-gate]'); if (!b) return null; const s = b.querySelector('span'); const r = s.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(s).lineHeight) || 20; return { fonts: document.fonts.status, mono: document.fonts.check('12px "JetBrains Mono"'), cut: s.scrollWidth > s.clientWidth + 1, sw: s.scrollWidth, cw: s.clientWidth, h: Math.round(r.height), lines: Math.round(r.height / lh), text: s.innerText.slice(0, 60) } })()`
const GATE = GATE_IN('view')

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Network.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-12/vitrin.html?lang=${lang}` })
    await sleep(7000)
    const n = await value(send, "document.querySelectorAll('[data-train-chart]').length")
    for (let i = 0; i < n; i++) {
      await value(send, `document.querySelectorAll('[data-train-chart]')[${i}]?.scrollIntoView({ block: 'center' })`)
      await sleep(2500)
    }
    await value(send, 'window.scrollTo(0, 0)')
    await sleep(500)
    const probe = await value(send, `({ view: ${text('[data-section=view]')}, preview: ${text('[data-section=preview]')}, run: ${text('[data-section=run]')}, closing: ${text('[data-section=closing]')}, offline: ${text('[data-section=offline]')}, after: ${text('[data-section=after]')}, scorecard: ${text('[data-section=scorecard]')}, done: ${text('[data-section=done]')}, charts: [...document.querySelectorAll('[data-train-chart]')].map((c) => c.getAttribute('data-train-chart-candles')), pairs: Object.fromEntries(['run', 'closing', 'offline'].map((s) => [s, [...document.querySelectorAll('[data-section=' + s + '] [data-p12-pair]')].map((b) => b.disabled)])), cut: ${CUT}, gate: ${GATE}, longTasks: window.__lt })`)
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    // HOLD: a real click sends nothing (count the train requests around it); CLOSE NOW: the server's answer (signed out).
    const reqs = () => events.filter((e) => e.method === 'Network.requestWillBeSent' && /\/train\//.test(e.params.request.url) && e.params.request.method !== 'GET').length
    const r0 = reqs()
    const hold = await click(send, '[data-section=run] [data-p12-pair=tut]')
    await sleep(800)
    const r1 = reqs()
    const closeNow = await click(send, '[data-section=run] [data-p12-pair=kapat]')
    await sleep(1500)
    const afterClose = await value(send, text('[data-section=run]'))
    await value(send, 'window.scrollTo(0, 0)')
    await shoot(send, `etkilesim-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, ...probe, clicks: { hold, holdRequests: r1 - r0, closeNow, afterClose } })
    await close()
  }
}

// A · the AccountGate line (VIEW, EN, signed out): 5 widths × 3 runs, sampled at 1 s, 3 s and 7 s after navigation.
const gate = []
for (const width of [320, 360, 375, 390, 414]) {
  for (let run = 1; run <= 3; run++) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: true })
    await send('Page.navigate', { url: `${origin}/karne/web/w-12/vitrin.html?lang=en` })
    const samples = []
    let t = 0
    for (const at of [1000, 3000, 7000]) {
      await sleep(at - t)
      t = at
      if (at === 3000) await click(send, '[data-section=run] [data-p12-pair=kapat]')
      samples.push({ atMs: at, view: await value(send, GATE_IN('view')), run: await value(send, GATE_IN('run')) })
    }
    gate.push({ width, run, samples })
    await close()
  }
}
report.push({ name: 'A-accountgate', gate })

// B · the run section's chart: the klines request and answer against the fixture round (prices and date).
{
  const { send, close, events } = await tab()
  await send('Page.enable')
  await send('Network.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.navigate', { url: `${origin}/karne/web/w-12/vitrin.html?lang=en` })
  await sleep(6000)
  await value(send, "document.querySelector('[data-section=run] [data-train-chart]')?.scrollIntoView({ block: 'center' })")
  await sleep(4000)
  const kl = events.filter((e) => e.method === 'Network.responseReceived' && /\/market\/klines/.test(e.params.response.url))
  const answers = []
  for (const e of kl) {
    const b = await send('Network.getResponseBody', { requestId: e.params.requestId })
    let rows = []
    try {
      const j = JSON.parse(b.result?.body ?? 'null')
      rows = Array.isArray(j?.data?.candles) ? j.data.candles : []
    } catch {}
    const pick = (r, k, i) => Number(Array.isArray(r) ? r[i] : r[k])
    const lows = rows.map((r) => pick(r, 'low', 3)).filter(Number.isFinite)
    const highs = rows.map((r) => pick(r, 'high', 2)).filter(Number.isFinite)
    const times = rows.map((r) => pick(r, 'openTime', 0)).filter(Number.isFinite)
    const u = new URL(e.params.response.url)
    answers.push({ url: u.pathname + u.search, startParam: u.searchParams.get('startTime') ?? u.searchParams.get('start') ?? u.searchParams.get('startMs'), candles: rows.length, firstOpen: times.length ? new Date(Math.min(...times)).toISOString() : null, lastOpen: times.length ? new Date(Math.max(...times)).toISOString() : null, low: lows.length ? Math.min(...lows) : null, high: highs.length ? Math.max(...highs) : null })
  }
  const g = FIX.gorunur.acik
  const lines = { entry: g.giris, tp: g.tp, sl: g.sl, roundEntry: new Date(g.girisMs).toISOString() }
  report.push({ name: 'B-chart-vs-fixture', lines, klines: answers, now: new Date().toISOString() })
  await close()
}

// Perf (headless, 60 Hz ceiling): 15 s on the vitrin at 375 EN, the live charts ticking — frame intervals and long tasks.
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/w-12/vitrin.html?lang=en` })
  await sleep(7000)
  await value(send, "document.querySelector('[data-section=run] [data-train-chart]')?.scrollIntoView({ block: 'center' })")
  await sleep(3000)
  const m = await value(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, charts: document.querySelectorAll('[data-train-chart]').length, canvases: document.querySelectorAll('canvas').length }) } }; requestAnimationFrame(f) })")
  report.push({ name: 'perf-375-en-15s', ...m })
  await close()
}
// The pilot P12-T067 (M0 has no player screen): its opening frame and after 10 s.
for (const width of [375, 1500]) {
  for (const wait of [3000, 13000]) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${join(process.cwd(), pilots, 'P12-T067-kayip-aynasi.html')}` })
    await sleep(wait)
    await shoot(send, `pilot-p12-${width}-${wait / 1000}s.png`, width)
    report.push({ name: 'pilot-p12', width, waitS: wait / 1000 })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 1))
console.log(JSON.stringify(report.filter((r) => r.name === 'vitrin' || r.name.startsWith('perf')).map((r) => ({ name: r.name, lang: r.lang, width: r.width, overflowX: r.overflowX, errors: r.errors?.length, cut: r.cut?.length, longTasks: r.longTasks, p50: r.p50, p99: r.p99 }))))
