// Web-3 frames: headless Chrome over CDP (Node's own WebSocket), one page per frame.
// Usage: node karne/web/web3/kare.mjs <cdp-port> <vite-origin> <out-dir>
// Each frame records: console errors, horizontal overflow, the server states drawn (data-server-state), the
// economy/terminal requests that left (none may leave without a session), and a PNG.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9334', origin = 'http://localhost:5202', out = 'karne/web/web3'] = process.argv.slice(2)

const FRAMES = [
  ['terminal-fun', '/fun/terminal'],
  ['terminal-ranked', '/fun/terminal?mode=ranked'],
  ['forge', '/fun/forge'],
  ['packs', '/fun/packs'],
  ['inventory', '/fun/inventory'],
  ['wallet', '/fun/wallet'],
]
const VIEWS = [
  ['393', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true }],
  ['desktop', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }],
]
const LANGS = ['en', 'tr']
// Requests that need a player: none may leave while nobody is signed in.
const PLAYER_ONLY = /\/sk\/(wallet|forge|packs|terminal\/(quote|positions|trades|board|privacy|signing-key))|\/users\/[^/]+\/items/

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const listeners = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m)
      waiting.delete(m.id)
    } else for (const l of listeners) l(m)
  }
  const send = (method, params = {}) =>
    new Promise((r) => {
      id += 1
      waiting.set(id, r)
      ws.send(JSON.stringify({ id, method, params }))
    })
  return { send, on: (l) => listeners.push(l), close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}

const report = []
for (const [name, path] of FRAMES)
  for (const [view, metrics] of VIEWS)
    for (const lang of LANGS) {
      const s = await session()
      const consoleErrors = []
      const api = []
      s.on((m) => {
        if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails.text)
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
        if (m.method === 'Network.requestWillBeSent' && /\/sk-api\//.test(m.params.request.url)) api.push(m.params.request.url.replace(/^.*\/sk-api/, ''))
      })
      await s.send('Runtime.enable')
      await s.send('Network.enable')
      await s.send('Emulation.setDeviceMetricsOverride', metrics)
      if (metrics.mobile) await s.send('Emulation.setTouchEmulationEnabled', { enabled: true })
      const sep = path.includes('?') ? '&' : '?'
      await s.send('Page.enable')
      await s.send('Page.navigate', { url: `${origin}${path}${sep}lang=${lang}` })
      await sleep(6000)
      const probe = await s.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `({
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          states: [...new Set([...document.querySelectorAll('[data-server-state]')].map((e) => e.getAttribute('data-server-state')))],
          marginKeys: document.querySelectorAll('[data-share]').length,
          giftButton: document.querySelectorAll('[data-gift-pack]').length,
          privacyBoxes: document.querySelectorAll('[data-server-privacy]').length,
          materials: document.querySelectorAll('[data-material]').length,
          path: location.pathname + location.search,
          text: document.body.innerText.slice(0, 4000),
        })`,
      })
      const v = probe.result.result.value
      const shot = await s.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
      const file = `${name}-${lang}-${view}.png`
      writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
      const playerRequests = api.filter((u) => PLAYER_ONLY.test(u))
      report.push({ file, path: v.path, consoleErrors, overflow: v.overflow, serverStates: v.states, marginKeys: v.marginKeys, giftButton: v.giftButton, privacyBoxes: v.privacyBoxes, materials: v.materials, playerRequests, api: [...new Set(api)] })
      await s.close()
    }
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
const bad = report.filter((r) => r.consoleErrors.length || r.overflow || r.playerRequests.length)
console.log(`${report.length} frames · console errors ${report.reduce((n, r) => n + r.consoleErrors.length, 0)} · overflow ${report.filter((r) => r.overflow).length} · player requests ${report.reduce((n, r) => n + r.playerRequests.length, 0)}`)
for (const r of bad) console.log('  !', r.file, JSON.stringify({ e: r.consoleErrors, o: r.overflow, p: r.playerRequests }))
