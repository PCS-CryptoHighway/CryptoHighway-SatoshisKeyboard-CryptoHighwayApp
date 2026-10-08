// MergeFall played in TR for a few seconds (Space starts, arrows move, Space drops): the speed line, the drop chances
// and the score while a run is live. Usage: node karne/web/w-lang/oyna-mf.mjs <cdp-port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9346', origin = 'http://localhost:5206', out = 'karne/web/w-lang'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
let id = 0
const waiting = new Map()
const errors = []
ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) }
const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value
const key = async (k, code, vk) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: vk }) }
await send('Runtime.enable'); await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })
await send('Page.navigate', { url: `${origin}/fun/merge-fall?lang=tr` })
await sleep(1500)
await ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
await send('Page.navigate', { url: `${origin}/fun/merge-fall?lang=tr` })
await sleep(4500)
await key(' ', 'Space', 32)
const samples = []
for (let i = 0; i < 6; i++) {
  await sleep(1500)
  await key(i % 2 ? 'ArrowLeft' : 'ArrowRight', i % 2 ? 'ArrowLeft' : 'ArrowRight', i % 2 ? 37 : 39)
  if (i === 3) await key(' ', 'Space', 32)
  samples.push(await ev(`(() => { const t = document.body.innerText; return { speed: (t.match(/her [^\\n]*sıra/) || [null])[0], range: (t.match(/BTC 1 dk[^\\n]*/) || [null])[0], score: (t.match(/PUAN\\s*\\n?\\s*([0-9.]+)/) || [null, null])[1], merges: (t.match(/[0-9.]+ birleşme/) || [null])[0] } })()`))
}
const r = await send('Page.captureScreenshot', { format: 'png' })
writeFileSync(join(out, 'merge-fall-tr-oyun.png'), Buffer.from(r.result.data, 'base64'))
writeFileSync(join(out, 'oyna-mf.json'), JSON.stringify({ at: new Date().toISOString(), samples, errors }, null, 2) + '\n')
console.log(JSON.stringify({ samples, errors }, null, 1))
ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`)
