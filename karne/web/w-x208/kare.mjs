// X208-web + X211-web + X212-web frames and measurement on the dev server (the axis probe is dev-only), EN + TR, 375 + 1500.
//   X208: every chart on the P18 vitrin (w-18), the P01 vitrin (w-579) and the Terminal (/terminal): the round axis numbers
//         the formatter PAINTED (window.__skAxis, recorded by the formatter) and their distance in px to each label centre
//         (the live price = the last-value label, every axis-labelled price line). «binme» = a painted round number within
//         15 px of a centre (half an 11 px label box ≈ 9.5 + half an 11 px number ≈ 5.5: the boxes touch); «iOS bandı» =
//         within LABEL_PAD 18. A crop of the first chart's price axis around its live label per page.
//   X211: the DELTA · SHARE / FARK · PAY values on the P18 vitrin (decimal or not).
//   X212: the P18 WATCH section: the network is slowed (CDP, 2.5 s latency), the ETH chip is tapped, and 400 ms later — before
//         the ETH answer — the chart's key, its drawn series (length, last close) and its line are read; then again after (the after frame shows the axis re-formed in the new coin's numbers).
// The app's routes live under /fun (the vitrins under /game). Usage: node karne/web/w-x208/kare.mjs <cdp-port> <vite-origin> <out-dir> <tag: once|sonra>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9208', origin = 'http://localhost:5208/game', out = 'karne/web/w-x208', tag = 'sonra'] = process.argv.slice(2)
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
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200))
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  await send('Runtime.enable')
  await send('Network.enable')
  return { send, close, errors }
}
const val = async (send, expression) => {
  const r = await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })
  if (r.result?.exceptionDetails) return { evalError: r.result.exceptionDetails.exception?.description?.split('\n')[0] ?? 'error' }
  return r.result.result.value
}

// Every registered chart: force one paint, then read what the formatter printed and where the labels sit.
const AXIS = `(async () => {
  const frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f) })
  const isRound = (p) => Number.isFinite(p) && Number(p.toPrecision(4)) === p
  const all = window.__skAxis ?? []
  const out = []
  for (const e of all) {
    const host = e.chart.chartElement()
    if (!host.isConnected) continue
    host.scrollIntoView({ block: 'center' })
    // TrainChart loads on sight: wait for its rows (≤ 6 s)
    for (let i = 0; i < 60 && e.series.data().length === 0; i++) await new Promise((r) => setTimeout(r, 100))
    await frames(3)
    e.painted.clear()
    e.chart.applyOptions({ layout: { fontSize: 11 } })
    e.chart.priceScale('right').applyOptions({})
    await frames(4)
    const lv = e.series.lastValueData(true)
    const live = lv && !lv.noData ? lv.price : null
    const lines = e.series.priceLines().map((l) => l.options()).filter((o) => o.axisLabelVisible).map((o) => o.price)
    const centres = [...(live != null ? [live] : []), ...lines]
    const painted = [...e.painted].map(([p, s]) => ({ p, s }))
    const ticks = painted.filter((x) => x.s !== '' && isRound(x.p) && !centres.includes(x.p))
    const blank = painted.filter((x) => x.s === '').map((x) => x.p)
    const y = (p) => e.series.priceToCoordinate(p)
    const near = []
    for (const c of centres) for (const t of ticks) { const yc = y(c), yt = y(t.p); if (yc != null && yt != null && Math.abs(yt - yc) < 18) near.push({ centre: c, live: c === live, tick: t.s, dy: +Math.abs(yt - yc).toFixed(1) }) }
    const section = host.closest('[data-section]')?.dataset.section ?? (location.pathname.includes('terminal') ? 'terminal' : null)
    const r = host.getBoundingClientRect()
    out.push({ section, rows: e.series.data().length, live, lines, ticks: ticks.length, blank, near, binme: near.filter((n) => n.dy < 15).length, iosBand: near.length, liveY: live != null ? y(live) : null, rect: { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height } })
  }
  return out
})()`
const DELTA = `(() => [...document.querySelectorAll('[data-section]')].flatMap((s) => [...s.querySelectorAll('span,dt,div')].filter((e) => e.childElementCount === 0 && /^(DELTA · SHARE|FARK · PAY)$/.test(e.textContent.trim())).map((e) => ({ section: s.dataset.section, value: e.parentElement?.lastElementChild?.textContent?.trim() }))))()`
// The chart in the WATCH section: its key, drawn rows, last close, line.
const WATCH = `(() => { const h = document.querySelector('[data-section=watch] [data-train-chart]'); if (!h) return null; const e = (window.__skAxis ?? []).find((x) => h.contains(x.chart.chartElement())); const d = e?.series.data() ?? []; return { key: h.getAttribute('data-train-chart'), candlesAttr: h.getAttribute('data-train-chart-candles'), rows: d.length, lastClose: d.at(-1)?.close ?? null, line: h.querySelector('[data-train-chart-line]')?.textContent ?? null } })()`

async function shoot(t, name, clip) {
  const shot = await t.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...clip, scale: 1 } })
  if (shot.result?.data) writeFileSync(join(out, name), Buffer.from(shot.result.data, 'base64'))
}
async function open(t, url, width) {
  await t.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 2, mobile: width < 600 })
  await t.send('Page.navigate', { url })
  await sleep(6000)
}
// The price axis around the live label of the first chart that has one (80 px each side).
async function axisCrop(t, charts, name) {
  const c = charts.find((x) => x.liveY != null && x.rows > 0)
  if (!c) return null
  await shoot(t, name, { x: Math.max(0, c.rect.x + c.rect.w - 160), y: Math.max(0, c.rect.y + c.liveY - 70), width: 160, height: 140 })
  return c.section
}

const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const r = { lang, width }
    // P18
    let t = await tab()
    await open(t, `${origin}/karne/web/w-18/vitrin.html?lang=${lang}`, width)
    r.p18 = await val(t.send, AXIS)
    r.p18Crop = await axisCrop(t, r.p18 ?? [], `${tag}-p18-eksen-${lang}-${width}.png`)
    r.delta = await val(t.send, DELTA)
    // X212: slow network, tap ETH, read before the answer, then after.
    r.x212 = { before: await val(t.send, WATCH) }
    await t.send('Network.emulateNetworkConditions', { offline: false, latency: 2500, downloadThroughput: -1, uploadThroughput: -1 })
    const eth = await val(t.send, "(() => { const b = document.querySelectorAll('[data-section=watch] [data-p18-chips] button')[1]; if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()")
    if (eth?.x != null) {
      for (const type of ['mousePressed', 'mouseReleased']) await t.send('Input.dispatchMouseEvent', { type, x: eth.x, y: eth.y, button: 'left', clickCount: 1 })
      await sleep(400)
      r.x212.during = await val(t.send, WATCH)
      const h = await val(t.send, "(() => { const h = document.querySelector('[data-section=watch] [data-train-chart]'); const b = h?.getBoundingClientRect(); return b ? { x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height } : null })()")
      if (h) await shoot(t, `${tag}-x212-${lang}-${width}.png`, { x: h.x, y: Math.max(0, h.y - 60), width: Math.min(h.w, width), height: h.h + 60 })
      await t.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
      await sleep(5000)
      r.x212.after = await val(t.send, WATCH)
      if (h) await shoot(t, `${tag}-x212-cevap-${lang}-${width}.png`, { x: h.x, y: Math.max(0, h.y - 60), width: Math.min(h.w, width), height: h.h + 60 })
    }
    r.p18Errors = t.errors
    await t.close()
    // P01
    t = await tab()
    await open(t, `${origin}/karne/web/w-579/vitrin.html?lang=${lang}`, width)
    r.p01 = await val(t.send, AXIS)
    r.p01Crop = await axisCrop(t, r.p01 ?? [], `${tag}-p01-eksen-${lang}-${width}.png`)
    r.p01Errors = t.errors
    await t.close()
    // Terminal
    t = await tab()
    await open(t, `${origin.replace(/\/game$/, '/fun')}/terminal?lang=${lang}`, width)
    r.terminal = await val(t.send, AXIS)
    r.terminalCrop = await axisCrop(t, r.terminal ?? [], `${tag}-terminal-eksen-${lang}-${width}.png`)
    const [sw] = (await val(t.send, '[document.documentElement.scrollWidth]')) ?? [0]
    r.terminalOverflowX = sw - width
    r.terminalErrors = t.errors
    await t.close()
    report.push(r)
    const sum = (cs) => (Array.isArray(cs) ? cs.map((c) => `${c.section}:${c.rows}r/${c.ticks}t/b${c.binme}/i${c.iosBand}/h${c.blank.length}`).join(' ') : JSON.stringify(cs))
    console.log(`${lang} ${width} | P18 ${sum(r.p18)} | P01 ${sum(r.p01)} | T ${sum(r.terminal)} | delta ${JSON.stringify(r.delta)} | x212 ${JSON.stringify(r.x212)}`)
  }
}
writeFileSync(join(out, `olcum-${tag}.json`), `${JSON.stringify(report, null, 1)}\n`)
