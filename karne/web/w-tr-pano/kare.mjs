// W-tr-pano frames (KARAR 59 n): the screens whose Turkish leaderboard "board" became "tablo", EN and TR at phone width,
// headless Chrome over CDP. Each page: find the role line, scroll it into view, shoot, read every board line on the page
// and measure horizontal overflow. Usage: node kare.mjs <port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9380', origin = 'http://127.0.0.1:5208', out = 'karne/web/w-tr-pano'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const PAGES = ['leaderboards', 'arcade', 'terminal']
const LINE = /\b(board|tablo|tahta|pano)/i
async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result?.value
  await send('Runtime.enable'); await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  return { send, ev, errors, close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const rows = []
for (const lang of ['en', 'tr']) {
  const s = await session()
  await s.send('Page.navigate', { url: `${origin}/fun/?lang=${lang}` })
  await sleep(1500)
  await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  for (const page of PAGES) {
    await s.send('Page.navigate', { url: `${origin}/fun/${page}?lang=${lang}` })
    await sleep(5000)
    const lines = await s.ev(`(() => { const re = ${LINE}; const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.textContent.trim(); if (t && re.test(t) && n.parentElement.offsetParent !== null) out.push(t.slice(0, 160)) } return [...new Set(out)] })()`)
    await s.ev(`(() => { const re = ${LINE}; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (re.test(n.textContent) && n.parentElement.offsetParent !== null && !n.parentElement.closest('nav, header')) { n.parentElement.scrollIntoView({ block: 'center' }); return true } } return false })()`)
    await sleep(500)
    const overflow = await s.ev(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
    const r = await s.send('Page.captureScreenshot', { format: 'png' })
    const png = `${page}-${lang}-393.png`
    writeFileSync(join(out, png), Buffer.from(r.result.data, 'base64'))
    rows.push({ lang, page, lines, overflow, png })
  }
  rows.push({ lang, errors: s.errors })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
