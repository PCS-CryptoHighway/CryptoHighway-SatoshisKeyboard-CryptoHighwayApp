// W-tr-onay-168 frames (Web Blok 169 EK): the five lines the third TR reading rewrote, EN and TR at 393, headless
// Chrome over CDP, Vite without sign-in config (render-only: no session, no Firebase).
//   offer-closed   strike offer, no sign-in on this build: wallet:closed.build ("…bu sürümde kurulu değil.")
//   identity       the connect beat's AI line: wallet:identity.ai = iOS uyanis.kimlik.ai ("on loan for the strike")
//   result-lost    a Server-shaped SETTLED loss written into the onboarding store over CDP (no session → no real
//                  server result): strike:result.lost = iOS uyanis.sonuc.sanal, nothing softened (KARAR 89)
//   result-flat    the same with |net| under the flat line: strike:result.flat "Flat/Düz: …" (KARAR 89)
//   result-nofield a SETTLED win with no field: strike:result.noField ("diğer oyuncuların strike'ları")
// M0 beside: the landing (First Strike).
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9417', origin = 'http://127.0.0.1:5237', out = 'karne/web/w-tr-onay-168/kareler', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
// Vite serves the modules under its base (vite.config `base: '/game/'`); the app's routes sit at the origin.
const BASE = process.env.SK_VITE_BASE ?? '/game'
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
  const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')) }
  const close = async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) }
  await send('Runtime.enable'); await send('Page.enable')
  return { send, ev, shot, close, errors }
}

const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`
// Without a session the server answers 401 to every player call; those lines are the honest state, not a fault.
const real = (errs) => errs.filter((e) => !/401|Unauthorized|INVALID_CREDENTIAL|Failed to load resource/.test(e))

async function open(s, lang, width) {
  await s.send('Emulation.setDeviceMetricsOverride', { width, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = `${origin}/?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4500)
}

// Server strike.service.ts StrikeSonucu (9a2ed6a2); the field is strike.rules Alan + playersLive (rows { handle, pnlPct }).
const FIELD_PCT = { strikers: 4, windowHours: 24, percentile: 75, rankAfter: 2, rankAtZero: 2, top: [{ handle: 'ember_line', pnlPct: 1.2 }, { handle: 'keycap_monk', pnlPct: 0.4 }, { handle: 'node_ledger', pnlPct: -0.3 }], playersLive: 3 }
const FIELD_EMPTY = { strikers: 0, windowHours: 24, percentile: null, rankAfter: 1, rankAtZero: 1, top: [], playersLive: null }
const SETTLED = (field) => ({ strikeId: 'kare-1', status: 'SETTLED', side: 'long', openedAt: '2026-10-09T12:00:00.000Z', closedAt: '2026-10-09T12:00:15.000Z', reason: 'strike-timer', entryPrice: 62000.5, exitPrice: 62100, pnlNet: 3, pnlPct: 0.3, won: true, gold: 50, gross: 10, costs: { open: 5, impact: 0.5, slippage: 0.49, borrow: 0.01, close: 1, total: 7 }, movePct: 0.161, breakEvenMovePct: 0.14, field })
const VOID = { ...SETTLED(null), status: 'VOID', reason: 'price-offline', exitPrice: null, pnlNet: null, pnlPct: null, won: null, gold: 0, gross: null, costs: null, movePct: null, breakEvenMovePct: null, field: null }

const store = `(await import('${BASE}/src/screens/onboarding/onboarding.ts')).useOnboarding`
const jump = (beat) => `(async () => (await import('${BASE}/src/screens/onboarding/jump.ts')).jumpToBeat('${beat}'))()`
const COSTS = { open: 5, impact: 0.5, slippage: 0.49, borrow: 0.01, close: 1, total: 7 }
const BASE_RESULT = { strikeId: 'kare-168', status: 'SETTLED', side: 'long', openedAt: '2026-10-09T12:00:00.000Z', closedAt: '2026-10-09T12:00:15.000Z', reason: 'strike-timer', entryPrice: 62000.5, costs: COSTS, breakEvenMovePct: 0.14, field: null }
const LOST = { ...BASE_RESULT, exitPrice: 61950, pnlNet: -12, pnlPct: -1.2, won: false, gold: 25, gross: -5, movePct: -0.081 }
const FLAT = { ...BASE_RESULT, exitPrice: 62000.5, pnlNet: 0, pnlPct: 0, won: false, gold: 25, gross: 0, movePct: 0 }
const WON = { ...BASE_RESULT, exitPrice: 62100, pnlNet: 3, pnlPct: 0.3, won: true, gold: 50, gross: 10, movePct: 0.161 }
// No price feed in a render-only run (SK_API_TARGET points nowhere), so the presenter jump to the result beat refuses
// (jump.ts: price == null → false); the beat and the Server-shaped outcome are written into the store directly.
const patch = (o) => `(async () => { ${store}.getState().patch({ beat: 'strike-result', replay: true, strike: null, outcome: ${JSON.stringify(o)} }); return 'patched' })()`
const SCENES = [
  ['offer-closed', jump('strike-offer'), null, 2500],
  ['identity', jump('identity'), null, 6000],
  ['result-lost', jump('strike-result'), patch(LOST), 1500],
  ['result-flat', jump('strike-result'), patch(FLAT), 1500],
  ['result-nofield', jump('strike-result'), patch(WON), 1500],
]
const WANT = {
  'offer-closed': { en: "Sign-in isn't set up on this build.", tr: 'Giriş bu sürümde kurulu değil.' },
  identity: { en: 'The Paragon was on loan for the strike. Reforge your own to keep it.', tr: 'Paragon strike için ödünçtü. Kalıcı olsun istiyorsan kendininkini reforge et.' },
  'result-lost': { en: 'Virtual money — no real money moved.', tr: 'Sanal para — gerçek para hareket etmedi.' },
  'result-flat': { en: 'Flat: the price held still.', tr: 'Düz: fiyat yerinde durdu.' },
  'result-nofield': { en: 'other strikers come from the game server', tr: "diğer oyuncuların strike'ları oyun sunucusundan gelir" },
}
const rows = []
const width = 393
for (const lang of ['en', 'tr']) {
  for (const [name, go, p, wait] of SCENES) {
    const s = await session()
    await open(s, lang, width)
    const jumped = await s.ev(go)
    await sleep(900)
    const patched = p ? await s.ev(p) : null
    await sleep(wait)
    await s.shot(`${name}-${lang}-${width}.png`)
    const text = await s.ev(`document.body.innerText`)
    rows.push({
      name, lang, width, jumped, patched, overflow: await s.ev(overflow),
      found: text.includes(WANT[name][lang]),
      softened: /nothing burned|yanmadı/i.test(text), basaBasFlat: /Başa baş: fiyat/.test(text), mine30: /mine for 30|30 dakika benim/.test(text),
      rawKey: (text.match(/\b(strike|wallet):[a-z][\w.]*/g) ?? []).slice(0, 5),
      errors: real(s.errors), allErrors: s.errors.length,
    })
    await s.close()
  }
}
{
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  await s.shot('m0-landing.png')
  rows.push({ m0: 'landing' })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
