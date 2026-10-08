// W-lang frames: EN and TR, headless Chrome over CDP. The TR run opens through `/?lang=tr` (the dev hop to /fun must
// keep the query). Captures the landing keyboard (key legends), MergeFall (range line, drop chances), Packs (odds)
// and Launch (fee, vesting) and the percents each page shows.
// Usage: node karne/web/w-lang/kare.mjs <cdp-port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9346', origin = 'http://localhost:5206', out = 'karne/web/w-lang'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const listeners = []
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else for (const l of listeners) l(m) }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  return { send, on: (l) => listeners.push(l), close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const ev = async (s, expression) => (await s.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value
const shot = async (s, file) => {
  const r = await s.send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(out, file), Buffer.from(r.result.data, 'base64'))
}
const PCT = `(document.body.innerText.match(/[+-]?%[0-9][0-9.,]*|[+-]?[0-9][0-9.,]*%/g) || [])`

const rows = []
for (const lang of ['en', 'tr']) {
  const s = await session()
  const errors = []
  s.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) })
  await s.send('Runtime.enable'); await s.send('Page.enable')
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })
  const q = lang === 'tr' ? '?lang=tr' : ''
  await s.send('Page.navigate', { url: `${origin}/${q}` })
  await sleep(1500)
  await ev(s, `localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url: `${origin}/${q}` })
  await sleep(4000)
  const landing = await ev(s, `({ href: location.href, html: document.documentElement.lang, kb: document.querySelector('svg.kb')?.getAttribute('lang'), legends: (document.body.innerText.match(/SH.FT|CAPS|ENTER/g) || []), strip: document.body.innerText.split('\\n')[0] })`)
  await shot(s, `landing-${lang}.png`)
  const pages = {}
  for (const p of ['merge-fall', 'packs', 'launch']) {
    await s.send('Page.navigate', { url: `${origin}/fun/${p}${q}` })
    await sleep(4500)
    pages[p] = await ev(s, `({ pct: ${PCT}.slice(0, 16), range: (document.body.innerText.match(/BTC 1[^\\n]*/) || [null])[0], speed: (document.body.innerText.match(/(a row every|her)[^\\n]*/) || [null])[0] })`)
    await shot(s, `${p}-${lang}.png`)
  }
  rows.push({ lang, landing, pages, errors })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
