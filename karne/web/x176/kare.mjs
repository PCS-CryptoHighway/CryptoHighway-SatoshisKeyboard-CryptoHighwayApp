// X176: the P09 scorecard + the «LAST 4H» label on the vitrin page at 375 and 1500, EN + TR; the FULL section is played
// (CDP tap on 1H: the label follows the band to the server's 1h bar). Every chart is scrolled into view (TrainChart loads on sight). 15 s of headless perf. The pilot
// P09-T012 frames 2–3 beside it (its own live Binance feed). Usage: node karne/web/x176/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9589', origin = 'http://localhost:5589/game', pilots = '../icerik/pilotlar', out = 'karne/web/x176'] = process.argv.slice(2)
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
const val = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result.value
async function shoot(send, file, width) {
  const [sw, sh] = await val(send, '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]')
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 9000), scale: 1 } })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}
const click = async (send, x, y) => {
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, pointerType: 'mouse' })
}
const LT = "window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) } catch {}"
const text = (sel) => `(document.querySelector('${sel}')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 700)`
const showCharts = "(async () => { for (const c of document.querySelectorAll('[data-train-chart]')) { c.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 900)) } window.scrollTo(0, 0); return [...document.querySelectorAll('[data-train-chart]')].map((c) => c.getAttribute('data-train-chart-candles')) })()"

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/x176/vitrin.html?lang=${lang}` })
    await sleep(3500)
    await val(send, showCharts)
    await sleep(1500)
    const label = (sec) => `(() => { const l = document.querySelector('[data-section=${sec}] [data-p09-band-label]'); const c = document.querySelector('[data-section=${sec}] [data-train-chart]'); if (!l || !c) return null; const a = l.getBoundingClientRect(), b = c.getBoundingClientRect(); return { text: l.innerText, x: Math.round(a.left - b.left), y: Math.round(a.top - b.top), inside: a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom } })()`
    const label15 = await val(send, label('full'))
    const h1 = await val(send, `(() => { const b = document.querySelectorAll('[data-section=full] [role=radio]')[1]; if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
    if (h1) await click(send, h1.x, h1.y)
    await sleep(2500)
    const label1h = await val(send, label('full'))
    const candles = await val(send, showCharts)
    await sleep(1000)
    const probe = await val(send, `({ label15: ${JSON.stringify(null)}, fullCard: ${text('[data-section=full] [data-p09-scorecard]')}, resultCard: ${text('[data-section=result] [data-p09-scorecard]')}, seri: ${text('[data-section=seri] [data-train-scorecard]')}, void: ${text('[data-section=void] [data-p09-scorecard]')}, ikinci: ${text('[data-section=ikinci] [data-p09-scorecard]')}, longTasks: window.__lt })`)
    probe.label15 = label15
    probe.label1h = label1h
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, candles, ...probe })
    await close()
  }
}
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/x176/vitrin.html?lang=en` })
  await sleep(3500)
  const candles = await val(send, showCharts)
  await sleep(1500)
  const m = await val(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, charts: document.querySelectorAll('[data-train-chart]').length, canvases: document.querySelectorAll('canvas').length }) } }; requestAnimationFrame(f) })")
  report.push({ name: 'perf-375-en-15s', candles, ...m })
  await close()
}
// The pilot P09-T012 frames 2–3 on its own live Binance feed: READ THE MARKET → wait for the box → TREND → frame 3.
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${resolve(pilots, 'P09-T012-trend-yatay.html')}` })
    await sleep(2500)
    if (lang === 'tr') await val(send, "document.querySelector('[data-lang-btn=tr]')?.click()")
    await val(send, "document.getElementById('g1Basla')?.click()")
    await sleep(9000)
    const before = await val(send, "document.getElementById('gPanel')?.innerText.replace(/\\n+/g, ' | ').slice(0, 400) ?? null")
    await val(send, "document.querySelector('#gPanel [data-act=trend]:not([disabled])')?.click()")
    await sleep(1500)
    const { sw } = await shoot(send, `pilot-p09-karne-${lang}-${width}.png`, width)
    report.push({ name: 'pilot-p09', lang, width, overflowX: sw - width, panel: before, frame4: await val(send, "document.getElementById('k4')?.innerText.replace(/\\n+/g, ' | ').slice(0, 400) ?? null"), frame5: await val(send, "document.getElementById('k5')?.innerText.replace(/\\n+/g, ' | ').slice(0, 400) ?? null") })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 1600))
