// W-tr-onay-forge frames (Blok 129): the surfaces this slice touches, EN and TR, headless Chrome over CDP.
// Forge (the approved tier looks: TR draws Turkish), Arcade (board.empty: TR pending → the EN line, never a key),
// First Strike's call beat, a side picked (the "you're in" line), reached through the presenter's "Jump to beat" (dev build,
// ?presenter=1), then the panel is closed (Option+Shift+D). M0 beside: arcade, forge.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9400', origin = 'http://127.0.0.1:5220', out = 'karne/web/w-tr-onay-forge', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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
const RAW = /\b(arcade|strike|arcadeScreen|forge|events|eventsScreen):[\w.-]+/g
// What this slice changed, looked for on the page: the approved Forge tier looks (TR), the Arcade empty-board line
// (TR pending → the EN line), the First Strike "you're in" line.
const LOOK = {
  en: ['Faded plastic, no light.', 'Light pulsing like a heartbeat through the cracks.'],
  tr: ['Solmuş plastik, ışık yok.', 'Çatlaklardan kalp atışı gibi atan bir ışık.'],
}
const EMPTY = 'Nobody ranked yet. The board comes from the game server.'
const IN = { en: /You’re in: (UP|DOWN|Up|Down) \$/i, tr: /İçindesin: (YUKARI|AŞAĞI|Yukarı|Aşağı) \$/i }

const rows = []
const FRAMES = [
  ['strike-entry', '/fun/', 'arcade-call', 2500],
  ['forge', '/fun/forge', null, 0],
  ['arcade', '/fun/arcade', null, 0],
]
for (const [name, path, beat, wait] of FRAMES) {
  for (const width of [393]) {
    for (const lang of ['en', 'tr']) {
      const s = await session()
      await open(s, path, lang, width, beat ? '&presenter=1' : '')
      let jumped = null
      let clicked = null
      if (beat) {
        jumped = await s.ev(jump(beat))
        await sleep(wait)
        await s.ev(closePanel)
        await sleep(900)
        // The player picks a side the way a hand does (pointer down on ▲): the entry line replaces the pick line.
        clicked = await s.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim().startsWith('▲')); if (!b) return false; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); return b.innerText.trim() })()`)
        await sleep(900)
      }
      const h = await s.ev(`document.documentElement.scrollHeight`)
      await s.shot(`${name}-${lang}-${width}.png`, { x: 0, y: 0, width, height: Math.min(h, 3600) })
      const text = await s.ev(`document.body.innerText`)
      rows.push({
        name, lang, width, beat, jumped, clicked,
        path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow),
        looks: name === 'forge' ? Object.fromEntries(['en', 'tr'].map((l) => [l, LOOK[l].map((x) => text.includes(x))])) : undefined,
        boardEmpty: name === 'arcade' ? text.includes(EMPTY) : undefined,
        youreIn: name === 'strike-entry' ? (text.split('\n').find((l) => IN.en.test(l) || IN.tr.test(l)) ?? null) : undefined,
        rawKeys: (text.match(RAW) ?? []).slice(0, 10),
        errors: real(s.errors), allErrors: s.errors.length,
        lines: text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 200),
      })
      await s.close()
    }
  }
}
for (const scr of ['arcade', 'forge']) {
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
