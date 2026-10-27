// Blok 509: the Forge fairness card (the web's ORS fairness surface, src/screens/forge/Fairness.tsx) at 375, EN + TR.
// Usage: node karne/web/w-ors-509/kare.mjs <cdp-port> <vite-origin> <out-dir>
// The card is drawn only for a signed-in player (Forge.tsx: `data &&`); signed out the frame shows the Forge without it.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [port = '9509', origin = 'http://localhost:5509', out = 'karne/web/w-ors-509'] = process.argv.slice(2)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const lang of ['en', 'tr']) {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data))
    if (m.id && waiting.has(m.id)) (waiting.get(m.id)(m), waiting.delete(m.id))
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true })
  // The first-launch notice is accepted ahead of the page (src/store/legal.ts SEEN_KEY): it would cover the card.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('hasSeenFirstLaunchDisclaimer', 'true') } catch {}" })
  await send('Page.navigate', { url: `${origin}/fun/forge?lang=${lang}` })
  await sleep(5000)
  const r = await send('Runtime.evaluate', {
    returnByValue: true,
    expression: `(() => {
      const title = ${JSON.stringify(lang === 'tr' ? 'DOĞRULANABİLİR ZAR' : 'VERIFIABLE DICE')}
      const head = [...document.querySelectorAll('span')].find((e) => e.textContent.trim() === title)
      if (!head) return null
      let card = head
      while (card.parentElement && card.innerText.length < 120) card = card.parentElement
      card.scrollIntoView({ block: 'start' })
      window.scrollBy(0, -110)
      return card.innerText.slice(0, 600)
    })()`,
  })
  await sleep(600)
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(out, `forge-girissiz-${lang}-375.png`), Buffer.from(shot.result.data, 'base64'))
  console.log(lang, JSON.stringify(r.result.result.value))
  ws.close()
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`)
}
