// X170: the P07 round book on the vitrin page (copied from W-6's runner) at 375 and 1500, EN + TR. On the SERVER · REAL BOOKS round the page is played for real (CDP
// mouse events): ▲ in every column (the middle step), then a tap on the first ladder (the nearest step) — LOCK & SELL
// opens. 15 s of headless perf with the counter running. The pilot P07-A017 frame 2 beside it (its own live Binance
// books, after its PLAY ROUND). Usage: node karne/web/w-6/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9586', origin = 'http://localhost:5586/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-x170'] = process.argv.slice(2)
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
  // The viewport grows to the page height first (a beyond-viewport capture repeated the top on this page).
  await send('Emulation.setDeviceMetricsOverride', { width, height: Math.min(sh, 8000), deviceScaleFactor: 1, mobile: width < 768 })
  await sleep(300)
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}
const click = async (send, x, y) => {
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 })
}
const LT = "window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) } catch {}"
const text = (sel) => `(document.querySelector('${sel}')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 700)`
const center = (sel) => `(() => { const e = document.querySelector('${sel}'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, l: b.left, w: b.width } })()`

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-x170/vitrin.html?lang=${lang}` })
    await sleep(4000)
    const probe = await val(send, `({ book: ${text('[data-section=scorecard] [data-p07-book]')}, section: ${text('[data-p07-scorecard]')}, bookout: ${text('[data-section=bookout]')}, traces: document.querySelectorAll('[data-p07-trace]').length, longTasks: window.__lt })`)
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, ...probe })
    await close()
  }
}
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/w-x170/vitrin.html?lang=en` })
  await sleep(4000)
  const m = await val(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt }) } }; requestAnimationFrame(f) })")
  report.push({ name: 'perf-375-en-15s', ...m })
  await close()
}
// The pilot P07-A017 frame 3, played for real on its own live Binance books: PLAY ROUND, ▲ in each column, LOCK & SELL,
// the 3 s counter and the fill; the viewport after scrolling back up.
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1400, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${resolve(pilots, 'P07-A017-likidite.html')}` })
    await sleep(2500)
    if (lang === 'tr') await val(send, "document.querySelector('[data-lang-btn=tr]')?.click()")
    await val(send, "document.querySelector('button.btn[data-git=k2]')?.click()")
    await sleep(8000)
    await val(send, "document.querySelectorAll('.kol [data-k=up]').forEach((b) => b.click())")
    await sleep(500)
    const lockText = await val(send, "document.getElementById('t-tus')?.innerText")
    await val(send, "document.getElementById('t-tus')?.click()")
    await sleep(10000)
    // Frames 3 and 4 are the pilot's own sections #k3 / #k4: the viewport grows to the page, each section is clipped.
    // The frames sit in the pilot's horizontal strip: each section is scrolled into view and the viewport fitted to it.
    const texts = {}
    for (const k of ['k3', 'k4']) {
      const h = await val(send, `Math.ceil(document.getElementById('${k}').getBoundingClientRect().height)`)
      await send('Emulation.setDeviceMetricsOverride', { width, height: Math.min(h + 8, 8000), deviceScaleFactor: 1, mobile: width < 768 })
      await sleep(300)
      await val(send, `document.getElementById('${k}').scrollIntoView({ block: 'start', inline: 'start' })`)
      await sleep(400)
      const shot = await send('Page.captureScreenshot', { format: 'png' })
      writeFileSync(join(out, `pilot-p07-${k === 'k3' ? 'kare3' : 'kare4'}-${lang}-${width}.png`), Buffer.from(shot.result.data, 'base64'))
      texts[k] = await val(send, `(document.getElementById('${k}').innerText || '').replace(/\\n+/g, ' | ').slice(0, 300)`)
    }
    report.push({ name: 'pilot-p07-kare3-4', lang, width, lockText, ...texts })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 1200))
