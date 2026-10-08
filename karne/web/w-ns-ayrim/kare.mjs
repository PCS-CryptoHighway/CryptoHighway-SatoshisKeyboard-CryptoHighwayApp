// W-ns-ayrim frames (Blok 114): the surfaces this slice touches, EN and TR, headless Chrome over CDP.
// Leaderboards at 393 and at 1280 (part 2: the lane and period chip rows wrap, every chip on one line, none past the
// screen edge), Arcade, Events, Terminal (part 1: the Server's arcade/events/terminal lines; no raw key on screen).
// Signed out, the game server answers 401: board rows, Arcade rounds history, Events positions and the terminal's
// server panels draw their empty/OFFLINE state → those lines are proved by the guards and the mutation run.
// M0 beside: ch-boards, arcade, fun-terminal, events.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html> [tag]
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9397', origin = 'http://127.0.0.1:5217', out = 'karne/web/w-ns-ayrim', m0 = '../M0/m0/ch-sk-m0.html', tag = 'after'] = process.argv.slice(2)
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

const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`
const real = (errs) => errs.filter((e) => !/401|Unauthorized|INVALID_CREDENTIAL|Failed to load resource/.test(e))
// The leaderboard's chip rows: every lane and period button, its right edge against the viewport and its line count.
const chips = `(() => {
  const main = document.querySelector('main') ?? document.body
  const btns = [...main.querySelectorAll('button')].filter((b) => /rounded-sm border px-2/.test(b.className) && b.closest('header') === null)
  // Line count from the text's own boxes (a stretched flex item is taller than its text).
  return btns.map((b) => { const r = b.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(b)
    const lines = new Set([...range.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size
    return { text: b.innerText.replace(/\\n/g, '⏎'), right: Math.round(r.right), lines, visible: r.right <= innerWidth && r.left >= 0 } })
})()`

async function open(s, path, lang, width) {
  await s.send('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 852 : 900, deviceScaleFactor: 2, mobile: width < 600 })
  const url = `${origin}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4500)
}

// [frame name, path, widths]
const FRAMES = tag === 'before'
  ? [['leaderboards', '/fun/leaderboards', [393]]]
  : [['leaderboards', '/fun/leaderboards', [393, 1280]], ['arcade', '/fun/arcade', [393]], ['events', '/fun/events', [393]], ['terminal', '/fun/terminal', [393]]]

const rows = []
for (const [name, path, widths] of FRAMES) {
  for (const width of widths) {
    for (const lang of ['en', 'tr']) {
      const s = await session()
      await open(s, path, lang, width)
      const h = await s.ev(`document.documentElement.scrollHeight`)
      await s.shot(`${name}-${lang}-${width}${tag === 'before' ? '-once' : ''}.png`, { x: 0, y: 0, width, height: Math.min(h, 3200) })
      const text = await s.ev(`document.body.innerText`)
      const row = {
        name, lang, width,
        path: await s.ev(`location.pathname`), htmlLang: await s.ev(`document.documentElement.lang`), overflow: await s.ev(overflow),
        // Raw keys on screen (a missing catalog line shows its key).
        rawKeys: (text.match(/\b(arcade|events|terminal|arcadeScreen|eventsScreen|terminalScreen):[\w.-]+|\b(tahta|kulvar|poz|kayit|sebep|hata|filtre|jeton|grafik)\.[\w-]+|\b(side|desk|order|position|history|board|ranked|chart|pool|strip|unit)\.[a-z][\w.-]+/g) ?? []).slice(0, 10),
        errors: real(s.errors), allErrors: s.errors.length,
      }
      if (name === 'leaderboards') {
        const c = await s.ev(chips)
        row.chips = c
        row.chipsHidden = c.filter((x) => !x.visible).map((x) => x.text)
        row.chipsTwoLines = c.filter((x) => x.lines > 1).map((x) => x.text)
      } else {
        row.lines = text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 40)
      }
      rows.push(row)
      await s.close()
    }
  }
}
if (tag !== 'before') {
  for (const scr of ['ch-boards', 'arcade', 'fun-terminal', 'events']) {
    const s = await session()
    await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
    await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
    await sleep(1500)
    const opened = await s.ev(`(() => { const b = document.querySelector('[data-open="${scr}"]'); b?.click(); return !!b })()`)
    await sleep(900)
    const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
    await s.shot(`m0-${scr}.png`, rect ?? undefined)
    rows.push({ m0: scr, opened })
    await s.close()
  }
}
writeFileSync(join(out, `kare${tag === 'before' ? '-once' : ''}.json`), JSON.stringify({ origin, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows.map(({ chips, lines, ...r }) => ({ ...r, lines: lines?.slice(0, 12) })), null, 1))
