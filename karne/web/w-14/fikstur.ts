// W-14 fixture: the Server's OWN P14 functions on its real vector (tests/sk/train/vektorler/p14.json, C-P14: real Binance
// daily closes + step prices, 12 campaigns). Run from a Server checkout at the P14 sources of origin/sk 9b0c717a (its tsx,
// its sources; nothing is written there):
//   cd ../Server-ayna-b617 && npx tsx ../CryptoHighwayApp-w14/karne/web/w-14/fikstur.ts > ../CryptoHighwayApp-w14/karne/web/w-14/fikstur.json
// Campaign `sol-ucuz-yetis-60x1d` (SOL · $ from cfg · 60 × 1D · CATCH-UP · pick FLAT; notes dry + nobuy; PACED ahead):
//   onizleme  kare 2 — `p14Onizlemesi` at the campaign's start moment: the vector's daily closes as the closed candles, the
//             first step price as SOL's live price (the other coins have no live price in the vector → null, «—»)
//   gorunur   kare 3 — the kalıp's own `ac` → `ilerlet` path (the Server test's `motor`) stopped after step 21, then
//             `p14GorunurDurum` with the step's price as live
//   karne     kare 4 — the full path to its end → `p14Karnesi(sonuc)`
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const S0 = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(S0, p))
const { p14GorunurDurum, p14Karnesi } = req('src/features/sk-train/kalip.kayit')
const { p14Kalibi, p14Onizlemesi } = req('src/features/sk-train/kalip/zamana-yayma-p14')
const json = (p: string) => JSON.parse(fs.readFileSync(path.join(S0, p), 'utf8'))
const V = json('tests/sk/train/vektorler/p14.json')
const DERS = json('src/content/sk/train/dersler/p14.json')
const SB = DERS.sabitler
const AD = 'sol-ucuz-yetis-60x1d'
const KARE3_ADIM = 21
const v = V.seferler.find((x: any) => x.ad === AD)
const karariOf = (c: any) => ({ sembol: c.sym, tutar: c.amount, adim: c.n, aralik: c.iv, baslangic: c.start, secim: c.pick })
const ornek = (t: number, p: number, kaynak = 'canli') => ({ openTime: t, closeTime: t, open: p, high: p, low: p, close: p, volume: 0, kaynak })
const gunSonuMumu = (T: number, c: number) => ({ openTime: T - 59_999, closeTime: T, open: c, high: c, low: c, close: c, volume: 0 })
const turu = (karar: any, dv: any) => ({ kalip: 'zamana-yayma', durum: 'ACIK', sembol: dv.sym, aralik: '1m', karar, durumVerisi: dv, acilisMumMs: null, sonIslenenMumMs: null, dolumlar: [], oyuncuKarari: true })
const gunler: [number, number][] = V.gunluk[v.cfg.sym]
const t0 = v.cfg.basMs

// The Server test's `motor` (tests/sk/sk-train-p14-gorunur.test.ts): open, then each step after the days closed before it.
function motor(adimSiniri = Infinity) {
  const karar = p14Kalibi.dogrula(SB, { ...karariOf(v.cfg), gunler: gunler.filter(([T]) => T < t0) })
  let dv = p14Kalibi.ac(SB, karar, { sembol: v.cfg.sym, fiyat: v.adimlar[0].dolum.p, zamanMs: t0 }).durumVerisi
  let sonGun = t0
  let son: any = null
  let sonFiyat = { p: v.adimlar[0].dolum.p, T: t0 }
  const adimlar = v.adimlar.slice(1, Math.min(v.adimlar.length, adimSiniri))
  for (const a of adimSiniri === Infinity ? [...adimlar, null] : adimlar) {
    const t = a ? a.dolum.T : v.bitis.T
    const p = a ? a.dolum.p : v.bitis.p
    const yeni = gunler.filter(([T]) => T >= sonGun && T < t).map(([T, c]) => gunSonuMumu(T, c))
    sonGun = t
    son = p14Kalibi.ilerlet(SB, turu(karar, dv), [...yeni, ornek(t, p, a ? 'canli' : v.bitis.kaynak)])
    dv = son.durumVerisi
    sonFiyat = { p, T: t }
  }
  return { dv, son, sonFiyat }
}

const main = async () => {
  const onizleme = await p14Onizlemesi({
    sabitler: SB,
    sorgu: { sembol: v.cfg.sym, tutar: v.cfg.amount, adim: v.cfg.n, aralik: v.cfg.iv, baslangic: v.cfg.start },
    simdiMs: t0,
    kapanmisMumlar: async (s: string) => (V.gunluk[s] as [number, number][]).filter(([T]) => T < t0).map(([T, c]) => gunSonuMumu(T, c)),
    canli: async (s: string) => (s === v.cfg.sym ? { sembol: s, fiyat: v.adimlar[0].dolum.p, zamanMs: t0 } : null),
  })
  const yarim = motor(KARE3_ADIM)
  const gorunur = p14GorunurDurum(SB, yarim.dv, { sembol: v.cfg.sym, fiyat: yarim.sonFiyat.p, zamanMs: yarim.sonFiyat.T }, true)
  const tam = motor()
  const karne = p14Karnesi(tam.son.sonuc)
  const out = {
    kaynak: { vektor: 'Server tests/sk/train/vektorler/p14.json (C-P14)', sefer: AD, kare3Adim: KARE3_ADIM, sabitler: 'Server src/content/sk/train/dersler/p14.json' },
    sabitler: SB,
    sentences: { en: DERS.metin.en.sonucCumleleri, tr: DERS.metin.tr.sonucCumleleri },
    simdiMs: { onizleme: t0, gorunur: yarim.sonFiyat.T },
    onizleme,
    gorunur,
    karne,
  }
  process.stdout.write(JSON.stringify(out, null, 1))
}
void main()
