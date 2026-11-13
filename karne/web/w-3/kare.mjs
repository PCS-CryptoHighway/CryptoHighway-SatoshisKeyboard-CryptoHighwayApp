// W-3: P03 on the vitrin page at 375 and 1500, EN + TR (the LIVE section is the real view against the local API, signed
// out; the FIXTURE sections are Server / iOS pieces), 15 s of headless perf, and the pilot P03-T014 beside it (M0 has no
// player screen). Usage: node karne/web/w-3/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9583', origin = 'http://localhost:5583/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-3'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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

async function shoot(send, file, width) {
  const m = await send('Runtime.evaluate', { returnByValue: true, expression: '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]' })
  const [sw, sh] = m.result.result.value
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 8000), scale: 1 } })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}
const LT = "window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) } catch {}"
const text = (sel) => `(document.querySelector('${sel}')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 500)`

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-3/vitrin.html?lang=${lang}` })
    await sleep(7000)
    const probe = await send('Runtime.evaluate', {
      returnByValue: true,
      expression: `({ live: ${text('[data-section=live]')}, chart: document.querySelector('[data-train-chart]')?.getAttribute('data-train-chart-candles'), watch: ${text('[data-section=watch]')}, call: ${text('[data-section=call]')}, scored: ${text('[data-section=scored]')}, keys: [...document.querySelectorAll('[data-p03-go],[data-p03-wait],[data-p03-pass]')].map((b) => b.innerText), canvases: document.querySelectorAll('canvas').length, longTasks: window.__lt })`,
    })
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, ...probe.result.result.value })
    await close()
  }
}
// Perf (headless, 60 Hz ceiling): 15 s on the vitrin at 375 EN with the live chart ticking — frame intervals and long tasks.
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/w-3/vitrin.html?lang=en` })
  await sleep(7000)
  const m = await send('Runtime.evaluate', {
    returnByValue: true,
    awaitPromise: true,
    expression:
      "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, charts: document.querySelectorAll('[data-train-chart]').length }) } }; requestAnimationFrame(f) })",
  })
  report.push({ name: 'perf-375-en-15s', ...m.result.result.value })
  await close()
}
// The pilot P03-T014 (M0 has no player screen): its opening frame and after it plays on for 10 s (frame 2 / K2 :701 shows
// as the pilot watches live; the round-end frame 5 :843 needs five counted breaks — what shows is what the pilot shows).
for (const width of [375, 1500]) {
  for (const wait of [3000, 13000]) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${join(process.cwd(), pilots, 'P03-T014-kirilim.html')}` })
    await sleep(wait)
    await shoot(send, `pilot-p03-${width}-${wait / 1000}s.png`, width)
    report.push({ name: 'pilot-p03', width, waitS: wait / 1000 })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 900))
