// X224-web frames: the X224 vitrin (the Server's own P18 scenes at c5d9cf2f on today's real trades, `pencere` filled) at 375 and
// 1500, EN + TR, beside the pilot's frame 2 (pilot-{en,tr}-k2-canli.png, from X216-kare). Per section measured: the three
// cells (label · value), each chip's second line, the «This window» card's rows, horizontal overflow, console errors; a crop
// of the section's top (chips · cells · chart · card) per section, its chart scrolled in and loaded first.
// Usage: node karne/web/x224/kare.mjs <cdp-port> <vite-origin> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9224', origin = 'http://localhost:5224/game', out = 'karne/web/x224'] = process.argv.slice(2)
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
const PROBE = `(() => [...document.querySelectorAll('[data-section]')].filter((s) => s.querySelector('[data-train-p18]')).map((s) => {
  const cells = [...(s.querySelector('[data-p18-cells]')?.children ?? [])].map((c) => [...c.children].map((x) => x.textContent.trim()))
  const chips = [...s.querySelectorAll('[data-p18-chips] button')].map((b) => [b.querySelector('span')?.textContent.trim() ?? b.textContent.trim(), b.querySelector('[data-chip-line]')?.textContent.trim() ?? null])
  const card = s.querySelector('[data-p18-window-card]')
  const rows = card ? [...card.children].map((r) => r.innerText.replace(/\\s+/g, ' ').trim()) : null
  const r = s.getBoundingClientRect()
  return { section: s.dataset.section, cells, chips, card: card?.getAttribute('data-p18-window-card') ?? null, rows, top: r.top + scrollY }
}))()`
const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const t = await tab()
    await t.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 2, mobile: width < 600 })
    await t.send('Page.navigate', { url: `${origin}/karne/web/x224/vitrin.html?lang=${lang}` })
    await sleep(6000)
    const sections = await val(t.send, PROBE)
    for (const s of sections ?? []) {
      // the chart loads on sight: bring the section in, wait for its candles (≤ 6 s)
      await val(t.send, `(async () => { const e = document.querySelector('[data-section=${s.section}] [data-train-chart]'); if (!e) return; e.scrollIntoView({ block: 'center' }); for (let i = 0; i < 60 && e.getAttribute('data-train-chart-candles') === '0'; i++) await new Promise((r) => setTimeout(r, 100)) })()`)
      await sleep(400)
      const shot = await t.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: Math.max(0, s.top), width, height: 760, scale: 1 } })
      if (shot.result?.data) writeFileSync(join(out, `${s.section}-${lang}-${width}.png`), Buffer.from(shot.result.data, 'base64'))
    }
    const ovf = await val(t.send, 'document.documentElement.scrollWidth - innerWidth')
    report.push({ lang, width, overflowX: ovf, errors: t.errors, sections: (sections ?? []).map(({ top, ...x }) => x) })
    await t.close()
    console.log(JSON.stringify(report.at(-1)))
  }
}
writeFileSync(join(out, 'olcum.json'), `${JSON.stringify(report, null, 1)}\n`)
