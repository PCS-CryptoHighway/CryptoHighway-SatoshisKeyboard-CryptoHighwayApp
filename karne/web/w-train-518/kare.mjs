// Blok 518: the web Train screens (root · lessons · player P02) at 375 and 1500, EN + TR, and M0's Train screen beside them.
// Usage: node karne/web/w-train-518/kare.mjs <cdp-port> <vite-origin> <m0-origin> <out-dir>
// Signed out (no test session in this browser) every Train read is not made: the frames show the honest account line.
// The flag-closed line (404 → "closed") needs a signed-in player against a server with SK_TRAIN_ENABLED off: not measured here.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9518', origin = 'http://localhost:5518', m0 = 'http://localhost:8518', out = 'karne/web/w-train-518'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function tab() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  return { send, close }
}

async function shoot(send, file, width) {
  const m = await send('Runtime.evaluate', { returnByValue: true, expression: '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]' })
  const [sw, sh] = m.result.result.value
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 4000), scale: 1 } })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}

const PAGES = [
  ['kok', '/fun/train'],
  ['dersler', '/fun/train/lessons'],
  ['oynatici', '/fun/train/lessons/P02'],
]
const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    for (const [name, path] of PAGES) {
      const { send, close } = await tab()
      await send('Page.enable')
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
      await send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true') } catch {}" })
      await send('Page.navigate', { url: `${origin}${path}?lang=${lang}` })
      await sleep(4500)
      const text = await send('Runtime.evaluate', { returnByValue: true, expression: "(document.querySelector('main')?.innerText ?? '').replace(/\\n+/g, ' | ').slice(0, 400)" })
      const { sw } = await shoot(send, `${name}-${lang}-${width}.png`, width)
      report.push({ name, lang, width, overflowX: sw - width, text: text.result.result.value })
      await close()
    }
  }
}
// M0: the same screen (#nav [data-open=train]).
for (const width of [375, 1500]) {
  const { send, close } = await tab()
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
  await send('Page.navigate', { url: `${m0}/ch-sk-m0.html` })
  await sleep(2500)
  const r = await send('Runtime.evaluate', { returnByValue: true, expression: "(() => { const b = document.querySelector('#nav [data-open=train]') ?? document.querySelector('[data-open=train]'); b?.click(); return !!b })()" })
  await sleep(1200)
  await shoot(send, `m0-train-${width}.png`, width)
  report.push({ name: 'm0', width, clicked: r.result.result.value })
  await close()
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r))
