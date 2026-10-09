// W-strike-sunucu frames (Web Blok 151): First Strike on the game server, EN and TR at 393, headless Chrome over CDP.
//   offer-closed   the strike offer without a session: both keys closed and the reason line (iOS uyanis.strike.kapali).
//                  This is what every build shows until W3 (G) brings a session and the module is open for the account.
//   result         the presenter jump's result card (DEV `?presenter=1` path; live BTC from the price feed): the KARAR 10
//                  breakdown with real costs, no "costs on us", no local gold.
//   board-pct      the board and the card with a Server 9a2ed6a2-shaped result (percentile 75, three tier-less rows,
//                  playersLive 3), written into the onboarding store over CDP (no session → no real server result).
//   board-empty    the same with an empty field (percentile null, no rows, playersLive null): "you're first", honest board.
//   void           a VOID result: no number, no breakdown, no gold, "Again?".
//   live-offline   the live card with the server saying live=false: OFFLINE line, no number.
// M0 beside: the landing (First Strike).
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9405', origin = 'http://127.0.0.1:5225', out = 'karne/web/w-strike-sunucu', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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
const SCENES = [
  ['offer-closed', jump('strike-offer'), null, 2500],
  ['result', jump('strike-result'), null, 2500],
  ['board-pct', jump('leaderboard'), `(async () => { const o = ${store}.getState(); o.patch({ outcome: ${JSON.stringify(SETTLED(FIELD_PCT))} }); return 'patched' })()`, 2200],
  ['board-empty', jump('leaderboard'), `(async () => { const o = ${store}.getState(); o.patch({ outcome: ${JSON.stringify(SETTLED(FIELD_EMPTY))} }); return 'patched' })()`, 2200],
  ['void', jump('strike-result'), `(async () => { const o = ${store}.getState(); o.patch({ outcome: ${JSON.stringify(VOID)} }); return 'patched' })()`, 1500],
  ['live-offline', jump('strike-live'), `(async () => { const o = ${store}.getState(); const s = o.strike; if (!s) return 'no-strike'; o.patch({ strike: { ...s, live: { ...s.live, live: false, price: null, pnlNet: null, pnlPct: null } } }); return 'patched' })()`, 1200],
]

const rows = []
const width = 393
for (const lang of ['en', 'tr']) {
  for (const [name, go, patch, wait] of SCENES) {
    const s = await session()
    await open(s, lang, width)
    const jumped = await s.ev(go)
    await sleep(900)
    const patched = patch ? await s.ev(patch) : null
    await sleep(wait)
    await s.shot(`${name}-${lang}-${width}.png`)
    const text = await s.ev(`document.body.innerText`)
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
    rows.push({
      name, lang, width, jumped, patched, overflow: await s.ev(overflow),
      disabledKeys: await s.ev(`document.querySelectorAll('button[disabled]').length`),
      strikeLines: lines.filter((l) => /strike|STRIKE|Market gave|Piyasanın|Costs|Maliyet|Net|BTC moved|BTC hareketi|Break-even|Başa baş|players live|oyuncu çevrimiçi|No other|Henüz başka|board fills|Tablo yalnız|How it works|Nasıl işler|YOU|SEN|gold|Price offline|Fiyat çevrimdışı|Real costs|Gerçek maliyet|void|geçersiz|first|ilk sensin|beat|geçtin/.test(l)).slice(0, 30),
      rawKey: lines.filter((l) => /\bstrike:[a-z]/.test(l)),
      nullPct: /null%|%null|beat\s+%|Oyuncuların\s+%\s/.test(text),
      costsOnUs: lines.find((l) => /costs (are )?on us|maliyetler(i)? bizden/i.test(l)) ?? null,
      thisMinute: /this minute|bu dakika/i.test(text),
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
console.log(JSON.stringify(rows.map((r) => ({ name: r.name, lang: r.lang, jumped: r.jumped, patched: r.patched, overflow: r.overflow, disabledKeys: r.disabledKeys, rawKey: r.rawKey?.length, nullPct: r.nullPct, costsOnUs: r.costsOnUs, thisMinute: r.thisMinute, errors: r.errors?.length })), null, 1))
