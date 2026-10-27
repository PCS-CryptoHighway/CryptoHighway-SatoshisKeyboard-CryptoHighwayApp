// Blok 501: is the active tab of every horizontal strip inside its visible area? Headless Chrome over CDP (Node's own
// WebSocket), one page per measurement.
// Usage: node karne/web/w-nav-501/olc.mjs <cdp-port> <vite-origin> <out-dir> [--shots]
// Two ways onto each route: a fresh load of its address, and a click on its tab after a load of /terminal (the route
// change). For each strip that scrolls sideways (overflow-x auto/scroll, wider content than box) the probe writes the
// active child's rect, the strip's rect and the cut: the active child's px outside the strip's visible box. It also
// writes window.scrollY, which a fix must leave alone, and whether the page itself scrolls sideways.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9501', origin = 'http://localhost:5501', out = 'karne/web/w-nav-501/once', flag] = process.argv.slice(2)
const shots = flag === '--shots'
mkdirSync(out, { recursive: true })

const ROUTES = [
  '/terminal', '/arcade', '/manipulation', '/lfk', '/forge', '/packs', '/leaderboards', '/legend',
  '/inventory', '/events', '/launch', '/merge-fall', '/btcfall', '/coins', '/arena/duel', '/council', '/vote',
  '/hall', '/streak', '/invite', '/profile', '/transparency',
]
const VIEWS = {
  390: { width: 390, height: 844, deviceScaleFactor: 2, mobile: true },
  1440: { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
}
const LANGS = ['en', 'tr']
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
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m)
      waiting.delete(m.id)
    } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
  }
  const send = (method, params = {}) =>
    new Promise((r) => {
      id += 1
      waiting.set(id, r)
      ws.send(JSON.stringify({ id, method, params }))
    })
  const evaluate = async (expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression })).result.result.value
  return { send, evaluate, errors, close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}

const PROBE = `(() => {
  const strips = [...document.querySelectorAll('*')].filter((el) => {
    const cs = getComputedStyle(el)
    return (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1 && el.getClientRects().length > 0
  })
  return {
    path: location.pathname,
    scrollY: window.scrollY,
    pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    strips: strips.map((el) => {
      const box = el.getBoundingClientRect()
      const left = box.left + el.clientLeft
      const right = left + el.clientWidth
      const active = el.querySelector('[aria-current="page"], [aria-pressed="true"], button.bg-amber\\\\/10')
      const label = el.getAttribute('aria-label') || el.tagName.toLowerCase()
      if (!active) return { label, active: null, cut: 0, scrollLeft: el.scrollLeft }
      const a = active.getBoundingClientRect()
      const cut = Math.round(Math.max(0, left - a.left) + Math.max(0, a.right - right))
      return { label, active: active.textContent.trim().slice(0, 24), a: [Math.round(a.left), Math.round(a.right)], box: [Math.round(left), Math.round(right)], cut, scrollLeft: Math.round(el.scrollLeft) }
    }),
  }
})()`

async function measure(view, lang, route, how) {
  const s = await session()
  await s.send('Runtime.enable')
  await s.send('Page.enable')
  await s.send('Emulation.setDeviceMetricsOverride', VIEWS[view])
  // The first-launch notice is accepted ahead of the page (src/store/legal.ts SEEN_KEY): it would cover the bar.
  await s.send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true') } catch {}" })
  const start = how === 'load' ? route : '/terminal'
  await s.send('Page.navigate', { url: `${origin}/fun${start}?lang=${lang}` })
  await sleep(4500)
  if (how === 'click') {
    const clicked = await s.evaluate(`(() => {
      const links = [...document.querySelectorAll('header nav a[href$="${route}"]')].filter((a) => a.getClientRects().length > 0)
      links[0]?.click()
      return links.length
    })()`)
    if (!clicked) {
      await s.close()
      return { view, lang, route, how, missing: true }
    }
    await sleep(1500)
  }
  // The market row sits mid-page: the page is scrolled down first, then the last market (half outside the row) is
  // chosen the way a finger does (pointerdown). Its scrollY must not move.
  let before = null
  if (how === 'market') {
    before = await s.evaluate(`(async () => {
      window.scrollTo(0, 120)
      await new Promise((r) => setTimeout(r, 300))
      const y = window.scrollY
      const rows = [...document.querySelectorAll('main button')].filter((b) => /^(BTC|ETH|SOL|JUP|PAXG)/.test(b.textContent))
      rows.at(-1)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      return { scrollY: y, markets: rows.length }
    })()`)
    await sleep(1200)
  }
  const v = await s.evaluate(PROBE)
  if (before) v.scrollYBefore = before.scrollY
  let file = null
  if (shots) {
    const shot = await s.send('Page.captureScreenshot', { format: 'png' })
    file = join(out, `${route.slice(1).replace('/', '-')}-${how}-${lang}-${view}.png`)
    writeFileSync(file, Buffer.from(shot.result.data, 'base64'))
  }
  const errors = [...s.errors]
  await s.close()
  return { view, lang, route, how, ...v, errors, file }
}

const views = (process.env.VIEWS ?? '390,1440').split(',')
const hows = (process.env.HOWS ?? 'load,click').split(',')
const routes = process.env.ROUTES ? process.env.ROUTES.split(',') : ROUTES
const rows = []
for (const view of views)
  for (const lang of LANGS)
    for (const how of hows)
      for (const route of routes) {
        const r = await measure(view, lang, route, how)
        rows.push(r)
        const worst = Math.max(0, ...(r.strips ?? []).map((x) => x.cut))
        console.log(`${view} ${lang} ${how.padEnd(5)} ${route.padEnd(14)} ${r.missing ? 'NO TAB' : `cut ${String(worst).padStart(4)} px · scrollY ${r.scrollYBefore != null ? `${r.scrollYBefore}→` : ''}${r.scrollY} · page overflow ${r.pageOverflow} · ${r.strips.map((x) => `${x.label}:${x.active ?? '-'}:${x.cut}`).join(' | ')}${r.errors.length ? ' · ERR ' + r.errors.length : ''}`}`)
      }
writeFileSync(join(out, 'olcum.json'), JSON.stringify(rows, null, 2) + '\n')
const cut = rows.filter((r) => (r.strips ?? []).some((x) => x.cut > 0))
console.log(`${rows.length} measurements · cut > 0 in ${cut.length} · page overflow ${rows.filter((r) => r.pageOverflow).length} · errors ${rows.reduce((n, r) => n + (r.errors?.length ?? 0), 0)}`)
