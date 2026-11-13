// W-16: P16 on the vitrin page at 375 and 1500, EN + TR. The WAITING section is played (a tap on the ETH tab: the chart and
// the triple move to ETH's watch row). Every chart is scrolled into view (TrainChart loads on sight). 15 s of headless perf.
// The pilot P16-T106 beside it (its own live Binance feed: START WATCH → the watch frame).
// Usage: node karne/web/w-16/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9592', origin = 'http://localhost:5592/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-16'] = process.argv.slice(2)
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
const move = async (send, type, x, y, buttons) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'mouse' })
async function drag(send, x0, y0, x1, y1, steps = 12) {
  await move(send, 'mousePressed', x0, y0, 1)
  for (let i = 1; i <= steps; i++) await move(send, 'mouseMoved', x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, 1)
  await move(send, 'mouseReleased', x1, y1, 0)
}

const showCharts = "(async () => { for (const c of document.querySelectorAll('[data-train-chart]')) { c.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 900)) } window.scrollTo(0, 0); return [...document.querySelectorAll('[data-train-chart]')].map((c) => c.getAttribute('data-train-chart-candles')) })()"
const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-16/vitrin.html?lang=${lang}` })
    await sleep(3000)
    const before = await val(send, "document.querySelector('[data-section=waiting] [data-p16-triple]')?.innerText.replace(/\\n+/g, ' | ')")
    const eth = await val(send, "(() => { const b = document.querySelectorAll('[data-section=waiting] [role=tablist] button')[1]; if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()")
    if (eth) await click(send, eth.x, eth.y)
    await sleep(500)
    const candles = await val(send, showCharts)
    await sleep(1500)
    const keys = "[...document.querySelectorAll('[data-section=call] [data-p16-call=live] [data-p16-key]')].map((b) => b.innerText + (b.disabled ? ' (closed)' : ' (open)')).join(' / ')"
    const cut = "[...document.querySelectorAll('#root span, #root p, #root button')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow === 'ellipsis').map((e) => e.innerText.slice(0, 60))"
    const probe = await val(send, `({ call: ${text('[data-section=call] [data-p16-call=live]')}, keys: ${keys}, frozen: ${text('[data-section=call] [data-p16-call=frozen]')}, tabs: ${text('[data-section=call] [role=tablist]')}, tripleBefore: ${JSON.stringify(before)}, tripleAfter: ${text('[data-section=waiting] [data-p16-triple]')}, waiting: ${text('[data-section=waiting] [data-p16-this-candle]')}, ended: ${text('[data-section=ended] [data-p16-call=frozen]')}, offline: ${text('[data-section=offline] [data-p16-offline]')}, karne: ${text('[data-section=karne]')}, cut: ${cut}, longTasks: window.__lt })`)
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
  await send('Page.navigate', { url: `${origin}/karne/web/w-16/vitrin.html?lang=en` })
  await sleep(3000)
  const candles = await val(send, showCharts)
  await sleep(1500)
  // 15 s of frames while the page scrolls through the five sections and back (the countdown ticks once a second).
  const m = val(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, charts: document.querySelectorAll('[data-train-chart]').length, cards: document.querySelectorAll('[data-p16-call]').length }) } }; requestAnimationFrame(f) })")
  for (let i = 0; i < 10; i++) {
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 180, y: 400, deltaX: 0, deltaY: i < 5 ? 900 : -900 })
    await sleep(1200)
  }
  report.push({ name: 'perf-375-en-15s-scroll', candles, ...(await m) })
  await close()
}
// The pilot P16-T106 on its own live Binance feed: START WATCH → the watch frame (frames 1–2; a call opens only at a close).
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${resolve(pilots, 'P16-T106-itki-dort-yol.html')}` })
    await sleep(2500)
    if (lang === 'tr') await val(send, "document.querySelector('[data-lang-btn=tr]')?.click()")
    await val(send, "document.querySelector('[data-git=k2]')?.click()")
    await sleep(10000)
    const { sw } = await shoot(send, `pilot-p16-${lang}-${width}.png`, width)
    report.push({ name: 'pilot-p16', lang, width, overflowX: sw - width, k2: await val(send, "document.getElementById('k2')?.innerText.replace(/\\n+/g, ' | ').slice(0, 600) ?? null"), k4: await val(send, "document.getElementById('k4')?.innerText.replace(/\\n+/g, ' | ').slice(0, 500) ?? null") })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 1400))
