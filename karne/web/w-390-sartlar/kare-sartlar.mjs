// Web #390 frames: the profile's "Privacy and policies" section in TR names the legal link «Kullanım Şartları»
// (Y-4 single name, #366), EN beside it; desktop and phone. M0's same screen (ch-me, the account rows) beside it.
// Usage: node karne/web/w-390-sartlar/kare-sartlar.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9390', origin = 'http://localhost:5390', out = 'karne/web/w-390-sartlar', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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

const rows = []
for (const [view, metrics] of VIEWS)
  for (const lang of ['tr', 'en']) {
    const s = await session()
    const errors = []
    s.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) })
    await s.send('Runtime.enable'); await s.send('Page.enable')
    await s.send('Emulation.setDeviceMetricsOverride', metrics)
    await s.send('Page.navigate', { url: `${origin}/fun/profile?lang=${lang}` })
    await sleep(3500)
    // The first-launch notice may cover the page in a fresh browser: accept it, then read the section.
    await ev(s, `document.querySelector('[data-testid=disclaimer-accept]')?.click()`)
    await sleep(800)
    const profile = await ev(s, `(() => { const sec = document.querySelector('[data-testid=profile-legal]'); sec?.scrollIntoView({ block: 'center' });
      return sec ? { text: sec.innerText.replace(/\\s+/g, ' '), links: [...sec.querySelectorAll('a')].map((a) => a.innerText.trim()) } : null })()`)
    await sleep(400)
    await shot(s, `profil-${lang}-${view}.png`)
    const rect = await ev(s, `(() => { const r = document.querySelector('[data-testid=profile-legal]')?.getBoundingClientRect(); return r ? { x: Math.max(0, r.x + scrollX - 8), y: Math.max(0, r.y + scrollY - 8), width: r.width + 16, height: r.height + 16 } : null })()`)
    if (rect) await shot(s, `profil-yasal-${lang}-${view}.png`, rect)
    const old = await ev(s, `document.body.innerText.includes('Kullanım Koşulları')`)
    rows.push({ view, lang, profile, oldNameOnPage: old, errors })
    await s.close()
  }

// M0's same screen: ch-me, the account rows (Password · Privacy · Terms · Delete account).
{
  const s = await session()
  await s.send('Page.enable'); await s.send('Runtime.enable')
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(2500)
  await ev(s, `document.querySelector('#nav [data-open="ch-me"]')?.click()`)
  await sleep(800)
  const rect = await ev(s, `(() => { const r = document.querySelector('#dev').getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await shot(s, 'm0-ch-me.png', rect)
  rows.push({ m0: await ev(s, `[...document.querySelectorAll('#scr .rowline')].map((e) => e.innerText.replace(/\\s+/g, ' ')).filter((t) => /Terms|Privacy/.test(t))`) })
  await s.close()
}
writeFileSync(join(out, 'kare-sartlar.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
