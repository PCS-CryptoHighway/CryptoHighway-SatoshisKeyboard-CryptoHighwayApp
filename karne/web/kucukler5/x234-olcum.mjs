// X234 measure: P18 frame 2's three cells (RANGE UNIT · PRICE · WINDOW VOL.) on the X224 vitrin, real layout in headless Chrome.
// For each width × language the WINDOW section's cells get candidate values (today's, a 6-digit price, short-letter volumes);
// per cell: the value's natural width vs its column (truncated?), and the free px between the price's text and the volume's.
// Usage: node karne/web/kucukler5/x234-olcum.mjs <cdp-port> <vite-origin> <out.json> [vitrin-path]
import { writeFileSync } from 'node:fs'
const [port = '9245', origin = 'http://localhost:5245/game', out = 'karne/web/kucukler5/x234-olcum.json', page = 'karne/web/x224/vitrin.html'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function tab() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  return { send, close }
}
const val = async (send, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result.value
const CASES = {
  en: [['today', null, null, null], ['6-digit', '$312.45', '$100,000.00', '28.67'], ['6-digit max', '$1,234.56', '$999,999.99', '999.9K'], ['short-letter vol', '$2.31', '$140.25', '51.2K'], ['million vol', '$2.31', '$140.25', '12.34M'], ['both', '$312.45', '$100,000.00', '51.2K']],
  tr: [['today', null, null, null], ['6-digit', '$312,45', '$100.000,00', '28,67'], ['6-digit max', '$1.234,56', '$999.999,99', '999,9 B'], ['short-letter vol', '$2,31', '$140,25', '51,2 B'], ['million vol', '$2,31', '$140,25', '12,34 Mn'], ['both', '$312,45', '$100.000,00', '51,2 B']],
}
// After writing a value, the row's width is nudged for two frames: the column's ResizeObserver runs the component's own fit
// (FitValue) on the new text, exactly as on a live resize. Before FitValue there is no observer and nothing changes.
const PROBE = (vals) => `(async () => {
  const row = document.querySelector('[data-section] [data-p18-cells]')
  if (!row) return null
  const cols = [...row.children]
  const vals = ${JSON.stringify(vals)}
  cols.forEach((c, i) => { if (vals[i] != null) c.children[1].textContent = vals[i] })
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  row.style.paddingRight = '1px'; await frame(); await frame()
  row.style.paddingRight = ''; await frame(); await frame()
  return cols.map((c) => {
    const v = c.children[1]
    const cr = c.getBoundingClientRect()
    const m = document.createElement('span')
    m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    m.className = v.className.replace('truncate', '')
    m.textContent = v.textContent
    m.style.fontSize = v.style.fontSize
    document.body.appendChild(m)
    const natural = m.getBoundingClientRect().width
    m.remove()
    const scale = Math.round((parseFloat(getComputedStyle(v).fontSize) / 18) * 1000) / 1000
    return { text: v.textContent, left: cr.left, colW: Math.round(cr.width * 10) / 10, textW: Math.round(natural * 10) / 10, scale, truncated: v.scrollWidth > v.clientWidth }
  })
})()`
const report = []
for (const width of [375, 393, 1500]) {
  for (const lang of ['en', 'tr']) {
    const t = await tab()
    await t.send('Runtime.enable')
    await t.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 2, mobile: width < 600 })
    await t.send('Page.navigate', { url: `${origin}/${page}?lang=${lang}` })
    await sleep(5000)
    for (const [name, ...vals] of CASES[lang]) {
      const cells = await val(t.send, PROBE(vals))
      if (!cells) { report.push({ width, lang, name, cells: null, note: 'NOT MEASURED: no [data-p18-cells]' }); continue }
      const [u, p, v] = cells
      const gapPriceVol = Math.round((v.left - (p.left + Math.min(p.textW, p.colW))) * 10) / 10
      const gapUnitPrice = Math.round((p.left - (u.left + Math.min(u.textW, u.colW))) * 10) / 10
      report.push({ width, lang, name, cells: cells.map(({ left, ...x }) => x), gapUnitPrice, gapPriceVol, truncated: cells.filter((c) => c.truncated).map((c) => c.text) })
      console.log(width, lang, name.padEnd(17), cells.map((c) => `${c.text}:${c.textW}/${c.colW}${c.scale < 1 ? `×${c.scale}` : ''}${c.truncated ? '✂' : ''}`).join('  '), 'gap', gapUnitPrice, gapPriceVol)
    }
    await t.close()
  }
}
writeFileSync(out, `${JSON.stringify(report, null, 1)}\n`)
