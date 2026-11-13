// Blok 579: the vitrin's fixture, written from the Server by git show (no number typed by hand).
//   lesson   src/content/sk/train/dersler/p01.json (constants as the lesson card carries them)
//   vector   tests/sk/train/vektorler/p01.json case 1 (entry · ATR · plan · break-even) and the campaign's ten rounds
//   karne    the vector's `sefer.pilot.stats` in the Server's P1X unit (the pilot's dollars × 100: the Server's p01Karne
//            carries the same fields in P1X; this script converts, the product never does)
// Usage: node karne/web/w-579/fikstur.mjs [server-dir] [ref]
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const [server = '../Server', ref = 'cf94ee4a'] = process.argv.slice(2)
const show = (p) => JSON.parse(execFileSync('git', ['-C', server, 'show', `${ref}:${p}`], { encoding: 'utf8', maxBuffer: 1 << 26 }))
const lesson = show('src/content/sk/train/dersler/p01.json')
const v = show('tests/sk/train/vektorler/p01.json')
const c1 = v.vakalar[0]
const p = c1.beklenen.plan
const cent = (d) => Math.round(d * 100)
const steps = Array.from({ length: Math.round((lesson.sabitler.TP_SL_MAX.deger - lesson.sabitler.TP_SL_MIN.deger) / lesson.sabitler.TP_SL_ADIM.deger) + 1 }, (_, i) => lesson.sabitler.TP_SL_MIN.deger + i * lesson.sabitler.TP_SL_ADIM.deger)
const preview = {
  ders: 'P01', sembol: 'BTCUSDT', tpAtr: c1.a, slAtr: c1.b,
  kaydirici: { min: lesson.sabitler.TP_SL_MIN.deger, max: lesson.sabitler.TP_SL_MAX.deger, adim: lesson.sabitler.TP_SL_ADIM.deger, varsayilan: lesson.sabitler.TP_SL_VARSAYILAN.deger },
  canli: { fiyat: c1.giris.fiyat, zaman: new Date(c1.giris.zamanMs).toISOString() },
  atr: { deger: c1.atr.wilder, aralik: '15m', mumSayisi: c1.atr.mumSayisi, sonMumMs: c1.atr.sonMumMs },
  plan: { giris: p.entry, tp: p.tp, sl: p.sl, adet: p.qty, hedefNetP1x: cent(p.nTp), stopNetP1x: cent(p.nSl), rrBrut: p.rrG, rrNet: p.rrN, ucretTpP1x: cent(p.fTp), ucretSlP1x: cent(p.fSl), basaBas: c1.beklenen.basaBas },
  // the Server's p01Onizleme: entry ± k × ATR for every step of the grid
  secenekler: { tp: steps.map((k) => ({ kat: k, fiyat: c1.giris.fiyat + k * c1.atr.wilder })), sl: steps.map((k) => ({ kat: k, fiyat: c1.giris.fiyat - k * c1.atr.wilder })) },
}
const rounds = v.sefer.turVakalari.map((x, i) => ({ seq: i + 1, netP1x: cent(x.beklenen.kapanis.net), sonuc: { ders: 'P01', entry: x.beklenen.plan.entry, tp: x.beklenen.plan.tp, sl: x.beklenen.plan.sl, cikis: x.beklenen.cikis?.fiyat ?? null, res: x.beklenen.cikis?.neden ?? null } }))
const s = v.sefer.pilot.stats
const karne = { n: s.n, w: s.w, l: s.l, tp: s.tp, sl: s.sl, netP1x: cent(s.net), brutP1x: cent(s.gross), ucretP1x: cent(s.fee), aw: s.aw * 100, al: s.al * 100, atrAvg: s.atrAvg, rr: s.rr, rrN: s.rrN, beAvg: s.beAvg }
// The running round's live numbers at the vector's exit price (the Server's p01Kapanis at that price, read from the vector).
const k1 = c1.beklenen.kapanis
const live = { fiyat: c1.beklenen.cikis.fiyat, acik: { brutP1x: cent(k1.gross), ucretP1x: cent(k1.fee), netP1x: cent(k1.net), R: null } }
const out = { source: { server: ref, lesson: 'src/content/sk/train/dersler/p01.json', vector: 'tests/sk/train/vektorler/p01.json' }, constants: lesson.sabitler, preview, open: { case: c1.ad, entryMs: c1.giris.zamanMs, ...preview.plan, atr: c1.atr.wilder, live }, rounds, karne }
writeFileSync(new URL('./fikstur.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log(`fikstur.json: Server ${ref} · ${steps.length} steps · ${rounds.length} rounds`)
