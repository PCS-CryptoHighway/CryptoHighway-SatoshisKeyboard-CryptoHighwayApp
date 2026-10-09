// W-details-125 frames (Blok 141): the surfaces this slice touches, EN and TR at 393, headless Chrome over CDP.
//   strike-result  the First Strike result card through the presenter jump (live BTC price from the game server; the
//                  field is null in every build → the "no ranking for the last 24 h yet" line, KARAR 88 b)
//   forge / packs / legend / terminal  the refusal toast on its real screen, the line built by the screen's own function
//                  (strikeRefusal · packRefusal · refusalText · serverRefusal) from a Server 9a2ed6a2-shaped refusal
//                  whose words are read from the Server source at the pin (engel.rules engelMetni MASTER_TIER, keysKapali,
//                  efsane SEBEP.KEEPER_PROTECTED; MATCH_MARKET { marketId: 'ETH' }). These refusals need a signed-in
//                  player end to end: without a session they are not measured end to end (kare.json says so).
// M0 beside: landing (First Strike), forge, packs, legend, fun-terminal.
// Usage: node kare.mjs <cdp-port> <origin> <out> <m0-html> <server-dir> <server-ref>
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
const [port = '9403', origin = 'http://127.0.0.1:5223', out = 'karne/web/w-details-125', m0 = '../M0/m0/ch-sk-m0.html', server = '../Server-136', ref = '9a2ed6a2'] = process.argv.slice(2)
// Vite serves the modules under its base (vite.config `base: '/game/'`); the app's routes sit at the origin.
const BASE = process.env.SK_VITE_BASE ?? '/game'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// The Server's own words at the pin.
const tmp = mkdtempSync(join(tmpdir(), 'w-details-125-kare-'))
execFileSync('tar', ['-x', '-C', tmp], { input: execFileSync('git', ['-C', server, 'archive', ref, 'src/features'], { maxBuffer: 1 << 30 }) })
// jiti resolves the Server's extensionless TypeScript imports (plain node does not).
const { createJiti } = await import('jiti')
const { engelMetni, keysKaynakSatiri } = await createJiti(import.meta.url).import(join(tmp, 'src/features/sk-forge/engel.rules.ts'))
rmSync(tmp, { recursive: true, force: true })
const efsane = execFileSync('git', ['-C', server, 'show', `${ref}:src/features/sk-efsane/efsane.service.ts`], { encoding: 'utf8' })
const kp = /KEEPER_PROTECTED: \{ en: '([^']+)', tr: '([^']+)' \}/.exec(efsane)
const kaynak = keysKaynakSatiri(false)
const WORDS = {
  forge: { code: 'MASTER_TIER', details: { blocker: 'MASTER_TIER', ...engelMetni({ kod: 'MASTER_TIER', kademe: 'paragon' }) } },
  packs: { code: 'PACK_CURRENCY_CLOSED', details: { currency: 'keys', en: `KEYS can’t open packs yet. ${kaynak.en}`, tr: `KEYS ile henüz paket açılamaz. ${kaynak.tr}` } },
  legend: { code: 'KEEPER_PROTECTED', details: { reason: 'KEEPER_PROTECTED', requirements: null, protectedUntil: null, en: kp[1], tr: kp[2] } },
  terminal: { code: 'MATCH_MARKET', details: { marketId: 'ETH' } },
}
const LINE = {
  forge: (r, lang) => `(await import('${BASE}/src/screens/forge/Anvil.tsx')).strikeRefusal(${r}, null, '${lang}')`,
  packs: (r) => `(await import('${BASE}/src/screens/Packs.tsx')).packRefusal(${r})`,
  legend: (r) => `(await import('${BASE}/src/screens/Legend.tsx')).refusalText(${r})`,
  terminal: (r) => `(await import('${BASE}/src/screens/terminal/OrderPanel.tsx')).serverRefusal(${r}, { market: 'BTC' })`,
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
const RAW = /\b(ors|forge|packs|legend|terminalScreen|strike|account|paket):[\w.-]+/g

async function open(s, path, lang, width) {
  await s.send('Emulation.setDeviceMetricsOverride', { width, height: 852, deviceScaleFactor: 2, mobile: true })
  const url = `${origin}${path}?lang=${lang}`
  await s.send('Page.navigate', { url })
  await sleep(3500)
  await s.ev(`localStorage.clear()`); await s.ev(`localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')`)
  await s.send('Page.navigate', { url })
  await sleep(4500)
}

const rows = []
const width = 393
for (const lang of ['en', 'tr']) {
  // First Strike result card (product path: no field → the waiting line names the Server's window)
  {
    const s = await session()
    await open(s, '/', lang, width)
    const jumped = await s.ev(`(async () => (await import('${BASE}/src/screens/onboarding/jump.ts')).jumpToBeat('strike-result'))()`)
    await sleep(2500)
    await s.shot(`strike-result-${lang}-${width}.png`)
    const text = await s.ev(`document.body.innerText`)
    rows.push({
      name: 'strike-result', lang, width, jumped, overflow: await s.ev(overflow),
      windowLine: text.split('\n').find((l) => /24/.test(l) && /(last|son) 24/i.test(l)) ?? null,
      thisMinute: /this minute|bu dakika/i.test(text),
      rawKeys: (text.match(RAW) ?? []).slice(0, 10), errors: real(s.errors), allErrors: s.errors.length,
    })
    await s.close()
  }
  for (const [name, path] of [['forge', '/fun/forge'], ['packs', '/fun/packs'], ['legend', '/fun/legend'], ['terminal', '/fun/terminal']]) {
    const s = await session()
    await open(s, path, lang, width)
    const r = JSON.stringify({ ok: false, reason: 'refused', ...WORDS[name] })
    const line = await s.ev(`(async () => { const line = await ${LINE[name](r, lang)}; const t = typeof line === 'string' ? line : JSON.stringify(line); (await import('${BASE}/src/components/fx/toastStore.ts')).pushToast({ tone: 'risk', title: t }, 60_000); return t })()`)
    await sleep(900)
    await s.shot(`${name}-refusal-${lang}-${width}.png`)
    const want = name === 'terminal' ? (lang === 'tr' ? 'Bu maç ETH üzerinde oynanıyor.' : 'This match is played on ETH.') : WORDS[name].details[lang]
    const text = await s.ev(`document.body.innerText`)
    rows.push({
      name: `${name}-refusal`, lang, width, path: await s.ev(`location.pathname`), overflow: await s.ev(overflow),
      line, serverWords: line === want, onScreen: text.includes(want), dash: line.includes('—'),
      measured: 'toast drawn on the real screen from a Server 9a2ed6a2-shaped refusal (no session: end to end not measured)',
      rawKeys: (text.match(RAW) ?? []).slice(0, 10), errors: real(s.errors), allErrors: s.errors.length,
    })
    await s.close()
  }
}
for (const scr of [null, 'forge', 'packs', 'legend', 'fun-terminal']) {
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 2, mobile: false })
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const opened = scr ? await s.ev(`(() => { const b = document.createElement('button'); b.dataset.open = '${scr}'; document.body.append(b); b.click(); b.remove(); return true })()`) : 'landing'
  await sleep(900)
  const rect = scr ? await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`) : null
  await s.shot(`m0-${scr ?? 'landing'}.png`, rect ?? undefined)
  rows.push({ m0: scr ?? 'landing', opened })
  await s.close()
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ origin, server: `${server}@${ref}`, at: new Date().toISOString(), rows }, null, 2) + '\n')
console.log(JSON.stringify(rows, null, 1))
