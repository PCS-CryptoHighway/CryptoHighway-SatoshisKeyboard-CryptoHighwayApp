// X177-web frames (from w-x151-lisans/kare.mjs): the Open Source Licenses page after the flow fix, EN and TR at 1440
// and 375, from a production build (`vite preview` of dist): the page, one open entry, the shared Apache-2.0 text
// (sections 1-4 with their clauses) and Profile › legal. Measured per page: horizontal overflow, console errors, every
// recorded component on the page, the Apache-2.0 link scrolls to the shared text, and the comb count — for every block
// that stays as written (`pre`, rule lines excluded) the rendered line count minus its source line count (0 = no
// source line wraps) and how many of them scroll sideways inside themselves; flowing blocks are counted too (they
// must hold no newline).
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9151', origin = 'http://localhost:5151', out = 'karne/web/w-x177-lisans', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const kayit = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../tools/lisans/kayit.json'), 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id) }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((r) => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })) })
  const ev = async (expression) => {
    const r = (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result?.value
  }
  const shot = async (name, clip) => { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {}) }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')) }
  const close = async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) }
  await send('Runtime.enable'); await send('Page.enable')
  return { send, ev, shot, close, errors }
}

// The server API is not running behind this preview: its 4xx/5xx and refused calls are not this page's errors.
const real = (errs) => errs.filter((e) => !/401|403|404|500|502|503|Unauthorized|INVALID_CREDENTIAL|Failed to load resource|ERR_CONNECTION|fetch/i.test(e))

async function open(s, path, lang, width) {
  await s.send('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 812 : 900, deviceScaleFactor: 2, mobile: width < 600 })
  const url = `${origin}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(2500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(3000)
}
const rectOf = (sel) => `(() => { const d = document.querySelector(${JSON.stringify(sel)}); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`
const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`

const rows = []
for (const width of [1440, 375]) {
  for (const lang of ['en', 'tr']) {
    // The page.
    let s = await session()
    await open(s, '/fun/licenses', lang, width)
    const m = await s.ev(`(() => {
      const names = [...document.querySelectorAll('[data-testid=licenses] summary span:first-child')].map((e) => e.textContent)
      return { h1: document.querySelector('h1')?.textContent, intro: document.querySelector('[data-testid=licenses] header p')?.textContent, names, lang: document.querySelector('[data-testid=licenses] ul')?.closest('[lang]')?.getAttribute('lang') }
    })()`)
    const missing = kayit.bilesenler.filter((b) => !m.names.includes(b.ad)).map((b) => b.ad)
    // Comb count: open every entry, then measure each as-written block's rendered lines against its source lines.
    const comb = await s.ev(`(() => {
      const ds = [...document.querySelectorAll('[data-testid=licenses] details')]; ds.forEach((d) => (d.open = true))
      const out = { pre: 0, scrollsInside: 0, wrapped: 0, wrappedBlocks: [], flowing: 0, flowingWithNewline: 0, clauses: 0 }
      for (const p of document.querySelectorAll('[data-testid=licenses] pre:not(.overflow-hidden)')) {
        out.pre++
        if (p.scrollWidth > p.clientWidth + 1) out.scrollsInside++
        const lh = parseFloat(getComputedStyle(p).lineHeight)
        const lines = Math.round(p.getBoundingClientRect().height / lh)
        const src = p.textContent.split('\\n').length
        if (lines > src) { out.wrapped += lines - src; out.wrappedBlocks.push({ first: p.textContent.split('\\n')[0].slice(0, 60), extra: lines - src, ofLines: src, owner: p.closest('details')?.querySelector('summary span')?.textContent ?? p.closest('section')?.id }) }
      }
      for (const b of document.querySelectorAll('[data-testid=licenses] p.break-words, [data-testid=licenses] div.flex.break-words')) { out.flowing++; if (b.textContent.includes('\\n')) out.flowingWithNewline++ }
      out.clauses = document.querySelectorAll('[data-testid=licenses] div.flex.break-words').length
      ds.forEach((d) => (d.open = false)); scrollTo(0, 0)
      return out
    })()`)
    await s.shot(`licenses-${lang}-${width}.png`)
    // One entry open (lightweight-charts: its shared Apache link, the filled copyright line and the NOTICE).
    await s.ev(`(() => { const d = [...document.querySelectorAll('details')].find((x) => x.querySelector('summary span')?.textContent === 'lightweight-charts'); d.open = true; d.scrollIntoView({ block: 'start' }); scrollBy(0, -120); return true })()`)
    await sleep(400)
    const rect = await s.ev(`(() => { const d = [...document.querySelectorAll('details')].find((x) => x.open); const r = d.getBoundingClientRect(); return { x: 0, y: r.y + scrollY - 8, width: innerWidth, height: Math.min(r.height + 16, 1400) } })()`)
    await s.shot(`licenses-${lang}-${width}-acik.png`, rect)
    // The Apache-2.0 link scrolls to the shared text.
    const jump = await s.ev(`(async () => { const a = [...document.querySelectorAll('details[open] a')].find((x) => x.textContent === 'Apache-2.0'); a.click(); await new Promise((r) => setTimeout(r, 400)); const t = document.getElementById('lisans-Apache-2.0').getBoundingClientRect().top; return { top: Math.round(t), scrollY: Math.round(scrollY) } })()`)
    await sleep(300)
    // The shared Apache-2.0 text where the link landed: sections 1-4 with the nested (a)-(d) clauses.
    const ap = await s.ev(`(() => { const e = document.getElementById('lisans-Apache-2.0'); const r = e.getBoundingClientRect(); return { x: 0, y: r.y + scrollY - 8, width: innerWidth, height: Math.min(r.height + 16, ${width < 600 ? 1700 : 1500}) } })()`)
    await s.shot(`licenses-${lang}-${width}-apache.png`, ap)
    const ovf = await s.ev(overflow)
    rows.push({ page: 'licenses', lang, width, h1: m.h1, intro: m.intro, listLang: m.lang, components: m.names.length, recorded: kayit.bilesenler.length, missing, apacheJump: jump, comb, overflowX: ovf, errors: real(s.errors) })
    await s.close()
    // Profile › legal: the new row, then a click on it.
    s = await session()
    await open(s, '/fun/profile', lang, width)
    const r2 = await s.ev(rectOf('[data-testid=profile-legal]'))
    if (r2) await s.shot(`profile-legal-${lang}-${width}.png`, { x: r2.x - 8, y: r2.y - 8, width: r2.width + 16, height: r2.height + 16 })
    const rowsText = await s.ev(`[...document.querySelectorAll('[data-testid=profile-legal] li')].map((li) => li.innerText.replace(/\\s+/g, ' ').trim())`)
    const nav = await s.ev(`(async () => { const a = document.querySelector('[data-testid=profile-legal] a[href$="/licenses"]'); if (!a) return null; a.click(); await new Promise((r) => setTimeout(r, 1500)); return { path: location.pathname, h1: document.querySelector('h1')?.textContent } })()`)
    rows.push({ page: 'profile-legal', lang, width, found: !!r2, rows: rowsText, clickTo: nav, overflowX: await s.ev(overflow), errors: real(s.errors) })
    await s.close()
    console.log(JSON.stringify(rows.slice(-2)))
  }
}

{
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  for (const screen of ['ch-settings', 'ch-privacy']) {
    const opened = await s.ev(`(() => { const b = document.createElement('button'); b.dataset.open = ${JSON.stringify(screen)}; document.body.append(b); b.click(); b.remove(); return true })()`)
    await sleep(900)
    const rect = await s.ev(rectOf('#dev'))
    await s.shot(`m0-${screen}.png`, rect ?? undefined)
    rows.push({ m0: screen, opened })
  }
  await s.close()
}
writeFileSync(join(out, 'kare.json'), `${JSON.stringify(rows, null, 1)}\n`)
console.log('done', rows.length)
