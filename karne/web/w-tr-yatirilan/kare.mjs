// W-tr-yatirilan frames (Blok 92): the notification bell, EN and TR at phone width, headless Chrome over CDP.
// The bell has notices only with a wallet: the page's own local wallet (WalletSheet › Phantom, no extension, local
// record) and the dev presenter's cutoff (store/cutoff.ts runCutoff, the function its "Cutoff now" calls) give it a real reward notice; nothing is
// written into the store by hand. Frames: bell made and read in EN · made and read in TR · made in EN, read in TR
// (a notice is rendered where it is shown). The stake lines (focus/duel/royale results) and the activity rows are
// the game server's (401 signed out) → not drawn here; their words are proved by the guard. M0's ch-notifications beside.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9392', origin = 'http://127.0.0.1:5212', out = 'karne/web/w-tr-yatirilan', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// The English it hunts on the TR page: this slice's EN bell lines whose Turkish differs.
const cat = (lang, ns) => JSON.parse(readFileSync(`src/i18n/${lang}/${ns}.json`, 'utf8'))
const english = []
{
  const en = cat('en', 'growth'), tr = cat('tr', 'growth')
  for (const [k, v] of Object.entries(en)) if (k.startsWith('notify.') && tr[k] !== v) for (const part of v.split(/\{\{[^}]+\}\}/)) if (part.trim().length >= 4) english.push(part.trim())
}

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
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async (expression) => {
    const r = (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result?.value
  }
  const shot = async (name, clip) => { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {}) }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')) }
  const close = async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) }
  await send('Runtime.enable'); await send('Page.enable')
  return { send, ev, shot, close, errors }
}

const hunt = `(() => { const c = document.querySelector('[data-radix-popper-content-wrapper]'); const t = (c ? c.innerText : '') + ' ' + (document.querySelector('header')?.innerText ?? ''); return ${JSON.stringify(english)}.filter((w) => t.includes(w)) })()`
const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`
const real = (errs) => errs.filter((e) => !/401|Unauthorized|INVALID_CREDENTIAL|Failed to load resource/.test(e))
const clickText = (re, ev = 'click') => `(() => { const b = [...document.querySelectorAll('button')].find((x) => ${re}.test(x.innerText.trim())); if (!b) return false; ${ev === 'pointer' ? "b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))" : 'b.click()'}; return true })()`
const bellText = `(() => { const c = document.querySelector('[data-radix-popper-content-wrapper]'); return c ? c.innerText : null })()`

async function open(s, lang, fresh, presenter) {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = `${origin}/fun/terminal?lang=${lang}${presenter ? '&presenter=1' : ''}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  if (fresh) { await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`); await s.send('Page.navigate', { url }); await sleep(3500) }
}

async function bell(s) {
  const b = await s.ev(`(() => { const b = document.querySelector('button[aria-label]'); const all = [...document.querySelectorAll('button[aria-label]')]; const x = all.find((e) => /Notifications|Bildirimler/.test(e.getAttribute('aria-label'))); if (!x) return null; x.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })); x.click(); return x.getAttribute('aria-label') })()`)
  await sleep(800)
  return b
}

const rows = []
const run = async (name, lang, make) => {
  const s = await session()
  await open(s, lang, make, false)
  const steps = {}
  if (make) {
    steps.connect = await s.ev(clickText('/^(Connect|Bağla)$/i', 'pointer'))
    await sleep(900)
    steps.phantom = await s.ev(`(() => { const note = ${JSON.stringify(cat(lang, 'wallet')['sheet.browser.note'])}; const b = [...document.querySelectorAll('button')].find((x) => x.innerText.includes(note)); if (!b) return false; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return true })()`)
    await sleep(3500)
    // The presenter's "Cutoff now" calls this same function (PresenterPanel.tsx); called directly, the panel stays shut.
    steps.cutoff = await s.ev(`import('/game/src/store/cutoff.ts').then((c) => c.runCutoff(Date.now(), false)).then(() => 'done', (e) => 'ERR ' + e)`)
    steps.notices = await s.ev(`import('/game/src/store/store.ts').then((m) => m.useGame.getState().notices.length)`)
    await sleep(1500)
    await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await sleep(600)
    await open(s, lang, false, false)
  }
  steps.presenterOpen = await s.ev(`!!document.evaluate("//*[normalize-space(text())='Presenter' or normalize-space(text())='PRESENTER']", document, null, 9, null).singleNodeValue`)
  steps.aria = await bell(s)
  await s.shot(`bell-${name}-393.png`)
  rows.push({ name, lang, steps, bell: await s.ev(bellText), overflow: await s.ev(overflow), englishLeft: lang === 'tr' ? await s.ev(hunt) : [], errors: real(s.errors), allErrors: s.errors.length })
  await s.close()
}
await run('en', 'en', true)
await run('en-read-tr', 'tr', false)
await run('tr', 'tr', true)

{
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(2000)
  const opened = await s.ev(`(() => { const b = document.querySelector('[data-open="ch-notifications"]'); b?.click(); return !!b })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  if (rect) await s.shot(`m0-ch-notifications.png`, rect)
  rows.push({ m0: 'ch-notifications', opened, text: await s.ev(`document.querySelector('#scr')?.innerText.replace(/\\s+/g, ' ').slice(0, 500) ?? null`) })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), hunted: english.length, rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
