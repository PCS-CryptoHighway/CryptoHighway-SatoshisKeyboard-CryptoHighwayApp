// W-paket-113 frames (Blok 119): the surfaces this slice touches, EN and TR, headless Chrome over CDP.
// First Strike's locked beat (the streak flame over Escape: its box against the key, its line count; the pick line and
// pool sides of the round) at 393 and 1280, reached through the presenter's "Jump to beat" (dev build, ?presenter=1),
// then the panel is closed (Option+Shift+D). Packs, Forge and Legend as a visitor sees them (no session: the game
// server answers 401 there, so the pack cards, the anvil's refusal and the Legend reason are not reachable here).
// Events (8b: the crypto question is the Server's events:soru; TR reads the hour before the price).
// M0 beside: arcade, packs, forge, legend, events.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9399', origin = 'http://127.0.0.1:5219', out = 'karne/web/w-paket-113', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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
const RAW = /\b(arcade|events|strike|eventsScreen|arcadeScreen|paket|ors|forge|legend|packs):[\w.-]+/g

// The flame over Escape: its portal box (the fixed div that holds the day line) against the Escape key's box and the
// key's own legend text; the day line's line count from its text boxes.
const flame = `(() => {
  const key = document.querySelector('[data-code="Escape"]')
  const day = [...document.querySelectorAll('body > div.fixed span.glow')].find((s) => /\\d/.test(s.innerText))
  if (!key || !day) return { found: false, key: !!key, day: !!day }
  const box = day.closest('div.fixed').getBoundingClientRect()
  const k = key.getBoundingClientRect()
  const legend = [...key.querySelectorAll('text')].map((t) => t.getBoundingClientRect()).filter((r) => r.width > 0)
  const range = document.createRange(); range.selectNodeContents(day)
  const lines = new Set([...range.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size
  const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  const r = (x) => ({ left: Math.round(x.left * 10) / 10, top: Math.round(x.top * 10) / 10, right: Math.round(x.right * 10) / 10, bottom: Math.round(x.bottom * 10) / 10 })
  // Any other text on the page under the flame box (the price panel above the keyboard, a key legend).
  const holder = day.closest('div.fixed')
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const under = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || holder.contains(n)) continue
    const rg = document.createRange(); rg.selectNodeContents(n)
    for (const tr of rg.getClientRects()) if (tr.width > 0 && inter(box, tr) > 0) under.push(n.textContent.trim().slice(0, 20))
  }
  return { found: true, text: day.innerText, lines, box: r(box), key: r(k), overlapKey: Math.round(inter(box, k)), overlapLegend: Math.round(legend.reduce((n, l) => n + inter(box, l), 0)), overlapText: under,
    centreDelta: Math.round(((box.left + box.right) / 2 - (k.left + k.right) / 2) * 10) / 10, inViewport: box.top >= 0 && box.left >= 0 && box.right <= innerWidth }
})()`

const rows = []
// [frame name, path, beat or null, wait after the jump]
const FRAMES = [
  ['strike-locked', '/fun/', 'arcade-locked', 4000],
  ['strike-call', '/fun/', 'arcade-call', 2500],
  ['packs', '/fun/packs', null, 0],
  ['forge', '/fun/forge', null, 0],
  ['legend', '/fun/legend', null, 0],
  ['events', '/fun/events', null, 0],
]
for (const [name, path, beat, wait] of FRAMES) {
  for (const width of name === 'strike-locked' ? [393, 1280] : [393]) {
    for (const lang of ['en', 'tr']) {
      const s = await session()
      await open(s, path, lang, width, beat ? '&presenter=1' : '')
      let jumped = null
      if (beat) {
        jumped = await s.ev(jump(beat))
        await sleep(wait)
        await s.ev(closePanel)
        await sleep(900)
      }
      const h = await s.ev(`document.documentElement.scrollHeight`)
      await s.shot(`${name}-${lang}-${width}.png`, { x: 0, y: 0, width, height: Math.min(h, 3200) })
      const text = await s.ev(`document.body.innerText`)
      rows.push({
        name, lang, width, beat, jumped,
        path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow),
        flame: name === 'strike-locked' ? await s.ev(flame) : undefined,
        rawKeys: (text.match(RAW) ?? []).slice(0, 10),
        errors: real(s.errors), allErrors: s.errors.length,
        lines: text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 60),
      })
      await s.close()
    }
  }
}
for (const scr of ['arcade', 'packs', 'forge', 'legend', 'events']) {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const opened = await s.ev(`(() => { const b = document.createElement('button'); b.dataset.open = '${scr}'; document.body.append(b); b.click(); b.remove(); return true })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await s.shot(`m0-${scr}.png`, rect ?? undefined)
  rows.push({ m0: scr, opened })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows.map(({ lines, ...r }) => r), null, 1))
