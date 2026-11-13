// X191 + X188 frames: the four tp-sl-tur vitrins (P01 w-579 · P05 w-580 · P11 w-11 · P12 w-12; their FIXTURE sections are the
// Server's own vectors, the live/view section is the real view against the local API, signed out) at 375 and 1500, EN + TR.
// Measured per page: every leaf that prints money or a multiple ($ · R · ATR) with a direction colour (veri text-data · zarar
// text-ember · soluk text-amber-dim) — the X191 rule: what prints zero is never veri / zarar; a printed sign agrees with its
// colour. The P11 view section's failure line (X188). The page's horizontal overflow and console errors.
// Before = each vitrin's own frames in its folder (karne/web/{w-579,w-580,w-11,w-12}/vitrin-*.png).
// Usage: node karne/web/w-x191/kare.mjs <cdp-port> <vite-origin> <out-dir>
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9191', origin = 'http://localhost:5191/game', out = 'karne/web/w-x191'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function tab() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  await send('Runtime.enable')
  return { send, close, errors }
}
const val = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result.value
const probe = `(() => {
  const ROLE = { 'text-data': 'veri', 'text-ember': 'zarar', 'text-amber-dim': 'soluk' }
  const roleOf = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) for (const c of x.classList) if (ROLE[c]) return ROLE[c]; return null }
  const MONEY = /^[+\\u2212-]?\\$[\\d.,]+$|^[+\\u2212-]?[\\d.,]+ ?(R|ATR)$/
  const cells = [...document.querySelectorAll('[data-section] *')].filter((e) => e.childElementCount === 0 && MONEY.test(e.textContent.trim()))
    .map((e) => ({ section: e.closest('[data-section]').dataset.section, text: e.textContent.trim(), role: roleOf(e) }))
  const zero = (t) => !/[1-9]/.test(t)
  const sign = (t) => (/^[\\u2212-]/.test(t) ? 'zarar' : /^\\+/.test(t) ? 'veri' : null)
  const wrong = cells.filter((c) => c.role && ((zero(c.text) && c.role !== 'soluk') || (!zero(c.text) && sign(c.text) && c.role !== 'soluk' && sign(c.text) !== c.role)))
  const view = document.querySelector('[data-section="view"]')
  return { cells, wrong, viewText: view ? view.innerText.split('\\n').filter((l) => /account|hesab|hesap|offline|çevrimdışı|sign|giriş|bağla|limit/i.test(l)).slice(0, 4) : null }
})()`
const PAGES = [['p01', 'w-579'], ['p05', 'w-580'], ['p11', 'w-11'], ['p12', 'w-12']]
const report = []
for (const [name, dir] of PAGES) {
  for (const width of [375, 1500]) {
    for (const lang of ['en', 'tr']) {
      const t = await tab()
      await t.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 2, mobile: width < 600 })
      await t.send('Page.navigate', { url: `${origin}/karne/web/${dir}/vitrin.html?lang=${lang}` })
      await sleep(5000)
      const [sw, sh] = await val(t.send, '[document.documentElement.scrollWidth, document.documentElement.scrollHeight]')
      const shot = await t.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(sh, 9000), scale: 1 } })
      writeFileSync(join(out, `${name}-${lang}-${width}.png`), Buffer.from(shot.result.data, 'base64'))
      report.push({ page: name, lang, width, overflowX: sw - width, errors: t.errors, ...(await val(t.send, probe)) })
      await t.close()
    }
  }
}
writeFileSync(join(out, 'olcum.json'), `${JSON.stringify(report, null, 1)}\n`)
console.log(JSON.stringify(report.map((r) => ({ p: r.page, l: r.lang, w: r.width, ovf: r.overflowX, err: r.errors.length, cells: r.cells.length, roles: r.cells.map((c) => c.role).join(','), wrong: r.wrong, view: r.viewText }))))
