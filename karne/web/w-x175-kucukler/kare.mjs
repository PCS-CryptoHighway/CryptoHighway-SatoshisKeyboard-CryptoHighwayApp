// X175 · X174 · X169 frames: the vitrin at 375 and 1500, EN + TR (headless Chrome over CDP, the dev server against the local
// API). Per frame: the drawn lines, the colour class each money / failure line carries, horizontal overflow, cut text,
// console errors; the two P06 run charts' candle counts at load and after 20 s of live ticks (a past run must not grow).
// Usage: node karne/web/w-x175-kucukler/kare.mjs <cdp-port> <vite-origin> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9675', origin = 'http://localhost:5675/game', out = 'karne/web/w-x175-kucukler'] = process.argv.slice(2)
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
const value = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result?.value
async function shoot(send, file, width) {
  const [sw, sh] = await value(send, '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]')
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 12000), scale: 1 } })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}
const CUT = "[...document.querySelectorAll('[data-vitrin] span, [data-vitrin] p')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText.slice(0, 40))"
const PROBE = `({
  x175: [...document.querySelectorAll('[data-answer]')].map((d) => ({ failure: d.getAttribute('data-answer'), line: d.querySelector('[role=status]')?.innerText ?? null, cls: d.querySelector('[role=status]')?.className ?? null })),
  x174: [...document.querySelectorAll('[data-section=x174] [data-train-scorecard] span')].filter((s) => /\\$|₺/.test(s.innerText)).map((s) => ({ text: s.innerText, cls: s.className })),
  charts: [...document.querySelectorAll('[data-section^=x169]')].map((s) => ({ run: s.getAttribute('data-section'), candles: s.querySelector('[data-train-chart]')?.getAttribute('data-train-chart-candles') ?? null, note: s.innerText.replace(/\\n+/g, ' | ').slice(0, 160) })),
})`

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, events } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    await send('Page.navigate', { url: `${origin}/karne/web/w-x175-kucukler/vitrin.html?lang=${lang}` })
    await sleep(6000)
    // A chart loads only on screen (TrainChart's IntersectionObserver): each is brought into view once.
    for (let i = 0; i < 2; i++) {
      await value(send, `document.querySelectorAll('[data-train-chart]')[${i}]?.scrollIntoView({ block: 'center' })`)
      await sleep(4000)
    }
    const atLoad = await value(send, PROBE)
    await sleep(20000)
    const after = await value(send, PROBE)
    await value(send, 'window.scrollTo(0, 0)')
    await sleep(400)
    const cut = await value(send, CUT)
    const { sw } = await shoot(send, `vitrin-${lang}-${width}.png`, width)
    const errors = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map((e) => (e.params.exceptionDetails?.exception?.description ?? e.params.args?.map((a) => a.value ?? a.description).join(' ') ?? '').slice(0, 200))
    report.push({ lang, width, overflowX: sw - width, cut, errors, atLoad, after20s: after.charts })
    await close()
  }
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 1))
console.log(JSON.stringify(report.map((r) => ({ lang: r.lang, width: r.width, overflowX: r.overflowX, cut: r.cut.length, errors: r.errors.length, x175: r.atLoad.x175.map((x) => x.line), x174: r.atLoad.x174, charts: r.atLoad.charts.map((c, i) => `${c.run} ${c.candles}→${r.after20s[i]?.candles}`) }))))
