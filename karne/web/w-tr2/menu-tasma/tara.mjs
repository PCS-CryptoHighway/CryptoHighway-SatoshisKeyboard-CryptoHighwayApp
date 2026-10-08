// Label overflow scan: for each width × lang × route, load once, measure every short label control
// (links, buttons, tabs): line count of its text and whether a clipping ancestor or the viewport cuts it.
// Usage: node tara.mjs http://localhost:5204 1280,1024,768,390 en,tr <route>...
// Own headless Chrome, own PID, closed at the end. Output: JSON lines to stdout.
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const SP = process.env.SP ?? (await import('node:os')).tmpdir()
const [, , base, widths, langs, ...routes] = process.argv
const port = 9335
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`,
  `--user-data-dir=${SP}/chrome-tara`, 'about:blank'], { stdio: 'ignore' })
writeFileSync(`${SP}/chrome-tara.pid`, String(chrome.pid))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 50; i++) { try { await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break } catch { await sleep(200) } }

const MEASURE = `(() => {
  const W = innerWidth, out = []
  const isScroller = (a, cs) => (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && a.scrollWidth > a.clientWidth + 1
  const els = new Set(document.querySelectorAll('a, button, [role=tab], [role=menuitem], [role=radio], summary, label'))
  for (const el of els) {
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    const cs0 = getComputedStyle(el); if (cs0.visibility === 'hidden') continue
    const txt = el.innerText.trim()
    if (!txt || txt.length > 48 || txt.includes('\\n')) continue
    const range = document.createRange(); range.selectNodeContents(el)
    const tops = [...new Set([...range.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top)))]
    const lines = tops.filter((t, i) => i === 0 || Math.abs(t - tops[i - 1]) > 4).length
    let cut = null
    for (let a = el.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a)
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
      const ar = a.getBoundingClientRect()
      const partial = (r.left < ar.left - 1 && r.right > ar.left + 1) || (r.right > ar.right + 1 && r.left < ar.right - 1)
      if (partial) { cut = isScroller(a, cs) ? 'scroll-edge' : 'clipped'; break }
    }
    if (!cut && r.right > W + 1 && r.left < W - 1) cut = 'viewport'
    if (!cut && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) cut = 'self-overflow'
    // A squeezed header scroller (the right-hand group) is a fit fault even though it can scroll.
    if (cut === 'scroll-edge' && el.closest('header') && !el.closest('nav')) cut = 'header-squeezed'
    if (lines > 1 || cut) out.push({ txt, lines, cut, w: Math.round(r.width), x: Math.round(r.left), inHeader: !!el.closest('header'), inNav: !!el.closest('nav') })
  }
  return JSON.stringify(out)
})()`

const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(t.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let id = 0; const pending = new Map()
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } })
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
try {
  for (const w of widths.split(',').map(Number)) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 768 })
    for (const lang of langs.split(',')) for (const route of routes) {
      await send('Page.navigate', { url: `${base}/fun/${route}?lang=${lang}` })
      await sleep(Number(process.env.WAIT ?? 3500))
      const r = await send('Runtime.evaluate', { expression: MEASURE, returnByValue: true })
      const hits = JSON.parse(r.result?.result?.value ?? '[]')
      console.log(JSON.stringify({ w, lang, route, hits }))
    }
  }
} finally { ws.close(); chrome.kill() }
