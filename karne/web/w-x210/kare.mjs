// X210-web frames: the reload test on the REAL P18 screen (karne/web/w-x210/vitrin.tsx), EN + TR, 375 + 1500.
//   1 run sf-1 open: tap ETH (the NEXT choice on a BTC card) → chips + the local record   (frame «secim»)
//   2 reload the page → chips + record                                                      (frame «yenileme»)
//   3 another run sf-2 (open): this record is not read, nor removed                         (chips only)
//   4 run sf-1 finished (the P18 scorecard): the record is removed
// Before = the same vitrin on the base without X210 (the record never exists, the reload drops the choice).
// Usage: node karne/web/w-x210/kare.mjs <cdp-port> <vite-origin> <out-dir> <tag: once|sonra>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9210', origin = 'http://localhost:5210/game', out = 'karne/web/w-x210', tag = 'sonra'] = process.argv.slice(2)
const KEY = 'sk:p18.siradakiSecim'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function tab() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails.text)
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  await send('Runtime.enable')
  return { send, close, errors }
}
const val = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result.value
const CHIPS = `(() => ({ chips: [...document.querySelectorAll('[data-p18-chips] button')].map((b) => b.innerText.replace(/\\s+/g, ' ').trim() + (b.getAttribute('aria-pressed') === 'true' || /border-accent|bg-accent/.test(b.className) ? ' [on]' : '')), record: localStorage.getItem(${JSON.stringify(KEY)}), scorecard: !!document.querySelector('[data-p18-scorecard]') }))()`
const shootChips = async (t, name, width) => {
  const r = await val(t.send, "(() => { const e = document.querySelector('[data-section=run]'); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + scrollX, y: b.top + scrollY, w: b.width } })()")
  if (!r) return
  const shot = await t.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: r.x, y: Math.max(0, r.y - 30), width: Math.min(r.w, width), height: 420, scale: 1 } })
  if (shot.result?.data) writeFileSync(join(out, name), Buffer.from(shot.result.data, 'base64'))
}
const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const t = await tab()
    await t.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 2, mobile: width < 600 })
    const url = (q) => `${origin}/karne/web/w-x210/vitrin.html?lang=${lang}&${q}`
    await t.send('Page.navigate', { url: url('sefer=sf-1') })
    await sleep(4000)
    await val(t.send, `localStorage.removeItem(${JSON.stringify(KEY)})`)
    await t.send('Page.reload')
    await sleep(4000)
    const r = { lang, width, start: await val(t.send, CHIPS) }
    const eth = await val(t.send, "(() => { const b = document.querySelectorAll('[data-p18-chips] button')[1]; if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()")
    if (eth) for (const type of ['mousePressed', 'mouseReleased']) await t.send('Input.dispatchMouseEvent', { type, x: eth.x, y: eth.y, button: 'left', clickCount: 1 })
    await sleep(800)
    r.tapped = await val(t.send, CHIPS)
    await shootChips(t, `${tag}-secim-${lang}-${width}.png`, width)
    await t.send('Page.reload')
    await sleep(4000)
    r.reloaded = await val(t.send, CHIPS)
    await shootChips(t, `${tag}-yenileme-${lang}-${width}.png`, width)
    await t.send('Page.navigate', { url: url('sefer=sf-2') })
    await sleep(4000)
    r.otherRun = await val(t.send, CHIPS)
    await t.send('Page.navigate', { url: url('sefer=sf-1&durum=BITTI') })
    await sleep(4000)
    r.finished = await val(t.send, CHIPS)
    r.errors = t.errors
    await t.close()
    report.push(r)
    console.log(JSON.stringify(r))
  }
}
writeFileSync(join(out, `olcum-${tag}.json`), `${JSON.stringify(report, null, 1)}\n`)
