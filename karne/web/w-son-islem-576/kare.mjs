// Web Blok 576 frames (from w-zar-481/kare.mjs): the terminal as a visitor sees it (no session: the poll path, the
// server's whole snapshot every second), EN and TR at 1440 and 393, live Binance through the local API 3000. Each frame
// first samples the feed words for SAMPLE_S seconds (market header, market rows, the chart's corner line), then shoots.
// The signed-in socket path (where a quiet coin turns LAST TRADE) needs a Firebase guest: not opened here.
// M0's terminal beside. Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9576', origin = 'http://localhost:5476', out = 'karne/web/w-son-islem-576', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const SAMPLE_S = Number(process.env.SAMPLE_S ?? 20)
// KARE_TAG names a run (e.g. '-kesik' for a Vite whose API target does not answer: a real lost connection).
const TAG = process.env.KARE_TAG ?? ''
const WIDTHS = (process.env.KARE_WIDTHS ?? '1440,393').split(',').map(Number)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async (expression) => {
    const r = (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result?.value
  }
  const shot = async (name, clip) => { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {}) }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')) }
  const close = async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) }
  await send('Runtime.enable'); await send('Page.enable')
  return { send, ev, shot, close, errors }
}

const real = (errs) => errs.filter((e) => !/401|Unauthorized|INVALID_CREDENTIAL|Failed to load resource/.test(e))
// The feed words on screen now: every LIVE / OFFLINE / LAST TRADE (and TR) leaf text.
const words = `(() => {
  const W = /^(LIVE|OFFLINE|LAST TRADE|CANLI|ÇEVRİMDIŞI|SON İŞLEM|\\d+ OFFLINE|\\d+ ÇEVRİMDIŞI)$/
  const out = {}
  for (const el of document.querySelectorAll('span,p,div')) {
    if (el.children.length) continue
    const t = el.textContent.trim()
    if (!W.test(t)) continue
    out[t] = (out[t] ?? 0) + 1
    // Where a word other than LIVE stands: the nearest button's or section's first text.
    if (!/^(LIVE|CANLI)$/.test(t)) (out.at ??= []).push((el.closest('button,section,div.relative') ?? el.parentElement).innerText.replace(/\\s+/g, ' ').slice(0, 60))
  }
  // The slowest /market/prices answer since the last sample (a poll the server answers late leaves the flow quiet).
  const p = performance.getEntriesByType('resource').filter((r) => r.name.includes('/market/prices'))
  out.pricesMaxMs = Math.round(Math.max(0, ...p.map((r) => r.duration)))
  out.prices = p.length
  performance.clearResourceTimings()
  return out
})()`

async function open(s, path, lang, width) {
  await s.send('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 852 : 900, deviceScaleFactor: 2, mobile: width < 600 })
  const url = `${origin}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4500)
}

const rows = []
for (const width of WIDTHS) {
  for (const lang of ['en', 'tr']) {
    const s = await session()
    await open(s, '/fun/terminal', lang, width)
    const samples = []
    let quietShot = null
    for (let i = 0; i < SAMPLE_S; i++) {
      const w = await s.ev(words)
      samples.push(w)
      // The first moment a quiet coin shows: its own frame.
      if (!quietShot && (w['LAST TRADE'] || w['SON İŞLEM'])) {
        // Choose the quiet market (its row's pointerdown, as a player's tap): the price badge and the chart's corner line.
        await s.ev(`(() => { const b = [...document.querySelectorAll('button[aria-pressed]')].find((x) => /LAST TRADE|SON İŞLEM/.test(x.innerText)); b?.scrollIntoView({ inline: 'center', block: 'nearest' }); b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return !!b })()`)
        await sleep(1500)
        quietShot = `terminal-${lang}-${width}-sonislem.png`
        await s.shot(quietShot)
      }
      await sleep(1000)
    }
    await s.shot(`terminal-${lang}-${width}${TAG}.png`)
    rows.push({ lang, width, tag: TAG, quietShot, path: await s.ev(`location.pathname`), overflow: await s.ev(`document.documentElement.scrollWidth - document.documentElement.clientWidth`), samples, errors: real(s.errors) })
    await s.close()
  }
}
if (!process.env.KARE_NO_M0) {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const opened = await s.ev(`(() => { const b = document.createElement('button'); b.dataset.open = 'fun-terminal'; document.body.append(b); b.click(); b.remove(); return true })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await s.shot(`m0-fun-terminal.png`, rect ?? undefined)
  rows.push({ m0: 'fun-terminal', opened })
  await s.close()
}
writeFileSync(join(out, `kare${TAG}.json`), JSON.stringify({ origin, at: new Date().toISOString(), sampleS: SAMPLE_S, rows }, null, 2) + '\n')
console.log(JSON.stringify(rows.map(({ samples, ...r }) => ({ ...r, distinct: samples ? [...new Set(samples.map((x) => JSON.stringify(x)))] : undefined })), null, 1))
