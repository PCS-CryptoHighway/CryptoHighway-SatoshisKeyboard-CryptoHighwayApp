// M0 side-by-side frame: the same screen (SK › LFK) in the M0 draft, headless Chrome over CDP.
// Usage: node karne/web/w-tr-ayna/m0.mjs <port> <m0 file url> <out> [chip label] [file name]
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9361', url, out = 'karne/web/w-tr-ayna-2', chip = 'SK › LFK', name = 'm0-lfk-393.png'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
let id = 0
const waiting = new Map()
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } }
const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
await send('Page.navigate', { url })
await sleep(3000)
const r1 = await send('Runtime.evaluate', { expression: `(() => { [...document.querySelectorAll('button,a,span,div')].find((e) => e.children.length === 0 && e.textContent.trim() === ${JSON.stringify(chip)})?.click(); return document.body.innerText.split('\\n').filter((l) => /LFK|LFA|Laser|aunch|VEST|atter|Pil|pil/.test(l)).slice(0, 10) })()`, returnByValue: true })
await sleep(2500)
const shot = await send('Page.captureScreenshot', { format: 'png' })
writeFileSync(join(out, name), Buffer.from(shot.result.data, 'base64'))
console.log(JSON.stringify(r1.result.result.value ?? r1.result))
ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`)
