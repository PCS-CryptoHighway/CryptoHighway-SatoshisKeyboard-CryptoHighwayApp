// W-keys-hane frames (Blok 103, KARAR 52 i): the surfaces where a signed-out browser sees KEYS amounts, EN and TR at
// phone width, headless Chrome over CDP. Leaderboards (team reward column, the local team pool) and Transparency
// (buyback figures, emission column — all KEYS). Wallet is drawn for its frame; its KEYS line is the game server's
// wallet (401 signed out). Not drawable here, proved by the guard and the mutation run: the lane reward column (server
// `reward`, GET /sk/boards 401), the cutoff ceremony and Profile cutoffs (server records), Vote, Forge, Legend.
// Every "<n> KEYS" on the page is collected and checked against the one look. M0's ch-boards and ch-wallet beside
// (M0 has no Transparency screen).
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9395', origin = 'http://127.0.0.1:5215', out = 'karne/web/w-keys-hane', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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
  const shot = async (name, clip) => { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {}) }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')) }
  const close = async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) }
  await send('Runtime.enable'); await send('Page.enable')
  return { send, ev, shot, close, errors }
}

const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`
const real = (errs) => errs.filter((e) => !/401|Unauthorized|INVALID_CREDENTIAL|Failed to load resource/.test(e))
// Every KEYS amount the page writes, and the ones not in the one look (four decimals, the page language's separators).
const keysOn = (lang) => `(() => { const all = document.body.innerText.match(/-?[0-9][0-9.,]* KEYS/g) ?? []; const ok = ${lang === 'tr' ? '/^-?\\d{1,3}(\\.\\d{3})*,\\d{4} KEYS$/' : '/^-?\\d{1,3}(,\\d{3})*\\.\\d{4} KEYS$/'}; return { all: [...new Set(all)], off: [...new Set(all.filter((k) => !ok.test(k)))] } })()`

async function open(s, path, lang) {
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = `${origin}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4500)
}

const rows = []
for (const [name, path] of [['boards', '/fun/leaderboards'], ['transparency', '/fun/transparency'], ['wallet', '/fun/wallet']]) {
  for (const lang of ['en', 'tr']) {
    const s = await session()
    await open(s, path, lang)
    const h = await s.ev(`document.documentElement.scrollHeight`)
    await s.shot(`${name}-${lang}-393.png`, { x: 0, y: 0, width: 393, height: Math.min(h, 3200) })
    rows.push({ name, lang, path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow), keys: await s.ev(keysOn(lang)), errors: real(s.errors), allErrors: s.errors.length })
    await s.close()
  }
}
for (const scr of ['ch-boards', 'ch-wallet']) {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const opened = await s.ev(`(() => { const b = document.querySelector('[data-open="${scr}"]'); b?.click(); return !!b })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await s.shot(`m0-${scr}.png`, rect ?? undefined)
  rows.push({ m0: scr, opened, keys: await s.ev(`[...new Set(document.querySelector('#scr')?.innerText.match(/[0-9][0-9.,]* KEYS/g) ?? [])]`) })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
