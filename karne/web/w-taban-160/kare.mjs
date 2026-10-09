// Web Blok 160 (w-taban-160 · D1) — the connect role as the web draws it, 393×852, EN + TR, next to the M0 draft.
//   offer     First Strike's connect beat: the offer card and its call to action ("Connect account")
//   sheet     the call to action pressed (configured build, render-only VITE_FIREBASE_* values): the account sheet
//   confirm   Sign in with Apple picked: the confirm step (account line, never the passkey words)
//   gate      /fun/forge with no account: the top bar's call to action + the gate line ("Connect your account to …")
//   m0        the M0 draft's same surfaces (file://): its sheet and its top bar
// Live Firebase / server round trips are NOT measured here (no web config yet).
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9406', origin = 'http://127.0.0.1:5226/game', out = '.', m0 = '../../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const BASE = '/game'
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
const real = (errs) => errs.filter((e) => !/401|404|Unauthorized|Failed to load resource|GUEST_DISABLED|ERR_CONNECTION_REFUSED/.test(e))
const press = (text) => `(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); if (!b) return 'no-button:' + ${JSON.stringify(text)}; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return 'pressed' })()`
const sheetText = `(() => { const d = document.querySelector('[role=dialog]'); return d ? d.innerText : null })()`
// The top bar's call to action: its text, its box and whether it fits its row (no clipped label).
const barButton = (text) => `(() => { const b = [...document.querySelectorAll('header button, button')].find((x) => x.textContent.trim() === ${JSON.stringify(text)}); if (!b) return null; const r = b.getBoundingClientRect(); return { text: b.textContent.trim(), w: Math.round(r.width), right: Math.round(r.right), clipped: b.scrollWidth > b.clientWidth } })()`
const WALLET_WORDS = /connect (a |your )?wallet|cüzdan(ı)? bağla(?!ntı)|new to crypto|kriptoya yeni|passkey/i

async function open(s, lang, path = '/') {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  // The landing lives under the game base; the mode addresses (/fun/…) at the root, as the server serves them.
  const url = path === '/' ? `${origin}/?lang=${lang}` : `${origin.replace(/\/game$/, '')}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3000)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4000)
}

const W = { en: { cta: 'Connect account', apple: 'Sign in with Apple', back: 'Back' }, tr: { cta: 'Hesabı bağla', apple: 'Apple ile giriş yap', back: 'Geri' } }
const rows = []
for (const lang of ['en', 'tr']) {
  const s = await session()
  await open(s, lang)
  await s.ev(`(async () => (await import('${BASE}/src/screens/onboarding/jump.ts')).jumpToBeat('connect'))()`)
  await sleep(1400)
  await s.shot(`offer-${lang}-393.png`)
  const offer = await s.ev(`document.body.innerText`)
  rows.push({ name: 'offer', lang, cta: offer.includes(W[lang].cta), walletWords: WALLET_WORDS.test(offer), overflow: await s.ev(overflow), errors: real(s.errors) })

  const pressed = await s.ev(press(W[lang].cta))
  await sleep(1000)
  await s.shot(`sheet-${lang}-393.png`)
  const sheet = await s.ev(sheetText)
  rows.push({ name: 'sheet', lang, pressed, status: await s.ev(`(async () => (await import('${BASE}/src/api/auth.ts')).useAuth.getState().status)()`), sheet, walletWords: WALLET_WORDS.test(sheet ?? ''), overflow: await s.ev(overflow), errors: real(s.errors) })

  const p2 = await s.ev(press(W[lang].apple))
  await sleep(800)
  await s.shot(`confirm-${lang}-393.png`)
  const confirm = await s.ev(sheetText)
  rows.push({ name: 'confirm', lang, pressed: p2, sheet: confirm, walletWords: WALLET_WORDS.test(confirm ?? ''), overflow: await s.ev(overflow), errors: real(s.errors) })
  await s.close()

  const g = await session()
  await open(g, lang, '/fun/forge')
  await sleep(1000)
  await g.shot(`gate-${lang}-393.png`)
  const page = await g.ev(`document.body.innerText`)
  rows.push({ name: 'gate /fun/forge', lang, bar: await g.ev(barButton(W[lang].cta)), gateLine: (page.match(lang === 'en' ? /Connect your account[^\n]*/ : /[^\n]*hesabını bağla[^\n]*/) ?? [null])[0], walletWords: WALLET_WORDS.test(page), overflow: await g.ev(overflow), errors: real(g.errors) })
  await g.close()
}

const s = await session()
await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
await sleep(1500)
await s.shot('m0-topbar.png')
const step = await s.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => /Connect a wallet/.test(x.textContent)); if (!b) return 'no-step'; b.click(); return b.textContent.trim() })()`)
await sleep(1200)
const opened = await s.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.dataset.act === 'connect'); if (!b) return 'no-connect'; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); return b.textContent.trim() })()`)
await sleep(900)
await s.shot('m0-wallet-sheet.png')
rows.push({ m0: 'top bar + wallet sheet', step, opened })
await s.close()

writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
