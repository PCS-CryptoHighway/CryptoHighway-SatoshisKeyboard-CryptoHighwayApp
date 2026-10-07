// W-K6 frames: the terminal with an open position (TP + SL lines on the chart), EN and TR, desktop and phone.
// The presenter's "Trading floor" scene sets the in-browser wallet and the trial keyboard; the TP/SL prices are TYPED in
// the frame's language (the W-K6 parser reads them). Usage: node karne/web/w-k6-girdi/kare-sayi.mjs <cdp-port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9336', origin = 'http://localhost:5202', out = 'karne/web/w-k6-girdi'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const VIEWS = [['desktop', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }], ['393', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true }]]

async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const listeners = []
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else for (const l of listeners) l(m) }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  return { send, on: (l) => listeners.push(l), close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const ev = async (s, expression) => (await s.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value
const press = (sel, re) => `(() => { const b = [...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => ${re}.test(b.innerText.trim()) && !b.closest('[data-presenter]')); if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return b ? b.innerText.trim() : null })()`

const rows = []
for (const [view, metrics] of VIEWS)
  for (const lang of ['en', 'tr']) {
    const s = await session()
    const errors = []
    s.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) })
    await s.send('Runtime.enable'); await s.send('Page.enable')
    await s.send('Emulation.setDeviceMetricsOverride', metrics)
    await s.send('Page.navigate', { url: `${origin}/fun/terminal?lang=${lang}&presenter=1` })
    await sleep(5000)
    await ev(s, `(() => { const b = [...document.querySelectorAll('[data-presenter] button')].find((b) => /trading floor/i.test(b.innerText)); b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return !!b })()`)
    await sleep(3500)
    await ev(s, `document.querySelector('[data-presenter] button')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`) // close the dock (✕)
    const price = await ev(s, `(() => { const t = document.body.innerText.match(/BTC \\/ USDT[^$]*\\$([0-9.,]+)/); return t ? t[1] : null })()`)
    const p = Number(String(price).replace(lang === 'tr' ? /\./g : /,/g, '').replace(',', '.'))
    const fmt = (x) => x.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    const typeInto = async (placeholderRe, text) => {
      await ev(s, `(() => { const i = [...document.querySelectorAll('input[inputmode=decimal]')].find((e) => ${placeholderRe}.test(e.placeholder)); if (!i) return false; i.focus(); i.select(); return true })()`)
      await s.send('Input.insertText', { text })
    }
    await typeInto('/^250$/', lang === 'tr' ? '250,5' : '250.5')
    await typeInto('/price|fiyat/i', fmt(p * 1.004))
    const inputs = await ev(s, `[...document.querySelectorAll('input[inputmode=decimal]')].map((i) => i.placeholder + '=' + i.value)`)
    // SL is the second price field.
    await ev(s, `(() => { const f = [...document.querySelectorAll('input[inputmode=decimal]')].filter((e) => /price|fiyat/i.test(e.placeholder)); f[1]?.focus(); f[1]?.select(); return f.length })()`)
    await s.send('Input.insertText', { text: fmt(p * 0.996) })
    await sleep(300)
    const opened = await ev(s, press('button', '/LONG/'))
    await sleep(1200)
    const load = await ev(s, press('button', '/load|yükle|open|aç/i'))
    await sleep(2500)
    const probe = await ev(s, `(() => {
      const sec = (re) => { const h = [...document.querySelectorAll('section,div')].filter((e) => re.test(e.innerText.trim().slice(0, 40)) && e.innerText.length < 1600).sort((a, b) => a.innerText.length - b.innerText.length)[0]; return h ? h.innerText.replace(/\\s+/g, ' ').slice(0, 500) : null }
      return { quote: sec(/^BTC \\/ USDT/), positions: sec(/^(OPEN POSITIONS|AÇIK POZİSYONLAR)/), keyboard: sec(/^(EQUIPPED KEYBOARD|KUŞANILAN|TAKILI)/i), topbar: document.querySelector('header')?.innerText.replace(/\\s+/g, ' ').slice(0, 300), overflow: document.documentElement.scrollWidth > innerWidth + 1 }
    })()`)
    await ev(s, `(() => { const c = document.querySelector('canvas'); c?.scrollIntoView({ block: 'center' }) })()`)
    await sleep(400)
    const shot = await s.send('Page.captureScreenshot', { format: 'png' })
    const file = `terminal-${lang}-${view}.png`
    writeFileSync(join(out, file), Buffer.from(shot.result.data, 'base64'))
    rows.push({ file, price, typed: inputs, opened, load, errors, ...probe })
    await s.close()
  }
writeFileSync(join(out, 'kare-sayi.json'), JSON.stringify(rows, null, 2) + '\n')
for (const r of rows) console.log(r.file, '| price', r.price, '| opened', r.opened, '| load', r.load, '| errors', r.errors.length, '| overflow', r.overflow, '\n  inputs', JSON.stringify(r.typed), '\n  quote', r.quote, '\n  positions', r.positions, '\n  keyboard', r.keyboard, '\n  topbar', r.topbar)
