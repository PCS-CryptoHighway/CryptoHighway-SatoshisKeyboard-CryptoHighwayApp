// W-16 fixture: the Server's OWN P16 functions on TODAY's real Binance 15m candles (the public
// `data-api.binance.vision/api/v3/klines`, the same rows the Server's `p16.okuma` reads). The raw rows are saved next to the
// result, so the run can be read again. Nothing typed by hand but the player's choices (which path, or none): the market =
// `piyasaYollari` · `piyasaPayi`; each card = the engine's own steps on a real impulse (`itkiOlc` + `itkiMi` → the opening as
// `itkiAc` writes it → `itkiKalibi.ac` · `kararVer` · `ilerlet` on the real candles after it); the round place = `yerleriCoz` +
// `itkiSayildiMi` (the engine's rule); the visible state = `itkiGorunurDurum`; the scorecard = `itkiKarnesi` + the Server's
// sentences (`p16TurBitmedi` while open, `p16Cumleleri` when ended); every part is parsed by the Server's own Zod schema.
// Two lines of `p16.okuma.ts` are transcribed, not imported (that module loads the Redis client; Redis is never touched here):
// `p16Piyasa`'s ATR (Wilder over the last ATR_LOOK) + average volume (last VOL_N) and `olusanOlcu` (the forming candle).
// P16 is `denetimli` on the Server (not in GET /dersler), so the frame is drawn from this fixture, not a live campaign.
// Run from a Server checkout at origin/sk (read-only there):
//   cd ../Server-inis-tmp && npx tsx ../CryptoHighwayApp-w16/karne/web/w-16/fikstur.ts > ../CryptoHighwayApp-w16/karne/web/w-16/fikstur.json
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const S = process.cwd()
/* eslint-disable @typescript-eslint/no-explicit-any */
const req = (p: string): any => require(path.join(S, p))
const I = req('src/features/sk-train/kalip/itki')
const { wilderAtr } = req('src/features/sk-train/atr')
const { yerleriCoz } = req('src/features/sk-train/tur.atama')
const { p16TurBitmedi, p16Cumleleri } = req('src/features/sk-train/sonuc.cumlesi')
const Z = req('src/features/sk-train/train.schema')
const ders = JSON.parse(fs.readFileSync(path.join(S, 'src/content/sk/train/dersler/p16.json'), 'utf-8'))
const SAB = ders.sabitler
const c = I.itkiSabitleri(SAB)
const BINANCE = 'https://data-api.binance.vision/api/v3/klines'
const now = Date.now()
const raw: Record<string, unknown[]> = {}

type Mum = { openTime: number; open: number; high: number; low: number; close: number; volume: number; closeTime: number }
const mumOf = (r: any[]): Mum => ({ openTime: r[0], open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5], closeTime: r[6] })

async function main() {
  const per: Record<string, { closed: Mum[]; forming: Mum | null }> = {}
  for (const sym of c.semboller as string[]) {
    const rows = (await fetch(`${BINANCE}?symbol=${sym}&interval=${c.aralik}&limit=${c.piyasaPenceresi + 1}`).then((x) => x.json())) as any[]
    raw[sym] = rows
    const all = rows.map(mumOf)
    per[sym] = { closed: all.filter((m) => m.closeTime < now).slice(-c.piyasaPenceresi), forming: all.find((m) => m.closeTime >= now) ?? null }
  }
  const sha = execFileSync('git', ['-C', S, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()

  // ── the market per symbol (p16Piyasa: piyasaYollari + the transcribed ATR / average volume)
  const market: Record<string, any> = {}
  for (const sym of c.semboller as string[]) {
    const m = per[sym]!.closed
    const n = m.length
    const py = I.piyasaYollari(c, m)
    const atr = wilderAtr(m.slice(n - c.atrLook), c.atrN)
    const ortHacim = m.slice(n - c.volN).reduce((s: number, x: Mum) => s + x.volume, 0) / c.volN
    const { itkiler, ...yollar } = py
    market[sym] = { yollar, itkiler: [...itkiler].reverse(), atr, ortHacim, mumlar: m }
  }
  // olusanOlcu (p16.okuma.ts, transcribed)
  const olusanOlcu = (m: Mum | null, atr: number | null, ortHacim: number | null) => {
    if (!m || !atr || !ortHacim) return null
    const aralik = m.high - m.low
    return { aralikBirim: aralik > 0 ? aralik / atr : 0, hacimKati: m.volume / ortHacim, govdeYuzdesi: aralik > 0 ? (Math.abs(m.close - m.open) / aralik) * 100 : 0 }
  }

  // ── the cards: real impulses, newest first, across the three symbols (only those whose path the market already wrote)
  type Imp = { sym: string; k: any }
  const imps: Imp[] = []
  for (const sym of c.semboller as string[]) {
    const m = market[sym].mumlar as Mum[]
    for (const e of market[sym].itkiler) {
      const i = m.findIndex((x) => x.openTime === e.itkiMumMs)
      const o = I.itkiOlc(c, m, i)
      if (!I.itkiMi(c, o)) throw new Error('not an impulse')
      imps.push({ sym, k: { sembol: sym, yon: o.yon, itkiMumMs: e.itkiMumMs, ust: m[i]!.high, alt: m[i]!.low, kapanis: m[i]!.close, ol: { aralikBirim: o.aralikBirim, hacimKati: o.hacimKati, govdeYuzdesi: o.govde * 100 } } })
    }
  }
  imps.sort((a, b) => b.k.itkiMumMs - a.k.itkiMumMs)
  const after = (sym: string, k: any, n: number | null) => {
    const m = (market[sym].mumlar as Mum[]).filter((x) => x.openTime > k.itkiMumMs)
    return n == null ? m : m.slice(0, n)
  }
  // The engine's steps: open at the impulse's close + 4 s (the live sample), the player's pick 21 s later, then the candles.
  const play = (x: Imp, pick: string | null, candles: number | null) => {
    const canli = { sembol: x.sym, fiyat: x.k.kapanis, zamanMs: x.k.itkiMumMs + c.ivMs + 4_000 }
    I.ItkiAcilisSemasi.parse(x.k)
    const a = I.itkiKalibi.ac(SAB, x.k, canli)
    let tur: any = { karar: x.k, durum: a.durum, durumVerisi: a.durumVerisi, sonuc: null }
    if (pick) {
      const r = I.itkiKalibi.kararVer(SAB, tur, { yol: pick }, canli, canli.zamanMs + 21_000)
      tur = { ...tur, durum: r.durum, durumVerisi: r.durumVerisi }
    }
    if (candles !== 0) {
      const r = I.itkiKalibi.ilerlet(SAB, tur, after(x.sym, x.k, candles))
      tur = { ...tur, durum: r.durum, durumVerisi: r.durumVerisi, sonuc: r.sonuc ?? null }
    }
    if (tur.sonuc) Z.ItkiSonucSemasi.parse(tur.sonuc)
    return tur
  }
  // The round place (the engine's rule): a counted card takes the next place, in order.
  const place = (turlar: any[]) => {
    const y = yerleriCoz(turlar, (t: any) => t.durumVerisi.turYeri ?? null, (t: any) => I.itkiSayildiMi(t.durumVerisi), c.tur)
    turlar.forEach((t, i) => (t.durumVerisi = { ...t.durumVerisi, turYeri: y[i] }))
    return turlar
  }
  const dto = (t: any, i: number) => ({
    id: `p16-${t.karar.sembol}-${t.karar.itkiMumMs}`,
    sira: i + 1,
    kalip: 'itki',
    durum: t.durum,
    sembol: t.karar.sembol,
    aralik: c.aralik,
    acilisMumMs: t.karar.itkiMumMs,
    kapanisMumMs: null,
    karar: t.karar,
    sonuc: t.sonuc,
    netP1x: t.durum === 'KAPANDI' ? 0 : null,
    ucretP1x: 0,
    oyuncuKarari: false,
    kararAni: t.durumVerisi.secimMs && t.durumVerisi.secim !== 'YOK' ? new Date(t.durumVerisi.secimMs).toISOString() : null,
    kapatan: null,
    sinyalId: null,
    olusturuldu: new Date(t.durumVerisi.acildiMs).toISOString(),
    kapandi: I.itkiKalibi && ['KAPANDI', 'KACIRILDI_GECERLI', 'VOID'].includes(t.durum) ? new Date(t.karar.itkiMumMs + (t.durumVerisi.sonraki + 1) * c.ivMs).toISOString() : null,
    dolumlar: [],
    gorunurDurum: Z.ItkiGorunurDurumSemasi.parse(I.itkiGorunurDurum(SAB, t, false)),
  })
  const karne = (turlar: any[], acik: boolean) => {
    const k = I.itkiKarnesi(turlar.map((t) => ({ durum: t.durum, sonuc: t.sonuc })))
    const sayilan = turlar.map((t) => t.sonuc).filter((r: any) => r && r.sayilir === true)
    const sira = ['DOGRUDAN', 'GERI_TEST', 'DINLENME', 'BASARISIZ']
    const cumle = acik
      ? p16TurBitmedi(c.tur)
      : sayilan.length
        ? p16Cumleleri({ sayilan: sayilan.length, puanlanan: k.puanlanan, isabet: k.isabet, tembel: k.tembel, kararsiz: k.kararsiz, secilen: sira.map((y) => sayilan.filter((r: any) => r.secim === y).length).join('/'), piyasa: sira.map((y) => sayilan.filter((r: any) => r.yol === y).length).join('/') })
        : null
    return Z.ItkiKarnesiSemasi.parse({ ...k, cumle, puan: null })
  }

  // ── the watch (bekleme): per symbol the unit · live price (the forming candle's last trade) · avg volume · this candle · ≤ 3
  const watch = (calledMs: Set<string>) =>
    Z.P16IzlemeSemasi.parse(
      (c.semboller as string[]).map((sym) => {
        const p = market[sym]
        return {
          sembol: sym, aralikBirim: p.atr, fiyat: per[sym]!.forming?.close ?? p.mumlar.at(-1).close, ortHacim: p.ortHacim, buMum: olusanOlcu(per[sym]!.forming, p.atr, p.ortHacim),
          sonItkiler: p.itkiler.slice(0, 3).map((e: any) => ({ sembol: sym, mumMs: e.itkiMumMs, yon: e.yon, yol: e.yol, j: e.j, cagri: calledMs.has(`${sym}|${e.itkiMumMs}`) })),
        }
      }),
    )
  // ── the preview (onizleme)
  const sum = { DOGRUDAN: 0, GERI_TEST: 0, DINLENME: 0, BASARISIZ: 0, KARARSIZ: 0, bekleyen: 0 } as Record<string, number>
  for (const sym of c.semboller as string[]) for (const k of Object.keys(sum)) sum[k]! += market[sym].yollar[k]
  const son = (c.semboller as string[]).flatMap((sym) => market[sym].itkiler.slice(0, 1).map((e: any) => ({ ...e, sembol: sym }))).sort((a: any, z: any) => z.itkiMumMs - a.itkiMumMs)[0]
  const pp = I.piyasaPayi(sum)
  const first = c.semboller[0]
  const onizleme = Z.ItkiOnizlemeDtoSemasi.parse({
    kalip: 'itki',
    sonItki: son ? { sembol: son.sembol, mumMs: son.itkiMumMs, yon: son.yon, yol: son.yol, j: son.j, cagri: false } : null,
    buMum: olusanOlcu(per[first]!.forming, market[first].atr, market[first].ortHacim),
    piyasaYollari: sum,
    piyasaPayi: pp.pay,
    piyasaToplam: pp.toplam,
  })

  // ── scenes. Decided impulses (path written by the market) for the ended cards; the newest impulse is the open call.
  const decided = imps.filter((x) => market[x.sym].itkiler.find((e: any) => e.itkiMumMs === x.k.itkiMumMs)?.yol != null)
  const callX = imps[0]!
  const pool = decided.filter((x) => x !== callX)
  // The player's picks (the only hand-typed input): a rotation over the four paths, one card left without a pick.
  const picks = ['DOGRUDAN', 'BASARISIZ', 'GERI_TEST', null, 'DINLENME', 'DOGRUDAN', 'BASARISIZ', 'GERI_TEST']
  // The card being scored: its path is written after candle 3 (so 3 candles read, the record not yet decided).
  const jOf = (x: Imp) => market[x.sym].itkiler.find((e: any) => e.itkiMumMs === x.k.itkiMumMs)
  const scoringX = pool.find((x) => (jOf(x).j ?? c.m) > 3)!
  const rest = pool.filter((x) => x !== scoringX)
  const endedOpen = place(rest.slice(0, 3).reverse().map((x, i) => play(x, picks[i] ?? null, null)))
  const scoring = play(scoringX, 'GERI_TEST', 3)
  const callT = play(callX, null, 0)
  const openRounds = place([...endedOpen, scoring, callT])
  const openNoCall = openRounds.filter((t) => t !== callT)
  const calledOf = (ts: any[]) => new Set(ts.map((t) => `${t.karar.sembol}|${t.karar.itkiMumMs}`))
  const endedAll = place(pool.slice(0, 7).reverse().map((x, i) => play(x, picks[i] ?? null, null)))
  const sefer = (id: string, durum: string, turlar: any[]) => ({
    id, dersId: 'P16', durum, baslangicP1x: 0, bakiyeP1x: 0, hedefTur: null, bitenTur: turlar.filter((t) => t.sonuc).length,
    acildi: new Date(Math.min(...turlar.map((t) => t.durumVerisi.acildiMs)) - 60_000).toISOString(), bitti: durum === 'ACIK' ? null : new Date(now).toISOString(),
    turlar: turlar.map(dto), karne: durum === 'ACIK' ? null : karne(turlar, false), araKarne: durum === 'ACIK' ? karne(turlar, true) : null, siradakiTur: null,
    p05Olcer: null, p03Izleme: null, p15Izleme: null, p16Izleme: durum === 'ACIK' ? watch(calledOf(turlar)) : null, p18Izleme: null,
  })
  const out = {
    _not: 'W-16 · the Server\'s own P16 functions (origin/sk) on today\'s real Binance 15m candles; see fikstur.ts',
    kaynak: { cekildi: new Date(now).toISOString(), cekildiMs: now, server: sha, uc: BINANCE },
    sabitler: SAB,
    cagriSonKararMs: callT.durumVerisi.sonKararMs,
    seferler: {
      cagri: sefer('w16-cagri', 'ACIK', openRounds),
      bekleme: sefer('w16-bekleme', 'ACIK', openNoCall),
      biten: sefer('w16-biten', 'BITTI', endedAll),
    },
    onizleme,
  }
  fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'binance-ham.json'), JSON.stringify({ cekildiMs: now, rows: raw }))
  process.stdout.write(JSON.stringify(out, null, 1) + '\n')
}
void main()
