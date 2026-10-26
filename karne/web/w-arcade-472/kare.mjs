// Web Blok 472 frames (from w-arcade-467/kare.mjs): the Arcade screen (/fun/arcade) and its desk cropped, in the three
// server states a frame can show for real, EN and TR, headless Chrome over CDP (Node's own WebSocket), with M0's Arcade
// screen beside. Usage: node karne/web/w-arcade-472/kare.mjs <cdp-port> <vite-origin> <out-dir> <m0-html>
//   kapali     — a frame session; every /sk/arcade* and /sk/onboarding/arcade* answered 404 (SK_ARCADE_ENABLED off)
//   offline    — a frame session; those requests fail (no answer)
//   oturumsuz  — no session: nothing may be asked; the account sentence
// «açık» needs a local Server with SK_ARCADE_ENABLED and a test account (no flag is written to the shared dev DB): not
// taken here. Nothing else is touched; the price feed is the page's own.
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [port = '9472', origin = 'http://localhost:5472', out = 'karne/web/w-arcade-472', m0 = '../M0/m0/ch-sk-m0.html'] = process.argv.slice(2)
const STATES = ['kapali', 'offline', 'oturumsuz']
const LANGS = ['en', 'tr']
const VIEW = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function session() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const listeners = []
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m)
      waiting.delete(m.id)
    } else for (const l of listeners) l(m)
  }
  const send = (method, params = {}) =>
    new Promise((r) => {
      id += 1
      waiting.set(id, r)
      ws.send(JSON.stringify({ id, method, params }))
    })
  const ev = async (expression, awaitPromise = false) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise })).result?.result?.value
  const shot = async (name, clip) => {
    const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}), captureBeyondViewport: !!clip })
    writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64'))
  }
  return { send, ev, shot, on: (l) => listeners.push(l), close: async () => { ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`) } }
}

const SURFACES = [
  { name: 'arcade', path: '/fun/arcade' },
]
const report = []
for (const surface of SURFACES)
  for (const state of STATES)
    for (const lang of LANGS) {
      const s = await session()
      const errors = []
      const calls = []
      s.on((m) => {
        if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
        if (m.method === 'Fetch.requestPaused') {
          const { requestId, request } = m.params
          calls.push(request.url.replace(/^.*\/sk-api/, '').split('?')[0])
          if (state === 'kapali')
            void s.send('Fetch.fulfillRequest', { requestId, responseCode: 404, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify({ status: 'error', message: 'Not Found' })).toString('base64') })
          else void s.send('Fetch.failRequest', { requestId, errorReason: 'ConnectionRefused' })
        }
      })
      await s.send('Runtime.enable')
      await s.send('Fetch.enable', { patterns: [{ urlPattern: '*/sk-api/sk/arcade*', requestStage: 'Request' }, { urlPattern: '*/sk-api/sk/onboarding/arcade*', requestStage: 'Request' }] })
      await s.send('Emulation.setDeviceMetricsOverride', VIEW)
      await s.send('Page.enable')
      // Each frame starts as a first visit: the last frame's terminal key ended the awakening in this profile.
      await s.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' })
      await s.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true')` })
      await s.send('Page.navigate', { url: `${origin}${surface.path}?lang=${lang}` })
      await sleep(5000)
      if (state !== 'oturumsuz') await s.ev(`import('/game/src/api/session.ts').then((m) => m.setSession({ uid: 'frame-472', token: async () => 'frame-token' }))`, true)
      if (surface.name === 'uyanis') await s.ev(`import('/game/src/screens/onboarding/jump.ts').then((m) => m.jumpToBeat('arcade-call'))`, true)
      await sleep(5000)
      const probe = await s.ev(`(() => {
        const st = [...document.querySelectorAll('[data-server-state]')].map((e) => ({ state: e.getAttribute('data-server-state'), text: e.textContent }))
        const beat = (document.body.innerText.match(/ARCADE · BTC[^\\n]*/) || [null])[0]
        return { serverLines: st, beat, overflow: document.documentElement.scrollWidth > window.innerWidth + 1, terminalKey: !![...document.querySelectorAll('button')].find((b) => /terminal/i.test(b.textContent || '')) }
      })()`)
      await s.shot(`${surface.name}-${state}-${lang}.png`)
      // The desk: the section that carries the side keys; its keys and stakes as drawn.
      const desk = await s.ev(`(() => {
        const sec = [...document.querySelectorAll('section')].find((x) => /▲/.test(x.textContent || ''))
        if (!sec) return null
        const r = sec.getBoundingClientRect()
        const b = [...sec.querySelectorAll('button')].map((x) => ({ text: (x.textContent || '').trim(), disabled: x.disabled }))
        return { clip: { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }, buttons: b, text: sec.innerText }
      })()`)
      if (desk) await s.shot(`masa-${state}-${lang}.png`, desk.clip)
      probe.desk = desk && { buttons: desk.buttons, text: desk.text }
      // The beat's way on: the terminal key leaves the awakening (oynanış: a closed beat does not trap the player).
      let after = null
      if (surface.name === 'uyanis') {
        await s.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => /terminal/i.test(x.textContent || '')); b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return !!b })()`)
        await sleep(1500)
        after = await s.ev(`location.pathname`)
      }
      report.push({ surface: surface.name, state, lang, ...probe, terminalKeyGoesTo: after, calls: [...new Set(calls)], errors })
      await s.close()
    }

// M0's Arcade screen, beside (EN only: the draft has one language).
{
  const s = await session()
  await s.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false })
  await s.send('Page.enable')
  await s.send('Page.navigate', { url: `file://${resolve(m0)}` })
  await sleep(1500)
  const opened = await s.ev(`(() => { const b = document.querySelector('[data-open="arcade"]'); b?.click(); return !!b })()`)
  await sleep(900)
  const rect = await s.ev(`(() => { const d = document.querySelector('#dev'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })()`)
  await s.shot('m0-arcade.png', rect ?? undefined)
  report.push({ m0: 'arcade', opened })
  await s.close()
}
writeFileSync(join(out, 'olcum-472.json'), JSON.stringify(report, null, 2) + '\n')
for (const r of report) console.log(JSON.stringify(r))
