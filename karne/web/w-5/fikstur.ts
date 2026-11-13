// W-5 fixture: the Server's OWN P06 functions on its real vector (tests/sk/train/vektorler/p06.json, S3 SOL · $10,000 ·
// 14 × 1m, the pilot's own campaign on Binance candles). Run from the Server checkout (its tsx, its sources; nothing is
// written there):  cd ../Server && npx tsx ../CryptoHighwayApp-w5/karne/web/w-5/fikstur.ts > ../CryptoHighwayApp-w5/karne/web/w-5/fikstur.json
// The replay is the Server's `sk-train-p06-gorunur.test.ts` `oyna` (memory engine, worker-shaped candle batches).
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const S = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(S, p))
const { BellekTurMotoru } = req('src/features/sk-train/kalip.arayuz')
const { trainKalipKaydi, zamanaYaymaGorunurDurum } = req('src/features/sk-train/kalip.kayit')
const { P06_SABITLERI, fiyatOrnegi, zamanaYaymaKalibi, zamanaYaymaTurAc } = req('src/features/sk-train/kalip/zamana-yayma')
const { TAZE_MS } = req('src/features/sk-onboarding/strike.fiyat')
const DOSYA = JSON.parse(fs.readFileSync(path.join(S, 'tests/sk/train/vektorler/p06.json'), 'utf-8'))
const v = DOSYA.vektorler.find((x: any) => x.ad.startsWith('S3'))
const mum = ([openTime, open, high, low, close]: number[]) => ({ openTime, open, high, low, close, volume: 0, closeTime: openTime + 59_999 })
const kayitlar = [...v.mumlar.map(mum), ...v.ornekler.map((o: any) => fiyatOrnegi(o.t, o.p, o.kaynak))].sort(
  (a: any, b: any) => a.openTime - b.openTime || (a.closeTime === a.openTime ? -1 : 0) - (b.closeTime === b.openTime ? -1 : 0),
)
function oyna(sinir = Infinity) {
  let simdi = v.baslangic.zamanMs + 1_000
  const motor = new BellekTurMotoru({ saat: () => simdi, tazeMs: TAZE_MS, kaliplar: [zamanaYaymaKalibi] })
  const sefer = motor.seferAc({ userId: 'u1', dersId: 'P06', icerikSurumu: 1, baslangicP1x: v.karar.tutar * 100, hedefTur: 1, sabitler: P06_SABITLERI })
  const tur = zamanaYaymaTurAc(motor, { seferId: sefer.id, govde: { kalip: 'zamana-yayma', karar: v.karar }, canli: { sembol: v.karar.sembol, fiyat: v.baslangic.fiyat, zamanMs: v.baslangic.zamanMs }, idemKey: 'g:S3' })
  const m = kayitlar.filter((x: any) => x.openTime <= sinir)
  let i = 0
  while (i < m.length && tur.durum === 'ACIK') {
    let j = Math.min(i + 997, m.length)
    while (j < m.length && m[j].openTime === m[j - 1].openTime) j += 1
    const dilim = m.slice(i, j)
    i = j
    simdi = Math.max(...dilim.map((x: any) => x.closeTime)) + 5_001
    motor.mumlariIsle(tur.id, dilim)
    tur.durumVerisi = JSON.parse(JSON.stringify(tur.durumVerisi))
  }
  return { tur, simdi }
}
// Kare 3: halfway (the 7th slice), the live price = that candle's close, the round open.
const yarim = v.baslangic.zamanMs + 7 * 60_000 + 30_000
const { tur: acik } = oyna(yarim)
const son = kayitlar.filter((x: any) => x.openTime <= yarim).at(-1)
const canli = { sembol: v.karar.sembol, fiyat: son.close, zamanMs: son.closeTime }
const gorunur = zamanaYaymaGorunurDurum(acik.durumVerisi, canli, true, null)
const gorunurCanliYok = zamanaYaymaGorunurDurum(acik.durumVerisi, null, true, null)
// Kare 4: the whole campaign, the Server's campaign scorecard (`zamanaYaymaEki.karne`).
const { tur: bitti } = oyna()
const karne = trainKalipKaydi().find((k: any) => k.id === 'zamana-yayma').karne(P06_SABITLERI, { dersId: 'P06', durum: 'BITTI', baslangicP1x: 0, turlar: [{ durum: 'KAPANDI', sonuc: bitti.sonuc, netP1x: bitti.netP1x }], dersTurlari: [] })
const ders = JSON.parse(fs.readFileSync(path.join(S, 'src/content/sk/train/dersler/p06.json'), 'utf-8'))
const sentences = { en: ders.metin.en.sonucCumleleri, tr: ders.metin.tr.sonucCumleleri }
process.stdout.write(JSON.stringify({ kaynak: { vektor: v.ad, server: 'tests/sk/train/vektorler/p06.json' }, constants: ders.sabitler, sentences, gorunur, gorunurCanliYok, karne, netP1x: bitti.netP1x, turDurum: bitti.durum }, null, 1))
