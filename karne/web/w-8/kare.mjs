// W-8: P09 on the vitrin page at 375 and 1500, EN + TR. The SPACE section is played (CDP tap on 1H: the band moves to
// the server's 1h bar). Every chart is scrolled into view (TrainChart loads on sight). 15 s of headless perf. The pilot
// P09-T012 frames 2–3 beside it (its own live Binance feed). Usage: node karne/web/w-8/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9588', origin = 'http://localhost:5588/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-8'] = process.argv.slice(2)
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
const buttons = (sec) => `[...document.querySelectorAll('[data-section=${sec}] [data-p09-decision]')].map((b) => b.innerText + (b.disabled ? ' (closed)' : ' (open)')).join(' · ')`

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-8/vitrin.html?lang=${lang}` })
    await sleep(3500)
    // The SPACE section is played: 15M → 1H (the band moves to the server's 1h bar), the chart reloads on the new interval.
    const h1 = await val(send, `(() => { const b = document.querySelectorAll('[data-section=space] [role=radio]')[1]; if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
    if (h1) await click(send, h1.x, h1.y)
    await sleep(400)
    const candles = await val(send, showCharts)
    await sleep(1500)
    const probe = await val(send, `({ chartKeys: [...document.querySelectorAll('[data-train-chart]')].map((c) => c.getAttribute('data-train-chart')), readyLock: ${text('[data-section=ready] [data-p09-lock]')}, readyButtons: ${buttons('ready')}, result: ${text('[data-section=result] [data-p09-detail]')}, spaceLock: ${text('[data-section=space] [data-p09-lock]')}, spaceButtons: ${buttons('space')}, fullList: ${text('[data-section=full] section:nth-of-type(2)')}, fullDetail: ${text('[data-section=full] [data-p09-detail]')}, offline: ${text('[data-section=offline] [data-p09-lock]')}, ios: ${text('[data-section=ios] [data-p09-lock]')}, iosDetail: ${text('[data-section=ios] [data-p09-detail]')}, longTasks: window.__lt })`)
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
  await send('Page.navigate', { url: `${origin}/karne/web/w-8/vitrin.html?lang=en` })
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
    const { sw } = await shoot(send, `pilot-p09-${lang}-${width}.png`, width)
    report.push({ name: 'pilot-p09', lang, width, overflowX: sw - width, panel: before, frame3: await val(send, "document.getElementById('gF3')?.innerText.replace(/\\n+/g, ' | ').slice(0, 400) ?? null") })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 1600))
