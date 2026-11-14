// X224 fixture (the W-18 generator, re-run at Server c5d9cf2f: its `bekleme` now fills `p18Izleme[].pencere`, X223): the Server's OWN P18 functions on TODAY's real Binance trades (taker buy volume per candle: the public
// `data-api.binance.vision/api/v3/klines` rows the Server's own `fark` reader reads, parsed by its own `farkSatiri`; the
// local API's /market/klines carries no taker volume). The raw rows are saved next to the result, so the run can be read
// again. Nothing typed by hand but the player's choices (which symbol, which reading, when): the cards = `akisKartEkle` ·
// `akisOlc` (+ `akisAtr`) · `akisDenemeUygula` (with the live moment) · `akisSec`; the visible state = the P18 eki's
// `gorunurDurum`; the scorecard = its `karne`; the watch (`p18Izleme`) = its `bekleme`; the market table = its `onizleme` (`piyasaPayi`, X132).
// P18 is `denetimli` on the Server (not in GET /dersler), so the frame is drawn from this fixture, not a live campaign.
// Run from the Server checkout (read-only there):
//   cd ../Server && npx tsx ../CryptoHighwayApp-x224/karne/web/x224/fikstur.ts > ../CryptoHighwayApp-x224/karne/web/x224/fikstur.json
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const S = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(S, p))
const { akisEkiKur } = req('src/features/sk-train/kalip.kayit')
const A = req('src/features/sk-train/kalip/akis')
const { farkSatiri } = req('src/features/sk-train/mum.service')
const ders = JSON.parse(fs.readFileSync(path.join(S, 'src/content/sk/train/dersler/p18.json'), 'utf-8'))
const SAB = ders.sabitler
const c = A.akisSabitleri(SAB)
const BINANCE = 'https://data-api.binance.vision/api/v3/klines'
const now = Date.now()
const raw: Record<string, unknown[]> = {}
const cache = new Map<string, any[]>()
async function rows(sym: string, iv: string, start: number, n: number): Promise<any[]> {
  const k = `${sym}|${iv}|${start}|${n}`
  if (!cache.has(k)) {
    const out: any[] = []
    let from = start
    while (out.length < n) {
      const lim = Math.min(1000, n - out.length)
      const r = (await fetch(`${BINANCE}?symbol=${sym}&interval=${iv}&startTime=${from}&limit=${lim}`).then((x) => x.json())) as any[]
      if (!Array.isArray(r) || r.length === 0) break
      out.push(...r)
      from = r[r.length - 1][0] + 1
      if (r.length < lim) break
    }
    cache.set(k, out)
    raw[k] = out
  }
  return cache.get(k)!
}
// The Server's readers (AkisOkuyuculari): closed candles only for `fark`, the forming one for `olusan`, the live = the last 1m close.
const closed = (m: any, iv: string) => m.acilisMs + (iv === '1m' ? 60_000 : c.winMs) <= now
const o = {
  fark: async (sym: string, iv: string, basMs: number, n: number) => (await rows(sym, iv, basMs, n)).map((r) => farkSatiri(r, iv)).filter((m: any) => m && closed(m, iv)),
  olusan: async (sym: string, iv: string) => {
    const start = Math.floor(now / 60_000) * 60_000
    const r = await rows(sym, iv, start, 1)
    return r.length ? farkSatiri(r[0], iv) : null
  },
  canli: async (sym: string) => {
    const r = await rows(sym, '1m', Math.floor(now / 60_000) * 60_000 - 60_000, 2)
    const last = r.at(-1)
    return last ? { sembol: sym, fiyat: Number(last[4]), zamanMs: now } : null
  },
}
const ek = akisEkiKur(o)
const W0 = A.akisAcilisPenceresi(c, now).W
const win = c.winMs
// The measure of window W for a symbol, as `bekleyenleriDene` reads it: the 15m candle + its 15 × 1m + the ATR before W.
async function olcu(sym: string, W: number) {
  const m15 = await o.fark(sym, '15m', W - c.atrLook * win, c.atrLook + 1)
  const m1 = await o.fark(sym, '1m', W, win / 60_000)
  return A.akisOlc(c, W, m15.find((m: any) => m.acilisMs === W) ?? null, m1, A.akisAtr(c, m15, W))
}
const live = (zamanMs: number) => ({ sembol: 'x', fiyat: 1, zamanMs })

type Step = { sym: string; W: number; to: 'KILITLI' | 'SECILMEDI' | 'VOID' | 'CAGRI' | 'KAYIT' | 'PENCERE'; pick?: string; tries?: number }
async function play(steps: Step[]) {
  let d = { kartlar: [] as any[] }
  for (const s of steps) {
    const close = s.W + win
    const opened = s.to === 'PENCERE' ? now - 60_000 : close + 5_000
    d = A.akisKartEkle(c, d, { sym: s.sym, W: s.W, kapandi: s.to !== 'PENCERE', simdiMs: opened })
    if (s.to === 'PENCERE') continue
    const i = d.kartlar.length - 1
    const ol = s.to === 'VOID' || s.to === 'KAYIT' ? null : await olcu(s.sym, s.W)
    if (s.to === 'VOID' || s.to === 'KAYIT') {
      // The record never came: tries every RETRY_MS (the Server's worker rhythm) — to the cap → VOID nodata, or a few → KAYIT.
      const n = s.to === 'VOID' ? c.tryMax : (s.tries ?? 3)
      for (let t = 0; t < n; t++) d.kartlar[i] = A.akisDenemeUygula(c, d.kartlar[i], { olcu: null, canli: live(close + 12_000 + t * c.retryMs) }, close + 12_000 + Math.max(t * c.retryMs, t === n - 1 && s.to === 'VOID' ? c.tryMs : 0))
      continue
    }
    if (!ol) throw new Error(`no measure for ${s.sym} ${new Date(s.W).toISOString()}`)
    const callAt = s.to === 'CAGRI' ? now - 20_000 : close + 12_000
    d.kartlar[i] = A.akisDenemeUygula(c, d.kartlar[i], { olcu: ol, canli: live(callAt) }, callAt)
    if (s.to === 'KILITLI') d = A.akisSec(c, d, s.pick!, callAt + 18_000)
    if (s.to === 'SECILMEDI') d.kartlar[i] = A.akisDenemeUygula(c, d.kartlar[i], { olcu: null, canli: live(callAt + c.kararMs + 5_000) }, callAt + c.kararMs + 5_000)
  }
  return d
}
const tur = (d: any) => ({ kalip: 'akis', durum: 'ACIK', durumVerisi: d })
const scene = async (ad: string, steps: Step[]) => {
  const d = steps.length ? await play(steps) : null
  const turlar = d ? [tur(d)] : []
  return {
    ad,
    steps: steps.map((s) => ({ ...s, Wiso: new Date(s.W).toISOString() })),
    gorunur: d ? ek.gorunurDurum(SAB, { durumVerisi: d }) : null,
    izleme: (await ek.bekleme({ sabitler: SAB, simdiMs: now, turlar })).p18Izleme,
    // Frame 5: the eki's own `karne` (tur = this campaign; ders = its rounds — the only P18 campaign of the fixture).
    karne: d ? ek.karne(SAB, { durum: 'ACIK', turlar: [{ durumVerisi: d, sonuc: null }], dersTurlari: [{ durumVerisi: d, sonuc: null }] }) : null,
    onizleme: await ek.onizleme({ sabitler: SAB, simdiMs: now, acikTur: async () => (d ? { durum: 'ACIK', durumVerisi: d } : null) }),
  }
}

// A call can open only on the last CLOSED window (W0 − win); the earlier ones are history. The pick of the locked card is the
// player's (it may miss): here the reading NEXT to the measured one in READS order, so the frame shows a MISS honestly.
const past = (k: number) => W0 - k * win
const scenes = [
  await scene('bos', []),
  await scene('pencere', [{ sym: 'BTCUSDT', W: past(3), to: 'KILITLI', pick: 'H' }, { sym: 'BTCUSDT', W: W0, to: 'PENCERE' }]),
  await scene('kayit', [{ sym: 'SOLUSDT', W: past(1), to: 'KAYIT', tries: 3 }]),
  await scene('cagri', [
    { sym: 'BTCUSDT', W: past(5), to: 'KILITLI', pick: 'A' },
    { sym: 'SOLUSDT', W: past(4), to: 'VOID' },
    { sym: 'ETHUSDT', W: past(3), to: 'SECILMEDI' },
    { sym: 'BTCUSDT', W: past(2), to: 'KILITLI', pick: 'B' },
    { sym: 'ETHUSDT', W: past(1), to: 'CAGRI' },
  ]),
]
const server = execFileSync('git', ['-C', S, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim()
process.stdout.write(JSON.stringify({ kaynak: { server, api: BINANCE, cekildiMs: now, cekildi: new Date(now).toISOString(), W0, islevler: 'kalip.kayit.ts akisEkiKur (gorunurDurum · bekleme · onizleme) · kalip/akis.ts akisKartEkle / akisOlc / akisAtr / akisDenemeUygula / akisSec · mum.service.ts farkSatiri' }, constants: SAB, ham: raw, scenes }) + '\n')
