// W-tr-klavye-128 frames (Blok 134): the surfaces this slice touches, EN and TR at 393, headless Chrome over CDP.
// Forge (picker header + empty line = Server ors:secici.*; the forge.copy ⓘ sheet, Server 128 "deneme klavyesi"),
// Inventory (tab KLAVYELER, empty shelf), Leaderboards (lane label "Kripto piyasası"). M0 beside: forge, ch-inventory, ch-boards.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9402', origin = 'http://127.0.0.1:5222', out = 'karne/web/w-tr-klavye-128', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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

const RAW = /\b(ors|boards|forge|inventory|account|info):[\w.-]+/g
// Item "Keyboard" on a Turkish page (Satoshi's Keyboard aside), the guard's own detector.
const item = (s) => [...s.matchAll(/keyboard[’']?[\p{L}]*/giu)].filter((m) => !/Satoshi[’']s $/i.test(s.slice(Math.max(0, m.index - 10), m.index))).map((m) => m[0])
const WANT = {
  forge: { en: ['KEYBOARDS'], tr: ['KLAVYELER'] },
  'forge-copy': { en: ['not a trial keyboard'], tr: ['deneme klavyesi'] },
  inventory: { en: ['KEYBOARDS'], tr: ['KLAVYELER'] },
  leaderboards: { en: ['Cryptomarket'], tr: ['Kripto piyasası'] },
}
const rows = []
const FRAMES = [
  ['forge', '/fun/forge', null],
  ['forge-copy', '/fun/inventory', 'forge.copy'],
  ['inventory', '/fun/inventory', null],
  ['leaderboards', '/fun/leaderboards', null],
]
for (const [name, path, sheet] of FRAMES) {
  for (const lang of ['en', 'tr']) {
    const width = 393
    const s = await session()
    await open(s, path, lang, width)
    let opened = null
    if (sheet) {
      opened = await s.ev(`(() => { const b = document.querySelector('[data-info-id="${sheet}"]'); if (!b) return false; b.scrollIntoView(); b.click(); return true })()`)
      await sleep(1500)
    }
    const h = await s.ev(`document.documentElement.scrollHeight`)
    await s.shot(`${name}-${lang}-${width}.png`, sheet ? undefined : { x: 0, y: 0, width, height: Math.min(h, 3600) })
    const text = await s.ev(`document.body.innerText`)
    const want = WANT[name][lang]
    rows.push({
      name, lang, width, sheet, opened,
      path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow),
      found: Object.fromEntries(want.map((w) => [w, text.includes(w)])),
      itemKeyboard: lang === 'tr' ? item(text) : undefined,
      rawKeys: (text.match(RAW) ?? []).slice(0, 10),
      errors: real(s.errors), allErrors: s.errors.length,
      lines: text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 200),
    })
    await s.close()
  }
}
for (const scr of ['forge', 'ch-inventory', 'ch-boards']) {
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
