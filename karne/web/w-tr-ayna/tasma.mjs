// W-tr-ayna overflow check: the Launch title, the launch button and the Manipulation "launch a token" button, whose
// Turkish grew ("piyasaya sür", KARAR 59 h), at 393 / 768 / 1280, EN and TR. A label overflows when its scroll box is
// wider or taller than one line of its own box. Headless Chrome over CDP.
// Usage: node karne/web/w-tr-ayna/tasma.mjs <port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9352', origin = 'http://localhost:5205', out = 'karne/web/w-tr-ayna'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
let id = 0
const waiting = new Map()
const errors = []
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) }
const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.result.value
await send('Runtime.enable'); await send('Page.enable')
const LABEL = /piyasaya sür|PİYASAYA SÜR|Launch a token|LAUNCH A TOKEN|^\$[A-Z0-9]+ (piyasaya sür|çıkar)$|^Launch \$/
const rows = []
for (const width of [393, 768, 1280]) {
  for (const lang of ['tr', 'en']) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    for (const page of ['launch', 'manipulation']) {
      await send('Page.navigate', { url: `${origin}/fun/${page}?lang=${lang}` })
      await sleep(3500)
      const found = await ev(`(() => [...document.querySelectorAll('h1,h2,button,a')].filter((e) => ${LABEL}.test(e.innerText.trim())).map((e) => { const r = e.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(e).lineHeight) || 20; return { tag: e.tagName, text: e.innerText.trim(), w: Math.round(r.width), h: Math.round(r.height), lines: Math.round((r.height - parseFloat(getComputedStyle(e).paddingTop) - parseFloat(getComputedStyle(e).paddingBottom)) / lh), overflowX: e.scrollWidth > e.clientWidth + 1, offscreen: r.right > innerWidth + 1 } }))()`)
      if (width === 393 || width === 1280) {
        const shot = await send('Page.captureScreenshot', { format: 'png' })
        writeFileSync(join(out, `${page}-${lang}-${width}.png`), Buffer.from(shot.result.data, 'base64'))
      }
      rows.push({ width, lang, page, found })
    }
  }
}
writeFileSync(join(out, 'tasma.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows, errors }, null, 2) + '\n')
for (const r of rows) for (const f of r.found) console.log(r.width, r.lang, r.page, f.tag, JSON.stringify(f.text), `lines=${f.lines}`, f.overflowX ? 'OVERFLOW-X' : '', f.offscreen ? 'OFFSCREEN' : '')
console.log('errors', errors.length)
ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`)
