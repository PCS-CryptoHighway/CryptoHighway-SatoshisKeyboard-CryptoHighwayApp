// W-7: P08 on the vitrin page at 375 and 1500, EN + TR. Frame 1 is played for real (CDP mouse events): SHORT, then $250
// (no Server preview for SHORT 25x $250 → «—», OPEN waits), then a tap at the slider's right end (50x → the Server's SHORT
// 50x $250 preview, OPEN opens). Every chart is scrolled into view (TrainChart loads on sight). 15 s of headless perf. The
// pilot P08-T004 beside it (its own live Binance perp feed). Usage: node karne/web/w-7/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9587', origin = 'http://localhost:5587/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-7'] = process.argv.slice(2)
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
const text = (sel) => `(document.querySelector('${sel}')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 900)`
const rect = (sel) => `(() => { const e = document.querySelector('${sel}'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, l: b.left, w: b.width } })()`
const openState = `(() => { const b = document.querySelector('[data-section=box] [data-p08-primary=open]'); return { text: b?.innerText, disabled: b?.disabled, size: document.querySelector('[data-section=box] [data-p08-cell=size]')?.innerText.replace(/\\n/g, ' '), liq: document.querySelector('[data-section=box] [data-p08-cell=liq]')?.innerText.replace(/\\n/g, ' ') } })()`
const showCharts = "(async () => { for (const c of document.querySelectorAll('[data-train-chart]')) { c.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 900)) } window.scrollTo(0, 0); return [...document.querySelectorAll('[data-train-chart]')].map((c) => c.getAttribute('data-train-chart-candles')) })()"

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-7/vitrin.html?lang=${lang}` })
    await sleep(3500)
    const steps = [{ step: 'defaults', ...(await val(send, openState)) }]
    const short = await val(send, rect("[data-section=box] [role=radio][aria-label=SHORT]"))
    if (short) await click(send, short.x, short.y)
    await sleep(200)
    steps.push({ step: 'SHORT', ...(await val(send, openState)) })
    const m250 = await val(send, `(() => { const e = [...document.querySelectorAll('[data-section=box] [role=radio]')].find((b) => /250/.test(b.getAttribute('aria-label') ?? '')); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } })()`)
    if (m250) await click(send, m250.x, m250.y)
    await sleep(200)
    steps.push({ step: '$250', ...(await val(send, openState)) })
    const sl = await val(send, rect('[data-section=box] [role=slider]'))
    if (sl) await click(send, sl.l + sl.w - 1, sl.y)
    await sleep(300)
    steps.push({ step: 'slider right end', ...(await val(send, openState)) })
    const candles = await val(send, showCharts)
    await sleep(1500)
    const probe = await val(send, `({ position: ${text('[data-section=position] [data-p08-row]')}, offline: ${text('[data-section=offline] [data-p08-row]')}, liquidating: ${text('[data-section=liquidating] [data-p08-row]')}, funding: ${text('[data-section=funding]')}, longTasks: window.__lt })`)
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, steps, candles, ...probe })
    await close()
  }
}
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/w-7/vitrin.html?lang=en` })
  await sleep(3500)
  const candles = await val(send, showCharts)
  await sleep(1500)
  const m = await val(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, charts: document.querySelectorAll('[data-train-chart]').length, canvases: document.querySelectorAll('canvas').length }) } }; requestAnimationFrame(f) })")
  report.push({ name: 'perf-375-en-15s', candles, ...m })
  await close()
}
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${resolve(pilots, 'P08-T004-tasfiye.html')}` })
    await sleep(2500)
    if (lang === 'tr') await val(send, "document.querySelector('[data-lang-btn=tr]')?.click()")
    await sleep(8000)
    const { sw } = await shoot(send, `pilot-p08-${lang}-${width}.png`, width)
    report.push({ name: 'pilot-p08', lang, width, overflowX: sw - width, openButton: await val(send, "document.querySelector('[data-k=openb]')?.innerText ?? null") })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 1600))
