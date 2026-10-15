// Web Blok 221 frames: the top bar's trial chip and the two trial cinematics, EN + TR, 393 wide, against a Vite dev
// server and a headless Chrome (CDP). Two origins: `real` forwards /sk-api to the local game server (3000), `offline`
// to a closed port (a real connection failure, no stub). No session exists in this build (no VITE_FIREBASE_* values),
// so the server's own trial (GET /sk/path `trial`) cannot be drawn here: those frames are NOT MEASURED — the global
// SK_TRIAL_ENABLED is false on 3000 too (/sk/bootstrap). What is drawn is the unchanged local path (the chip, the
// unlock and the end cinematic), put at a minute through the store's own presenter setters — no fake server answer.
// Usage: node kare.mjs <realOrigin> <offlineOrigin> <cdpPort> <outDir>   (origins without the /game base; the app lives at /fun)
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [real, offline, port, out] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(tab.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let seq = 0
const waiting = new Map()
const errors = []
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.id && waiting.has(m.id)) {
    waiting.get(m.id)(m)
    waiting.delete(m.id)
  }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
})
const cdp = (method, params = {}) =>
  new Promise((r) => {
    const id = ++seq
    waiting.set(id, r)
    ws.send(JSON.stringify({ id, method, params }))
  })
const evaluate = async (expression) => (await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value

await cdp('Runtime.enable')
await cdp('Page.enable')
await cdp('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true })

const MIN = 60_000
// `prepare` runs in the page through the app's own store (the presenter's setters, the local path kept by Blok 221).
// The store persists to localStorage: `prepare` is written on a first load, the page is loaded again (the awakening is
// done, the top bar is drawn), then `trigger` fires the cinematic on the drawn page.
const STORE = `const { useGame } = await import('/game/src/store/store.ts'); useGame.setState(useGame.getInitialState(), true); const g = useGame.getState(); const now = Date.now(); g.setOnboardingDone(true); if (!g.wallet) g.connectWallet('passkey', now);`
const DONE = `const { useGame } = await import('/game/src/store/store.ts'); useGame.setState(useGame.getInitialState(), true); useGame.getState().setOnboardingDone(true);`
const SCENES = [
  { name: 'guide-real', origin: real, prepare: DONE, note: 'no session: the chip is GUIDE, the server is not asked', want: { en: ['GUIDE'], tr: ['REHBER'] }, absent: /TRIAL|DENEME/ },
  { name: 'chip-local', origin: real, prepare: `${STORE} useGame.getState().setTrialStart(now - 6 * ${MIN}, now)`, want: { en: ['TRIAL', 'Paragon'], tr: ['DENEME', 'Paragon'] } },
  { name: 'chip-ending', origin: real, prepare: `${STORE} useGame.getState().setTrialStart(now - 29.6 * ${MIN}, now)`, want: { en: ['TRIAL ENDS', 'Legendary'], tr: ['DENEME BİTİYOR', 'Legendary'] } },
  { name: 'unlock-cinema', origin: real, prepare: `${STORE} useGame.getState().setTrialStart(now - 9.95 * ${MIN}, now)`, trigger: `useGame.getState().grantTrialUnlock('ancient', 150, now, true)`, want: { en: ['MINUTE 10 · TRIAL KEYBOARD UNLOCKED', 'Equip it'], tr: ['10. DAKİKA · DENEME KLAVYESİ AÇILDI', 'Kuşan'] } },
  { name: 'end-cinema', origin: real, prepare: `${STORE} useGame.getState().setTrialStart(now - 29 * ${MIN}, now)`, trigger: `useGame.getState().endTrial(now, true)`, want: { en: ['The trial ends', 'MINUTE 30'], tr: ['Deneme biter', '30. DAKİKA'] } },
  { name: 'offline', origin: offline, prepare: DONE, note: 'the game server unreachable (closed port): no session, the chip is GUIDE; nothing invented', want: { en: ['GUIDE'], tr: ['REHBER'] }, absent: /TRIAL|DENEME/ },
]
const rows = []
let script = null
for (const lang of ['en', 'tr']) {
  for (const s of SCENES) {
    if (script) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: script })
    script = (
      await cdp('Page.addScriptToEvaluateOnNewDocument', {
        source: `(() => { try { localStorage.setItem('sk.lang', '${lang}'); localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true') } catch {} })()`,
      })
    ).result.identifier
    errors.length = 0
    await cdp('Page.navigate', { url: `${s.origin}/fun/terminal?lang=${lang}` })
    await sleep(3500)
    let prepared = null
    if (s.prepare) {
      prepared = await evaluate(`(async () => { ${s.prepare}; return 'ok' })().catch((e) => String(e))`)
      await sleep(600)
      await cdp('Page.navigate', { url: `${s.origin}/fun/terminal?lang=${lang}` })
      await sleep(3500)
    }
    if (s.trigger) {
      prepared += ' · ' + (await evaluate(`(async () => { const { useGame } = await import('/game/src/store/store.ts'); const now = Date.now(); ${s.trigger}; return 'ok' })().catch((e) => String(e))`))
      await sleep(2500)
    }
    const text = await evaluate('document.body.innerText')
    const overflow = await evaluate('Math.max(0, document.documentElement.scrollWidth - window.innerWidth)')
    const chip = await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((x) => /TRIAL|DENEME|GUIDE|REHBER/.test(x.textContent)); return b ? b.textContent.trim() : null })()`)
    const shot = await cdp('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(out, `${s.name}-${lang}-393.png`), Buffer.from(shot.result.data, 'base64'))
    const want = s.want[lang]
    rows.push({ name: s.name, lang, origin: s.origin, note: s.note ?? 'local path through the store (presenter setters)', prepared, chip, found: want.map((w) => [w, text.includes(w)]), absentOk: s.absent ? !s.absent.test(text) : null, overflow, errors: [...errors] })
  }
}
writeFileSync(join(out, 'kare.json'), JSON.stringify({ real, offline, notMeasured: 'the server trial (GET /sk/path trial ≠ null): no session in this build and SK_TRIAL_ENABLED false on 3000', rows }, null, 2) + '\n')
console.log(JSON.stringify(rows.map((r) => [r.name, r.lang, r.prepared, r.chip, r.found, r.absentOk, r.overflow, r.errors.length])))
await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`)
ws.close()
