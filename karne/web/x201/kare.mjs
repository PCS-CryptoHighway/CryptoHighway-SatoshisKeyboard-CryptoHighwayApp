// X201 frames: the Open Source Licenses page with the origin label in capitals (iOS / RN `.t{text-transform:uppercase}`),
// EN + TR at 375 and 1500, beside the iOS page itself — the same HTML the iOS WKWebView shows
// (`ios-lisanslar-origin-sk.html` = IOS origin/sk `Resources/Lisanslar/lisanslar.html`, opened in headless Chrome; not a
// simulator frame). Measured per page: every label's rendered text (innerText follows CSS capitals), its computed
// text-transform and language, the dotless «TIPI» count, horizontal overflow, console errors.
// Usage: node kare.mjs <cdp-port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9595', origin = 'http://127.0.0.1:5595', out = 'karne/web/x201'] = process.argv.slice(2)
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
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result?.value
  const shot = async (name, height) => {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: await ev('document.documentElement.clientWidth'), height, scale: 1 } })
    writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'))
  }
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  await send('Runtime.enable')
  await send('Page.enable')
  return { send, ev, shot, close, errors }
}
// The server API is not behind this dev server: its refused calls are not this page's errors.
const real = (errs) => errs.filter((e) => !/401|403|404|500|502|503|Unauthorized|Failed to load resource|ERR_CONNECTION|fetch/i.test(e))
const labels = (sel) => `[...document.querySelectorAll(${JSON.stringify(sel)})].map((e) => [e.innerText, getComputedStyle(e).textTransform, e.closest('[lang]')?.getAttribute('lang') ?? null])`
const tally = (xs) => Object.fromEntries([...new Set(xs)].sort().map((x) => [x, xs.filter((y) => y === x).length]))

const rows = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const s = await session()
    await s.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 })
    const url = `${origin}/fun/licenses?lang=${lang}`
    await s.send('Page.navigate', { url })
    await sleep(2500)
    await s.ev(`localStorage.clear(); localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
    await s.send('Page.navigate', { url })
    await sleep(3500)
    const ls = await s.ev(labels('[data-testid=licenses] summary span:last-child'))
    // The rows whose label differs by language (the fonts) are scrolled to the top of the frame.
    await s.ev(`(() => { const f = [...document.querySelectorAll('[data-testid=licenses] summary span:last-child')].find((e) => e.getAttribute('lang') || /FONT|YAZI/.test(e.innerText)); if (f) { const r = f.closest('li').getBoundingClientRect(); scrollTo(0, Math.max(0, r.top + scrollY - 260)) } })()`)
    await sleep(400)
    const top = await s.ev('scrollY')
    await s.ev('scrollTo(0, 0)')
    await s.shot(`licenses-${lang}-${width}.png`, 900)
    await s.ev(`scrollTo(0, ${top})`)
    await sleep(300)
    const r = await s.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: top, width: await s.ev('document.documentElement.clientWidth'), height: 600, scale: 1 } })
    writeFileSync(join(out, `licenses-${lang}-${width}-fontlar.png`), Buffer.from(r.result.data, 'base64'))
    rows.push({ page: 'web', lang, width, labels: tally(ls.map((x) => `${x[0]} [${x[1]} · ${x[2]}]`)), dotlessTIPI: ls.filter((x) => /TIPI/.test(x[0])).length, overflowX: await s.ev('document.documentElement.scrollWidth - document.documentElement.clientWidth'), errors: real(s.errors) })
    await s.close()
  }
  // iOS: the same document the WKWebView loads.
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 })
  await s.send('Page.navigate', { url: `file://${resolve(out, 'ios-lisanslar-origin-sk.html')}` })
  await sleep(1500)
  const ls = await s.ev(labels('.t'))
  await s.shot(`ios-lisanslar-en-${width}.png`, 900)
  rows.push({ page: 'iOS lisanslar.html (origin/sk)', lang: 'en', width, labels: tally(ls.map((x) => `${x[0]} [${x[1]} · ${x[2]}]`)), overflowX: await s.ev('document.documentElement.scrollWidth - document.documentElement.clientWidth'), errors: s.errors })
  await s.close()
}
writeFileSync(join(out, 'olcum.json'), JSON.stringify(rows, null, 2) + '\n')
for (const r of rows) console.log(JSON.stringify(r).slice(0, 700))
