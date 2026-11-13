// X195-web + X196-web frames: the vitrin (Server scenes WINDOW · RECORD · CALL, no chart) at 375 and 1500, EN + TR. Per section
// measured: the strip state (`data-p18-strip` on/empty), «This window» shown or not, the BOUGHT / SOLD text; the page's
// horizontal overflow and console errors. Before = the W-18 frames (karne/web/w-18/vitrin-*.png: WINDOW strip «FILLING», empty).
// Usage: node karne/web/w-x195/kare.mjs <cdp-port> <vite-origin> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9195', origin = 'http://localhost:5195/game', out = 'karne/web/w-x195'] = process.argv.slice(2)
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
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  await send('Runtime.enable')
  return { send, close, errors }
}
const val = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result.value
const probe = (buPencere) => `(() => [...document.querySelectorAll('[data-section]')].map((s) => ({
  section: s.dataset.section,
  strip: s.querySelector('[data-p18-strip]')?.getAttribute('data-p18-strip') ?? null,
  thisWindow: [...s.querySelectorAll('span,p,div')].some((e) => e.childElementCount === 0 && e.textContent.trim() === ${JSON.stringify(buPencere)}),
  boughtSold: (s.innerText.match(/\\d[\\d.,]* \\/ \\d[\\d.,]*/) ?? [null])[0],
})))()`
const WORD = { en: 'This window', tr: 'Bu pencere' }
const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const t = await tab()
    await t.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 2, mobile: width < 600 })
    await t.send('Page.navigate', { url: `${origin}/karne/web/w-x195/vitrin.html?lang=${lang}` })
    await sleep(3500)
    const [sw, sh] = await val(t.send, '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]')
    const shot = await t.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 9000), scale: 1 } })
    writeFileSync(join(out, `vitrin-${lang}-${width}.png`), Buffer.from(shot.result.data, 'base64'))
    report.push({ lang, width, overflowX: sw - width, errors: t.errors, sections: await val(t.send, probe(WORD[lang])) })
    await t.close()
  }
}
writeFileSync(join(out, 'olcum.json'), `${JSON.stringify(report, null, 1)}\n`)
console.log(JSON.stringify(report.map((r) => ({ l: r.lang, w: r.width, ovf: r.overflowX, err: r.errors.length, s: r.sections }))))
