// W-tr-ayna-2 frames: info sheets whose Turkish changed with the Server sk-tr-kusan-yaldiz mirror (KARAR 59 a battery
// "batarya", 59 h launch "lansman / piyasaya sür-", 59 b equip "kuşan", LFK sheets), EN and TR, phone width, headless
// Chrome over CDP. Also measures horizontal overflow of the open sheet (TR words are longer).
// Usage: node karne/web/w-tr-ayna-2/kare.mjs <port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9361', origin = 'http://127.0.0.1:5205', out = 'karne/web/w-tr-ayna-2'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// [page, info id or null for the screen itself, words to look for]
const PAGES = [
  ['terminal', 'terminal.battery', /batter|batarya|\bpil/i],
  ['terminal', 'craft.battery', /batter|batarya|\bpil/i],
  ['arena/duel', 'arena.page', /batter|batarya|\bpil/i],
  ['lfk', 'lfa.page', /LFK|LFA|Laser Focus/],
  ['lfk', 'lfa.items', /LFK|LFA/],
  ['lfk', 'lfa.board', /LFK|LFA/],
  ['launch', 'launch.page', /launch|lansman|piyasaya|çıkar|çıkış/i],
  ['manipulation', 'manip.page', /launch|lansman|piyasaya|çıkar|çıkış|torba/i],
  ['transparency', 'transparency.reserve', /batter|batarya|\bpil/i],
]
async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text) }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  return { send, errors, close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const rows = []
for (const lang of ['en', 'tr']) {
  const s = await session()
  const ev = async (expression) => (await s.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value
  await s.send('Runtime.enable'); await s.send('Page.enable')
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await s.send('Page.navigate', { url: `${origin}/fun/?lang=${lang}` })
  await sleep(1500)
  await ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  for (const [page, info, words] of PAGES) {
    await s.send('Page.navigate', { url: `${origin}/fun/${page}?lang=${lang}` })
    await sleep(5000)
    let opened = null
    if (info) {
      opened = await ev(`(() => { const b = document.querySelector('[data-info-id="${info}"]'); if (!b) return null; b.scrollIntoView({ block: 'center' }); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0 })); return b.dataset.infoId })()`)
      await sleep(1200)
    }
    const lines = await ev(`(() => (document.body.innerText.split('\\n').filter((l) => ${words}.test(l)).slice(0, 8)))()`)
    const overflow = await ev(`(() => { const d = document.querySelector('[role=dialog]'); return { page: document.documentElement.scrollWidth - innerWidth, sheet: d ? d.scrollWidth - d.clientWidth : null, title: d?.querySelector('h2')?.innerText ?? null } })()`)
    const body = info ? await ev(`(() => { const h = [...document.querySelectorAll('h3,h4,dt')].find((e) => /in this game|bu oyunda/i.test(e.textContent)); return h ? (h.nextElementSibling?.innerText ?? h.parentElement.innerText).replace(/\\n+/g, ' | ').slice(0, 400) : null })()`) : null
    const r = await s.send('Page.captureScreenshot', { format: 'png' })
    const name = `${info ?? page}-${lang}-393.png`
    writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'))
    rows.push({ lang, page, info, opened, overflow, lines, inThisGame: body, png: name })
  }
  rows.push({ lang, errors: s.errors })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
