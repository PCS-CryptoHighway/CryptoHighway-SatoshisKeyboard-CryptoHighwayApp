// W-4: the vitrin's fixture, written from the Server and iOS by git show (no number typed by hand).
//   lesson   Server src/content/sk/train/dersler/p04.json (constants as the lesson card carries them)
//   table    Server tests/sk/train/vektorler/p04.json `tur.beklenen.izler` (the pilot's own run on real BTCUSDT candles,
//            Sep 2026): the last read's zones → the K4 round rows (ad = side + n, the Server's two fields; THIS SCRIPT joins)
//   zones    iOS sk_train_p04_545_fikstur.json (Server BolgeGorunurDurum shape) w2 waiting with the server's distance · e1
//            scoring · h1 held · v1 void
//   events   iOS sk_train_bolge_536i_fikstur.json example 1's event rows (VOID · touched), drawn as the toast
// Usage: node karne/web/w-4/fikstur.mjs [server-dir] [ref] [ios-dir] [ios-ref]
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const [server = '../Server', ref = 'cf94ee4a', ios = '../IOS', iosRef = '17ca8332'] = process.argv.slice(2)
const show = (dir, r, p) => execFileSync('git', ['-C', dir, 'show', `${r}:${p}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const lesson = JSON.parse(show(server, ref, 'src/content/sk/train/dersler/p04.json'))
const v = JSON.parse(show(server, ref, 'tests/sk/train/vektorler/p04.json'))
const f536 = JSON.parse(show(ios, iosRef, 'tools/numbers/sk_train_bolge_536i_fikstur.json'))
const f545 = JSON.parse(show(ios, iosRef, 'tools/numbers/sk_train_p04_545_fikstur.json'))
const last = v.tur.beklenen.izler.at(-1).once
const table = last.map((z) => ({ ad: `${z.side}${z.n}`, side: z.side, st: z.st, turns: z.turns, wAtr: z.wAtr, dAtr: z.dAtr }))
const zones = f545.bolgeler.filter((z) => ['w2', 'e1', 'h1', 'v1'].includes(z.id))
const events = f536.ornekler[0].gorunur.bolgeler.filter((z) => z.olay).map((z) => z.olay)
const out = {
  source: { server: ref, ios: iosRef, lesson: 'src/content/sk/train/dersler/p04.json', table: 'tests/sk/train/vektorler/p04.json tur.beklenen.izler[-1]', zones: '545 w2 · e1 · h1 · v1', events: '536i ornekler[0] olay rows' },
  constants: lesson.sabitler,
  sentences: f536.sablonlar,
  zones,
  events,
  table,
}
writeFileSync(new URL('./fikstur.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log(`fikstur.json: Server ${ref} · iOS ${iosRef} · ${zones.length} zones · ${table.length} table rows`)
