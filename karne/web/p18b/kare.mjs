// P18 web birlesik (X195 + X200): the vitrin page at 375 and 1500, EN + TR. Each section is played by a real tap (CDP mouse events):
// WINDOW tap ETH (BTC card open) · CALL tap BTC (ETH card in its call) · WATCH tap SOL (no card). After the taps the script
// reads each section's chips (filled / NEXT / disabled) and the chart's symbol, then shoots. 15 s of headless perf at 375 EN.
// The pilot P18-T095 beside it (its own live Binance feed): frame 2, tap ETH on the symbol tabs (the tab writes at any time).
// Usage: node karne/web/x200/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9594', origin = 'http://localhost:5594/game', pilots = '../icerik/pilotlar', out = 'karne/web/p18b'] = process.argv.slice(2)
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
const at = (sel) => `(() => { const b = document.querySelector('${sel}'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`
const chipsOf = (sec) => `[...document.querySelectorAll('[data-section=${sec}] [data-p18-chips] button')].map((b) => ({ text: b.innerText.replace(/\\n+/g, ' '), filled: b.getAttribute('aria-pressed') === 'true', next: b.hasAttribute('data-chip-next'), disabled: b.disabled, w: Math.round(b.getBoundingClientRect().width), sw: b.scrollWidth, cw: b.clientWidth }))`
const chartOf = (sec) => `(document.querySelector('[data-section=${sec}] [data-train-chart]')?.getAttribute('data-train-chart') ?? '').split('|')[0]`
const showCharts = "(async () => { for (const c of document.querySelectorAll('[data-train-chart]')) { c.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 900)) } window.scrollTo(0, 0); return [...document.querySelectorAll('[data-train-chart]')].map((c) => c.getAttribute('data-train-chart-candles')) })()"
const TAPS = [['window', 1], ['call', 0], ['watch', 2]]

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/p18b/vitrin.html?lang=${lang}` })
    await sleep(3000)
    const before = {}
    const after = {}
    for (const [sec, i] of TAPS) {
      before[sec] = { chips: await val(send, chipsOf(sec)), chart: await val(send, chartOf(sec)) }
      const p = await val(send, at(`[data-section=${sec}] [data-p18-chips] button:nth-child(${i + 1})`))
      if (p) await click(send, p.x, p.y)
      await sleep(400)
      after[sec] = { chips: await val(send, chipsOf(sec)), chart: await val(send, chartOf(sec)), thisWindow: await val(send, `[...document.querySelectorAll('[data-section=${sec}] [data-p18-row]')].filter((r) => /This window|Bu pencere/i.test(r.innerText)).map((r) => r.innerText.replace(/\\n+/g, ' '))[0] ?? null`), strip: await val(send, `document.querySelector('[data-section=${sec}] [data-p18-strip]')?.getAttribute('data-p18-strip') ?? null`), stripState: await val(send, `document.querySelector('[data-section=${sec}] [data-p18-strip-state]')?.innerText ?? null`) }
    }
    const candles = await val(send, showCharts)
    await sleep(1500)
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, candles, before, after, longTasks: await val(send, 'window.__lt') })
    await close()
  }
}
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/p18b/vitrin.html?lang=en` })
  await sleep(3000)
  const candles = await val(send, showCharts)
  await sleep(1500)
  // 15 s of frames: every 1.5 s a chip is tapped (WINDOW: ETH → SOL → BTC …), the page scrolls between taps.
  const m = val(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt }) } }; requestAnimationFrame(f) })")
  for (let i = 0; i < 9; i++) {
    const p = await val(send, at(`[data-section=window] [data-p18-chips] button:nth-child(${(i % 3) + 1})`))
    if (p) await click(send, p.x, p.y)
    await sleep(700)
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 180, y: 400, deltaX: 0, deltaY: i % 2 ? -600 : 600 })
    await sleep(800)
  }
  report.push({ name: 'perf-375-en-15s-taps', candles, ...(await m) })
  await close()
}
// The pilot P18-T095 on its own live Binance feed: frame 2, the ETH tab tapped (S.sel = ETH at any time; :956).
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${resolve(pilots, 'P18-T095-birikimli-fark.html')}` })
    await sleep(2500)
    if (lang === 'tr') await val(send, "document.querySelector('[data-lang-btn=tr]')?.click()")
    await val(send, "document.querySelector('[data-git=k2]')?.click()")
    await sleep(6000)
    const p = await val(send, at('#k2 .sym-tabs button:nth-child(2)'))
    if (p) await click(send, p.x, p.y)
    await sleep(4000)
    await val(send, 'window.scrollTo(0, 0)')
    const { sw } = await shoot(send, `pilot-p18-${lang}-${width}.png`, width)
    report.push({ name: 'pilot-p18', lang, width, overflowX: sw - width, tabs: await val(send, "[...document.querySelectorAll('#k2 .sym-tabs button')].map((b) => (b.classList.contains('on') ? '*' : '') + b.innerText.replace(/\\n+/g, ' '))") })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 1600))
