// W-11: P11 on the vitrin page at 375 and 1500, EN + TR (the VIEW section is the real view against the local API, signed out;
// the FIXTURE sections are the Server's own output on its real P11 vector), a real click with CDP mouse events (the 1M candle
// key → the preview asks again, signed out → the account line; the running round's keys are locked), 15 s of headless perf,
// and the pilot P11-T130 beside it (M0 has no player screen). Usage: node karne/web/w-11/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9611', origin = 'http://localhost:5611/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-11'] = process.argv.slice(2)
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
async function click(send, selector) {
  const at = await value(send, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, disabled: !!e.disabled } })()`)
  if (!at) return { clicked: false, why: 'not found' }
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, pointerType: 'mouse' })
  return { clicked: true, disabled: at.disabled }
}
const LT = "window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) } catch {}"
const text = (sel) => `(document.querySelector('${sel}')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 900)`
// Each cut element: wider content than its box (a truncated label or value would hide a piece).
const CUT = "[...document.querySelectorAll('[data-vitrin] span, [data-vitrin] p')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText.slice(0, 40))"

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-11/vitrin.html?lang=${lang}` })
    await sleep(7000)
    // A chart loads only on screen (TrainChart's IntersectionObserver): each is brought into view once, then back to the top.
    for (let i = 0; i < 2; i++) {
      await value(send, `document.querySelectorAll('[data-train-chart]')[${i}]?.scrollIntoView({ block: 'center' })`)
      await sleep(3500)
    }
    await value(send, 'window.scrollTo(0, 0)')
    await sleep(500)
    const probe = await value(send, `({ view: ${text('[data-section=view]')}, preview: ${text('[data-section=preview]')}, run: ${text('[data-section=run]')}, scorecard: ${text('[data-section=scorecard]')}, done: ${text('[data-section=done]')}, charts: [...document.querySelectorAll('[data-train-chart]')].map((c) => c.getAttribute('data-train-chart-candles')), key: document.querySelector('[data-section=view] [data-p01-key]')?.getAttribute('data-p01-key') ?? null, runRadiosDisabled: [...document.querySelectorAll('[data-section=run] [role=radio]')].map((b) => b.disabled), cut: ${CUT}, canvases: document.querySelectorAll('canvas').length, longTasks: window.__lt })`)
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    // VIEW: the 1M candle key (a real click) → the choice moves, the preview asks again (signed out → account).
    const before = await value(send, `[...document.querySelectorAll('[data-section=view] [role=radio]')].map((b) => b.getAttribute('aria-checked'))`)
    const candle = await click(send, `[data-section=view] [role=radio][aria-label="${lang === 'tr' ? '1DK' : '1M'}"]`)
    await sleep(2500)
    const after = await value(send, `({ checked: [...document.querySelectorAll('[data-section=view] [role=radio]')].map((b) => b.getAttribute('aria-checked')), chart: document.querySelector('[data-section=view] [data-train-chart]')?.getAttribute('data-train-chart-candles') ?? null, view: ${text('[data-section=view]')} })`)
    // the running round's candle keys: a click on a locked key changes nothing
    const locked = await click(send, `[data-section=run] [role=radio][aria-label="${lang === 'tr' ? '15DK' : '15M'}"]`)
    await sleep(400)
    const runAfter = await value(send, `[...document.querySelectorAll('[data-section=run] [role=radio]')].map((b) => b.getAttribute('aria-checked'))`)
    await value(send, 'window.scrollTo(0, 0)')
    await shoot(send, `etkilesim-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, ...probe, clicks: { before, candle, after, locked, runAfter } })
    await close()
  }
}
// Perf (headless, 60 Hz ceiling): 15 s on the vitrin at 375 EN with both live charts ticking — frame intervals and long tasks.
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/w-11/vitrin.html?lang=en` })
  await sleep(7000)
  await value(send, `document.querySelectorAll('[data-train-chart]')[0]?.scrollIntoView({ block: 'center' })`)
  await sleep(3000)
  const m = await value(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, charts: document.querySelectorAll('[data-train-chart]').length, canvases: document.querySelectorAll('canvas').length }) } }; requestAnimationFrame(f) })")
  report.push({ name: 'perf-375-en-15s', ...m })
  await close()
}
// The pilot P11-T130 (M0 has no player screen): its opening frame and after 10 s.
for (const width of [375, 1500]) {
  for (const wait of [3000, 13000]) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${join(process.cwd(), pilots, 'P11-T130-ucret-r.html')}` })
    await sleep(wait)
    await shoot(send, `pilot-p11-${width}-${wait / 1000}s.png`, width)
    report.push({ name: 'pilot-p11', width, waitS: wait / 1000 })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 1))
console.log(JSON.stringify(report.map((r) => ({ name: r.name, lang: r.lang, width: r.width, overflowX: r.overflowX, errors: r.errors?.length, cut: r.cut?.length, longTasks: r.longTasks, p50: r.p50, p99: r.p99 }))))
