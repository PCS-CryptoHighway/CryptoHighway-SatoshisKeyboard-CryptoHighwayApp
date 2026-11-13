// W-10: P10 on the vitrin page at 375 and 1500, EN + TR. The READY section is played (R5, pointer vs the page): a
// VERTICAL pull on the slider (must stay the page's scroll: the value stays «—»), then a HORIZONTAL drag (the value moves,
// the key opens). 15 s of headless perf. The pilot P10-Y014 frames 2–3 beside it (its own live Binance feed: BTC/PAXG →
// OPEN → the slider → LOCK). Usage: node karne/web/w-10/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9590', origin = 'http://localhost:5590/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-10'] = process.argv.slice(2)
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
const _unused = "(async () => { for (const c of document.querySelectorAll('[data-train-chart]')) { c.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 900)) } window.scrollTo(0, 0); return [...document.querySelectorAll('[data-train-chart]')].map((c) => c.getAttribute('data-train-chart-candles')) })()"
const key = (sec) => `(() => { const b = document.querySelector('[data-section=${sec}] [data-p10-key]'); return b ? b.innerText + (b.disabled ? ' (closed)' : ' (open)') : null })()`
const move = async (send, type, x, y, buttons) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'mouse' })
async function drag(send, x0, y0, x1, y1, steps = 12) {
  await move(send, 'mousePressed', x0, y0, 1)
  for (let i = 1; i <= steps; i++) await move(send, 'mouseMoved', x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, 1)
  await move(send, 'mouseReleased', x1, y1, 0)
}
const sliderBox = "(() => { const s = document.querySelector('[data-section=ready] [role=slider]'); s.scrollIntoView({ block: 'center' }); const r = s.getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width } })()"
const sliderState = "({ slider: document.querySelector('[data-section=ready] [data-p10-slider]')?.getAttribute('data-p10-slider'), lock: document.querySelector('[data-section=ready] [data-p10-lock]')?.getAttribute('data-p10-lock'), scrollY: Math.round(window.scrollY) })"

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-10/vitrin.html?lang=${lang}` })
    await sleep(3000)
    // R5: a vertical pull first (the page's), then a horizontal drag to ~70 % (the slider's).
    const b = await val(send, sliderBox)
    await sleep(300)
    const before = await val(send, sliderState)
    await drag(send, b.x + b.w * 0.5, b.y, b.x + b.w * 0.52, b.y + 140)
    await sleep(300)
    const afterVertical = await val(send, sliderState)
    const b2 = await val(send, sliderBox)
    await sleep(300)
    await drag(send, b2.x + b2.w * 0.5, b2.y, b2.x + b2.w * 0.7, b2.y + 3)
    await sleep(300)
    const afterHorizontal = await val(send, sliderState)
    await val(send, 'window.scrollTo(0, 0)')
    await sleep(300)
    const probe = await val(send, `({ readyKey: ${key('ready')}, readyLock: ${text('[data-section=ready] [data-p10-lock]')}, measured: ${text('[data-section=measured] [data-p10-measure]')}, measuredBook: ${text('[data-section=measured] [data-p10-book]')}, waitingLock: ${text('[data-section=waiting] [data-p10-lock]')}, waitingBook: ${text('[data-section=waiting] [data-p10-book]')}, void: ${text('[data-section=void] [data-p10-book]')}, offline: ${text('[data-section=offline] [data-p10-lock]')}, offlineChart: ${text('[data-section=offline] [data-p10-chart]')}, ios: ${text('[data-section=ios] [data-p10-lock]')}, twoLines: document.querySelectorAll('[data-train-two-lines=on]').length, longTasks: window.__lt })`)
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, r5: { before, afterVertical, afterHorizontal }, ...probe })
    await close()
  }
}
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/w-10/vitrin.html?lang=en` })
  await sleep(3000)
  // 15 s of frames while the slider is dragged back and forth (the only moving part of P10: the lines do not tick).
  const b = await val(send, sliderBox)
  const m = val(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, svgs: document.querySelectorAll('[data-train-two-lines=on] svg').length, canvases: document.querySelectorAll('canvas').length }) } }; requestAnimationFrame(f) })")
  for (let i = 0; i < 6; i++) await drag(send, b.x + b.w * (i % 2 ? 0.9 : 0.1), b.y, b.x + b.w * (i % 2 ? 0.1 : 0.9), b.y + 2, 30)
  report.push({ name: 'perf-375-en-15s-drag', ...(await m) })
  await close()
}
// The pilot P10-Y014 frames 2–3 on its own live Binance feed: BTC / PAXG → OPEN → wait for both series → slider → LOCK.
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${resolve(pilots, 'P10-Y014-korelasyon.html')}` })
    await sleep(2500)
    if (lang === 'tr') await val(send, "document.querySelector('[data-lang-btn=tr]')?.click()")
    await val(send, "document.querySelector('[data-secici=a] [data-s=BTCUSDT]')?.click(); document.querySelector('[data-secici=b] [data-s=PAXGUSDT]')?.click(); document.getElementById('ac')?.click()")
    await sleep(9000)
    await val(send, "(() => { const r = document.getElementById('kaydir'); if (!r || r.disabled) return; r.value = '8'; r.dispatchEvent(new Event('input', { bubbles: true })) })()")
    await sleep(500)
    const panel = await val(send, "document.getElementById('k2')?.innerText.replace(/\\n+/g, ' | ').slice(0, 500) ?? null")
    await val(send, "document.getElementById('kilit')?.click()")
    await sleep(1500)
    const { sw } = await shoot(send, `pilot-p10-${lang}-${width}.png`, width)
    report.push({ name: 'pilot-p10', lang, width, overflowX: sw - width, panel, frame3: await val(send, "document.getElementById('k3')?.innerText.replace(/\\n+/g, ' | ').slice(0, 500) ?? null") })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 1200))
