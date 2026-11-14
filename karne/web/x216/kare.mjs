// X216-web frames: the P18 vitrin (karne/web/w-18, the Server's own scenes) — the «This window» row in the WINDOW and WATCH
// sections, EN + TR at 375 and 1500: its value text (digits after the decimal mark) and a crop of the row. Before = the base
// without X216 (0…2 digits), after = this branch (fixed 2).
// Usage: node karne/web/x216/kare.mjs <cdp-port> <vite-origin> <out-dir> <tag: once|sonra>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9216', origin = 'http://localhost:5216/game', out = 'karne/web/x216', tag = 'sonra'] = process.argv.slice(2)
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
const WORD = { en: 'This window', tr: 'Bu pencere' }
const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const t = await tab()
    await t.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 2, mobile: width < 600 })
    await t.send('Page.navigate', { url: `${origin}/karne/web/w-18/vitrin.html?lang=${lang}` })
    await sleep(5000)
    const rows = await val(t.send, `[...document.querySelectorAll('[data-section]')].flatMap((s) => [...s.querySelectorAll('span')].filter((e) => e.childElementCount === 0 && e.textContent.trim() === ${JSON.stringify(WORD[lang])}).map((e) => { const v = e.parentElement.lastElementChild.textContent.trim(); const r = e.parentElement.getBoundingClientRect(); return { section: s.dataset.section, value: v, decimals: (v.split(${JSON.stringify(lang === 'tr' ? ',' : '.')})[1] ?? '').length, rect: { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height } } }))`)
    const first = rows?.[0]
    if (first) {
      const shot = await t.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: Math.max(0, first.rect.y - 60), width, height: 140, scale: 1 } })
      if (shot.result?.data) writeFileSync(join(out, `${tag}-${lang}-${width}.png`), Buffer.from(shot.result.data, 'base64'))
    }
    const ovf = await val(t.send, 'document.documentElement.scrollWidth - innerWidth')
    report.push({ lang, width, rows: (rows ?? []).map(({ rect, ...x }) => x), overflowX: ovf, errors: t.errors })
    await t.close()
    console.log(JSON.stringify(report.at(-1)))
  }
}
writeFileSync(join(out, `olcum-${tag}.json`), `${JSON.stringify(report, null, 1)}\n`)
