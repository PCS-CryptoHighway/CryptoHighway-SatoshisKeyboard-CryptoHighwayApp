// W-events-strike frames (Blok 116): the surfaces this slice touches, EN and TR, headless Chrome over CDP, at 393.
// Events (part 1: the crypto card's detail line is the catalog line, TR written) and the First Strike Arcade round
// (part 2: call, locked, result draw the Server arcade lines). The Strike beats are reached through the presenter's
// "Jump to beat" (dev build, ?presenter=1), then the panel is closed (Option+Shift+D) before the frame.
// M0 beside: arcade (the round desk; M0 has no First Strike screen) and events.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9398', origin = 'http://127.0.0.1:5218', out = 'karne/web/w-events-strike', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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

const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`
const real = (errs) => errs.filter((e) => !/401|Unauthorized|INVALID_CREDENTIAL|Failed to load resource/.test(e))
// The leaderboard's chip rows: every lane and period button, its right edge against the viewport and its line count.
const chips = `(() => {
  const main = document.querySelector('main') ?? document.body
  const btns = [...main.querySelectorAll('button')].filter((b) => /rounded-sm border px-2/.test(b.className) && b.closest('header') === null)
  // Line count from the text's own boxes (a stretched flex item is taller than its text).
  return btns.map((b) => { const r = b.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(b)
    const lines = new Set([...range.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size
    return { text: b.innerText.replace(/\\n/g, '⏎'), right: Math.round(r.right), lines, visible: r.right <= innerWidth && r.left >= 0 } })
})()`

async function open(s, path, lang, width, extra = '') {
  await s.send('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 852 : 900, deviceScaleFactor: 2, mobile: width < 600 })
  const url = `${origin}${path}?lang=${lang}${extra}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4500)
}

const jump = (beat) => `(() => {
  const sel = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === '${beat}'))
  if (!sel) return false
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, '${beat}')
  sel.dispatchEvent(new Event('change', { bubbles: true }))
  return true
})()`
const closePanel = `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'D', code: 'KeyD', altKey: true, shiftKey: true, bubbles: true }))`
const RAW = /\b(arcade|events|strike|eventsScreen|arcadeScreen):[\w.-]+|\barcade\.[a-z][\w.-]+|\bmarket\.cryptoDetail\b/g

// [frame name, path, beat or null, wait after the jump]
const FRAMES = [
  ['events', '/fun/events', null, 0],
  ['strike-call', '/fun/', 'arcade-call', 2500],
  ['strike-locked', '/fun/', 'arcade-locked', 4000],
  ['strike-result', '/fun/', 'arcade-result', 6000],
]
const width = 393
const rows = []
for (const [name, path, beat, wait] of FRAMES) {
  for (const lang of ['en', 'tr']) {
    const s = await session()
    await open(s, path, lang, width, beat ? '&presenter=1' : '')
    let jumped = null
    if (beat) {
      jumped = await s.ev(jump(beat))
      await sleep(wait)
      await s.ev(closePanel)
      await sleep(600)
    }
    const h = await s.ev(`document.documentElement.scrollHeight`)
    await s.shot(`${name}-${lang}-${width}.png`, { x: 0, y: 0, width, height: Math.min(h, 3200) })
    const text = await s.ev(`document.body.innerText`)
    rows.push({
      name, lang, width, beat, jumped,
      path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow),
      rawKeys: (text.match(RAW) ?? []).slice(0, 10),
      // The side buttons: label line count and whether the label fits its button.
      sides: await s.ev(`[...document.querySelectorAll('button')].filter((b) => /border-2/.test(b.className) && /[▲▼]/.test(b.innerText)).map((b) => { const sp = b.querySelector('span'); const range = document.createRange(); range.selectNodeContents(sp)
        const lines = new Set([...range.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size
        return { text: sp.innerText, lines, fits: sp.scrollWidth <= b.clientWidth - 24 + 1, label: Math.round(sp.scrollWidth), inner: b.clientWidth - 24 } })`),
      bold: await s.ev(`[...document.querySelectorAll('b.text-amber')].map((b) => b.parentElement?.innerText).slice(0, 4)`),
      errors: real(s.errors), allErrors: s.errors.length,
      lines: text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 60),
    })
    await s.close()
  }
}
for (const scr of ['arcade', 'events']) {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const opened = await s.ev(`(() => { const b = document.querySelector('[data-open="${scr}"]'); b?.click(); return !!b })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await s.shot(`m0-${scr}.png`, rect ?? undefined)
  rows.push({ m0: scr, opened })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows.map(({ lines, ...r }) => r), null, 1))
