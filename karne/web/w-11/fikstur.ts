// W-11 fixture: the Server's OWN P11 functions on its real vector (tests/sk/train/vektorler/p11.json, real BTCUSDT trades
// and closed candles). Run from the Server checkout (its tsx, its sources; nothing is written there):
//   cd ../Server && npx tsx ../CryptoHighwayApp-w11/karne/web/w-11/fikstur.ts > ../CryptoHighwayApp-w11/karne/web/w-11/fikstur.json
// The replay is the Server's `sk-train-kalip-p11.test.ts` `oyna` (memory engine, the vector's evidence), the preview its
// `p11Onizleme` on the same real candles, the scorecard its `tpSlEki.karne`, the running round its dolum fixture's TurDto.
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const S0 = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(S0, p))
const { BellekTurMotoru } = req('src/features/sk-train/kalip.arayuz')
const { trainKalipKaydi } = req('src/features/sk-train/kalip.kayit')
const { aggTradeOrnegi, ornekMi, p11Onizleme, tpSlKalibi } = req('src/features/sk-train/kalip/tp-sl-tur')
const { TAZE_MS } = req('src/features/sk-onboarding/strike.fiyat')
const json = (p: string) => JSON.parse(fs.readFileSync(path.join(S0, p), 'utf8'))
const V = json('tests/sk/train/vektorler/p11.json')
const P01V = json('tests/sk/train/vektorler/p01.json')
const DERS = json('src/content/sk/train/dersler/p11.json')
const DOLUM = json('tests/sk/train/p11-dolum-fikstur.json')
const S = DERS.sabitler
type Satir = [number, number, number, number, number, number, number]
const mum = (r: Satir) => ({ openTime: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5], closeTime: r[6] })
const kanitCoz = (x: any[]) => (x[0] === 'a' ? aggTradeOrnegi({ a: x[3], p: x[2], q: 0, T: x[1] }) : mum(x.slice(1) as Satir))
const M1 = [...new Map(V.turlar.flatMap((t: any) => (t.kanit ?? []).filter((x: any[]) => x[0] === 'm').map((x: any[]) => [x[1], mum(x.slice(1) as Satir)]))).values()].sort((a: any, b: any) => a.openTime - b.openTime)
const M15 = (P01V.atrMumlari.mumlar as Satir[]).map(mum)

function oyna(t: any) {
  let simdi = t.giris.zamanMs + 400
  const motor = new BellekTurMotoru({ saat: () => simdi, tazeMs: TAZE_MS, kaliplar: [tpSlKalibi] })
  const sefer = motor.seferAc({ userId: 'u1', dersId: 'P11', icerikSurumu: 1, baslangicP1x: 0, hedefTur: 10, sabitler: S })
  const karar = { ders: 'P11', iv: t.iv, slAtr: t.slAtr, tpAtr: 2 * t.slAtr, atr: t.atr.deger, atrMumMs: t.atr.sonMumMs, atrMumSayisi: t.atr.mumSayisi, atrAraligi: t.iv }
  const tur = motor.turAc({ seferId: sefer.id, kalip: 'tp-sl-tur', karar, canli: { sembol: 'BTCUSDT', fiyat: t.giris.fiyat, zamanMs: t.giris.zamanMs }, idemKey: `i-${t.ad}`, oyuncuKarari: true })
  const d = t.cikis.dokunan
  const kanit = (t.kanit ? (t.kanit as any[][]).map(kanitCoz) : [aggTradeOrnegi({ a: d.a, p: d.p, q: 0, T: d.T })]).sort(
    (a: any, b: any) => a.openTime - b.openTime || (ornekMi(a) && ornekMi(b) ? a.sira - b.sira : 0),
  )
  simdi = kanit[kanit.length - 1]!.closeTime + 5_000
  motor.mumlariIsle(tur.id, kanit)
  return motor.turlar.get(tur.id)!
}
const OYNANAN = new Map<string, any>(V.turlar.map((t: any) => [t.ad, oyna(t)]))
const ozet = (b: any) => ({ durum: b.durum, oyuncuKarari: true, netP1x: b.netP1x, sonuc: b.sonuc })
const ek = trainKalipKaydi().find((k: any) => k.id === 'tp-sl-tur')
// The second ledger (ucretleEksi · ikiMum, 10 rounds): halfway (4 closed + one VOID, campaign open) and the whole campaign.
const df = V.defterler[1]
const turlar = df.turlar.map((r: any) => ({ ...ozet(OYNANAN.get(r.kaynak)), sira: r.i }))
const VOID = { durum: 'VOID', oyuncuKarari: true, netP1x: null, sonuc: { void: 'market-data-unavailable' } }
const ara = ek.karne(S, { dersId: 'P11', durum: 'ACIK', turlar: [...turlar.slice(0, 4), VOID] })
const bitti = ek.karne(S, { dersId: 'P11', durum: 'BITTI', turlar: [...turlar, VOID] })
// Kare 2 · the preview on the real candles: the choice (1m · 1 ATR), the default (15m · 1 ATR), no live price.
const simdi = Math.max(M1[M1.length - 1]!.closeTime as number, M15[M15.length - 1]!.closeTime) + 1
const canli = { sembol: 'BTCUSDT', fiyat: V.girisOrnegi.giris.fiyat, zamanMs: simdi - 500 }
const onizleme1m = p11Onizleme(S, { iv: '1m', slAtr: 1 }, { '1m': M1, '15m': M15 }, canli, simdi)
const onizleme15m = p11Onizleme(S, {}, { '1m': M1, '15m': M15 }, canli, simdi)
const onizlemeCanliYok = p11Onizleme(S, {}, { '1m': M1, '15m': M15 }, null, simdi)
const onizlemeAtrYok = p11Onizleme(S, { iv: '15m' }, { '1m': M1, '15m': null }, canli, simdi)
const sentences = { en: DERS.metin.en.sonucCumleleri, tr: DERS.metin.tr.sonucCumleleri }
process.stdout.write(
  JSON.stringify(
    { kaynak: { vektor: V.ad, server: 'tests/sk/train/vektorler/p11.json · p11-dolum-fikstur.json', defter: df.ad }, durum: DERS.durum, constants: DERS.sabitler, sentences, onizleme1m, onizleme15m, onizlemeCanliYok, onizlemeAtrYok, acikTur: DOLUM.acik, ara, bitti },
    null,
    1,
  ),
)
