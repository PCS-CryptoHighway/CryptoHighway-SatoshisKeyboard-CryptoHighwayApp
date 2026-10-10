// Web Blok 200 frames: the real Events card (open + LOCKED) and the real Manipulation screen, EN + TR, 393 wide.
// Runs against a Vite dev server (SK_API_TARGET pointed at a closed port: no game server, no session) and a headless
// Chrome with remote debugging. The page clock is set by shifting Date (the app's clock reads Date.now); the BTC line
// is listed through the app's own store with sk-core cryptoMarket — no price feed, so no "now $" line.
// Usage: node kare.mjs <origin> <cdpPort> <outDir>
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

await cdp('Runtime.enable')
await cdp('Page.enable')
await cdp('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })

const SCENES = [
  { name: 'events-open', at: '2026-10-11T09:00:00Z', path: 'events', want: { en: ['closes in 2:59:', 'at 00:00 UTC?'], tr: ['kapanış 2:59:', "00:00 UTC'de"] } },
  { name: 'events-locked', at: '2026-10-11T15:00:00Z', path: 'events', want: { en: ['LOCKED', 'at 00:00 UTC?'], tr: ['KİLİTLİ', "00:00 UTC'de"] } },
  // The production build lists no instrument (SIM_CROWD off, KARAR 29), so the order book card is not drawn: the frame
  // records that, and that no "ORDER BOOK" / "EMİR DEFTERİ" title of any wording is on the page.
  { name: 'manip-empty', at: '2026-10-11T09:00:00Z', path: 'manipulation', want: { en: ['EMPTY · NO TOKEN ON THE MARKET YET'], tr: ['BOŞ'] }, absent: /ORDER BOOK|EMİR DEFTERİ/ },
]
const rows = []
let script = null
for (const lang of ['en', 'tr']) {
  for (const s of SCENES) {
    if (script) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: script })
    const target = Date.parse(s.at)
    script = (await cdp('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => { const R = Date; const off = ${target} - R.now(); const now = () => R.now() + off;
        class D extends R { constructor(...a) { if (a.length === 0) super(now()); else super(...a) } static now() { return now() } }
        window.Date = D; try { localStorage.setItem('sk.lang', '${lang}'); localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true') } catch {} })()`,
    })).result.identifier
    errors.length = 0
    await cdp('Page.navigate', { url: `${origin}/fun/${s.path}?lang=${lang}` })
    await sleep(3500)
    if (s.path === 'events') {
      await evaluate(`(async () => {
        const { useGame } = await import('/game/src/store/store.ts')
        const ev = await import('/game/packages/sk-core/src/rules/events.ts')
        const g = useGame.getState()
        if (!g.wallet) g.connectWallet('passkey', Date.now())
        useGame.getState().listEventMarkets([ev.cryptoMarket('BTCUSDT', 81700, Date.now())])
        return useGame.getState().eventMarkets.length
      })().catch((e) => String(e))`)
      await sleep(1500)
    } else {
      await evaluate(`(() => { const el = [...document.querySelectorAll('p')].find((p) => /ORDER BOOK|EMİR DEFTERİ/.test(p.textContent)); el?.scrollIntoView({ block: 'center' }) })()`)
      await sleep(800)
    }
    const text = await evaluate('document.body.innerText')
    const overflow = await evaluate('Math.max(0, document.documentElement.scrollWidth - window.innerWidth)')
    if (s.path === 'events') await evaluate(`document.querySelector('article')?.scrollIntoView({ block: 'center' })`)
    await sleep(300)
    const shot = await cdp('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(out, `${s.name}-${lang}-393.png`), Buffer.from(shot.result.data, 'base64'))
    const want = s.want[lang]
    rows.push({ name: s.name, lang, at: s.at, found: want.map((w) => [w, text.includes(w)]), oldBadge: /ORDER BOOK · IN-GAME|EMİR DEFTERİ · OYUN İÇİ/.test(text), bookTitle: s.absent ? s.absent.test(text) : null, overflow, errors: [...errors] })
  }
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, rows }, null, 2) + '\n')
console.log(JSON.stringify(rows))
await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`)
ws.close()
