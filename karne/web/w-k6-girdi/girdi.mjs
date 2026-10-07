// W-K6 input probe: headless Chrome over CDP. Types into the terminal's margin / TP fields like a player (insertText),
// then reads what the field holds, opens the position and reads its margin back, and every /sk-api request body that
// leaves. The presenter's "Trading floor" scene sets the in-browser wallet and the trial keyboard (no session: the
// browser's own engine opens the position, so no order request leaves — the margin is read from OPEN POSITIONS).
// Usage: node karne/web/w-k6-girdi/girdi.mjs <cdp-port> <vite-origin> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9336', origin = 'http://localhost:5202', out = 'karne/web/w-k6-girdi'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const CASES = [
  ['en', '2.99'], ['en', '2,99'], ['en', '1,234.5'],
  ['tr', '2,99'], ['tr', '2.99'], ['tr', '1.234,5'],
]

async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const listeners = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else for (const l of listeners) l(m)
  }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  return { send, on: (l) => listeners.push(l), close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const evalv = async (s, expression) => (await s.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value

const rows = []
for (const [lang, typed] of CASES) {
  const s = await session()
  const requests = []
  const errors = []
  s.on((m) => {
    if (m.method === 'Network.requestWillBeSent' && /\/sk-api\//.test(m.params.request.url) && m.params.request.method !== 'GET')
      requests.push({ url: m.params.request.url.replace(/^.*\/sk-api/, ''), body: m.params.request.postData ?? null })
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
  })
  await s.send('Runtime.enable'); await s.send('Network.enable'); await s.send('Page.enable')
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await s.send('Page.navigate', { url: `${origin}/fun/terminal?lang=${lang}&presenter=1` })
  await sleep(5000)
  await evalv(s, `(() => { const b = [...document.querySelectorAll('[data-presenter] button')].find((b) => /trading floor/i.test(b.innerText)); b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return !!b })()`)
  await sleep(4000)
  const found = await evalv(s, `(() => { const i = [...document.querySelectorAll('input[inputmode=decimal]')].find((e) => e.placeholder === '250'); if (!i) return false; i.focus(); i.select(); return true })()`)
  if (found) await s.send('Input.insertText', { text: typed })
  await sleep(500)
  const state = await evalv(s, `(() => {
    const i = [...document.querySelectorAll('input[inputmode=decimal]')].find((e) => e.placeholder === '250')
    const ticket = i?.closest('section')?.innerText ?? ''
    const open = [...document.querySelectorAll('button')].find((b) => /^(OPEN LONG|LONG|AÇ|UZUN)/i.test(b.innerText.trim()) && !b.disabled && !b.closest('[data-presenter]'))
    // The size row is margin × leverage as the game computed it from the field.
    const dt = [...document.querySelectorAll('dt')].find((e) => /^(Size|Boyut)\\b/.test(e.textContent.trim()))
    const size = dt?.nextElementSibling?.textContent.trim() ?? null
    const lev = ([...document.body.innerText.matchAll(/([0-9]+[.,][0-9])x/g)][0] ?? [])[1] ?? null
    return { field: i?.value ?? null, size, lev, ticket: ticket.slice(0, 900), openButton: open ? open.innerText.trim() : null }
  })()`)
  // Try to send the order the way a player would (it leaves only if the ticket is allowed to open).
  if (state.openButton) {
    await evalv(s, `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === ${JSON.stringify(state.openButton)}); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click() })()`)
    await sleep(1500)
  }
  state.positions = await evalv(s, `(() => { const h = [...document.querySelectorAll('section, div')].find((e) => /^(OPEN POSITIONS|AÇIK POZİSYONLAR)/.test(e.innerText.trim()) && e.innerText.length < 1500); return h ? h.innerText.replace(/\\s+/g, ' ').slice(0, 400) : null })()`)
  const shot = await s.send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(out, `margin-${lang}-${typed.replace(/\./g, 'p').replace(/,/g, 'c')}.png`), Buffer.from(shot.result.data, 'base64'))
  rows.push({ lang, typed, found, field: state.field, size: state.size, lev: state.lev, openButton: state.openButton, positions: state.positions, requests, errors, ticket: state.ticket })
  await s.close()
}
writeFileSync(join(out, process.env.OUT_NAME ?? 'girdi.json'), JSON.stringify(rows, null, 2) + '\n')
for (const r of rows) console.log(r.lang, JSON.stringify(r.typed), '→ field', JSON.stringify(r.field), '· size', r.size, '· lev', r.lev, '· open', r.openButton, '· requests', JSON.stringify(r.requests), '\n   positions:', r.positions, r.errors.length ? `errors ${r.errors}` : '')
