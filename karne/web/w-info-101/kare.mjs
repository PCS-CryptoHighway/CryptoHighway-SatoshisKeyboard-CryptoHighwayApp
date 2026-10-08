// W-info-101 frames (Blok 107): the surfaces this slice touches, EN and TR at phone width, headless Chrome over CDP.
// ⓘ sheets from the Server 101 mirror (terminal perps.flow + craft.fee, Arena duel, manipulation position, Transparency
// stock), the Packs page, Forge and Transparency (KARAR 80 history line). Signed out, the game server answers 401: the
// pack cards (GET /sk/packs), the forge preview/anvil and the Transparency figures are not drawn → "not measurable"
// here, proved by the guard and the mutation run. Each row records whether the sheet opened, its text, the history
// line if drawn, horizontal overflow and console errors. M0's fun-terminal, arena and manip beside.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9396', origin = 'http://127.0.0.1:5216', out = 'karne/web/w-info-101', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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

async function open(s, path, lang) {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = `${origin}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4500)
}

// [frame name, path, ⓘ sheet to open (or null for the page itself)]
const FRAMES = [
  ['terminal-perps-flow', '/fun/terminal', 'perps.flow'],
  ['terminal-craft-fee', '/fun/terminal', 'craft.fee'],
  ['arena-duel', '/fun/arena/duel', 'arena.duel'],
  ['manip-position', '/fun/manipulation', 'manip.position'],
  ['transparency-stock', '/fun/transparency', 'transparency.stock'],
  ['packs', '/fun/packs', null],
  ['forge', '/fun/forge', null],
  ['transparency', '/fun/transparency', null],
]

const rows = []
for (const [name, path, info] of FRAMES) {
  for (const lang of ['en', 'tr']) {
    const s = await session()
    await open(s, path, lang)
    let sheet = null
    if (info) {
      const found = await s.ev(`(() => { const b = document.querySelector('[data-info-id="${info}"]'); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, button: 0, pointerType: 'mouse' })); return true })()`)
      await sleep(1800)
      sheet = found ? await s.ev(`(document.querySelector('[role="dialog"]')?.innerText ?? '').slice(0, 1600)`) : null
      await s.shot(`${name}-${lang}-393.png`)
    } else {
      const h = await s.ev(`document.documentElement.scrollHeight`)
      await s.shot(`${name}-${lang}-393.png`, { x: 0, y: 0, width: 393, height: Math.min(h, 3200) })
    }
    rows.push({
      name, lang, info, opened: info ? sheet !== null : null, sheet,
      path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow),
      packLines: await s.ev(`[...document.querySelectorAll('section h2 + p')].map((p) => p.innerText).slice(0, 4)`),
      history: await s.ev(`(document.body.innerText.match(/(Short by|USDC eksik)[^\\n]*/) ?? [null])[0]`),
      errors: real(s.errors), allErrors: s.errors.length,
    })
    await s.close()
  }
}
for (const scr of ['fun-terminal', 'arena', 'manip']) {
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
console.log(JSON.stringify(rows.map((r) => ({ ...r, sheet: r.sheet ? r.sheet.slice(0, 160) : r.sheet })), null, 1))
