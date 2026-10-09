// Web Blok 161 (w-kucuk-161) — the surfaces this slice touched, 393×852, EN + TR, next to the M0 draft.
//   offer-info  First Strike's offer beat with ⓘ strike.offer open: the gold row (no session → the rule; the server's word)
//   identity    the identity beat's typed line: "Reforge your own" / "kendininkini reforge et"
//   sheet       the account sheet with the wallet tiles on (render-only VITE_SK_WALLET_TILES=on): role names, no brand
//   qr          the mobile-wallet tile pressed: "Scan with a mobile wallet"
//   confirm     a social tile pressed: "…the wallet-connection provider's infrastructure"
//   launch      /fun/launch: the page intro "Bonding-curve launch rules, …"
//   price       the landing's price card with its source-trace code (FKEZ4MKK) and the code's first tap (diagnosis)
//   m0-*        the M0 draft's same surfaces (file://, 1440 wide as Blok 160 took them)
// Live Firebase / server round trips are NOT measured here (SK_API_TARGET points nowhere; no web config).
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9407', origin = 'http://127.0.0.1:5227/game', out = '.', m0 = '../../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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
const real = (errs) => errs.filter((e) => !/401|404|Unauthorized|Failed to load resource|GUEST_DISABLED|ERR_CONNECTION_REFUSED|ECONNREFUSED|502|504/.test(e))
const press = (text) => `(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); if (!b) return 'no-button:' + ${JSON.stringify(text)}; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); return 'pressed' })()`
const pressInfo = (id) => `(() => { const b = document.querySelector('[data-info-id="${id}"]'); if (!b) return 'no-info:${id}'; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return 'opened' })()`
const dialogText = `(() => [...document.querySelectorAll('[role=dialog]')].map((d) => d.innerText).join('\\n---\\n') || null)()`
const BRAND = /\b(Phantom|MetaMask|Jupiter (Wallet|Mobile|Studio|Lock|Perps|Send)|Reown|Kora|WalletConnect)\b/i
const jump = (beat) => `(async () => (await import('${BASE}/src/screens/onboarding/jump.ts')).jumpToBeat(${JSON.stringify(beat)}))()`

async function open(s, lang, path = '/') {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = path === '/' ? `${origin}/?lang=${lang}` : `${origin.replace(/\/game$/, '')}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3000)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4000)
}

const W = {
  en: { cta: 'Connect account', mobile: 'Mobile wallet', google: 'Passkey', gold: 'Strike gold', reforge: /Reforge your own/ },
  tr: { cta: 'Hesabı bağla', mobile: 'Mobil cüzdan', google: 'Passkey', gold: "Strike gold'u", reforge: /kendininkini reforge et/ },
}
const rows = []
for (const lang of ['en', 'tr']) {
  // offer + ⓘ strike.offer
  const s = await session()
  await open(s, lang)
  await s.shot(`price-${lang}-393.png`)
  const trace = await s.ev(`(() => { const b = [...document.querySelectorAll('button, span')].find((x) => x.textContent.trim() === 'FKEZ4MKK'); if (!b) return null; const r = b.getBoundingClientRect(); return { tag: b.tagName, w: Math.round(r.width), h: Math.round(r.height), aria: b.getAttribute('aria-label') } })()`)
  const tapped = await s.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'FKEZ4MKK'); if (!b) return 'no-button'; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); return 'tapped' })()`)
  await sleep(700)
  await s.shot(`price-trace-tap-${lang}-393.png`)
  const bubble = await s.ev(`(() => { const d = document.querySelector('[role=tooltip], [role=dialog], [data-iz-balon]'); return d ? d.innerText : null })()`)
  rows.push({ name: 'price card + trace code', lang, trace, tapped, bubble, overflow: await s.ev(overflow), errors: real(s.errors) })
  await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' })
  await sleep(300)

  await s.ev(jump('strike-offer'))
  await sleep(1500)
  const opened = await s.ev(pressInfo('strike.offer'))
  await sleep(1200)
  // The live rows sit at the sheet's foot: scroll every scroller inside the sheet to its end before the frame.
  await s.ev(`(() => { for (const d of document.querySelectorAll('[role=dialog], [role=dialog] *')) if (d.scrollHeight > d.clientHeight + 4) d.scrollTop = d.scrollHeight; return true })()`)
  await sleep(400)
  await s.shot(`offer-info-${lang}-393.png`)
  const info = await s.ev(dialogText)
  const goldLine = (info ?? '').split('\n').map((l, i, a) => (l.trim() === W[lang].gold ? `${l.trim()} = ${a[i + 1]?.trim()}` : null)).find(Boolean) ?? null
  rows.push({ name: 'offer ⓘ strike.offer', lang, opened, goldLine, brand: BRAND.test(info ?? ''), overflow: await s.ev(overflow), errors: real(s.errors) })
  await s.close()

  // identity line
  const i = await session()
  await open(i, lang)
  await i.ev(jump('identity'))
  await sleep(5200)
  await i.shot(`identity-${lang}-393.png`)
  const idText = await i.ev(`document.body.innerText`)
  rows.push({ name: 'identity line', lang, reforge: W[lang].reforge.test(idText), bareForge: lang === 'en' ? /\bForge your own/.test(idText) : /(^|\s)forge et/.test(idText), overflow: await i.ev(overflow), errors: real(i.errors) })
  await i.close()

  // wallet sheet (tiles on), QR step, social confirm
  const w = await session()
  await open(w, lang)
  await w.ev(jump('connect'))
  await sleep(1400)
  const p1 = await w.ev(press(W[lang].cta))
  await sleep(1000)
  await w.shot(`sheet-${lang}-393.png`)
  const sheet = await w.ev(dialogText)
  rows.push({ name: 'wallet sheet (tiles on)', lang, pressed: p1, sheet, brand: BRAND.test(sheet ?? ''), overflow: await w.ev(overflow), errors: real(w.errors) })
  const p2 = await w.ev(press(W[lang].google))
  await sleep(900)
  await w.shot(`confirm-${lang}-393.png`)
  const confirm = await w.ev(dialogText)
  rows.push({ name: 'social confirm', lang, pressed: p2, sheet: confirm, brand: BRAND.test(confirm ?? ''), overflow: await w.ev(overflow), errors: real(w.errors) })
  await w.close()

  const q = await session()
  await open(q, lang)
  await q.ev(jump('connect'))
  await sleep(1400)
  await q.ev(press(W[lang].cta))
  await sleep(1000)
  const p3 = await q.ev(press(W[lang].mobile))
  await sleep(900)
  await q.shot(`qr-${lang}-393.png`)
  const qr = await q.ev(dialogText)
  rows.push({ name: 'QR step', lang, pressed: p3, sheet: qr, brand: BRAND.test(qr ?? ''), overflow: await q.ev(overflow), errors: real(q.errors) })
  await q.close()

  // launch
  const l = await session()
  await open(l, lang, '/fun/launch')
  await sleep(1200)
  await l.shot(`launch-${lang}-393.png`)
  const page = await l.ev(`document.body.innerText`)
  rows.push({ name: '/fun/launch', lang, intro: (page.match(lang === 'en' ? /Bonding-curve launch rules[^\n]{0,40}/ : /Bağlanma eğrisiyle lansman kuralları[^\n]{0,40}/) ?? [null])[0], brand: BRAND.test(page), overflow: await l.ev(overflow), errors: real(l.errors) })
  await l.close()
}

// M0: the same surfaces (desktop gallery width, as Blok 160).
const s = await session()
await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
await sleep(1500)
const m0Beat = await s.ev(`(() => { const b = document.querySelector('[data-beat="3"]'); if (!b) return 'no-beat'; b.click(); return 'beat 3' })()`)
await sleep(1500)
await s.ev(`window.Landing && window.Landing.jumpToBeat ? (window.Landing.jumpToBeat('strike-offer'), 'jumped') : 'no-landing'`)
await sleep(1500)
const m0Info = await s.ev(`(() => { const b = document.querySelector('[data-info-id="strike.offer"]'); if (!b) return 'no-info'; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); return 'opened' })()`)
await sleep(1000)
await s.shot('m0-offer-info.png')
const m0InfoText = await s.ev(`document.body.innerText`)
rows.push({ m0: 'offer ⓘ', beat: m0Beat, info: m0Info, goldLine: (m0InfoText.match(/Strike gold[^\n]*\n?[^\n]*/) ?? [null])[0] })
await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' })
await s.ev(`window.Landing && window.Landing.jumpToBeat ? (window.Landing.jumpToBeat('identity'), 'jumped') : 'no-landing'`)
await sleep(5200)
await s.shot('m0-identity.png')
const m0Id = await s.ev(`document.body.innerText`)
rows.push({ m0: 'identity line', says: (m0Id.match(/[^\n]*(Forge|Reforge) your own[^\n]*/) ?? [null])[0] })
await s.close()

const m = await session()
await m.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
await m.send('Page.navigate', { url: `file://${resolve(m0)}` })
await sleep(1500)
const step = await m.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => /Connect a wallet/.test(x.textContent)); if (!b) return 'no-step'; b.click(); return b.textContent.trim() })()`)
await sleep(1200)
const opened = await m.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.dataset.act === 'connect'); if (!b) return 'no-connect'; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); return b.textContent.trim() })()`)
await sleep(900)
await m.shot('m0-wallet-sheet.png')
rows.push({ m0: 'wallet sheet', step, opened, brand: BRAND.test(await m.ev(`document.body.innerText`)) })
const launch = await m.ev(`(() => { const b = document.createElement('button'); b.dataset.open = 'launch'; b.style.display = 'none'; document.body.appendChild(b); b.click(); return 'opened' })()`)
await sleep(1500)
await m.shot('m0-launch.png')
const lt = await m.ev(`document.body.innerText`)
rows.push({ m0: 'launch', launch, intro: (lt.match(/[^\n]*[Bb]onding-curve[^\n]{0,60}/) ?? [null])[0], brand: BRAND.test(lt) })
await m.close()

writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
