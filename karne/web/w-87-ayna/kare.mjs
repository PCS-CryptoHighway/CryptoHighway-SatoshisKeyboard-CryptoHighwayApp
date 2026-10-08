// W-87-ayna frames (Blok 98): the two surfaces this slice touches, EN and TR at phone width, headless Chrome over CDP.
// Drawn: Manipulation (closed-row list) and Leaderboards (reward column) signed out, as a browser without a game
// account sees them. Not drawable here, proved by the guard and the mutation run: a KEYBOARD LOST row (a manipulation
// position needs the crowd's counterparty, KARAR 29, and the rival who takes the throne is the crowd's; off in a build
// and the dev server) and a board row's server `reward` (GET /sk/boards is the game server's, 401 signed out).
// M0's same screens beside (manip, ch-boards).
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9394', origin = 'http://127.0.0.1:5214', out = 'karne/web/w-87-ayna', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// English this slice adds whose Turkish differs: none may be left on a TR page.
const english = ['KEYBOARD LOST', 'Keyboard lost', 'keyboard lost']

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
const hunt = `(() => { const t = document.body.innerText; return ${JSON.stringify(english)}.filter((w) => t.includes(w)) })()`

async function open(s, path, lang) {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = `${origin}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4500)
}

const rows = []
for (const [name, path] of [['manip', '/fun/manipulation'], ['boards', '/fun/leaderboards']]) {
  for (const lang of ['en', 'tr']) {
    const s = await session()
    await open(s, path, lang)
    const h = await s.ev(`document.documentElement.scrollHeight`)
    await s.shot(`${name}-${lang}-393.png`, { x: 0, y: 0, width: 393, height: Math.min(h, 2400) })
    rows.push({ name, lang, path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow), englishLeft: lang === 'tr' ? await s.ev(hunt) : [], closedRows: name === 'manip' ? await s.ev(`[...document.querySelectorAll('ul.border-t li')].length`) : null, errors: real(s.errors), allErrors: s.errors.length })
    await s.close()
  }
}
for (const scr of ['manip', 'ch-boards']) {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const opened = await s.ev(`(() => { const b = document.querySelector('[data-open="${scr}"]'); b?.click(); return !!b })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await s.shot(`m0-${scr}.png`, rect ?? undefined)
  rows.push({ m0: scr, opened, text: (await s.ev(`document.querySelector('#scr')?.innerText ?? ''`)).slice(0, 600) })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
