// W-sunucu-deger frames (Blok 76): the info sheets whose balances now come from the game server (GET /sk/wallet), and
// the terminal's order panel (no network fee priced with the design numbers), EN and TR at phone width, headless
// Chrome over CDP. A sheet the page does not draw signed out is recorded as not opened.
// Reads each open sheet's live rows (dt/dd pairs) and measures overflow. Usage: node kare.mjs <port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9387', origin = 'http://127.0.0.1:5207', out = 'karne/web/w-sunucu-deger'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const PAGES = [
  ['wallet', ['wallet.page', 'wallet.keys', 'bar.usd', 'bar.gold', 'bar.h2o', 'bar.wallet', 'wallet.connect']],
  ['packs', ['packs.currency']],
  ['forge', ['forge.recipe', 'forge.keys']],
  ['ranked/terminal', ['craft.fee', 'craft.battery']],
]
const SHOOT = new Set(PAGES.flatMap(([, ids]) => ids))
async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result?.value
  await send('Runtime.enable'); await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  return { send, ev, errors, close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const rows = []
for (const lang of ['en', 'tr']) {
  const s = await session()
  await s.send('Page.navigate', { url: `${origin}/fun/?lang=${lang}` })
  await sleep(1500)
  await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  for (const [page, ids] of PAGES) {
    await s.send('Page.navigate', { url: `${origin}/${page.startsWith('ranked') ? '' : 'fun/'}${page}?lang=${lang}` })
    await sleep(4500)
    if (page === 'ranked/terminal') {
      const fee = await s.ev(`(() => { const t = document.body.innerText; return { networkFeeRow: /Network fee|Ağ ücreti/i.test(t), orderPanel: !!document.querySelector('section h2') } })()`)
      const r = await s.send('Page.captureScreenshot', { format: 'png' })
      writeFileSync(join(out, `terminal-${lang}-393.png`), Buffer.from(r.result.data, 'base64'))
      rows.push({ lang, page, terminal: fee, png: `terminal-${lang}-393.png` })
    }
    for (const info of ids) {
      const opened = await s.ev(`(() => { const b = document.querySelector('[data-info-id="${info}"]'); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0 })); return true })()`)
      await sleep(1200)
      const sheet = await s.ev(`(() => { const d = document.querySelector('[role=dialog]'); if (!d) return null; const live = [...d.querySelectorAll('dl')].pop(); const pairs = live ? [...live.querySelectorAll('dt')].map((t) => [t.innerText.trim(), t.nextElementSibling?.innerText.trim() ?? '']) : []; return { title: d.querySelector('h2')?.innerText ?? null, pairs, overflow: d.scrollWidth - d.clientWidth } })()`)
      let png = null
      if (sheet && SHOOT.has(info)) {
        await s.ev(`(() => { const d = document.querySelector('[role=dialog]'); [...(d?.querySelectorAll('dl') ?? [])].pop()?.scrollIntoView({ block: 'center' }) })()`)
        await sleep(300)
        const r = await s.send('Page.captureScreenshot', { format: 'png' })
        png = `${info}-${lang}-393.png`
        writeFileSync(join(out, png), Buffer.from(r.result.data, 'base64'))
      }
      rows.push({ lang, page, info, opened, sheet, png })
      await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await sleep(500)
    }
  }
  rows.push({ lang, errors: s.errors })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows.map((r) => (r.info ? [r.lang, r.info, r.opened, r.sheet?.title, r.sheet?.pairs, r.sheet?.overflow] : r))))
