// W-tr-ek: the Arcade desk countdown line, EN and TR (393), scrolled into view. Usage: node karne/web/w-tr-ek/masa.mjs <port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9349', origin = 'http://localhost:5209', out = 'karne/web/w-tr-ek'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const res = []
for (const lang of ['en', 'tr']) {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
  let id = 0; const w = new Map(); ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (w.has(m.id)) { w.get(m.id)(m); w.delete(m.id) } }
  const send = (method, params = {}) => new Promise((r) => { id += 1; w.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async (x) => (await send('Runtime.evaluate', { expression: x, returnByValue: true })).result.result.value
  await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await send('Page.navigate', { url: `${origin}/fun/arcade?lang=${lang}` }); await sleep(1500)
  await ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await send('Page.navigate', { url: `${origin}/fun/arcade?lang=${lang}` }); await sleep(5000)
  const line = await ev(`(() => { const e = [...document.querySelectorAll('span')].find((s) => /next round locks in|sonraki tur kilitlenir|US market closed|ABD borsası kapalı/i.test(s.textContent) && s.children.length === 0); if (!e) return null; e.scrollIntoView({ block: 'center' }); return e.parentElement.textContent })()`)
  const src = await ev(`[...document.querySelectorAll('span')].map((s) => s.textContent).filter((x) => / · (live|offline|CANLI|ÇEVRİMDIŞI|LIVE|OFFLINE)$/.test(x)).slice(0, 3)`)
  await sleep(600)
  const r = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(out, `arcade-masa-${lang}-393.png`), Buffer.from(r.result.data, 'base64'))
  res.push({ lang, line, sourceLine: src })
  ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`)
}
writeFileSync(join(out, 'masa.json'), JSON.stringify(res, null, 2) + '\n'); console.log(JSON.stringify(res))
