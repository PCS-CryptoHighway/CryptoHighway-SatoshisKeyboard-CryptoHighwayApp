// Web Blok 239 frames (copied from Blok 220 kare.mjs, unchanged logic): the real Manipulation screen reading the game server, EN + TR, 393 wide.
// Two Vite dev servers: one forwards /sk-api to the local game server (port 3000, no session in this browser: the
// player calls are not made and the card says the server keeps it). OFFLINE needs a session: without one the shared
// poll (api/poll.ts) asks nothing, so a closed port shows the same signed-out line; not framed here.
// No stand-in data is served anywhere: what the frame shows is what the app drew from those two answers.
// Usage: node kare.mjs <liveOrigin> <offlineOrigin> <cdpPort> <outDir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [live, offline, port, out] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(tab.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let seq = 0
const waiting = new Map()
const errors = []
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
})
const cdp = (method, params = {}) => new Promise((r) => { const id = ++seq; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
const evaluate = async (expression) => (await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value

await cdp('Runtime.enable')
await cdp('Page.enable')
await cdp('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })

const SCENES = [
  { name: 'manip-live-signedout', origin: live, state: 'signed-out' },
]
const rows = []
let script = null
for (const lang of ['en', 'tr']) {
  for (const s of SCENES) {
    if (script) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: script })
    script = (await cdp('Page.addScriptToEvaluateOnNewDocument', {
      source: `try { localStorage.setItem('sk.lang', '${lang}'); localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true') } catch {}`,
    })).result.identifier
    errors.length = 0
    await cdp('Page.navigate', { url: `${s.origin}/fun/manipulation?lang=${lang}` })
    await sleep(6000)
    const card = await evaluate(`(() => { const el = document.querySelector('[data-server-state]'); el?.scrollIntoView({ block: 'center' }); return el ? { state: el.dataset.serverState, text: el.textContent } : null })()`)
    await sleep(500)
    const text = await evaluate('document.body.innerText')
    const overflow = await evaluate('Math.max(0, document.documentElement.scrollWidth - window.innerWidth)')
    const shot = await cdp('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(out, `${s.name}-${lang}-393.png`), Buffer.from(shot.result.data, 'base64'))
    rows.push({ name: s.name, lang, want: s.state, card, saysNoToken: /NO TOKEN ON THE MARKET YET|PİYASADA HENÜZ TOKEN YOK/.test(text), standInBook: /ORDER BOOK · IN-GAME|EMİR DEFTERİ · OYUN İÇİ/.test(text), overflow, errors: [...errors] })
  }
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ live, offline, rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`)
ws.close()
