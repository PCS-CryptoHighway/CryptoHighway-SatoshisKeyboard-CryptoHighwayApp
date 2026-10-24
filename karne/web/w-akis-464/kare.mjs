// Web Blok 464 frames: the Perps flow panel on /fun/terminal in its three server states, EN and TR, headless Chrome over
// CDP (Node's own WebSocket). Usage: node karne/web/w-akis-464/kare.mjs <cdp-port> <vite-origin> <out-dir>
// A frame session is put in through Vite's own module (/src/api/session.ts) so the panel asks; GET /sk/flow is answered
// at the network layer: 'acik' with a body in the server's contract shape (akis.service.ts akis; a test fixture, not a
// live flow), 'kapali' with 404 (SK_FLOW_ENABLED off), 'offline' with a failed connection. Nothing else is touched.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9346', origin = 'http://localhost:5246', out = 'karne/web/w-akis-464'] = process.argv.slice(2)

const at = (ago) => new Date(Date.now() - ago).toISOString()
const FLOW = {
  threshold: { usd: 1000, op: '>=', sourceCode: 'EPMAMFDP' },
  items: [
    { id: 'f3a91c', kind: 'liquidation', marketId: 'SOL', side: 'long', mode: 'fun', leverage: 50, band: { minUsd: 5000, maxUsd: 10000 }, at: at(40_000) },
    { id: '7be204', kind: 'open', marketId: 'BTC', side: 'short', mode: 'ranked', leverage: 10, band: { minUsd: 1000, maxUsd: 5000 }, at: at(95_000) },
    { id: 'c0d7e8', kind: 'open', marketId: 'ETH', side: 'long', mode: 'fun', leverage: 25, band: { minUsd: 10000, maxUsd: null }, at: at(250_000) },
  ],
  liq10m: { longs: 7500, shorts: 1200, count: 2 },
  windowMs: 600_000,
  at: at(0),
}
const STATES = ['acik', 'kapali', 'offline']
const LANGS = ['en', 'tr']
const VIEW = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const listeners = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m)
      waiting.delete(m.id)
    } else for (const l of listeners) l(m)
  }
  const send = (method, params = {}) =>
    new Promise((r) => {
      id += 1
      waiting.set(id, r)
      ws.send(JSON.stringify({ id, method, params }))
    })
  return { send, on: (l) => listeners.push(l), close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}

const report = []
for (const state of STATES)
  for (const lang of LANGS) {
    const s = await session()
    const consoleErrors = []
    const flowCalls = []
    s.on((m) => {
      if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails.text)
      if (m.method === 'Fetch.requestPaused') {
        const { requestId, request } = m.params
        flowCalls.push(request.url.replace(/^.*\/sk-api/, ''))
        if (state === 'offline') void s.send('Fetch.failRequest', { requestId, errorReason: 'ConnectionRefused' })
        else {
          const body = state === 'acik' ? FLOW : { status: 'error', message: 'Not Found' }
          void s.send('Fetch.fulfillRequest', {
            requestId,
            responseCode: state === 'acik' ? 200 : 404,
            responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
            body: Buffer.from(JSON.stringify(body)).toString('base64'),
          })
        }
      }
    })
    await s.send('Runtime.enable')
    await s.send('Fetch.enable', { patterns: [{ urlPattern: '*/sk-api/sk/flow*', requestStage: 'Request' }] })
    await s.send('Emulation.setDeviceMetricsOverride', VIEW)
    await s.send('Page.enable')
    // The first-launch notice is a separate surface (DisclaimerOverlay); it is marked seen so the terminal is in view.
    await s.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')` })
    await s.send('Page.navigate', { url: `${origin}/fun/terminal?lang=${lang}` })
    await sleep(5000)
    await s.send('Runtime.evaluate', {
      awaitPromise: true,
      expression: `import('/game/src/api/session.ts').then((m) => m.setSession({ uid: 'frame-464', token: async () => 'frame-token' }))`,
    })
    await sleep(4000)
    const probe = await s.send('Runtime.evaluate', {
      returnByValue: true,
      expression: `(() => {
        const h = [...document.querySelectorAll('section h2')].find((e) => /PERPS/.test(e.textContent || ''))
        const sec = h ? h.closest('section') : null
        if (sec) sec.scrollIntoView({ block: 'center' })
        const r = sec ? sec.getBoundingClientRect() : null
        return {
          found: !!sec,
          text: sec ? sec.innerText : '',
          rows: sec ? sec.querySelectorAll('li').length : 0,
          serverState: sec?.querySelector('[data-server-state]')?.getAttribute('data-server-state') ?? null,
          flowState: sec?.querySelector('[data-flow-state]')?.getAttribute('data-flow-state') ?? null,
          jupiter: (document.body.innerText.match(/.{0,60}jupiter.{0,40}/gi) || []).slice(0, 3),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          rect: r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null,
        }
      })()`,
    })
    await sleep(600)
    const v = probe.result.result.value
    const again = await s.send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const h = [...document.querySelectorAll('section h2')].find((e) => /PERPS/.test(e.textContent || '')); const r = h?.closest('section')?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null })()` })
    const rect = again.result.result.value
    const pad = 24
    const clip = rect ? { x: Math.max(0, rect.x - pad), y: Math.max(0, rect.y - pad), width: rect.w + 2 * pad, height: rect.h + 2 * pad, scale: 2 } : undefined
    const panel = await s.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) })
    const full = await s.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(out, `panel-${state}-${lang}.png`), Buffer.from(panel.result.data, 'base64'))
    writeFileSync(join(out, `terminal-${state}-${lang}.png`), Buffer.from(full.result.data, 'base64'))
    report.push({ state, lang, ...v, rect: undefined, flowCalls: [...new Set(flowCalls)], consoleErrors })
    await s.close()
  }
writeFileSync(join(out, 'olcum.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(`${r.state}-${r.lang}: found=${r.found} rows=${r.rows} server=${r.serverState} flow=${r.flowState} jupiter=${r.jupiter} overflow=${r.overflow} calls=${r.flowCalls.join(',')} errors=${r.consoleErrors.length} | ${r.text.replace(/\n/g, ' ⏎ ')}`)
