// W-info-x frames: info sheets with KARAR 62 multipliers (UP 3x, 1,0x) and live rows, EN and TR, phone width, headless Chrome over CDP. Opens the ⓘ of a
// live sheet on each page and reads the LIVE VALUES section. Usage: node karne/web/w-info-x/kare.mjs <port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9348', origin = 'http://localhost:5208', out = 'karne/web/w-info-x'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const LIVE_IDS = ['terminal.leverage','terminal.equip','terminal.side','terminal.margin','terminal.costs','terminal.liquidation','terminal.orders','terminal.position','terminal.close','terminal.heat','terminal.history','terminal.leaderboard','forge.recipe','forge.keys','forge.master','forge.transform','forge.hot']
const PAGES = [
  ['arcade', 'arcade.streak'],
  ['terminal', 'terminal.side'],
  ['terminal', 'terminal.leverage'],
  ['streak', 'streak.page'],
]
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
for (const lang of ['en', 'tr']) {
  const s = await session()
  const ev = async (expression) => (await s.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value
  await s.send('Runtime.enable'); await s.send('Page.enable')
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await s.send('Page.navigate', { url: `${origin}/fun/?lang=${lang}` })
  await sleep(1500)
  await ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  for (const [page, info] of PAGES) {
    await s.send('Page.navigate', { url: `${origin}/fun/${page}?lang=${lang}` })
    await sleep(4500)
    const opened = await ev(`(() => { const LIVE = ${JSON.stringify(LIVE_IDS)}; const b = '${info}'.endsWith('.') ? [...document.querySelectorAll('[data-info-id^="${info}"]')].find((e) => LIVE.includes(e.dataset.infoId)) : document.querySelector('[data-info-id="${info}"]'); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0 })); return b.dataset.infoId })()`)
    await sleep(1200)
    const sheet = await ev(`(() => { const t = document.body.innerText; return (t.match(/[^\\n]*(\\b\\d+(?:[.,]\\d+)?x\\b|UP \\S+)[^\\n]*/g) || []).slice(0, 4) })()`)
    const live = await ev(`(() => { const h = [...document.querySelectorAll('h3')].find((e) => /live values|canl. de.erler/i.test(e.textContent)); return h ? h.parentElement.innerText.replace(/\\n+/g, ' | ').slice(0, 400) : null })()`)
    const r = await s.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(out, `${String(opened || info).replace(/\.$/, '')}-${lang}-393.png`), Buffer.from(r.result.data, 'base64'))
    rows.push({ lang, page, info, opened, sheet, live })
  }
  rows.push({ lang, errors: s.errors })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
