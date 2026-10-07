// Web canli-dil frames: headless Chrome over CDP (Node's own WebSocket), one page per frame (from web6/kare.mjs).
// Usage: node karne/web/canli-dil/kare.mjs <cdp-port> <vite-origin> <out-dir>
// Each frame records: console errors, horizontal overflow, the page lang, the drawn strip / top-bar chip text, every
// live-language word in the drawn page text (must be 0), player requests without a session (must be 0), and a PNG.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9335', origin = 'http://localhost:5205', out = 'karne/web/canli-dil'] = process.argv.slice(2)

const FRAMES = [
  ['landing', '/fun'],
  ['terminal', '/fun/terminal'],
  ['manipulation', '/fun/manipulation'],
  ['events', '/fun/events'],
]
const YASAK = /simulat|simülasyon|simulasyon|simüle|SİMÜLE|(?<!\p{L})simule|SİMÜL|SIMÜL|(?<!\p{L})(?:demo|demos|DEMO|sim|SIM|stale|STALE)(?!\p{L})|bayat|BAYAT|replayed price|tekrar oynatılmış/giu
const VIEWS = [
  ['393', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true }],
  ['desktop', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }],
  // The chip grew (VIRTUAL $ -> LIVE DATA · VIRTUAL $): sm (chip appears) and xl (the nav appears) are the tight widths.
  ['768', { width: 768, height: 1024, deviceScaleFactor: 1, mobile: false }],
  ['1280', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }],
]
const LANGS = ['en', 'tr']
// Requests that need a player: none may leave while nobody is signed in.
const PLAYER_ONLY = /\/sk\/(wallet|forge|packs|terminal\/(quote|positions|trades|board|privacy|signing-key)|keyboard|lfk\/(me|items)|marketplace)|\/users\/[^/]+\/items/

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
      if (process.env.KARE_ONLY && !new RegExp(process.env.KARE_ONLY).test(`${name}-${lang}-${view}`)) continue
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
      await sleep(7000)
      const probe = await s.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `(() => {
          const chip = [...document.querySelectorAll('header span')].find((e) => /VIRTUAL|SANAL/.test(e.textContent || ''))
          const strip = [...document.querySelectorAll('div.fixed span')].find((e) => /VIRTUAL|SANAL/i.test(e.textContent || ''))
          const visible = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'
          return {
            overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
            headerClipped: (() => { const h = document.querySelector('header > div'); if (!h) return null; const r = h.getBoundingClientRect(); return h.scrollWidth > h.clientWidth + 1 || [...h.querySelectorAll('*')].some((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > r.right + 1) }) })(),
            navWrapped: [...document.querySelectorAll('header nav > *')].some((e) => e.getBoundingClientRect().height > 30),
            htmlLang: document.documentElement.lang,
            chip: chip ? { text: chip.innerText, shown: visible(chip) } : null,
            strip: strip ? { text: strip.innerText, shown: visible(strip) } : null,
            path: location.pathname + location.search,
            text: document.body.innerText,
          }
        })()`,
      })
      const v = probe.result.result.value
      const shot = await s.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
      const file = `${name}-${lang}-${view}.png`
      writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
      const playerRequests = api.filter((u) => PLAYER_ONLY.test(u))
      const words = [...new Set(v.text.match(YASAK) ?? [])]
      report.push({ file, path: v.path, htmlLang: v.htmlLang, headerClipped: v.headerClipped, navWrapped: v.navWrapped, chip: v.chip, strip: v.strip, liveLanguageWords: words, consoleErrors, overflow: v.overflow, playerRequests, chars: v.text.length })
      await s.close()
    }
if (!process.env.KARE_ONLY) writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
const bad = report.filter((r) => r.consoleErrors.length || r.overflow || r.headerClipped || r.navWrapped || r.playerRequests.length || r.liveLanguageWords.length)
console.log(`${report.length} frames · header clipped ${report.filter((r) => r.headerClipped).length} · nav wrapped ${report.filter((r) => r.navWrapped).length} · console errors ${report.reduce((n, r) => n + r.consoleErrors.length, 0)} · overflow ${report.filter((r) => r.overflow).length} · player requests ${report.reduce((n, r) => n + r.playerRequests.length, 0)} · live-language words ${report.reduce((n, r) => n + r.liveLanguageWords.length, 0)}`)
for (const r of report) console.log(' ', r.file, r.htmlLang, JSON.stringify(r.chip), JSON.stringify(r.strip), r.chars)
for (const r of bad) console.log('  !', r.file, JSON.stringify({ e: r.consoleErrors, o: r.overflow, p: r.playerRequests, w: r.liveLanguageWords }))
