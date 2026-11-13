// W-7 fixture: the Server's OWN P08 functions on its real vector (tests/sk/train/vektorler/p08.json: USD-M perp, Binance
// mark 1m / 1h candles, perp trades and funding records fetched 2026-10-03). Nothing typed by hand: the open preview =
// `tasfiyeOnizlemesi` (open branch, the lesson defaults), the position = `p08TurAc` on the memory engine (as the Server's
// own sk-train-kalip-p08.test.ts `ac`), its visible state = `tasfiyeGorunurDurum` at a later minute's real trade + mark,
// the leverage preview = `tasfiyeOnizlemesi` (leverage branch). Run from the Server checkout (read-only there):
//   cd ../Server && npx tsx ../CryptoHighwayApp-w7/karne/web/w-7/fikstur.ts > ../CryptoHighwayApp-w7/karne/web/w-7/fikstur.json
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const S = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(S, p))
const { BellekTurMotoru } = req('src/features/sk-train/kalip.arayuz')
const { tasfiyeGorunurDurum, tasfiyeOnizlemesi } = req('src/features/sk-train/kalip.kayit')
const { tasfiyeKalibi, p08TurAc } = req('src/features/sk-train/kalip/tasfiye')
const { TAZE_MS } = req('src/features/sk-onboarding/strike.fiyat')
const V = JSON.parse(fs.readFileSync(path.join(S, 'tests/sk/train/vektorler/p08.json'), 'utf-8'))
const ders = JSON.parse(fs.readFileSync(path.join(S, 'src/content/sk/train/dersler/p08.json'), 'utf-8'))
const SAB = ders.sabitler
const DK = 60_000
const SAAT = 3_600_000
const mum = (r: number[]) => ({ openTime: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: 0, closeTime: r[5] })
const M1 = new Map<number, any>(V.markMumlari1m.map((r: number[]) => [r[0], mum(r)]))
const H1 = V.markMumlari1h.map(mum)
const dk = (t: number) => {
  const m = M1.get(t)
  if (!m) throw new Error(`no mark 1m candle at ${t}`)
  return m
}
const sonrakiFunding = (ms: number) => V.funding.find((f: any) => f.anMs > ms)?.anMs ?? V.funding.at(-1).sonrakiAnMs
// The live price at minute M0: the minute's first perp trade + the mark (M0's open) — the Server test's `canliAn`.
const canliAn = (M0: number) => {
  const tr = V.islemler[String(M0)]
  if (!tr) throw new Error(`no trade at ${M0}`)
  return { sembol: 'BTCUSDT', fiyat: tr.p, zamanMs: tr.T, kaynak: `perp-son-islem:${tr.a}`, mark: { fiyat: dk(M0).open, zamanMs: M0, sonrakiFundingMs: sonrakiFunding(tr.T) } }
}
const saatlik = (girisMs: number, simdi: number) => {
  const kapanmis = H1.filter((m: any) => m.closeTime < simdi).slice(-59)
  const hs = Math.floor(girisMs / SAAT) * SAAT
  const markAc = dk(girisMs).open
  const once: any[] = []
  for (let t = hs; t < girisMs; t += DK) once.push(dk(t))
  const olusan = { openTime: hs, open: once.length ? once[0].open : markAc, high: Math.max(markAc, ...once.map((x) => x.high)), low: Math.min(markAc, ...once.map((x) => x.low)), close: markAc, volume: 0, closeTime: hs + SAAT - 1 }
  return [...kapanmis, olusan]
}

const v = V.vektorler.find((x: any) => x.ad === 'long-50x-100-tasfiye') ?? V.vektorler[0]
const g = v.girdi
const c0 = canliAn(g.girisMs)
let simdi = c0.zamanMs + 1_000
const perp = async (c: any) => (c ? { fiyat: c.fiyat, mark: { fiyat: c.mark.fiyat } } : null)
const kapanmisMumlar = async (_s: string, _a: string, n: number) => H1.filter((m: any) => m.closeTime < simdi).slice(-n)

// Frame 1: the box, the lesson defaults (LONG 25x $100) at the vector's entry minute.
const kutu = await tasfiyeOnizlemesi({ sabitler: SAB, sorgu: {}, simdiMs: simdi, bakiyeP1x: g.bakiyeP1x, acikTur: async () => null, perpCanli: async () => perp(c0), kapanmisMumlar })
const kutuKisa = await tasfiyeOnizlemesi({ sabitler: SAB, sorgu: { yon: 'short', kaldirac: 50, teminat: 250 }, simdiMs: simdi, bakiyeP1x: g.bakiyeP1x, acikTur: async () => null, perpCanli: async () => perp(c0), kapanmisMumlar })

// Frames 2–3: the position the vector opens (LONG 50x $100), on the memory engine.
const motor = new BellekTurMotoru({ saat: () => simdi, tazeMs: TAZE_MS, kaliplar: [tasfiyeKalibi] })
const sefer = motor.seferAc({ userId: 'u1', dersId: 'P08', icerikSurumu: 1, baslangicP1x: g.bakiyeP1x, hedefTur: null, sabitler: SAB })
const tur = p08TurAc(motor, { seferId: sefer.id, govde: { kalip: 'tasfiye', karar: { yon: g.yon, kaldirac: g.kaldirac, teminat: g.teminat } }, canli: c0, saatlikMumlar: saatlik(g.girisMs, simdi), simdiMs: simdi, idemKey: 'w7' })
// A later minute with a real trade (30 min on, or the next recorded one).
const sonra = Object.keys(V.islemler).map(Number).sort((a, b) => a - b).find((t) => t >= g.girisMs + 30 * DK && M1.has(t))!
const c1 = canliAn(sonra)
simdi = c1.zamanMs + 1_000
const gorunur = tasfiyeGorunurDurum(SAB, tur.durumVerisi, c1)
const gorunurCanliYok = tasfiyeGorunurDurum(SAB, tur.durumVerisi, null)
const kaldirac = await tasfiyeOnizlemesi({ sabitler: SAB, sorgu: { kaldirac: 10 }, simdiMs: simdi, bakiyeP1x: g.bakiyeP1x, acikTur: async () => tur, perpCanli: async () => perp(c1), kapanmisMumlar })
const server = execFileSync('git', ['-C', S, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim()
process.stdout.write(JSON.stringify({ kaynak: { server, vektor: `tests/sk/train/vektorler/p08.json ${v.ad}`, cekildi: V.kaynak.cekildi, girisMs: g.girisMs, sonraMs: sonra, islevler: 'kalip.kayit.ts tasfiyeOnizlemesi · tasfiyeGorunurDurum · kalip/tasfiye.ts p08TurAc' }, constants: SAB, kutu, kutuKisa, gorunur, gorunurCanliYok, kaldirac, turDurum: tur.durum }, null, 1) + '\n')
