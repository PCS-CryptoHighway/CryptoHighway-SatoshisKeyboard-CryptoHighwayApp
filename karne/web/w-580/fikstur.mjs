// Blok 580: the vitrin's fixture, written from the Server by git show (no number typed by hand).
//   lesson   src/content/sk/train/dersler/p05.json (constants as the lesson card carries them)
//   vector   tests/sk/train/vektorler/p05.json: case «p05-time» (flag · decision · record) for the flag window, the running
//            round and the closed round's replay; the campaign's pilot stats for the scorecard (the pilot's dollars × 100 =
//            the Server's P1X; this script converts, the product never does)
//   meters   the iOS 546 guard's first meter case (git show IOS origin/sk), in the Server's p05Olcer row shape
// Usage: node karne/web/w-580/fikstur.mjs [server-dir] [ref] [ios-dir] [ios-ref]
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const [server = '../Server', ref = 'cf94ee4a', ios = '../IOS', iosRef = 'f6cc6510'] = process.argv.slice(2)
const show = (dir, r, p) => execFileSync('git', ['-C', dir, 'show', `${r}:${p}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const lesson = JSON.parse(show(server, ref, 'src/content/sk/train/dersler/p05.json'))
const v = JSON.parse(show(server, ref, 'tests/sk/train/vektorler/p05.json'))
const guard = show(ios, iosRef, 'tools/numbers/sk_p05_sunum_546_guard.py')
const block = /\nGIRDI = \{[\s\S]*?\nBEKLENEN = \{[\s\S]*?\n\}\n/.exec(guard)[0]
const iv = /\nIV = ([\d_.]+)\n/.exec(guard)[1]
const g = JSON.parse(execFileSync('python3', ['-I', '-c', `import json\nIV = ${iv}\n${block}\nprint(json.dumps(GIRDI["olcer"][0]))`], { encoding: 'utf8' }))
const meters = g.satirlar.map(([s, hareketAtr, oran, esikteMi, ust]) => ({ sembol: `${s}USDT`, hareketAtr, oran, yon: 'LONG', esikteMi, ust }))
const c = v.vakalar.find((x) => x.ad === 'p05-time')
const k = c.beklenen.kayit
const cent = (d) => Math.round(d * 100)
const s = v.karne.pilot.stats
const karne = { n: s.n, past: s.past, delay: s.delay, stop: s.stop, brutP1x: cent(s.net + s.fee), ucretP1x: cent(s.fee), netP1x: cent(s.net), basaBas: null, early: s.early, late: s.late }
const out = { source: { server: ref, ios: iosRef, lesson: 'src/content/sk/train/dersler/p05.json', vector: 'tests/sk/train/vektorler/p05.json p05-time', meters: 'sk_p05_sunum_546_guard GIRDI.olcer[0]' }, constants: lesson.sabitler, meters, flag: c.isaret, decision: c.karar, record: k, karne }
writeFileSync(new URL('./fikstur.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log(`fikstur.json: Server ${ref} · iOS ${iosRef} · ${meters.length} meters · ${c.ad}`)
