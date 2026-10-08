// W-kaynak-2 frames (Blok 80, KARAR 76): the LFK item shelf of a signed-out player with one item of this browser's
// own game (put into the app's own store; Vite serves the same module): no "To NFT" button, no inventory.nft sheet,
// reforge fills the row. EN and TR at phone width, headless Chrome over CDP. Usage: node kare-basim.mjs <port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9389', origin = 'http://127.0.0.1:5209', out = 'karne/web/w-kaynak-2'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ITEM = { id: 'kare-1', baseId: 'sigil', rarity: 'rare', plus: 1, roll: 0.6, affix: 'gold', affixRoll: 0.4, season: 1, serial: 1001, nft: null, source: 'reflex', reforges: 0 }
const rows = []
for (const lang of ['en', 'tr']) {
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
  await send('Page.navigate', { url: `${origin}/fun/lfk?lang=${lang}` })
  await sleep(4500)
  await ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  const put = await ev(`import('/game/src/store/store.ts').then((m) => { const s = m.useGame.getState(); m.useGame.setState({ lfa: { ...s.lfa, items: [{ ...${JSON.stringify(ITEM)}, acquiredAt: Date.now() }] } }); return m.useGame.getState().lfa.items.length })`)
  await sleep(1200)
  const shelf = await ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => /Reforge|Reforge ·|reforge/i.test(x.innerText)); if (!b) return null; b.scrollIntoView({ block: 'center' }); const grid = b.parentElement; const t = document.body.innerText; return { buttons: [...grid.querySelectorAll('button')].map((x) => x.innerText.trim()), toNft: /To NFT|Zincirde bas/.test(t), inventoryNftInfo: !!document.querySelector('[data-info-id="inventory.nft"]'), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth } })()`)
  await sleep(400)
  const r = await send('Page.captureScreenshot', { format: 'png' })
  const png = `lfk-esya-${lang}-393.png`
  writeFileSync(join(out, png), Buffer.from(r.result.data, 'base64'))
  rows.push({ lang, items: put, shelf, png, errors })
  ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`)
}
writeFileSync(join(out, 'kare-basim.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows))
