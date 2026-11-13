// W-3: the vitrin's fixture, written from the Server and iOS by git show (no number typed by hand).
//   lesson   Server src/content/sk/train/dersler/p03.json (constants as the lesson card carries them)
//   vector   Server tests/sk/train/vektorler/p03.json: the pilot's own run on real Binance candles (Sep 2026) — v01 for the
//            call window and the scored call, every scenario's event + `karsiOlgu` for PATHS NOT TAKEN (the pilot's dollars
//            × 100 = the Server's P1X and the fill size; THIS SCRIPT converts, the product never does)
//   watch    iOS sk_p03_parcalari_549_fikstur.json `izleme.kirilimPuan` (the Server's real p03Izleme output) + its calls
//   karne    the same fixture's `karneler.bes` (the Server's real cagriKarnesi output)
// Usage: node karne/web/w-3/fikstur.mjs [server-dir] [ref] [ios-dir] [ios-ref]
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const [server = '../Server', ref = 'cf94ee4a', ios = '../IOS', iosRef = '730bf32d'] = process.argv.slice(2)
const show = (dir, r, p) => execFileSync('git', ['-C', dir, 'show', `${r}:${p}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const lesson = JSON.parse(show(server, ref, 'src/content/sk/train/dersler/p03.json'))
const v = JSON.parse(show(server, ref, 'tests/sk/train/vektorler/p03.json'))
const f = JSON.parse(show(ios, iosRef, 'tools/numbers/sk_p03_parcalari_549_fikstur.json'))
const cent = (d) => Math.round(d * 100)
const CHOICE = { enter: 'GIR', wait: 'BEKLE', pass: 'GEC' }
const size = Number(lesson.sabitler.SIZE.deger)
const v01 = v.senaryolar.find((s) => s.id === 'v01-gir-yukari-tuttu')
const o = v01.pilot.olay
const call = { symbol: o.sym, decision: { yon: o.dir, ust: o.hi, alt: o.lo, seviye: o.level, ortHacim: o.avgV } }
const fill = { price: String(o.entry), amount: (size / o.entry).toFixed(8), feeP1x: cent(v01.pilot.fill.feeIn) }
const scored = { secim: CHOICE[o.choice], puanlanan: o.after, puanMumu: Number(lesson.sabitler.M.deger), dogrulandi: o.conf }
const ended = v.senaryolar
  .filter((s) => s.pilot?.olay?.done && typeof s.pilot.olay.held === 'boolean')
  .map((s, i) => ({ id: s.id, seq: i + 1, symbol: s.pilot.olay.sym, tuttu: s.pilot.olay.held, secim: CHOICE[s.pilot.olay.choice] ?? 'YOK', karsiNetP1x: s.pilot.karsiOlgu ? cent(s.pilot.karsiOlgu.net) : null }))
const out = {
  source: { server: ref, ios: iosRef, lesson: 'src/content/sk/train/dersler/p03.json', vector: 'tests/sk/train/vektorler/p03.json', watch: 'sk_p03_parcalari_549_fikstur.json izleme.kirilimPuan', karne: 'sk_p03_parcalari_549_fikstur.json karneler.bes' },
  constants: lesson.sabitler,
  watch: f.izleme.kirilimPuan,
  watchCalls: f.turlar.kirilimPuan,
  call,
  fill,
  scored,
  ended,
  karne: f.karneler.bes,
}
writeFileSync(new URL('./fikstur.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log(`fikstur.json: Server ${ref} · iOS ${iosRef} · ${out.watch.length} watch rows · ${ended.length} ended calls`)
