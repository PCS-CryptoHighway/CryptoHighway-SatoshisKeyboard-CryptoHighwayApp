// W-tr-ayna-2 Terminal battery info (TR + EN): connect the local passkey wallet in the app bar so the order panel
// draws its battery row, then open the battery info (Fun: terminal.battery, Ranked: craft.battery), read it, close it.
// Headless Chrome over CDP, 393 wide. Usage: node karne/web/w-tr-ayna-2/terminal.mjs <port> <origin> <out>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9361', origin = 'http://127.0.0.1:5205', out = 'karne/web/w-tr-ayna-2'] = process.argv.slice(2)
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
  return { send, errors, close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}
const rows = []
for (const lang of ['tr', 'en']) {
  const s = await session()
  const ev = async (expression) => (await s.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.result.value
  // A real pointer at the element's centre (the app listens to pointerdown).
  const tap = async (re) => {
    const box = await ev(`(() => { const e = [...document.querySelectorAll('button,[role=button],a')].find((b) => ${re}.test(b.innerText.trim())); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, text: e.innerText.trim() } })()`)
    if (!box) return null
    for (const type of ['mousePressed', 'mouseReleased']) await s.send('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 })
    await sleep(700)
    return box.text
  }
  const typeInto = async (placeholderRe, text) => {
    const ok = await ev(`(() => { const e = [...document.querySelectorAll('input')].find((i) => ${placeholderRe}.test(i.placeholder + ' ' + (i.getAttribute('aria-label') ?? '') + ' ' + (i.name ?? ''))); if (!e) return false; e.focus(); return true })()`)
    if (ok) await s.send('Input.insertText', { text })
    return ok
  }
  const shot = async (name) => { const r = await s.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')); return name }
  await s.send('Runtime.enable'); await s.send('Page.enable')
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await s.send('Page.navigate', { url: `${origin}/fun/?lang=${lang}` }); await sleep(1500)
  await ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  const steps = {}
  for (const mode of ['fun', 'ranked']) {
    await s.send('Page.navigate', { url: `${origin}/${mode}/terminal?lang=${lang}` }); await sleep(4500)
    if (mode === 'fun') {
      steps.connect = await tap(/^(Connect|Bağla)$/)
      steps.passkey = await tap(/^Passkey/)
      steps.confirm = await tap(/^(Evet, passkey|Yes, create)/i)
      await sleep(8000)
      steps.done = await tap(/^(Tamam|Done|Kapat|Close|Devam|Continue)$/)
      await sleep(1500)
    }
    const id = mode === 'fun' ? 'terminal.battery' : 'craft.battery'
    steps[mode + '.ids'] = await ev(`[...document.querySelectorAll('[data-info-id]')].map((e) => e.dataset.infoId).filter((x) => /battery|equip|side/.test(x)).join(' ')`)
    steps[mode + '.row'] = await ev(`document.body.innerText.split('\\n').filter((l) => /batter|batarya|\\bpil/i.test(l)).slice(0, 6)`)
    steps[mode + '.opened'] = await ev(`(() => { const b = document.querySelector('[data-info-id="${id}"]'); if (!b) return null; b.scrollIntoView({ block: 'center' }); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0 })); return b.dataset.infoId })()`)
    await sleep(1200)
    steps[mode + '.sheet'] = await ev(`(() => { const d = document.querySelector('[role=dialog]'); return d ? { title: d.querySelector('h2')?.innerText, text: d.innerText.split('\\n').slice(0, 14), overflow: d.scrollWidth - d.clientWidth, page: document.documentElement.scrollWidth - innerWidth } : null })()`)
    await shot(`${id}-${lang}-393.png`)
    steps[mode + '.closed'] = await tap(/^(Tamam|Done|TAMAM|DONE|Anladım|Got it)$/i)
    steps[mode + '.after'] = await ev(`!!document.querySelector('[role=dialog]')`)
  }
  rows.push({ lang, steps, errors: s.errors })
  await s.close()
}
writeFileSync(join(out, 'terminal.json'), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
