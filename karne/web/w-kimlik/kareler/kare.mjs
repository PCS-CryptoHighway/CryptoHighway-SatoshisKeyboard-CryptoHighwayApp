// Web Blok 152 (W3-kimlik) — the wallet sheet as the web draws it, 393×852, EN + TR, next to the M0 draft.
//   closed       no VITE_FIREBASE_* in the build (Vite run A): Connect → the sheet says sign-in is not set up
//   signed-out   configured build (Vite run B, render-only values), nobody signed in: Apple + Google options
//   confirm      Apple picked: the confirm step
//   guest        CDP-injected state (useAuth 'guest' + a session): the same options, the guest row exists
//   account      CDP-injected state (useAuth 'account' + handle + local wallet): top bar and /wallet header
//   m0           the M0 draft's wallet sheet (file://)
// Live Firebase / server round trips are NOT measured here (no web config yet, ORKESTRA-DURUM Reader item 5).
// Usage: node kare.mjs <cdp-port> <origin> <out> <run: A|B> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9407', origin = 'http://127.0.0.1:5190', out = '.', run = 'A', m0 = '../../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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
// 401/404 from the local game server for an injected session are the honest answers, not faults.
const real = (errs) => errs.filter((e) => !/401|404|Unauthorized|Failed to load resource|GUEST_DISABLED/.test(e))
const press = (text) => `(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); if (!b) return 'no-button:' + ${JSON.stringify(text)}; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return 'pressed' })()`
const sheetText = `(() => { const d = document.querySelector('[role=dialog]'); return d ? d.innerText : null })()`

async function open(s, lang) {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = `${origin}/?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3000)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4000)
}

const W = { en: { connect: 'Connect wallet', apple: 'Sign in with Apple' }, tr: { connect: 'Cüzdan bağla', apple: 'Apple ile giriş yap' } }
const rows = []
for (const lang of run === 'M0' ? [] : ['en', 'tr']) {
  const s = await session()
  await open(s, lang)
  await s.ev(`(async () => (await import('${BASE}/src/screens/onboarding/jump.ts')).jumpToBeat('connect'))()`)
  await sleep(1200)
  const status = await s.ev(`(async () => (await import('${BASE}/src/api/auth.ts')).useAuth.getState().status)()`)
  const pressed = await s.ev(press(W[lang].connect))
  await sleep(900)
  const name = run === 'A' ? 'closed' : 'signed-out'
  await s.shot(`${name}-${lang}-393.png`)
  rows.push({ run, name, lang, status, pressed, sheet: await s.ev(sheetText), overflow: await s.ev(overflow), errors: real(s.errors) })

  if (run === 'B') {
    // confirm step: Apple picked
    const p2 = await s.ev(press(W[lang].apple))
    await sleep(700)
    await s.shot(`confirm-${lang}-393.png`)
    rows.push({ run, name: 'confirm', lang, pressed: p2, buttons: await s.ev(`[...document.querySelectorAll('[role=dialog] button')].map((b) => b.textContent.trim().slice(0, 40))`), sheet: await s.ev(sheetText), overflow: await s.ev(overflow), errors: real(s.errors) })

    // guest: the state a guest row leaves behind, injected (no live Firebase here)
    await s.ev(`(async () => { const a = await import('${BASE}/src/api/auth.ts'); const se = await import('${BASE}/src/api/session.ts'); se.setSession({ uid: 'render-guest', token: async () => 'render-only' }); se.setSessionHandle('quiet_ledger'); a.useAuth.setState({ status: 'guest' }); return 'injected' })()`)
    await s.ev(press(lang === 'en' ? 'Back' : 'Geri'))
    await sleep(700)
    await s.shot(`guest-${lang}-393.png`)
    rows.push({ run, name: 'guest (injected)', lang, status: await s.ev(`(async () => (await import('${BASE}/src/api/auth.ts')).useAuth.getState().status)()`), sheet: await s.ev(sheetText), overflow: await s.ev(overflow), errors: real(s.errors) })

    // account: Apple/Google proven (injected) + the local wallet record carrying the server's name
    await s.send('Page.navigate', { url: `${origin}/fun/wallet?lang=${lang}` })
    await sleep(3500)
    await s.ev(`(async () => { const a = await import('${BASE}/src/api/auth.ts'); const se = await import('${BASE}/src/api/session.ts'); const st = await import('${BASE}/src/store/store.ts'); se.setSession({ uid: 'render-account', token: async () => 'render-only' }); se.setSessionHandle('ember_line'); a.useAuth.setState({ status: 'account' }); st.useGame.getState().connectWallet('passkey', Date.now()); st.useGame.setState((g) => ({ wallet: { ...g.wallet, handle: 'ember_line' } })); return 'injected' })()`)
    await sleep(1500)
    await s.shot(`account-${lang}-393.png`)
    const text = await s.ev(`document.body.innerText`)
    rows.push({ run, name: 'account (injected)', lang, handleShown: /ember_line/.test(text), head: text.slice(0, 240), overflow: await s.ev(overflow), errors: real(s.errors) })
  }
  await s.close()
}
if (run === 'A' || run === 'M0') {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const step = await s.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => /Connect a wallet/.test(x.textContent)); if (!b) return 'no-step'; b.click(); return b.textContent.trim() })()`)
  await sleep(1200)
  const opened = await s.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.dataset.act === 'connect'); if (!b) return 'no-connect'; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); return b.textContent.trim() })()`)
  await sleep(900)
  await s.shot('m0-wallet-sheet.png')
  rows.push({ m0: 'wallet sheet', step, opened, sheet: await s.ev(`(() => { const d = document.querySelector('[role=dialog], .sheet, [data-sheet]'); return d ? d.innerText.slice(0, 300) : document.body.innerText.includes('Passkey') })()`) })
  await s.close()
}
writeFileSync(join(out, `kare-${run}.json`), JSON.stringify({ origin, run, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
