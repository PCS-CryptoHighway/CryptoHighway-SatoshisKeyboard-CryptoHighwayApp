// Blok 572 W-B: the Train chart fixture page at 375 and 1500, EN + TR, against the real local server; the pilots' charts
// beside it (P01-T024 · P03-T014 · P04-T013 · P05-T030, served read-only from icerik/pilotlar); a P04 drag on the drawing
// layer; 15 s of live ticks measured (frame intervals, long tasks). M0 has no player screen («M0 yok», BRIF-548).
// Usage: node karne/web/w-572-wb/kare.mjs <cdp-port> <vite-origin> <pilot-origin> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9572', origin = 'http://127.0.0.1:5572/game', pilots = 'http://127.0.0.1:8573', out = 'karne/web/w-572-wb'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function tab() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const logs = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
    if (m.method === 'Runtime.exceptionThrown') logs.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300))
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300))
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  const evaluate = async (expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result.value
  return { send, close, evaluate, logs }
}

async function shoot(send, file, width, maxHeight = 4000) {
  const m = await send('Runtime.evaluate', { returnByValue: true, expression: '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]' })
  const [sw, sh] = m.result.result.value
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, maxHeight), scale: 1 } })
  writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
  return { sw, sh }
}

const CHARTS = '[...document.querySelectorAll("[data-train-chart]")].map(e => ({ key: e.dataset.trainChart, candles: Number(e.dataset.trainChartCandles), line: e.querySelector("[data-train-chart-line]")?.textContent ?? null, faded: !!e.querySelector("[data-train-chart-faded]") }))'
const report = []

for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const { send, close, evaluate, logs } = await tab()
    await send('Page.enable')
    await send('Runtime.enable')
    // Tall viewport: every chart is on screen, so every chart loads (the chart asks only while visible, like iOS).
    await send('Emulation.setDeviceMetricsOverride', { width, height: 2200, deviceScaleFactor: 2, mobile: width < 768 })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true') } catch {}" })
    await send('Page.navigate', { url: `${origin}/karne/web/w-572-wb/fikstur.html?lang=${lang}` })
    await sleep(7000)
    const charts = await evaluate(`JSON.stringify(${CHARTS})`)
    const { sw } = await shoot(send, `fikstur-${lang}-${width}.png`, width)
    const row = { name: 'fikstur', lang, width, overflowX: sw - width, charts: JSON.parse(charts), errors: logs.slice(0, 5) }
    if (width === 375 && lang === 'en') {
      // P04: a drag on the drawing layer draws the draft band (b5) — pointer down, move, up over the third chart.
      const box = JSON.parse(await evaluate('JSON.stringify((() => { const e = document.querySelectorAll("[data-train-chart-draw]")[0]; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })())'))
      const x = box.x + box.w * 0.4
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y: box.y + box.h * 0.35, button: 'left', clickCount: 1 })
      for (let i = 1; i <= 6; i++) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: box.y + box.h * (0.35 + 0.05 * i), button: 'left' })
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y: box.y + box.h * 0.65, button: 'left', clickCount: 1 })
      await sleep(500)
      row.drag = await evaluate('document.querySelector("[data-fixture-api]")?.nextSibling === null ? document.querySelector("[data-fixture-api]").textContent : document.querySelector("[data-fixture-api]").textContent')
      await shoot(send, `fikstur-en-375-drag.png`, width)
      // 15 s of live ticks on screen: frame intervals and long tasks (the 4 Hz tick and the layer pass must not stall a frame).
      row.perf = JSON.parse(
        await evaluate(`new Promise((res) => { const d = []; const lt = []; try { new PerformanceObserver((l) => lt.push(...l.getEntries().map((e) => Math.round(e.duration)))).observe({ type: 'longtask', buffered: false }) } catch {} let prev = performance.now(); const t0 = prev; const step = () => { const n = performance.now(); d.push(n - prev); prev = n; if (n - t0 < 15000) requestAnimationFrame(step); else { const s = [...d].sort((a, b) => a - b); const q = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2); res(JSON.stringify({ frames: d.length, p50: q(.5), p90: q(.9), p99: q(.99), max: q(1), longTasks: lt.length, longTaskMs: lt })) } }; requestAnimationFrame(step) })`),
      )
      row.chartsAfter = JSON.parse(await evaluate(`JSON.stringify(${CHARTS})`))
    }
    report.push(row)
    await close()
  }
}

// The pilots' charts beside the fixture (the lesson's own HTML, read-only).
for (const [name, file] of [
  ['p01', 'P01-T024-risk-odul.html'],
  ['p03', 'P03-T014-kirilim.html'],
  ['p04', 'P04-T013-destek-direnc.html'],
  ['p05', 'P05-T030-gec-giris.html'],
]) {
  const { send, close, logs } = await tab()
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 900, deviceScaleFactor: 2, mobile: true })
  await send('Page.navigate', { url: `${pilots}/${file}` })
  await sleep(4000)
  // The lesson card's START opens the pilot's live chart (frame 2); the pilot reads Binance's public data itself.
  const clicked = await send('Runtime.evaluate', { returnByValue: true, expression: "(() => { const b = [...document.querySelectorAll('button')].find((x) => /DRAW ZONES|START|BAŞLA|WATCH|İZLE/i.test(x.textContent ?? '')); if (!b) return null; b.click(); return b.textContent.trim() })()" })
  await sleep(7000)
  const { sh } = await shoot(send, `pilot-${name}-375.png`, 375, 1400)
  report.push({ name: `pilot-${name}`, width: 375, height: sh, clicked: clicked.result.result.value, errors: logs.slice(0, 3) })
  await close()
}

writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r).slice(0, 600))
