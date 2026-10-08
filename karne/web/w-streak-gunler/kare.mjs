// W-streak-gunler frames: the SK Streak page (/fun/streak) EN and TR at phone width, full page, headless Chrome over
// CDP; and the M0 draft's same screen ('streak', SK › Streak & Quests). Reads the page's text per block and measures
// horizontal overflow. Usage: node karne/web/w-streak-gunler/kare.mjs <port> <origin> <m0 file url> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9377', origin = 'http://127.0.0.1:5207', m0 = '', out = 'karne/web/w-streak-gunler'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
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
  const shot = async (name) => {
    const h = await ev('document.documentElement.scrollHeight')
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 393, height: h, scale: 1 } })
    writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'))
    return h
  }
  return { send, ev, shot, errors, close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const rows = []
const BLOCKS = /DAILY STREAK|GÜNLÜK STREAK|FIRST STEPS|İLK ADIM|DAILY GOLD|GÜNLÜK GOLD|LAST 28|SON 28|MILESTONES|KİLOMETRE|QUESTS|GÖREVLER|FIRST WEEK|İLK HAFTA|NOTIFICATIONS|BİLDİRİM/
for (const lang of ['en', 'tr']) {
  const s = await session()
  await s.send('Page.navigate', { url: `${origin}/fun/?lang=${lang}` })
  await sleep(1500)
  await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url: `${origin}/fun/streak?lang=${lang}` })
  await sleep(5000)
  const text = await s.ev(`document.body.innerText.split('\\n').map((l) => l.trim()).filter(Boolean)`)
  const blocks = text.filter((l) => BLOCKS.test(l))
  const around = (re) => { const i = text.findIndex((l) => re.test(l)); return i < 0 ? null : text.slice(i, i + 3) }
  const overflow = await s.ev('document.documentElement.scrollWidth - innerWidth')
  const name = `streak-${lang}-393.png`
  const height = await s.shot(name)
  rows.push({ lang, blocks, calendar: around(/LAST 28|SON 28/), week: around(/FIRST WEEK|İLK HAFTA/), steps: around(/FIRST STEPS|İLK ADIM/), overflow, height, png: name, errors: s.errors })
  await s.close()
}
if (m0) {
  const s = await session()
  await s.send('Page.navigate', { url: m0 })
  await sleep(3000)
  const opened = await s.ev(`(() => { const c = [...document.querySelectorAll('button,a,span,div')].find((e) => e.children.length === 0 && e.textContent.trim() === 'SK › Streak & Quests'); c?.click(); return c != null })()`)
  await sleep(2000)
  const text = await s.ev(`document.body.innerText.split('\\n').map((l) => l.trim()).filter((l) => ${BLOCKS}.test(l))`)
  // The phone frame alone, its screen scrolled through: one frame per screenful.
  const phone = await s.ev(`(() => { const b = document.querySelector('.body'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, full: b.scrollHeight } })()`)
  const pngs = []
  if (phone) {
    for (let k = 0, top = 0; top < phone.full && k < 6; k++, top += phone.h) {
      await s.ev(`document.querySelector('.body').scrollTop = ${top}`)
      await sleep(400)
      const r = await s.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: phone.x, y: phone.y, width: phone.w, height: phone.h, scale: 1 } })
      const name = `m0-streak-${k + 1}.png`
      writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'))
      pngs.push(name)
    }
  }
  rows.push({ m0: true, opened, phone, blocks: text, pngs, errors: s.errors })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
