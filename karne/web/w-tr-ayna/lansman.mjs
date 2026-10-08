// W-tr-ayna Launch flow (TR + EN): connect a wallet in the app bar, launch a token with 20% vesting, then read the feed
// card and the detail panel (VESTED %20, creator line). Headless Chrome over CDP, 393 wide.
// Usage: node karne/web/w-tr-ayna/lansman.mjs <port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9352', origin = 'http://localhost:5205', out = 'karne/web/w-tr-ayna'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  return { send, errors, close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const rows = []
for (const lang of ['tr', 'en']) {
  const s = await session()
  const ev = async (expression) => (await s.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value
  // A real pointer at the element's centre (the app listens to pointerdown).
  const tap = async (re) => {
    const box = await ev(`(() => { const e = [...document.querySelectorAll('button,[role=button],a')].find((b) => ${re}.test(b.innerText.trim())); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, text: e.innerText.trim() } })()`)
    if (!box) return null
    for (const type of ['mousePressed', 'mouseReleased']) await s.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 })
    await sleep(700)
    return box.text
  }
  const typeInto = async (placeholderRe, text) => {
    const ok = await ev(`(() => { const e = [...document.querySelectorAll('input')].find((i) => ${placeholderRe}.test(i.placeholder + ' ' + (i.getAttribute('aria-label') ?? '') + ' ' + (i.name ?? ''))); if (!e) return false; e.focus(); return true })()`)
    if (ok) await s.send('Input.insertText', { text })
    return ok
  }
  const shot = async (name) => { const r = await s.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')); return name }
  await s.send('Runtime.enable'); await s.send('Page.enable')
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await s.send('Page.navigate', { url: `${origin}/fun/?lang=${lang}` }); await sleep(1500)
  await ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url: `${origin}/fun/launch?lang=${lang}` }); await sleep(4000)
  const steps = {}
  steps.connect = await tap(/^(Connect|Bağla)$/)
  steps.passkey = await tap(/^Passkey/)
  steps.confirm = await tap(/^(Evet, passkey|Yes, create)/i)
  await sleep(8000)
  steps.done = await tap(/^(Tamam|Done|Kapat|Close|Devam|Continue)$/)
  await sleep(1500)
  steps.wallet = await ev(`document.body.innerText.includes('Lansman için cüzdan bağla') || document.body.innerText.includes('Connect a wallet to launch') ? 'not connected' : 'connected'`)
  steps.ticker = await ev(`document.querySelectorAll('input')[1]?.value ?? null`)
  steps.vest = await tap(/^(%20|20%)$/)
  steps.launch = await tap(/^\$[A-Z0-9]+ /)
  await sleep(4000)
  steps.feedLines = await ev(`document.body.innerText.split('\\n').filter((l) => /VESTED|vested|yaratıcı|senden|by you|by /i.test(l)).slice(0, 12)`)
  await shot(`launch-akis-${lang}-393.png`)
  steps.open = await tap(new RegExp(steps.ticker ?? 'NONE'))
  await sleep(2500)
  steps.detailLines = await ev(`document.body.innerText.split('\\n').filter((l) => /VESTED|vested|yaratıcı|senden|by you|by /i.test(l)).slice(0, 12)`)
  await shot(`launch-detay-${lang}-393.png`)
  rows.push({ lang, steps, errors: s.errors })
  await s.close()
}
writeFileSync(join(out, 'lansman.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
