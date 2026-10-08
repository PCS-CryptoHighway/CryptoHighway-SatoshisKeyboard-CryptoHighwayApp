// W-tr-ayna play check: TR LFK reflex run for ~8 s (Space to start, the lit key pressed each tick), headless CDP.
// Usage: node karne/web/w-tr-ayna/oyna.mjs <port> <origin> <out>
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
const key = async (k, code) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text: k === ' ' ? ' ' : k }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code }) }
await send('Runtime.enable'); await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })
await send('Page.navigate', { url: `${origin}/fun/?lang=tr` }); await sleep(1500)
await ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
await send('Page.navigate', { url: `${origin}/fun/lfk?lang=tr` }); await sleep(4000)
await key(' ', 'Space'); await sleep(500)
const t0 = Date.now()
let presses = 0
while (Date.now() - t0 < 8000) {
  const lit = await ev(`(() => { const e = document.querySelector('[data-lit="true"], .lit, [data-state="lit"]'); return e ? (e.getAttribute('data-key') || e.textContent.trim()) : null })()`)
  if (lit && lit.length === 1) { await key(lit.toLowerCase(), 'Key' + lit.toUpperCase()); presses += 1 }
  await sleep(120)
}
const text = await ev(`document.body.innerText.split('\\n').filter((l) => /SÜRE|SKOR|KOMBO|isabet|LFK/.test(l)).slice(0, 12)`)
const shot = await send('Page.captureScreenshot', { format: 'png' })
writeFileSync(join(out, 'lfk-oyun-tr-1280.png'), Buffer.from(shot.result.data, 'base64'))
const res = { presses, text, errors }
writeFileSync(join(out, 'oyna.json'), JSON.stringify(res, null, 2) + '\n')
console.log(JSON.stringify(res, null, 1))
ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`)
