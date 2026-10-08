// W10 (KARAR 62 static text) frames: the terminal dock's default slot leverage and the Arcade desk's "if it wins" line,
// EN and TR, phone width. Usage: node karne/web/web-feragat/kare-w10.mjs <cdp-port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9341', origin = 'http://localhost:5203', out = 'karne/web/web-feragat'] = process.argv.slice(2)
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
const shotOf = async (s, file, selectorJs) => {
  const rect = await ev(s, `(() => { const el = ${selectorJs}; if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: Math.max(0, r.x + scrollX - 8), y: Math.max(0, r.y + scrollY - 8), width: r.width + 16, height: r.height + 16 } })()`)
  if (!rect) return false
  await sleep(300)
  const r = await s.send('Page.captureScreenshot', { format: 'png', clip: { ...rect, scale: 1 }, captureBeyondViewport: true })
  writeFileSync(join(out, file), Buffer.from(r.result.data, 'base64'))
  return true
}

const rows = []
for (const lang of ['en', 'tr']) {
  const s = await session()
  const errors = []
  s.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) })
  await s.send('Runtime.enable'); await s.send('Page.enable')
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await s.send('Page.navigate', { url: `${origin}/fun/terminal?lang=${lang}` })
  await sleep(1200)
  await ev(s, `localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url: `${origin}/fun/terminal?lang=${lang}` })
  await sleep(4500)
  const dockJs = `document.querySelector('[data-server-state]')`
  const dock = await ev(s, `(() => { const d = ${dockJs}; return d ? d.innerText.replace(/\\s+/g, ' ').slice(0, 260) : null })()`)
  const dockShot = await shotOf(s, `w10-dock-${lang}-393.png`, dockJs)
  await s.send('Page.navigate', { url: `${origin}/fun/arcade?lang=${lang}` })
  await sleep(5000)
  const ifWins = await ev(s, `(() => { const t = document.body.innerText; const m = t.match(/[^\\n]*(if it wins|kazanırsa)[^\\n]*/); const s2 = t.match(/(UP|DOWN|YUKARI|AŞAĞI)[^\\n]{0,4}\\d+x/); return { ifWins: m ? m[0] : null, streak: s2 ? s2[0] : null, payout: (t.match(/[▲▼] [0-9.,]+x/g) || []).slice(0, 2) } })()`)
  const arcadeShot = await shotOf(s, `w10-arcade-${lang}-393.png`, `[...document.querySelectorAll('span')].find((e) => /if it wins|kazanırsa/.test(e.innerText))?.closest('button,section,div')`)
  rows.push({ lang, dock, dockShot, arcade: ifWins, arcadeShot, errors })
  await s.close()
}
writeFileSync(join(out, 'kare-w10.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
