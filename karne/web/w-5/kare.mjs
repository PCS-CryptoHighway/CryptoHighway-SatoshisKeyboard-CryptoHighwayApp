// W-5: P06 on the vitrin page at 375 and 1500, EN + TR (the LIVE section is the real view against the local API, signed
// out; the FIXTURE sections are the Server's own output on its vector S3), real clicks with CDP mouse events (a coin, the
// plan pick, START → the server's answer; LEAVE twice → TAP AGAIN, then the server's answer), 15 s of headless perf, and the
// pilot P06-Y012 beside it (M0 has no player screen). Usage: node karne/web/w-5/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9585', origin = 'http://localhost:5585/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-5'] = process.argv.slice(2)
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
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 9000), scale: 1 } })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}
// A real click: the element scrolled into view, then a CDP mouse press + release at its centre.
async function click(send, selector) {
  const at = await value(send, `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, disabled: !!e.disabled } })()`)
  if (!at) return { clicked: false, why: 'not found' }
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, pointerType: 'mouse' })
  return { clicked: true, disabled: at.disabled }
}
const LT = "window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) } catch {}"
const text = (sel) => `(document.querySelector('${sel}')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 700)`

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
    await send('Page.navigate', { url: `${origin}/karne/web/w-5/vitrin.html?lang=${lang}` })
    await sleep(7000)
    // A chart loads only on screen (TrainChart's IntersectionObserver): each is brought into view once, then back to the top.
    for (let i = 0; i < 2; i++) {
      await value(send, `document.querySelectorAll('[data-train-chart]')[${i}]?.scrollIntoView({ block: 'center' })`)
      await sleep(3500)
    }
    await value(send, 'window.scrollTo(0, 0)')
    await sleep(500)
    const probe = await value(send, `({ live: ${text('[data-section=live]')}, run: ${text('[data-section=run]')}, scorecard: ${text('[data-section=scorecard]')}, charts: [...document.querySelectorAll('[data-train-chart]')].map((c) => c.getAttribute('data-train-chart-candles')), lock: document.querySelector('[data-p06-lock]')?.getAttribute('data-p06-lock') ?? null, canvases: document.querySelectorAll('canvas').length, longTasks: window.__lt })`)
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    // LIVE: pick ETH, then SPREAD, then START (the server answers: signed out → the account line).
    const coin = await click(send, '[data-section=live] [data-p06-setup] [role=radiogroup] button[aria-label=ETH]')
    await sleep(600)
    const pickSel = `[data-section=live] [data-p06-setup] [role=radiogroup]:last-of-type button[aria-label=${lang === 'tr' ? 'PARÇALI' : 'SPREAD'}]`
    const pickAt = await value(send, `(() => { const g = [...document.querySelectorAll('[data-section=live] [data-p06-setup] [role=radiogroup]')].at(-1); const b = [...(g?.querySelectorAll('button') ?? [])].at(-1); if (b) b.setAttribute('data-kare-pick', '1'); return !!b })()`)
    const pick = pickAt ? await click(send, '[data-kare-pick]') : { clicked: false }
    await sleep(600)
    const afterPick = await value(send, `({ lock: document.querySelector('[data-p06-lock]')?.getAttribute('data-p06-lock') ?? null, startDisabled: document.querySelector('[data-section=live] [data-p06-start]')?.disabled ?? null })`)
    const start = await click(send, '[data-section=live] [data-p06-start]')
    await sleep(2500)
    const afterStart = await value(send, text('[data-section=live]'))
    await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(await value(send, 'document.documentElement.scrollHeight'), 9000), scale: 1 } }).then((x) => writeFileSync(join(out, `etkilesim-${lang}-${width}.png`), Buffer.from(x.result.data, 'base64')))
    // RUN: LEAVE once → TAP AGAIN; twice → the server's answer.
    await click(send, '[data-section=run] [data-p06-leave]')
    await sleep(400)
    const leave1 = await value(send, `document.querySelector('[data-section=run] [data-p06-leave]')?.innerText ?? null`)
    await click(send, '[data-section=run] [data-p06-leave]')
    await sleep(1500)
    const leave2 = await value(send, text('[data-section=run]'))
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, ...probe, clicks: { coin, pick, afterPick, start, afterStart, leave1, leave2 } })
    await close()
  }
}
// Perf (headless, 60 Hz ceiling): 15 s on the vitrin at 375 EN with the live chart ticking — frame intervals and long tasks.
{
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 1, mobile: true })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: LT })
  await send('Page.navigate', { url: `${origin}/karne/web/w-5/vitrin.html?lang=en` })
  await sleep(7000)
  const m = await value(send, "new Promise((done) => { window.__lt = []; const d = []; let last = performance.now(); const end = last + 15000; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); const q = (p) => Math.round(d[Math.min(d.length - 1, Math.floor(p * d.length))] * 10) / 10; done({ frames: d.length, p50: q(0.5), p90: q(0.9), p99: q(0.99), max: Math.round(d[d.length - 1] * 10) / 10, longTasks: window.__lt, charts: document.querySelectorAll('[data-train-chart]').length }) } }; requestAnimationFrame(f) })")
  report.push({ name: 'perf-375-en-15s', ...m })
  await close()
}
// The pilot P06-Y012 (M0 has no player screen): its opening frame and after 10 s.
for (const width of [375, 1500]) {
  for (const wait of [3000, 13000]) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${join(process.cwd(), pilots, 'P06-Y012-zamana-yayma.html')}` })
    await sleep(wait)
    await shoot(send, `pilot-p06-${width}-${wait / 1000}s.png`, width)
    report.push({ name: 'pilot-p06', width, waitS: wait / 1000 })
    await close()
  }
}
// The pilot's kare 2 (plan setup): its own SET UP button pressed with a real click (kare 4 needs a finished live campaign
// in the pilot — not reached here).
for (const width of [375, 1500]) {
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
  await send('Page.navigate', { url: `file://${join(process.cwd(), pilots, 'P06-Y012-zamana-yayma.html')}` })
  await sleep(3000)
  const marked = await value(send, "(() => { const b = [...document.querySelectorAll('button')].find((x) => /SET UP/i.test(x.innerText)); if (b) b.setAttribute('data-kare-setup', '1'); return !!b })()")
  const c = marked ? await click(send, '[data-kare-setup]') : { clicked: false }
  await sleep(4000)
  await value(send, 'window.scrollTo(0, 0)')
  await shoot(send, `pilot-p06-kare2-${width}.png`, width)
  report.push({ name: 'pilot-p06-kare2', width, click: c, head: await value(send, "document.body.innerText.slice(0, 400).replace(/\\n+/g, ' | ')") })
  await close()
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 1400))
