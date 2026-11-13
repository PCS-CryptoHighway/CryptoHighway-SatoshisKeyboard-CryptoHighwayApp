// W-14 frames: the P14 vitrin at 375 and 1500, EN + TR (headless Chrome over CDP, the dev server against the local API),
// the pilot P14-Y032 beside it, and 15 s of headless perf. Per frame: the sections' text, overflow, cut text, console errors,
// long tasks, the run chart's candle count.
// Usage: node karne/web/w-14/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9614', origin = 'http://localhost:5614/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-14'] = process.argv.slice(2)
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
const value = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result?.value
async function shoot(send, file, width) {
  const [sw, sh] = await value(send, '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]')
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 12000), scale: 1 } })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}
const CUT = "[...document.querySelectorAll('[data-vitrin] span, [data-vitrin] p')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText.slice(0, 40))"
const LT = "window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) } catch {}"
const text = (sel) => `(document.querySelector('${sel}')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 700)`
const PROBE = `({ setup: ${text('[data-section=setup]')}, picked: ${text('[data-section=setup-picked]')}, run: ${text('[data-section=run]')}, scorecard: ${text('[data-section=scorecard]')}, chart: document.querySelector('[data-train-chart]')?.getAttribute('data-train-chart-candles') ?? null, canvases: document.querySelectorAll('canvas').length })`

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-14/vitrin.html?lang=${lang}` })
    await sleep(6000)
    await value(send, `document.querySelector('[data-train-chart]')?.scrollIntoView({ block: 'center' })`)
    await sleep(5000)
    await value(send, 'window.scrollTo(0, 0)')
    await sleep(400)
    const probe = await value(send, PROBE)
    const cut = await value(send, CUT)
    const longTasks = await value(send, 'window.__lt')
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, cut, errors, longTasks, ...probe })
    await close()
  }
}
// Perf (headless, 60 Hz ceiling): 15 s on the vitrin at 375 EN with the run chart on screen.
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/w-14/vitrin.html?lang=en` })
  await sleep(6000)
  await value(send, `document.querySelector('[data-train-chart]')?.scrollIntoView({ block: 'center' })`)
  await sleep(3000)
  const m = await value(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, charts: document.querySelectorAll('[data-train-chart]').length }) } }; requestAnimationFrame(f) })")
  report.push({ name: 'perf-375-en-15s', ...m })
  await close()
}
// The pilot P14-Y032 (M0 has no player screen): its opening frame.
for (const width of [375, 1500]) {
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
  await send('Page.navigate', { url: `file://${join(process.cwd(), pilots, 'P14-Y032-degerleme-hizi.html')}` })
  await sleep(4000)
  await shoot(send, `pilot-p14-${width}.png`, width)
  report.push({ name: 'pilot-p14', width })
  await close()
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 1))
console.log(JSON.stringify(report.map((r) => ({ name: r.name, lang: r.lang, width: r.width, overflowX: r.overflowX, cut: r.cut?.length, errors: r.errors?.length, longTasks: r.longTasks, chart: r.chart, p50: r.p50, p99: r.p99 }))))
