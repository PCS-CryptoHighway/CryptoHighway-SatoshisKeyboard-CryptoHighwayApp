// W-tr-motor-toast frames (Blok 96): an engine toast EN and TR at phone width, headless Chrome over CDP.
// The one engine toast a signed-out browser can raise for real is the AI watch alert: the presenter's "AI watch alert"
// calls demoWatchAlert, the same function the watch engine calls (store/agentRuntime.ts). Nothing is written into the
// store or the toast list by hand. Frames: made and read in EN · made and read in TR · made in EN, read in TR (the
// toast is rendered where it is shown; the language is switched with the picker's own setLang).
// Not drawable here, proved by the guard and the mutation run: position closes (the terminal is the game server's,
// 401 signed out), in-game market closes and the whale alarm (no token on the in-game market yet, so no position),
// duel / royale / focus liquidations and results (the game server's). M0's own toast (arcade, no live price) beside.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9393', origin = 'http://127.0.0.1:5213', out = 'karne/web/w-tr-motor-toast', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// The English it hunts on the TR page: this slice's EN toast lines whose Turkish differs.
const cat = (lang, ns) => JSON.parse(readFileSync(`src/i18n/${lang}/${ns}.json`, 'utf8'))
const english = []
for (const ns of ['agent', 'terminal', 'manipulation', 'arena', 'lfk']) {
  const en = cat('en', ns), tr = cat('tr', ns)
  for (const [k, v] of Object.entries(en)) if (/(^|\.)toast\./.test(k) && tr[k] !== v) for (const part of v.split(/\{\{[^}]+\}\}/)) if (part.trim().length >= 4 && !String(tr[k] ?? "").includes(part.trim())) english.push(part.trim())
}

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

const toastText = `(() => { const c = document.querySelector('[aria-live="polite"].fixed'); return c ? c.innerText : null })()`
const toastBox = `(() => { const c = document.querySelector('[aria-live="polite"].fixed > div'); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: innerWidth - r.right, scrollW: c.scrollWidth - c.clientWidth } })()`
const hunt = `(() => { const c = document.querySelector('[aria-live="polite"].fixed'); const t = c ? c.innerText : ''; return ${JSON.stringify(english)}.filter((w) => t.includes(w)) })()`
const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`
const real = (errs) => errs.filter((e) => !/401|Unauthorized|INVALID_CREDENTIAL|Failed to load resource/.test(e))
// A real press (the presenter's buttons listen to pointerdown): find the button, then mouse events at its centre.
const press = async (s, text) => {
  const at = await s.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim().toUpperCase() === ${JSON.stringify(text.toUpperCase())}); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
  if (!at) return false
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await s.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 })
  return true
}

async function open(s, lang) {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = `${origin}/fun/arcade?lang=${lang}&presenter=1`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4000)
}

const rows = []
const run = async (name, lang, readIn) => {
  const s = await session()
  await open(s, lang)
  const steps = {}
  steps.path = await s.ev(`location.pathname`)
  steps.alert = await press(s, 'AI watch alert')
  await sleep(500)
  if (readIn) { steps.switched = await s.ev(`import('/game/src/i18n/index.ts').then((m) => { m.setLang(${JSON.stringify(readIn)}); return m.default?.language ?? 'ok' })`); await sleep(400) }
  // The presenter dock covers the toast: shut it (its own ✕) before the frame.
  steps.dockShut = await press(s, '✕')
  await sleep(300)
  await s.shot(`toast-${name}-393.png`)
  rows.push({ name, lang, readIn: readIn ?? lang, steps, toast: await s.ev(toastText), box: await s.ev(toastBox), overflow: await s.ev(overflow), englishLeft: (readIn ?? lang) === 'tr' ? await s.ev(hunt) : [], errors: real(s.errors), allErrors: s.errors.length })
  await s.close()
}
await run('en', 'en')
await run('tr', 'tr')
await run('en-read-tr', 'en', 'tr')

{
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  // M0 toasts only when a press fails (no live price, no gold); with a live feed and gold a press places the entry, so
  // M0's toast is not drawn here: its anatomy is read from M0's paintToasts markup (toastAnatomy below).
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const opened = await s.ev(`(() => { const b = document.querySelector('[data-open="arcade"]'); b?.click(); return !!b })()`)
  await sleep(700)
  const pressed = await s.ev(`(() => { const b = [...document.querySelectorAll('#scr button')].find((x) => x.innerText.trim().startsWith('▲')); if (!b) return false; b.click(); return b.innerText.trim() + ' · ' + (b.getAttribute('aria-disabled') ? 'feed not live' : 'live') })()`)
  // M0 raises its own toast in the arcade flow (entry placed, round locked, waiting for a live price); wait for one.
  for (let i = 0; i < 40 && !(await s.ev(`!!document.querySelector('[data-toasts]')?.innerText.trim()`)); i++) await sleep(250)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await s.shot(`m0-arcade.png`, rect ?? undefined)
  const toastAnatomy = (readFileSync(resolve(m0), 'utf8').match(/el\.innerHTML=H\.toasts\.map\(t=>`<div class="([^"]+)"/) ?? [])[1] ?? null
  rows.push({ m0: 'arcade', toastAnatomy, opened, pressed, toast: await s.ev(`document.querySelector('[data-toasts]')?.innerText ?? null`) })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), hunted: english.length, rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
