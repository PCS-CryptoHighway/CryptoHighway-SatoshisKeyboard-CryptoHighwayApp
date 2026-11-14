// X215 frames: the Open Source Licenses page's origin label beside the iOS page itself (the same HTML the iOS WKWebView
// shows: `ios-lisanslar-sk-bc9dd41d.html` = IOS bc9dd41d `Resources/Lisanslar/lisanslar.html`, opened in headless Chrome;
// not a simulator frame). EN + TR at 375 and 1500. Measured: every web label's computed font-size, letter-spacing (px and
// em), colour, text-transform, white-space; the iOS page's `.t` and `.s` the same way; horizontal overflow; console errors.
// Usage: node karne/web/x215/kare.mjs <cdp-port> <vite-origin> <out-dir> <tag>   (vite-origin = http://localhost:PORT)
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9215', origin = 'http://localhost:5215', out = 'karne/web/x215', tag = 'sonra'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function tab() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails.text)
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  await send('Runtime.enable')
  return { send, close, errors }
}
const val = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result.value
const STYLE = `((e) => { const s = getComputedStyle(e); const fs = parseFloat(s.fontSize); const ls = s.letterSpacing === 'normal' ? 0 : parseFloat(s.letterSpacing); return { text: e.innerText, fontSize: fs, letterSpacingPx: ls, letterSpacingEm: +(ls / fs).toFixed(3), color: s.color, transform: s.textTransform, whiteSpace: s.whiteSpace, lang: e.closest('[lang]')?.getAttribute('lang') ?? null } })`
const shoot = async (t, name, width, sel) => {
  const r = await val(t.send, `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'start' }); const b = e.getBoundingClientRect(); return { x: b.left + scrollX, y: b.top + scrollY } })()`)
  if (!r) return
  const shot = await t.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: Math.max(0, r.y - 20), width, height: 420, scale: 1 } })
  if (shot.result?.data) writeFileSync(join(out, name), Buffer.from(shot.result.data, 'base64'))
}
const report = []
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    const t = await tab()
    await t.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 2, mobile: width < 600 })
    await t.send('Page.navigate', { url: `${origin}/fun/licenses?lang=${lang}` })
    await sleep(1500)
    await val(t.send, "localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')")
    await t.send('Page.navigate', { url: `${origin}/fun/licenses?lang=${lang}` })
    await sleep(4000)
    const web = await val(t.send, `(() => { const S = ${STYLE}; const ls = [...document.querySelectorAll('summary > span:last-child')]; const ver = document.querySelector('summary > span:nth-child(2)'); return { n: ls.length, first: ls[0] ? S(ls[0]) : null, translated: ls.filter((e) => e.getAttribute('lang')).slice(0, 1).map(S), version: ver ? S(ver) : null, overflowX: document.documentElement.scrollWidth - innerWidth } })()`)
    await shoot(t, `${tag}-web-${lang}-${width}.png`, width, 'summary')
    report.push({ page: 'web', lang, width, ...web, errors: t.errors })
    await t.close()
  }
  const i = await tab()
  await i.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 2, mobile: width < 600 })
  await i.send('Page.navigate', { url: `${origin}/game/karne/web/x215/ios-lisanslar-sk-bc9dd41d.html` })
  await sleep(2500)
  const ios = await val(i.send, `(() => { const S = ${STYLE}; const t = document.querySelector('.t'); const s = document.querySelector('.s'); return { first: t ? S(t) : null, version: s ? S(s) : null, overflowX: document.documentElement.scrollWidth - innerWidth } })()`)
  await shoot(i, `ios-${width}.png`, width, '.t')
  report.push({ page: 'ios', width, ...ios, errors: i.errors })
  await i.close()
}
writeFileSync(join(out, `olcum-${tag}.json`), `${JSON.stringify(report, null, 1)}\n`)
for (const r of report) console.log(JSON.stringify({ page: r.page, lang: r.lang, w: r.width, n: r.n, label: r.first && [r.first.text, r.first.fontSize, r.first.letterSpacingEm, r.first.color, r.first.transform], tr: r.translated?.[0] && [r.translated[0].text, r.translated[0].whiteSpace], version: r.version && [r.version.fontSize, r.version.color], ovf: r.overflowX, err: r.errors.length }))
