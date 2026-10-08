// W-boards-104 frames (Blok 112): the surfaces this slice touches, EN and TR at phone width, headless Chrome over CDP.
// Leaderboards (the Server's boards lines: groups, lanes, periods, join hint; the web's own header), Hall (leaderboards
// namespace), Forge (tier ladder: tierLookLine, TR pending → EN line), Inventory and Profile (cutoff block from
// kesimKayit when the server answers), LFK (a TR line with a literal number + suffix: "40'a"). Signed out, the game
// server answers 401: board rows, Profile's cutoff numbers and the Inventory keyboards are not drawn → "not
// measurable" here, proved by the guards and the mutation run. M0's boards and forge-free screens beside.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9396', origin = 'http://127.0.0.1:5216', out = 'karne/web/w-boards-104', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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

// [frame name, path]
const FRAMES = [
  ['leaderboards', '/fun/leaderboards'],
  ['hall', '/fun/hall'],
  ['forge', '/fun/forge'],
  ['inventory', '/fun/inventory'],
  ['profile', '/fun/profile'],
  ['lfk', '/fun/lfk'],
]

const rows = []
for (const [name, path] of FRAMES) {
  for (const lang of ['en', 'tr']) {
    const s = await session()
    await open(s, path, lang)
    const h = await s.ev(`document.documentElement.scrollHeight`)
    await s.shot(`${name}-${lang}-393.png`, { x: 0, y: 0, width: 393, height: Math.min(h, 3200) })
    const text = await s.ev(`document.body.innerText`)
    rows.push({
      name, lang,
      path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow),
      // Raw keys on screen (a missing catalog line shows its key): ns:key or dotted lowercase keys.
      rawKeys: (text.match(/\b(boards|kesimKayit|leaderboards|forge):[\w.-]+|\b(kulvar|grup|donem|katil|tier\.look)\.[\w-]+/g) ?? []).slice(0, 10),
      lines: text.split('\n').map((l) => l.trim()).filter((l) => /RANKED|FUN|NO REWARD|ÖDÜLSÜZ|DAILY|GÜNLÜK|LEADERBOARDS|LİDERLİK|appear here|görünmek için|Faded plastic|metal|plastik|KESİM|CUTOFF|40'a|40’a|HALL|SALON/.test(l)).slice(0, 14),
      errors: real(s.errors), allErrors: s.errors.length,
    })
    await s.close()
  }
}
for (const scr of ['ch-boards', 'ch-me', 'lfa', 'ch-inventory']) {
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
