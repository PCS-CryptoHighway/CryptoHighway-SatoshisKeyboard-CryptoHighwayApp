// Web Blok 239: BTC Fall header with no session (EN + TR, 393 wide). The badge must be the account sentence, not OFFLINE.
// Usage: node btcfall.mjs <origin> <cdpPort> <outDir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [origin, port, out] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(tab.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let seq = 0
const waiting = new Map()
const errors = []
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
})
const cdp = (method, params = {}) => new Promise((r) => { const id = ++seq; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
const evaluate = async (expression) => (await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value
await cdp('Runtime.enable'); await cdp('Page.enable')
await cdp('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
const rows = []
let script = null
for (const lang of ['en', 'tr']) {
  if (script) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: script })
  script = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('sk.lang', '${lang}'); localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true') } catch {}` })).result.identifier
  errors.length = 0
  await cdp('Page.navigate', { url: `${origin}/fun/btcfall?lang=${lang}` })
  await sleep(6000)
  const header = await evaluate(`document.querySelector('main header')?.innerText ?? null`)
  const text = await evaluate('document.body.innerText')
  const overflow = await evaluate('Math.max(0, document.documentElement.scrollWidth - window.innerWidth)')
  const shot = await cdp('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(out, `btcfall-signedout-${lang}-393.png`), Buffer.from(shot.result.data, 'base64'))
  rows.push({ lang, header, offlineAnywhere: /\bOFFLINE\b|ÇEVRİMDIŞI/.test(text), overflow, errors: [...errors] })
}
writeFileSync(join(out, 'btcfall.json'), JSON.stringify(rows, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`)
ws.close()
