// X164-web live measurement (no product code): does a REST answer overwrite a fresh socket price on the web?
// The REAL src/api/priceFeed.ts runs: its own 1 s poll of the local game server's GET /market/prices (VITE_SK_API_BASE),
// and its socket path fed by the local server's own `market:price_update` Redis channel (the frames wssOnline fans out
// to every signed-in socket; only api/ws.ts onFrame is replaced, because a signed-in socket needs a Firebase guest).
// Every broadcast is logged with its time and source (frame = partial, poll = whole snapshot), and every poll request
// with its start and end. An OVERWRITE is a poll broadcast that gives a coin a price other than that coin's last frame
// price while that frame is ≤ 5 s old (iOS X157 rule, SKTerminalTazelik 5 s). Each such poll value is classified
// against the server's real frame sequence (every Redis frame, delivered or not): SAME as the last delivered frame ·
// NEWER (a frame within 2 s after carries it, or the latest real frame is it) · OLDER (only an earlier frame carried it:
// a stale answer that sends the price back = the X157 bug). OLCUM_BOSLUK="every,gap" swallows the socket for `gap` s
// every `every` s, so the poll (which waits for 2 s of socket silence) takes over and hands back. Read-only.
// Run: VITE_SK_API_BASE=http://127.0.0.1:3000 npx vitest run --config karne/web/w-x164/olcum/vitest.olcum.config.ts
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { expect, it, vi } from 'vitest'

const ws = vi.hoisted(() => ({ handlers: new Map<string, Set<(p: unknown) => void>>() }))
vi.mock('../../../../src/api/ws', () => ({
  onFrame: (type: string, h: (p: unknown) => void) => {
    if (!ws.handlers.has(type)) ws.handlers.set(type, new Set())
    ws.handlers.get(type)!.add(h)
    return () => void ws.handlers.get(type)!.delete(h)
  },
}))

const SN = Number(process.env.OLCUM_SN ?? 300)
const REDIS = process.env.OLCUM_REDIS ?? 'redis://127.0.0.1:6380'
const TAZE_MS = 5_000
const OUT = process.env.OLCUM_OUT ?? 'canli-sonuc.json'
const [HER, BOSLUK] = (process.env.OLCUM_BOSLUK ?? '0,0').split(',').map(Number) as [number, number]

it(`${SN} s: poll answers against fresh socket prices`, { timeout: (SN + 60) * 1000 }, async () => {
  const server = resolve(import.meta.dirname, '../../../..', process.env.SK_SERVER_DIR ?? '../Server')
  const { default: Redis } = await import(join(server, 'node_modules/ioredis/built/index.js'))
  const realFetch = globalThis.fetch
  const istekler: Array<{ basla: number; bitti?: number; kareUcusta: number }> = []
  let kare = 0
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (!url.includes('/market/prices')) return realFetch(input, init)
    const r = { basla: Date.now(), kareUcusta: kare } as (typeof istekler)[number]
    istekler.push(r)
    try {
      return await realFetch(input, init)
    } finally {
      r.bitti = Date.now()
      r.kareUcusta = kare - r.kareUcusta
    }
  }) as typeof fetch
  const { subscribeServerPrices } = await import('../../../../src/api/priceFeed')
  const t0 = Date.now()
  const sonKare = new Map<string, { fiyat: number; an: number }>()
  const ezme: Array<Record<string, unknown>> = []
  const gercek = new Map<string, Array<{ fiyat: number; an: number }>>()
  const tazeYazim: Array<{ an: number; coin: string; p: number; kare: number; kareAn: number }> = []
  let yutulan = 0
  let yoklamaYayini = 0
  let yoklamaTazeyeYazdi = 0
  const stop = subscribeServerPrices((prices, partial) => {
    const now = Date.now()
    if (!prices) return
    if (partial) {
      for (const [c, p] of Object.entries(prices)) sonKare.set(c, { fiyat: p, an: now })
      return
    }
    yoklamaYayini++
    for (const [c, p] of Object.entries(prices)) {
      const k = sonKare.get(c)
      if (!k || now - k.an > TAZE_MS) continue
      yoklamaTazeyeYazdi++
      tazeYazim.push({ an: now, coin: c, p, kare: k.fiyat, kareAn: k.an })
      if (p !== k.fiyat) ezme.push({ t: ((now - t0) / 1000).toFixed(2), coin: c, yoklama: p, kare: k.fiyat, kareYasMs: now - k.an, fark: +(p - k.fiyat).toFixed(6) })
    }
  })
  const sub = new Redis(REDIS)
  await sub.subscribe('market:price_update')
  sub.on('message', (_ch: string, raw: string) => {
    const payload = (JSON.parse(raw) as { payload?: unknown }).payload
    const an = Date.now()
    const fiyatlar = (payload as { prices?: Record<string, number> } | null)?.prices ?? {}
    for (const [c, v] of Object.entries(fiyatlar)) {
      if (!gercek.has(c)) gercek.set(c, [])
      gercek.get(c)!.push({ fiyat: Number(v), an })
    }
    const sn = (an - t0) / 1000
    if (HER > 0 && sn % HER >= HER - BOSLUK) {
      yutulan++
      return
    }
    kare++
    for (const h of ws.handlers.get('market:price_update') ?? []) h(payload)
  })
  await new Promise((r) => setTimeout(r, SN * 1000))
  await sub.quit()
  stop()
  globalThis.fetch = realFetch
  const ucusta = istekler.filter((r) => r.kareUcusta > 0)
  // Classify every poll write onto a fresh coin against the real frame sequence.
  const sinif = { ayni: 0, yeni: 0, eski: 0, belirsiz: 0 }
  const eskiOrnek: unknown[] = []
  for (const w of tazeYazim) {
    if (w.p === w.kare) { sinif.ayni++; continue }
    const dizi = gercek.get(w.coin) ?? []
    const sonra = dizi.some((f) => f.an > w.kareAn && f.an <= w.an + 2_000 && f.fiyat === w.p)
    const once = dizi.some((f) => f.an <= w.kareAn && f.fiyat === w.p)
    if (sonra) sinif.yeni++
    else if (once) { sinif.eski++; eskiOrnek.push({ t: ((w.an - t0) / 1000).toFixed(2), coin: w.coin, yoklama: w.p, kare: w.kare, kareYasMs: w.an - w.kareAn }) }
    else sinif.belirsiz++
  }
  const sonuc = {
    sure_sn: SN, basladi: new Date(t0).toISOString(), kare, yoklamaIstegi: istekler.length, yoklamaYayini, yoklamaTazeyeYazdi,
    bosluk: { her: HER, sn: BOSLUK, yutulanKare: yutulan }, ezme: ezme.length, sinif, eskiOrnek, ucustaKareGelenYoklama: ucusta.length, ezmeOrnek: ezme.slice(0, 40),
    istekOrnek: istekler.slice(0, 20).map((r) => ({ t: ((r.basla - t0) / 1000).toFixed(2), sureMs: (r.bitti ?? 0) - r.basla, kareUcusta: r.kareUcusta })),
  }
  writeFileSync(join(import.meta.dirname, OUT), `${JSON.stringify(sonuc, null, 1)}\n`)
  console.log(JSON.stringify({ kare, yutulan, yoklamaIstegi: istekler.length, yoklamaYayini, yoklamaTazeyeYazdi, ezme: ezme.length, sinif, ucusta: ucusta.length }))
  expect(kare).toBeGreaterThan(0)
})
