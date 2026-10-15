// Web Blok 213 frames: headless Chrome over CDP (Node's own WebSocket), one page per frame, EN + TR.
// Usage: node karne/web/w-ayna-213/kare.mjs <cdp-port> <vite-origin> <out-dir>
// Each frame records console errors, horizontal overflow, whether the block's lines are drawn, and a PNG.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9413', origin = 'http://localhost:5213', out = 'karne/web/w-ayna-213'] = process.argv.slice(2)
const FRAMES = [
  ['forge', '/fun/forge', { en: ["An on-chain perps exchange's cap", "50x is Hyperliquid's cap"], tr: ['Zincir üstü kaldıraçlı borsanın tavanı', "50x, Hyperliquid'in tavanı", "125x, Binance, OKX ve Bitget'in tavanı"] }],
  ['vote', '/fun/vote', { en: ['Bar: on-chain oracle price · verified on the swap router'], tr: ['Bar: on-chain oracle price · verified on the swap router'] }],
  ['terminal', '/fun/terminal', { en: ['Stop-loss, take-profit and trailing stop are optional'], tr: ['Zarar durdur, kâr al ve izleyen stop isteğe bağlıdır'] }],
]
const VIEWS = [
  ['393', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true }],
  ['desktop', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }],
]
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
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  return { send, on: (l) => listeners.push(l), close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}

const report = []
for (const [name, path, want] of FRAMES)
  for (const [view, metrics] of VIEWS)
    for (const lang of ['en', 'tr']) {
      const s = await session()
      const errors = []
      s.on((m) => {
        if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
      })
      await s.send('Runtime.enable')
      await s.send('Page.enable')
      await s.send('Emulation.setDeviceMetricsOverride', metrics)
      // The first-launch notice is accepted the way a player does once (store/legal.ts key), then the page loads.
      await s.send('Page.navigate', { url: `${origin}${path}?lang=${lang}` })
      await sleep(1500)
      await s.send('Runtime.evaluate', { expression: `localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')` })
      await s.send('Page.navigate', { url: `${origin}${path}?lang=${lang}` })
      await sleep(6000)
      const probe = (await s.send('Runtime.evaluate', { returnByValue: true, expression: `({ overflow: document.documentElement.scrollWidth > window.innerWidth + 1, text: document.body.innerText, h: document.documentElement.scrollHeight })` })).result.result.value
      const drawn = Object.fromEntries(want[lang].map((w) => [w, probe.text.includes(w)]))
      const curly = (probe.text.match(/’/g) ?? []).length
      await s.send('Emulation.setDeviceMetricsOverride', { ...metrics, height: Math.min(probe.h, 6000) })
      await sleep(500)
      const shot = await s.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })
      const file = `${name}-${lang}-${view}.png`
      writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
      report.push({ frame: name, lang, view, file, overflow: probe.overflow, consoleErrors: errors, drawn, curlyApostrophes: curly })
      await s.close()
    }
writeFileSync(join(out, 'kare.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(r.frame, r.lang, r.view, 'overflow', r.overflow, 'errors', r.consoleErrors.length, 'curly', r.curlyApostrophes, JSON.stringify(r.drawn))
