// W-12 fixture: the Server's OWN P12 functions on its real vectors (tests/sk/train/vektorler/p12.json hand round · p01.json
// 15m ATR candles) — the same flow as iOS tools/numbers/sk_p12a_fikstur_uret.test.ts, ported to tsx. Run from the Server
// checkout (its tsx, its sources; nothing is written there):
//   cd ../Server && npx tsx ../CryptoHighwayApp-w12/karne/web/w-12/fikstur.ts > ../CryptoHighwayApp-w12/karne/web/w-12/fikstur.json
// Preview (`p12Onizleme`): full · no live price · no candles. Visible state (`tpSlGorunurDurum`): the hand round open (live
// P/L) · after CLOSE NOW (`kararVer {islem:'kapat'}`, the Server's `kapatIstegiMs`) · no live price. The closed hand round
// (`sonuc` + the scorecard's `sonTur`, `tpSlEki.karne`): the after-watch resolved · still watched · VOID. No synthetic number.
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const K = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(K, p))
const { BellekTurMotoru } = req('src/features/sk-train/kalip.arayuz')
const { trainKalipKaydi } = req('src/features/sk-train/kalip.kayit')
const { aggTradeOrnegi, ornekMi, p12Onizleme, tpSlGorunurDurum, tpSlKalibi } = req('src/features/sk-train/kalip/tp-sl-tur')
const { TAZE_MS } = req('src/features/sk-onboarding/strike.fiyat')
const { dolumDto } = req('src/features/sk-train/train.schema')
const { Prisma } = require(path.join(K, 'node_modules/@prisma/client'))
// tur.service is NOT imported: it loads the Server's Redis publisher and Firebase (a connection; brief: Redis 6379 never).
// Its `dolumVerisi` is three pure lines — written here byte for byte (tests/w-train-p12.test.ts pins them to the Server source):
const dolumVerisi = (d: any) => ({
  zaman: new Date(d.zamanMs), fiyat: new Prisma.Decimal(d.fiyat.toFixed(6)), adet: new Prisma.Decimal(d.adet.toFixed(6)),
  yon: d.yon, ucretP1x: BigInt(d.ucretP1x), kaynak: d.kaynak,
})
// A motor fill → the Server's DTO (the production path: dolumVerisi Dec(36,6) → dolumDto).
const dto = (d: any, i: number) => dolumDto({ id: `w12-dolum-${i + 1}`, turId: 'w12-tur', ...dolumVerisi(d) })
const json = (p: string) => JSON.parse(fs.readFileSync(path.join(K, p), 'utf8'))
const DERS = json('src/content/sk/train/dersler/p12.json')
const V = json('tests/sk/train/vektorler/p12.json')
const P01V = json('tests/sk/train/vektorler/p01.json')
const S = DERS.sabitler
type Satir = [number, number, number, number, number, number, number]
const mum = (r: Satir) => ({ openTime: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5], closeTime: r[6] })
const kanitCoz = (x: any[]) => (x[0] === 'a' ? aggTradeOrnegi({ a: x[3], p: x[2], q: 0, T: x[1] }) : mum(x.slice(1) as Satir))
const sirala = (k: any[]) => k.sort((a, b) => a.openTime - b.openTime || (ornekMi(a) && ornekMi(b) ? a.sira - b.sira : 0))
const islem = (T: number, p: number, a: number) => aggTradeOrnegi({ a, p, q: 0, T })
const karari = (t: any) => ({ ders: 'P12', tpAtr: 2, slAtr: 1, atr: t.atr.deger, atrMumMs: t.atr.sonMumMs, atrMumSayisi: t.atr.mumSayisi, atrAraligi: '15m' })
const M15 = (P01V.atrMumlari.mumlar as Satir[]).map(mum)

function oyna(t: any, izleme: 'coz' | 'birak' | 'void') {
  const saat = { simdi: t.giris.zamanMs + 400 }
  const motor = new BellekTurMotoru({ saat: () => saat.simdi, tazeMs: TAZE_MS, kaliplar: [tpSlKalibi] })
  const sefer = motor.seferAc({ userId: 'u1', dersId: 'P12', icerikSurumu: 1, baslangicP1x: 0, hedefTur: 10, sabitler: S })
  const tur = motor.turAc({ seferId: sefer.id, kalip: 'tp-sl-tur', karar: karari(t), canli: { sembol: 'BTCUSDT', fiyat: t.giris.fiyat, zamanMs: t.giris.zamanMs }, idemKey: `i-${t.ad}`, oyuncuKarari: true })
  const acikVeri = structuredClone(motor.turlar.get(tur.id)!.durumVerisi)
  const girisDolumu = structuredClone(motor.turlar.get(tur.id)!.dolumlar)
  const d = t.cikis.dokunan
  const kanit = sirala(t.kanit ? (t.kanit as any[][]).map(kanitCoz) : [islem(d.T, d.p, d.a)])
  const once = kanit.filter((m: any) => m.closeTime < t.req)
  if (once.length) {
    saat.simdi = once[once.length - 1]!.closeTime + 1
    motor.mumlariIsle(tur.id, once)
  }
  saat.simdi = t.req
  const istekCanli = { sembol: 'BTCUSDT', fiyat: t.giris.fiyat, zamanMs: t.req - 300 }
  motor.kararVer(tur.id, { islem: 'kapat' }, istekCanli)
  const istekVeri = structuredClone(motor.turlar.get(tur.id)!.durumVerisi)
  saat.simdi = kanit[kanit.length - 1]!.closeTime + 5_000
  motor.mumlariIsle(tur.id, kanit)
  const b = motor.turlar.get(tur.id)!
  if (izleme === 'coz') {
    const z = t.izleme
    const iz = sirala(z.kanit && z.kanit.length ? (z.kanit as any[][]).map(kanitCoz) : [islem(z.dokunan.T, z.dokunan.p, z.dokunan.a)])
    saat.simdi = iz[iz.length - 1]!.closeTime + 5_000
    motor.izlemeIsle(tur.id, iz, null)
  } else if (izleme === 'void') motor.izlemeVoidEt(tur.id)
  const z = motor.izlemeler.get(tur.id)!
  return { tur: b, acikVeri, istekVeri, istekCanli, girisDolumu, izleme: { t1Ms: z.t1Ms, sonra: z.sonra, sonraMs: z.sonraMs, tp: z.tp, sl: z.sl } }
}

const ek = trainKalipKaydi().find((k: any) => k.id === 'tp-sl-tur')
const simdi = M15[M15.length - 1]!.closeTime + 2_000
const canli = { sembol: 'BTCUSDT', fiyat: M15[M15.length - 1]!.close, zamanMs: simdi - 100 }
const onizleme = { dolu: p12Onizleme(S, M15, canli, simdi), offline: p12Onizleme(S, M15, null, simdi), atrYok: p12Onizleme(S, null, canli, simdi) }
const elle = V.turlar.find((t: any) => t.req !== null && t.cikis.res === 'HAND' && t.izleme?.dokunan)
const kapanan = (izleme: 'coz' | 'birak' | 'void') => {
  const o = oyna(elle, izleme)
  const turlar = [{ durum: o.tur.durum, oyuncuKarari: true, netP1x: o.tur.netP1x, sonuc: o.tur.sonuc, sira: 1 }]
  const karne = ek.karne(S, { dersId: 'P12', durum: 'ACIK', baslangicP1x: 0, turlar, dersTurlari: turlar, izlemeler: [{ ...o.izleme, turSira: 1 }] })
  return { o, tur: { durum: o.tur.durum, netP1x: o.tur.netP1x, ucretP1x: o.tur.sonuc.ucretP1x, sonuc: o.tur.sonuc, dolumlar: o.tur.dolumlar.map(dto) }, karne }
}
const coz = kapanan('coz')
const birak = kapanan('birak')
const bos = kapanan('void')
const k = karari(elle)
const gorunur = {
  acik: tpSlGorunurDurum(S, coz.o.acikVeri, k, coz.o.istekCanli, true),
  kapatIstegi: tpSlGorunurDurum(S, coz.o.istekVeri, k, coz.o.istekCanli, true),
  offline: tpSlGorunurDurum(S, coz.o.acikVeri, k, null, true),
}
const sentences = { en: DERS.metin.en.sonucCumleleri, tr: DERS.metin.tr.sonucCumleleri }
process.stdout.write(
  JSON.stringify(
    {
      kaynak: { vektor: `tests/sk/train/vektorler/p12.json › ${elle.ad} · p01.json atrMumlari`, akis: 'iOS sk_p12a_fikstur_uret.test.ts' },
      durum: DERS.durum,
      constants: DERS.sabitler,
      sentences,
      onizleme,
      gorunur,
      girisDolumu: coz.o.girisDolumu[0] ? dto(coz.o.girisDolumu[0], 0) : null,
      kapanan: { sonraCozuldu: { tur: coz.tur, karne: coz.karne }, izleniyor: { tur: birak.tur, karne: birak.karne }, sonraVoid: { tur: bos.tur, karne: bos.karne } },
    },
    null,
    1,
  ),
)
