// W-ayna-146 frames (Web Blok 169): the surfaces the Server 146 mirror touches, EN and TR at 393, headless Chrome over CDP.
// ⓘ forge.trial open (the EN "In this game" line quotes the refusal with "can't"; TR "Deneme klavyeleri reforge
// edilemez."), and the Forge screen with its keyboard picker. The web Forge has no ⓘ button for forge.trial (the sheet
// is reachable by its id only), so the sheet is opened through the app's own info store module (Vite dev serves the
// same module instance). M0 beside: forge.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9416', origin = 'http://127.0.0.1:5236', out = 'karne/web/w-ayna-146/kareler', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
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
const real = (errs) => errs.filter((e) => !/401|Unauthorized|INVALID_CREDENTIAL|Failed to load resource|ERR_CONNECTION_REFUSED/.test(e))

async function open(s, path, lang, width) {
  await s.send('Emulation.setDeviceMetricsOverride', { width, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = `${origin}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4500)
}

const RAW = /\b(ors|forge|inventory|info):[\w.-]+/g
const WANT = {
  'forge-trial-info': { en: ["“Trial keyboards can't be reforged.”"], tr: ['“Deneme klavyeleri reforge edilemez.”'] },
  forge: { en: ['KEYBOARDS'], tr: ['KLAVYELER'] },
}
const rows = []
const FRAMES = [
  ['forge-trial-info', '/fun/forge', 'forge.trial'],
  ['forge', '/fun/forge', null],
]
for (const [name, path, sheet] of FRAMES) {
  for (const lang of ['en', 'tr']) {
    const width = 393
    const s = await session()
    await open(s, path, lang, width)
    let opened = null
    if (sheet) {
      opened = await s.ev(`(async () => { const m = await import('${origin}/game/src/components/info/infoStore.ts'); m.useInfoSheet.getState().open('${sheet}'); return true })()`)
      await sleep(1500)
    }
    const h = await s.ev(`document.documentElement.scrollHeight`)
    await s.shot(`${name}-${lang}-${width}.png`, sheet ? undefined : { x: 0, y: 0, width, height: Math.min(h, 3600) })
    const text = await s.ev(`document.body.innerText`)
    rows.push({
      name, lang, width, sheet, opened,
      path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow),
      found: Object.fromEntries(WANT[name][lang].map((w) => [w, text.includes(w)])),
      edilmez: /reforge edilmez/i.test(text), curly: text.includes('can’t be reforged'),
      rawKeys: (text.match(RAW) ?? []).slice(0, 10),
      errors: real(s.errors), allErrors: s.errors.length,
      lines: text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 200),
    })
    await s.close()
  }
}
for (const scr of ['forge']) {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const opened = await s.ev(`(() => { const b = document.createElement('button'); b.dataset.open = '${scr}'; document.body.append(b); b.click(); b.remove(); return true })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await s.shot(`m0-${scr}.png`, rect ?? undefined)
  rows.push({ m0: scr, opened })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows.map(({ lines, ...r }) => r), null, 1))
