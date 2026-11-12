// Blok 574: the Train shared pieces (W-C ledger · W-D scorecard · W-F widgets) on the vitrin page at 375 and 1500, EN + TR,
// and the pilots' same pieces beside them (P05-T030 ledger and card, P08-T004 position card; M0 has no player screen).
// Usage: node karne/web/w-574/kare.mjs <cdp-port> <vite-origin> <pilot-dir> <out-dir>
// The vitrin draws iOS contract fixtures (fikstur.json), not live data: the player screen needs a signed-in test
// account, which this browser does not have (518 precedent) → the live frame is not measured here.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9574', origin = 'http://localhost:5574/game', pilots = '../icerik/pilotlar', out = 'karne/web/w-574'] = process.argv.slice(2)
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

async function shoot(send, file, width) {
  const m = await send('Runtime.evaluate', { returnByValue: true, expression: '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]' })
  const [sw, sh] = m.result.result.value
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 6000), scale: 1 } })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Performance.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    // long tasks over the page's life, read back after the frame
    await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) } catch {}" })
    await send('Page.navigate', { url: `${origin}/karne/web/w-574/vitrin.html?lang=${lang}` })
    await sleep(4000)
    const probe = await send('Runtime.evaluate', {
      returnByValue: true,
      expression:
        "({ text: (document.querySelector('main')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 1600), ledgerRows: document.querySelectorAll('[data-train-ledger] > li').length, scorecards: document.querySelectorAll('[data-train-scorecard]').length, teacher: document.querySelectorAll('[data-train-teacher] p').length, longTasks: window.__lt })",
    })
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).length
    report.push({ name: 'vitrin', lang, width, overflowX: sw - width, errors, ...probe.result.result.value })
    await close()
  }
}
// The pilots, as they load (their ledger and card fill as the pilot plays live; the opening frame is what loads alone).
for (const [name, file] of [['pilot-p05', 'P05-T030-gec-giris.html'], ['pilot-p08', 'P08-T004-tasfiye.html']]) {
  for (const width of [375, 1500]) {
    const { send, close } = await tab()
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `file://${join(process.cwd(), pilots, file)}` })
    await sleep(6000)
    await shoot(send, `${name}-${width}.png`, width)
    report.push({ name, width })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify({ ...r, text: r.text?.slice(0, 160) }))
