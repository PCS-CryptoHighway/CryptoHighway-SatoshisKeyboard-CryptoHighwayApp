// X197-web frames (Onay 279; from w-x177-lisans/kare.mjs): the Open Source Licenses page's origin label in the app's
// language, EN and TR at 375 and 1440, from a production build (`vite preview` of dist). Measured per page: every
// origin label (text · lang · its own line count · whether it dropped below the component name · whether it ends
// inside the list), horizontal overflow, console errors. The top of the list (the @fontsource rows) is framed.
// Usage: node kare.mjs <cdp-port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9197', origin = 'http://localhost:5197', out = 'karne/web/x197-onay-279'] = process.argv.slice(2)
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
const real = (errs) => errs.filter((e) => !/401|403|404|500|502|503|Unauthorized|INVALID_CREDENTIAL|Failed to load resource|ERR_CONNECTION|fetch/i.test(e))

const rows = []
for (const width of [375, 1440]) {
  for (const lang of ['en', 'tr']) {
    const s = await session()
    await s.send('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 812 : 900, deviceScaleFactor: 2, mobile: width < 600 })
    const url = `${origin}/fun/licenses?lang=${lang}`
    await s.send('Page.navigate', { url })
    await sleep(2500)
    await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
    await s.send('Page.navigate', { url })
    await sleep(3000)
    const m = await s.ev(`(() => {
      const list = document.querySelector('[data-testid=licenses] ul').getBoundingClientRect()
      return [...document.querySelectorAll('[data-testid=licenses] summary')].map((sm) => {
        const sp = sm.querySelectorAll('span'); const name = sp[0]; const label = sp[sp.length - 1]
        const r = label.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(label).lineHeight) || r.height
        return { name: name.textContent, label: label.textContent, lang: label.getAttribute('lang'), shownLang: label.closest('[lang]')?.getAttribute('lang'),
          lines: label.getClientRects().length, dropped: Math.round(r.top) > Math.round(name.getBoundingClientRect().top) + 2,
          inside: r.right <= list.right + 0.5 && r.left >= list.left - 0.5, h: Math.round(r.height), lh: Math.round(lh) }
      })
    })()`)
    const byLabel = {}
    for (const x of m) { const k = `${x.label}${x.lang ? `@${x.lang}` : ''}`; byLabel[k] = (byLabel[k] ?? 0) + 1 }
    const fonts = m.filter((x) => x.name.startsWith('@fontsource/'))
    const top = await s.ev(`(() => { const u = document.querySelector('[data-testid=licenses]'); const r = u.getBoundingClientRect(); return { x: 0, y: r.y + scrollY, width: innerWidth, height: Math.min(${width < 600 ? 812 : 900}, r.height) } })()`)
    await s.shot(`licenses-${lang}-${width}.png`, top)
    rows.push({ lang, width, labels: byLabel, fonts, labelOnTwoLines: m.filter((x) => x.lines > 1).map((x) => x.name), droppedBelowName: m.filter((x) => x.dropped).length, outsideList: m.filter((x) => !x.inside).map((x) => x.name), overflowX: await s.ev(`document.documentElement.scrollWidth - document.documentElement.clientWidth`), errors: real(s.errors) })
    console.log(JSON.stringify(rows.at(-1)))
    await s.close()
  }
}
writeFileSync(join(out, 'kare.json'), `${JSON.stringify(rows, null, 1)}\n`)
console.log('done', rows.length)
