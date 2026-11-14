// Web küçükler 5 frames (headless Chrome CDP, Vite → local API 3000, live Binance, signed-out path):
//   X234  x224 vitrin WINDOW section, today's price and a 6-digit price (written, then the column nudged so FitValue runs).
//   X144  vitrin TrainChart JUP/SOL until one is LAST TRADE (≤ 150 s) · /terminal with JUP picked until LAST TRADE (≤ 150 s).
//   X165  vitrin position cards until a PnL is faded with its age line (≤ 150 s).
// Anything not caught in time is written NOT MEASURED in kare.json, never as a pass.
// Usage: node karne/web/kucukler5/kare.mjs <cdp-port> <vite-origin> <out-dir> [only]
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [port = '9245', origin = 'http://localhost:5245/game', out = 'karne/web/kucukler5', only = ''] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function tab(width, height = 900) {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const errors = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails.text)
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: width < 600 })
  const val = async (expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result?.value
  const shot = async (file, sel, h = 760) => {
    const top = await val(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'start' }); const r = e.getBoundingClientRect(); return r.top + scrollY })()`)
    if (top == null) return false
    await sleep(500)
    const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: Math.max(0, top - 8), width, height: h, scale: 1 } })
    if (s.result?.data) writeFileSync(join(out, file), Buffer.from(s.result.data, 'base64'))
    return !!s.result?.data
  }
  const close = async () => (ws.close(), await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`))
  return { send, val, shot, close, errors }
}
const report = { x234: [], x144train: [], x144terminal: [], x165: [] }
const until = async (t, expr, ms) => {
  const end = Date.now() + ms
  while (Date.now() < end) {
    const v = await t.val(expr)
    if (v) return v
    await sleep(500)
  }
  return null
}
const SIX = { en: '$100,000.00', tr: '$100.000,00' }
for (const width of [375, 1500]) {
  for (const lang of ['en', 'tr']) {
    if (!only || only === 'x234') {
      const t = await tab(width)
      await t.send('Page.navigate', { url: `${origin}/karne/web/x224/vitrin.html?lang=${lang}` })
      await sleep(6000)
      await t.val(`(async () => { const e = document.querySelector('[data-section=window] [data-train-chart]'); if (!e) return; e.scrollIntoView({ block: 'center' }); for (let i = 0; i < 60 && e.getAttribute('data-train-chart-candles') === '0'; i++) await new Promise((r) => setTimeout(r, 100)) })()`)
      await t.shot(`x234-p18-${lang}-${width}.png`, '[data-section=window]')
      const six = await t.val(`(async () => { const row = document.querySelector('[data-section=window] [data-p18-cells]'); const v = row.children[1].children[1]; v.textContent = ${JSON.stringify(SIX[lang])}; const f = () => new Promise((r) => requestAnimationFrame(() => r())); row.style.paddingRight = '1px'; await f(); await f(); row.style.paddingRight = ''; await f(); await f(); return { text: v.textContent, cut: v.scrollWidth > v.clientWidth, fontPx: getComputedStyle(v).fontSize } })()`)
      await t.shot(`x234-p18-6hane-${lang}-${width}.png`, '[data-section=window]', 200)
      report.x234.push({ width, lang, six, overflowX: await t.val('document.documentElement.scrollWidth - innerWidth'), errors: t.errors })
      await t.close()
    }
    if (!only || only === 'vitrin' || only === 'train') {
      const t = await tab(width, 1600)
      await t.send('Page.navigate', { url: `${origin}/karne/web/kucukler5/vitrin.html?lang=${lang}` })
      const quiet = await until(t, `(() => { const l = [...document.querySelectorAll('[data-train-chart-line]')].map((e) => e.textContent).find((x) => /LAST TRADE|SON İŞLEM/.test(x)); return l ?? null })()`, only === 'train' ? 420_000 : 150_000)
      report.x144train.push({ width, lang, line: quiet ?? 'NOT MEASURED: no coin went quiet in 150 s', feeds: await t.val(`[...document.querySelectorAll('[data-feed]')].map((e) => e.dataset.feed + ':' + e.dataset.status)`), faded: await t.val('document.querySelectorAll("[data-train-chart-faded]").length') })
      if (quiet) await t.shot(`x144-train-${lang}-${width}.png`, '[data-section=x144-train]', 1500)
      if (only === 'train') { report.x144train.at(-1).errors = t.errors; await t.close(); console.log(width, lang, 'done'); continue }
      const age = await until(t, `(() => { const e = document.querySelector('[data-pnl-age]'); return e ? e.textContent : null })()`, 150_000)
      report.x165.push({ width, lang, ageLine: age ?? 'NOT MEASURED: no PnL older than 5 s in 150 s', faded: await t.val('document.querySelectorAll("[data-pnl-faded=on]").length'), errors: t.errors })
      if (age) await t.shot(`x165-kart-${lang}-${width}.png`, '[data-section=x165-card]', 700)
      report.x144train.at(-1).errors = t.errors
      await t.close()
    }
    if (!only || only === 'terminal') {
      // a page opened while JUP is quiet: fresh tabs until JUP reads LAST TRADE right after the pick (≤ 150 s)
      const end = Date.now() + 150_000
      let got = null
      while (!got && Date.now() < end) {
        const t = await tab(width)
        await t.send('Page.navigate', { url: `${origin}/fun/terminal?lang=${lang}` })
        await sleep(2500)
        await t.val(`localStorage.clear(); localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
        await t.send('Page.navigate', { url: `${origin}/fun/terminal?lang=${lang}` })
        await sleep(3500)
        await t.val(`(() => { const b = [...document.querySelectorAll('button[aria-pressed]')].find((x) => x.textContent.startsWith('JUP')); b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })) })()`)
        await sleep(4000)
        const h = await t.val(`(() => { const p = document.querySelector('[data-chart-header-price]'); return p ? { price: p.textContent, cls: p.className, badge: p.closest('div.rounded-lg')?.textContent ?? '' } : null })()`)
        if (h && /LAST TRADE|SON İŞLEM/.test(h.badge)) {
          await t.shot(`x144-terminal-${lang}-${width}.png`, '[data-chart-header-price]', 560)
          got = { ...h, errors: t.errors }
        }
        await t.close()
      }
      report.x144terminal.push({ width, lang, header: got ?? 'NOT MEASURED: JUP not quiet at an opening in 150 s' })
    }
    console.log(width, lang, 'done')
  }
}
writeFileSync(join(out, `kare${only ? '-' + only : ''}.json`), `${JSON.stringify(report, null, 1)}\n`)
console.log(JSON.stringify(report).slice(0, 3000))
