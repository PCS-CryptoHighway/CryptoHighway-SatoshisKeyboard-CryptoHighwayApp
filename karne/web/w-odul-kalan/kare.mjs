// W-odul-kalan frames (Blok 88): the pages this slice touched, EN and TR at phone width (Leaderboards, Arcade, Profile,
// Inventory cosmetics tab, Packs), headless Chrome over CDP: overflow, console errors, English left on the TR page.
// The new lines are drawn only with a game account (boards, cutoff records, the cosmetic shelf and the pack opening
// are the server's, 401 signed out) and no account is opened here; so the lines are produced by the page's own
// modules (`boardRewardText(rankReward(...))`, `cosmeticKindLabel`, `cosmeticBlurb`) in that page's language and
// measured in that page's font against the cell that draws them. (lfaText is not imported from outside: in dev its
// sk-core chain reads the build-time crowd flag, which a module loaded by hand does not get.) M0's same screens beside them.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9391', origin = 'http://127.0.0.1:5211', out = 'karne/web/w-odul-kalan', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// The English it hunts on the TR page: this slice's EN lines whose Turkish differs.
const cat = (lang, ns) => JSON.parse(readFileSync(`src/i18n/${lang}/${ns}.json`, 'utf8'))
const english = []
for (const [ns, prefix] of [['common', 'cosmetic.'], ['account', 'cutoffs.']]) {
  const en = cat('en', ns), tr = cat('tr', ns)
  for (const [k, v] of Object.entries(en)) if (k.startsWith(prefix) && tr[k] !== v) for (const part of v.split(/\{\{[^}]+\}\}/)) if (part.trim().length >= 4) english.push(part.trim())
}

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
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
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

const hunt = `(() => { const t = document.body.innerText; return ${JSON.stringify(english)}.filter((w) => t.includes(w)) })()`
const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`
// 401 from the game server signed out is the page's honest state, not an error of this slice.
const real = (errs) => errs.filter((e) => !/401|Unauthorized|INVALID_CREDENTIAL|Failed to load resource/.test(e))

// Width of a line in the font of the cell that draws it (a span with the same classes, placed in the page).
const measure = (cls, lines) => `(() => { const s = document.createElement('span'); s.className = ${JSON.stringify(cls)}; s.style.position = 'absolute'; s.style.visibility = 'hidden'; s.style.width = 'auto'; document.body.appendChild(s); const r = ${JSON.stringify(lines)}.map((l) => { s.textContent = l; return [l, Math.ceil(s.getBoundingClientRect().width)] }); s.remove(); return r })()`

const PAGES = ['leaderboards', 'arcade', 'profile', 'inventory', 'packs']
const rows = []
for (const lang of ['en', 'tr']) {
  for (const page of PAGES) {
    const s = await session()
    await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
    await s.send('Page.navigate', { url: `${origin}/fun/${page}?lang=${lang}` })
    await sleep(4000)
    await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
    if (page === 'inventory') {
      await s.ev(`(() => { const b = [...document.querySelectorAll('button,[role="tab"]')].find((x) => /^(COSMETICS|KOZMETİK)/i.test(x.innerText.trim())); b?.click(); return !!b })()`)
      await sleep(900)
    }
    await s.shot(`${page}-${lang}-393.png`)
    const row = { lang, page, overflow: await s.ev(overflow), englishLeft: lang === 'tr' ? await s.ev(hunt) : [], errors: real(s.errors), allErrors: s.errors.length }
    if (page === 'leaderboards' || page === 'arcade') {
      // Every Fun lane at rank 1 (the widest), 50 and 100, and a KEYS lane, as this page writes them.
      row.lines = await s.ev(`Promise.all([import('/game/src/store/boardRewards.ts'), import('/game/src/screens/boardRewardText.ts')]).then(([b, x]) => ['play', 'arcade', 'manip', 'lfa', 'mergeFall', 'arena', 'tradeAvg'].flatMap((l) => [1, 50, 100].map((r) => [l, r, x.boardRewardText(b.rankReward(l, r))])))`)
      const widest = row.lines.reduce((a, l) => (l[2].length > a.length ? l[2] : a), '')
      row.width = page === 'leaderboards'
        ? { cell: 176, line: await s.ev(measure('text-xs tabular-nums whitespace-nowrap', [widest])) }
        : { line: await s.ev(measure("text-xs tabular-nums whitespace-nowrap", [widest, ...row.lines.filter((l) => l[0] === "arcade" && l[1] === 1).flatMap((l) => l[2].split(" · ")), "-$12,345.67", "#100 player_handle_15"])), boardList: await s.ev(`[...document.querySelectorAll('section')].map((x) => [x.innerText.split('\\n')[0].slice(0, 40), Math.round(x.getBoundingClientRect().width)]).filter((x) => x[1] > 0)`) }
    }
    if (page === 'inventory' || page === 'packs') {
      row.cosmetic = await s.ev(`Promise.all([import('/game/src/screens/cosmeticText.ts'), import('/game/packages/sk-core/src/rules/cosmetics.ts'), import('/game/src/i18n/index.ts')]).then(([c, k, i]) => [...k.COSMETICS, ...k.STREAK_COSMETICS].map((d) => [d.id, d.name, i.t('inventory:cosmetic.subtitle', { rarity: i.t('common:rarity.' + d.rarity), kind: c.cosmeticKindLabel(d.kind) }), c.cosmeticBlurb(d.id)]))`)
      if (page === 'inventory') {
        // The cosmetic card: two columns at 393; its subtitle wraps (it used to truncate at the card's inner width).
        const subs = [...new Set(row.cosmetic.map((c) => c[2]))]
        row.width = { card: Math.floor((393 - 24 - 12) / 2 - 16), subtitle: await s.ev(measure('text-[10px] whitespace-nowrap', subs)) }
      }
    }
    rows.push(row)
    await s.close()
  }
}

// M0's same screens.
for (const screen of ['ch-boards', 'arcade', 'ch-inventory', 'ch-me']) {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(2000)
  const opened = await s.ev(`(() => { const b = document.querySelector('#nav [data-open="${screen}"]') ?? document.querySelector('[data-open="${screen}"]'); b?.click(); return !!b })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  if (rect) await s.shot(`m0-${screen}.png`, rect)
  rows.push({ m0: screen, opened, text: await s.ev(`document.querySelector('#scr')?.innerText.replace(/\\s+/g, ' ').slice(0, 500) ?? null`) })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), hunted: english.length, rows }, null, 2) + '\n')
console.log(JSON.stringify(rows.map((r) => ({ ...r, cosmetic: r.cosmetic ? `${r.cosmetic.length} rows` : undefined })), null, 1))
