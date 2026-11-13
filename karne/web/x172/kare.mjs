// X172: at 375 and 1500, EN + TR, tap the box's i and the position's i (CDP mouse) and shoot the open sheet; record the live
// section's title, overflowX and console errors. Usage: node karne/web/x172/kare.mjs <cdp-port> <vite-origin> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9588', origin = 'http://localhost:5588/game', out = 'karne/web/x172'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function tab() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const events = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
    else if (m.method) events.push(m)
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  return { send, close, events }
}
const val = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result.value
const click = async (send, x, y) => {
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, pointerType: 'mouse' })
}
const center = (sel) => `(() => { const e = document.querySelector('${sel}'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } })()`
const sheet = "(() => { const d = document.querySelector('[role=dialog]'); if (!d) return null; return { heads: [...d.querySelectorAll('h3')].map((h) => h.innerText), live: [...d.querySelectorAll('dt')].map((x) => x.innerText).slice(0, 8) } })()"

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    for (const which of ['box', 'position']) {
      const { send, close, events } = await tab()
      await send('Page.enable')
      await send('Runtime.enable')
      await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
      await send('Page.navigate', { url: `${origin}/karne/web/x172/vitrin.html?lang=${lang}` })
      await sleep(3000)
      const desc = await val(send, `document.querySelector('[data-section=${which}] [data-info-id]')?.getAttribute('aria-description') ?? null`)
      const p = await val(send, center(`[data-section=${which}] [data-info-id]`))
      if (p) await click(send, p.x, p.y)
      await sleep(900)
      const s = await val(send, sheet)
      const sw = await val(send, 'document.documentElement.scrollWidth')
      const shot = await send('Page.captureScreenshot', { format: 'png' })
      writeFileSync(join(out, `sheet-${which}-${lang}-${width}.png`), Buffer.from(shot.result.data, 'base64'))
      const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
      report.push({ which, lang, width, overflowX: sw - width, errors, buttonDescription: desc, sheet: s })
      await close()
    }
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 600))
