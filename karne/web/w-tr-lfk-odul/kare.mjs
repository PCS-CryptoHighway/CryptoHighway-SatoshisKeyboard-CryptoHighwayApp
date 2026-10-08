// W-tr-lfk-odul frames (Blok 85): the Turkish LFK page has no English line left. A signed-out player with one item of
// this browser's own game (put into the app's own store; Vite serves the same module), the item selected: shelf line
// (passive + power), detail (rarity meta, passive, power sentence, secondary), the reflex idle note (m4:source.local)
// and the focus tab (stake label). Merge Fall's idle note too. EN and TR at phone width, headless Chrome over CDP.
// The English lines it hunts on the TR page: every EN value of the lfk / m4 catalogs and the rarity words whose TR
// differs (that includes sk-core's labels and sentences: tests/w-tr-lfk-odul.test.ts L3 keeps EN = sk-core).
// M0's same screen (LSA, the focus session) beside the focus tab.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html>
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const [port = '9390', origin = 'http://127.0.0.1:5210', out = 'karne/web/w-tr-lfk-odul', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ITEM = { id: 'kare-1', baseId: 'sigil', rarity: 'rare', plus: 1, roll: 0.6, affix: 'gold', affixRoll: 0.4, season: 1, serial: 1001, nft: null, source: 'reflex', reforges: 0 }

const cat = (lang, ns) => JSON.parse(readFileSync(`src/i18n/${lang}/${ns}.json`, 'utf8'))
const english = []
for (const ns of ['lfk', 'm4', 'common']) {
  const en = cat('en', ns), tr = cat('tr', ns)
  for (const [k, v] of Object.entries(en)) {
    if (ns === 'common' && !k.startsWith('rarity.')) continue
    // A line with words whose Turkish differs; placeholders cut (the hunt is for the fixed words).
    if (tr[k] !== v && /[a-z]{3}/i.test(v)) for (const part of v.split(/\{\{[^}]+\}\}/)) if (part.trim().length >= 6 || ns === 'common') english.push(part.trim())
  }
}
// A fragment the Turkish catalogs also say (gold, KEYS, LONG…: kept in English on purpose, KARAR 23 b) is no hit.
const trText = ['lfk', 'm4', 'common'].flatMap((ns) => Object.values(cat('tr', ns))).join('\n')
english.splice(0, english.length, ...new Set(english.filter((w) => !trText.includes(w))))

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
  const shot = async (name, clip) => { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {}) }); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')) }
  const close = async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) }
  await send('Runtime.enable'); await send('Page.enable')
  return { send, ev, shot, close, errors }
}

// English left on the page: whole-word hits of the hunted EN lines, item and power names excepted (game names).
const hunt = (lang) => `(() => { const t = document.body.innerText; const words = ${JSON.stringify(english)}; return ${lang === 'tr'} ? words.filter((w) => new RegExp('(^|[^A-Za-z])' + w.replace(/[.*+?^$()|[\\]\\\\{}]/g, '\\\\$&') + '($|[^A-Za-z])').test(t)) : [] })()`
const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`

const rows = []
for (const lang of ['en', 'tr']) {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await s.send('Page.navigate', { url: `${origin}/fun/lfk?lang=${lang}` })
  await sleep(4500)
  await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.ev(`import('/game/src/store/store.ts').then((m) => { const g = m.useGame.getState(); m.useGame.setState({ lfa: { ...g.lfa, items: [{ ...${JSON.stringify(ITEM)}, acquiredAt: Date.now() }] } }); return true })`)
  await sleep(1200)
  // Reflex tab (default): the idle note, then the shelf with the item selected.
  const reflex = await s.ev(`(() => { const p = [...document.querySelectorAll('p')].find((x) => /No game account|oyun hesabı yok/.test(x.innerText)); p?.scrollIntoView({ block: 'center' }); return p?.innerText ?? null })()`)
  await sleep(400)
  await s.shot(`lfk-not-${lang}-393.png`)
  const shelf = await s.ev(`(() => { const dl = [...document.querySelectorAll('dl')].find((d) => /Keycap Sigil|Lucky Strike/.test(d.innerText) || /Lucky Strike/.test(d.parentElement?.innerText ?? '')); const box = dl?.parentElement; box?.scrollIntoView({ block: 'center' }); return box ? box.innerText.split('\\n').filter(Boolean) : null })()`)
  await sleep(400)
  await s.shot(`lfk-esya-${lang}-393.png`)
  const englishLeft = await s.ev(hunt(lang))
  const over1 = await s.ev(overflow)
  // Focus tab: the stake label (the lock-on button needs a wallet: not drawn signed-out).
  await s.ev(`(() => { const b = [...document.querySelectorAll('[role="tab"]')].find((x) => /FOCUS|ODAK/i.test(x.innerText)); b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return !!b })()`)
  await sleep(900)
  const focus = await s.ev(`(() => { const dt = [...document.querySelectorAll('dt')].find((x) => /Stake from|Bakiyenden/.test(x.innerText)); const box = dt?.closest('section') ?? dt?.parentElement?.parentElement; box?.scrollIntoView({ block: 'center' }); return box ? box.innerText.split('\\n').filter(Boolean) : null })()`)
  await sleep(400)
  await s.shot(`lfk-odak-${lang}-393.png`)
  const englishFocus = await s.ev(hunt(lang))
  const over2 = await s.ev(overflow)
  rows.push({ lang, page: 'lfk', reflexNote: reflex, shelf, focus, englishLeft, englishFocus, overflow: Math.max(over1, over2), errors: s.errors })
  await s.close()

  // Merge Fall: the idle note (m4:source.local) for a signed-out player.
  const m = await session()
  await m.send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })
  await m.send('Page.navigate', { url: `${origin}/fun/merge-fall?lang=${lang}` })
  await sleep(4500)
  const note = await m.ev(`(() => { const p = [...document.querySelectorAll('p')].find((x) => /No game account|oyun hesabı yok/.test(x.innerText)); p?.scrollIntoView({ block: 'center' }); return p?.innerText ?? null })()`)
  await sleep(400)
  await m.shot(`mf-not-${lang}-393.png`)
  rows.push({ lang, page: 'merge-fall', note, englishLeft: await m.ev(hunt(lang)), overflow: await m.ev(overflow), errors: m.errors })
  await m.close()
}

// M0's same screen: LSA (the focus session).
{
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(2500)
  const opened = await s.ev(`(() => { const b = document.querySelector('#nav [data-open="lsa"]'); b?.click(); return !!b })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  if (rect) await s.shot('m0-lsa.png', rect)
  rows.push({ m0: { opened, text: await s.ev(`document.querySelector('#scr')?.innerText.replace(/\\s+/g, ' ').slice(0, 600) ?? null`) } })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, at: new Date().toISOString(), hunted: english.length, rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
