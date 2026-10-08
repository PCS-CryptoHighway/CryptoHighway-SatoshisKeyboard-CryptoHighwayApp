// Web first-launch notice frames: the notice (server text) EN and TR, desktop and phone; after accept the awakening
// starts; the profile's "Privacy and policies" section reopens it and links the server's Terms/Privacy pages; a larger
// policy version opens it again. M0's same screen (wake · beat 2 "CH · Disclaimer") beside it.
// Usage: node karne/web/web-feragat/kare-feragat.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9341', origin = 'http://localhost:5203', out = 'karne/web/web-feragat', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const VIEWS = [['desktop', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }], ['393', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true }]]

async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const listeners = []
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else for (const l of listeners) l(m) }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  return { send, on: (l) => listeners.push(l), close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const ev = async (s, expression) => (await s.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value
const shot = async (s, file, clip) => {
  const r = await s.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {}) })
  writeFileSync(join(out, file), Buffer.from(r.result.data, 'base64'))
}
const PROBE = `(() => { const d = document.querySelector('[data-testid=disclaimer]'); const acc = d?.querySelector('[data-testid=disclaimer-accept]');
  return { open: !!d, title: d?.querySelector('h2')?.innerText ?? null, paragraphs: d ? d.querySelectorAll('[data-testid=disclaimer-body] p').length : 0,
    accept: acc?.innerText ?? null, offline: d ? /OFFLINE until the live price returns|canlı fiyat dönene dek OFFLINE gösterir/.test(d.innerText) : false,
    focus: document.activeElement?.dataset?.testid ?? null, overflow: document.documentElement.scrollWidth > innerWidth + 1, lang: document.documentElement.lang } })()`

const rows = []
for (const [view, metrics] of VIEWS)
  for (const lang of ['en', 'tr']) {
    const s = await session()
    const errors = []
    s.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) })
    s.on((m) => { if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ')) })
    await s.send('Runtime.enable'); await s.send('Page.enable')
    await s.send('Emulation.setDeviceMetricsOverride', metrics)
    // A first visit: nothing accepted in this browser yet.
    await s.send('Page.navigate', { url: `${origin}/fun?lang=${lang}` })
    await sleep(1500)
    await ev(s, 'localStorage.clear()')
    await s.send('Page.navigate', { url: `${origin}/fun?lang=${lang}` })
    await sleep(3500)
    const first = await ev(s, PROBE)
    // Keys do not wake the keyboard under the notice; the clock does not run.
    await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'k', code: 'KeyK' })
    await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'k', code: 'KeyK' })
    await sleep(300)
    const under = await ev(s, `({ open: !!document.querySelector('[data-testid=disclaimer]'), typed: document.body.innerText.includes('Press any key') || /tuşa bas/i.test(document.body.innerText) })`)
    await shot(s, `feragat-${lang}-${view}.png`)
    // Accept: the notice closes and the awakening starts from its own zero.
    await ev(s, `document.querySelector('[data-testid=disclaimer-accept]')?.click()`)
    await sleep(4800)
    const after = await ev(s, `({ open: !!document.querySelector('[data-testid=disclaimer]'), seen: localStorage.getItem('hasSeenFirstLaunchDisclaimer'), version: localStorage.getItem('policy.seenVersion'), text: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 200) })`)
    await shot(s, `kabul-sonra-${lang}-${view}.png`)
    // The profile: Privacy and policies.
    await s.send('Page.navigate', { url: `${origin}/fun/profile?lang=${lang}` })
    await sleep(3500)
    const profile = await ev(s, `(() => { const sec = document.querySelector('[data-testid=profile-legal]'); sec?.scrollIntoView({ block: 'center' });
      return sec ? { text: sec.innerText.replace(/\\s+/g, ' '), links: [...sec.querySelectorAll('a')].map((a) => a.getAttribute('href')) } : null })()`)
    await sleep(400)
    const rect = await ev(s, `(() => { const r = document.querySelector('[data-testid=profile-legal]')?.getBoundingClientRect(); return r ? { x: Math.max(0, r.x + scrollX - 8), y: Math.max(0, r.y + scrollY - 8), width: r.width + 16, height: r.height + 16 } : null })()`)
    if (rect) await shot(s, `profil-yasal-${lang}-${view}.png`, rect)
    const pages = []
    for (const href of profile?.links ?? []) {
      const r = await ev(s, `fetch(${JSON.stringify(href)}).then(async (r) => ({ status: r.status, type: r.headers.get('content-type'), title: ((await r.text()).match(/<title>([^<]*)<\\/title>/) || [])[1] ?? null }))`)
      pages.push({ href, ...r })
    }
    await ev(s, `[...document.querySelectorAll('[data-testid=profile-legal] button')][0]?.click()`)
    await sleep(800)
    const reopened = await ev(s, PROBE)
    await ev(s, `document.querySelector('[data-testid=disclaimer-accept]')?.click()`)
    // A larger policy version on the server: shown again until accepted.
    await ev(s, `localStorage.setItem('policy.seenVersion', '5')`)
    await s.send('Page.navigate', { url: `${origin}/fun/terminal?lang=${lang}` })
    await sleep(4000)
    const policy = await ev(s, `({ open: !!document.querySelector('[data-testid=disclaimer]'), version: localStorage.getItem('policy.seenVersion') })`)
    await ev(s, `document.querySelector('[data-testid=disclaimer-accept]')?.click()`)
    await sleep(300)
    const policyAfter = await ev(s, `({ open: !!document.querySelector('[data-testid=disclaimer]'), version: localStorage.getItem('policy.seenVersion') })`)
    rows.push({ view, lang, first, keyUnderNotice: under, after, profile, pages, reopened, policy, policyAfter, errors })
    await s.close()
  }

// M0's same screen: the awakening strip, beat 2 "CH · Disclaimer · Live Data · Virtual $".
{
  const s = await session()
  await s.send('Page.enable'); await s.send('Runtime.enable')
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(2500)
  await ev(s, `document.querySelector('#nav [data-open="wake"]')?.click()`)
  await sleep(600)
  await ev(s, `document.querySelector('#beats [data-beat="1"]')?.click()`)
  await sleep(800)
  const rect = await ev(s, `(() => { const r = document.querySelector('#dev').getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await shot(s, 'm0-feragat.png', rect)
  rows.push({ m0: await ev(s, `document.querySelector('#scr .body')?.innerText.replace(/\\s+/g, ' ') ?? null`) })
  await s.close()
}
writeFileSync(join(out, 'kare-feragat.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
