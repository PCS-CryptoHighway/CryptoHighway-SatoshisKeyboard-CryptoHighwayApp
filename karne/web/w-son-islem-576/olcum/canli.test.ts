// Web Blok 576 live measurement (no product code): the signed-in socket path, fed by the local game server's own
// `market:price_update` channel (the frames wssOnline fans out to every socket), into the web feed before (506a027) and
// after (this branch). Read-only: one Redis SUBSCRIBE and one GET /market/prices on the local API; nothing is written.
// Counts, per coin, how often each feed said OFFLINE and LAST TRADE in OLCUM_SN seconds of live Binance trades.
// Run: npx vitest run --config karne/web/w-son-islem-576/olcum/vitest.olcum.config.ts
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { expect, it, vi } from 'vitest'

type Listener = (prices: Record<string, number> | null, partial: boolean) => void
const feed = vi.hoisted(() => ({ listeners: new Set<(p: Record<string, number> | null, partial: boolean) => void>() }))
vi.mock('../../../../src/api/priceFeed', async (orig) => {
  const real = await orig<typeof import('../../../../src/api/priceFeed')>()
  return {
    ...real,
    subscribeServerPrices: (l: Listener) => {
      feed.listeners.add(l)
      return () => void feed.listeners.delete(l)
    },
  }
})

const SN = Number(process.env.OLCUM_SN ?? 300)
const REDIS = process.env.OLCUM_REDIS ?? 'redis://127.0.0.1:6380'
const API = process.env.OLCUM_API ?? 'http://127.0.0.1:3000'
const COINS = ['BTC', 'ETH', 'SOL', 'JUP', 'PAXG']

it(`live socket frames for ${SN} s: OFFLINE count before and after`, { timeout: (SN + 60) * 1000 }, async () => {
  // The sibling Server's own Redis client (SK_SERVER_DIR, default ../Server); the web has none.
  const server = resolve(import.meta.dirname, '../../../..', process.env.SK_SERVER_DIR ?? '../Server')
  const { default: Redis } = await import(join(server, 'node_modules/ioredis/built/index.js'))
  const { pricesFromPayload } = await import('../../../../src/api/priceFeed')
  const yeni = await import('../../../../src/sim/prices')
  const eski = await import('./prices-eski')
  const sayim: Record<string, Record<string, Record<string, number>>> = { eski: {}, yeni: {} }
  const olay: string[] = []
  const t0 = Date.now()
  const stops: Array<() => void> = []
  for (const [ad, mod] of [['eski', eski], ['yeni', yeni]] as const) {
    for (const c of COINS) {
      sayim[ad][c] = {}
      let onceki = ''
      stops.push(
        mod.subscribeFeedStatus(`${c}USDT`, (s: string) => {
          if (s === onceki) return
          onceki = s
          sayim[ad][c][s] = (sayim[ad][c][s] ?? 0) + 1
          olay.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${ad} ${c} ${s}`)
        }),
      )
    }
  }
  // The web's first answer is the poll's whole snapshot, then socket frames (partial) as on a signed-in player.
  const snap = (await (await fetch(`${API}/market/prices`)).json()) as { data: Record<string, number> }
  for (const l of [...feed.listeners]) l(snap.data, false)
  let kare = 0
  const sub = new Redis(REDIS)
  await sub.subscribe('market:price_update')
  sub.on('message', (_ch: string, raw: string) => {
    // wssOnline wraps the event's `payload.prices` into the frame's payload; the web reads it with pricesFromPayload.
    const prices = pricesFromPayload((JSON.parse(raw) as { payload?: unknown }).payload)
    if (!prices) return
    kare++
    for (const l of [...feed.listeners]) l(prices, true)
  })
  await new Promise((r) => setTimeout(r, SN * 1000))
  await sub.quit()
  stops.forEach((s) => s())
  const sonuc = { sure_sn: SN, kare, basladi: new Date(t0).toISOString(), sayim, olay }
  writeFileSync(join(import.meta.dirname, 'canli-sonuc.json'), JSON.stringify(sonuc, null, 2))
  console.log(JSON.stringify({ kare, sayim }, null, 1))
  expect(kare).toBeGreaterThan(0)
})
