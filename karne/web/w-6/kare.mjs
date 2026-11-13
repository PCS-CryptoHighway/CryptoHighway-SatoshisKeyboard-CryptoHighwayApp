// W-6: P07 on the vitrin page at 375 and 1500, EN + TR. On the SERVER · REAL BOOKS round the page is played for real (CDP
// mouse events): ▲ in every column (the middle step), then a tap on the first ladder (the nearest step) — LOCK & SELL
// opens. 15 s of headless perf with the counter running. The pilot P07-A017 frame 2 beside it (its own live Binance
// books, after its PLAY ROUND). Usage: node karne/web/w-6/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9586', origin = 'http://localhost:5586/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-6'] = process.argv.slice(2)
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
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 8000), scale: 1 } })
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
    await send('Page.navigate', { url: `${origin}/karne/web/w-6/vitrin.html?lang=${lang}` })
    await sleep(4000)
    const before = await val(send, `({ lock: document.querySelector('[data-section=real] [data-p07-primary=lock]')?.disabled, text: ${text('[data-section=real]')} })`)
    const cols = await val(send, "[...document.querySelectorAll('[data-section=real] [data-p07-column]')].map((c) => c.getAttribute('data-p07-column'))")
    for (const s of cols) {
      const p = await val(send, center(`[data-section=real] [data-p07-column=${s}] [data-p07-step=up]`))
      if (p) await click(send, p.x, p.y)
      await sleep(150)
    }
    const lad = await val(send, center(`[data-section=real] [data-p07-column=${cols[0]}] [data-p07-ladder]`))
    if (lad) await click(send, lad.l + lad.w * 0.62, lad.y)
    await sleep(400)
    await val(send, 'window.scrollTo(0, 0)')
    const after = await val(send, `({ lock: document.querySelector('[data-section=real] [data-p07-primary=lock]')?.disabled, guesses: [...document.querySelectorAll('[data-section=real] [data-p07-guess-text]')].map((e) => e.innerText), stairs: document.querySelectorAll('[data-section=real] [data-p07-stair]').length, guessLines: document.querySelectorAll('[data-section=real] [data-p07-guess]').length })`)
    const probe = await val(send, `({ offline: ${text('[data-section=offline]')}, counter: ${text('[data-section=counter] [data-p07-counter]')}, reading: ${text('[data-section=reading]')}, head: ${text('[data-section=head]')}, longTasks: window.__lt })`)
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, before, columns: cols, after, ...probe })
    await close()
  }
}
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/w-6/vitrin.html?lang=en` })
  await sleep(4000)
  const m = await val(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, svgs: document.querySelectorAll('svg').length, charts: document.querySelectorAll('[data-train-chart]').length }) } }; requestAnimationFrame(f) })")
  report.push({ name: 'perf-375-en-15s', ...m })
  await close()
}
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${resolve(pilots, 'P07-A017-likidite.html')}` })
    await sleep(2500)
    if (lang === 'tr') await val(send, "document.querySelector('[data-lang-btn=tr]')?.click()")
    await val(send, "document.querySelector('button.btn[data-git=k2]')?.click()")
    await sleep(9000)
    // Frame 2 lives in the pilot's phone at the top of the page: the viewport after scrolling back up.
    await val(send, 'window.scrollTo(0, 0)')
    await sleep(300)
    const shot = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(out, `pilot-p07-kare2-${lang}-${width}.png`), Buffer.from(shot.result.data, 'base64'))
    report.push({ name: 'pilot-p07-kare2', lang, width, lockButton: await val(send, "(() => { const b = document.getElementById('t-tus'); return b ? { text: b.innerText, visible: b.offsetParent != null } : null })()"), columns: await val(send, "document.querySelectorAll('.kol').length") })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 1200))
