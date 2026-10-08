// W-tr-pano mutation run (KARAR 59 n, 2026-10-08; run by hand, not a guard): each mutant changes one anchor and runs
// tests/w-tr-pano.test.ts. M* must go RED, K* (controls) must stay GREEN. Files are always restored; the tree must be
// clean at the end (the scorecard file itself excepted).
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'

const ROOT = resolve(import.meta.dirname, '..')
const AR = 'src/i18n/tr/arcade.json'
const BO = 'src/i18n/tr/leaderboards.json' // the web namespace was `boards` until Blok 112
const TE = 'src/i18n/tr/terminal.json'
const M4 = 'src/i18n/tr/m4.json'
const IN = 'src/i18n/tr/info.json'
const DR = 'karne/web/tr-taslak/arcadeScreen.json'
const EN_M4 = 'src/i18n/en/m4.json'
const SRC = 'src/screens/terminal/CraftPanel.tsx'
const T = 'tests/w-tr-pano.test.ts'

const M = [
  ['M1 ARCADE TABLOSU → TAHTASI', 'RED', AR, 'ARCADE TABLOSU · BUGÜN', 'ARCADE TAHTASI · BUGÜN'],
  ['M2 boards Tablo yükleniyor → Tahta', 'RED', BO, '"Tablo yükleniyor…"', '"Tahta yükleniyor…"'],
  ['M3 terminal connect Tabloda → Tahtada', 'RED', TE, 'Tabloda görünmek', 'Tahtada görünmek'],
  ['M4 terminal ranked.noBoard tablo → pano (opposite role)', 'RED', TE, '"sunucudan tablo yok"', '"sunucudan pano yok"'],
  ['M5 deletion: followedOpened loses tablo', 'RED', TE, 'İstersen tablodan kopyala.', 'İstersen kopyala.'],
  ['M6 pending draft goes back to Tahta', 'RED', DR, 'Tablo oyun sunucusundan gelir.', 'Tahta oyun sunucusundan gelir.'],
  ['M6b menu BOARDS back to PANOLAR (opposite role)', 'RED', 'src/i18n/tr/appbar.json', '"TABLOLAR"', '"PANOLAR"'],
  ['M6c Turkish eyebrow back to LEADERBOARDS (P5)', 'RED', BO, '"LİDERLİK TABLOLARI"', '"LEADERBOARDS"'],
  ['M7 unanchored TR value: TAHTASI (İ/ı)', 'RED', AR, '"ARCADE TABLOSU · BUGÜN"', '"ARCADE TABLOSU · BUGÜN · TAHTASI"'],
  ['M8 source literal sentence with Tahta', 'RED', SRC, '// `noBoard`: the server gave no board', "const _x = 'Tahta yok'; // `noBoard`: the server gave no board"],
  ['M9 dead exception: Merge Fall loses tahta', 'RED', M4, 'tahtanı yeniden kuruyor', 'sahanı yeniden kuruyor'],
  ['M10 exception English no longer board', 'RED', EN_M4, 'rebuilding your board…', 'rebuilding your grid…'],
  ['M11 detector: no Turkish lower case', 'RED', T, "const lower = (s: string) => s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase()", 'const lower = (s: string) => s'],
  ['M12 detector: vacuum floor above reality', 'RED', T, 'expect(values.size).toBeGreaterThan(3000)', 'expect(values.size).toBeGreaterThan(30000)'],
  ['K1 CONTROL: BTC Fall info keeps tahta', 'GREEN', IN, 'sunucu tahtayı değil hamleleri denetler', 'sunucu tahtayı değil yalnız hamleleri denetler'],
  ['K2 CONTROL: comment with tahta', 'GREEN', SRC, '// `noBoard`: the server gave no board', "// 'tahta yok' `noBoard`: the server gave no board"],
  ['K3 CONTROL: glued identifier tahtaCanli', 'GREEN', SRC, '// `noBoard`: the server gave no board', "const tahtaCanliOrnek = 'x y'; // `noBoard`: the server gave no board"],
]

const run = () => spawnSync('npx', ['vitest', 'run', T], { cwd: ROOT, encoding: 'utf8' })
let held = 0
for (const [name, want, file, from, to] of M) {
  const p = resolve(ROOT, file)
  const orig = readFileSync(p, 'utf8')
  const n = orig.split(from).length - 1
  if (n !== 1) {
    console.log(`${name}: NO ANCHOR (${n} matches)`)
    continue
  }
  let r
  try {
    writeFileSync(p, orig.replace(from, to))
    r = run()
  } finally {
    writeFileSync(p, orig)
  }
  const got = r.status === 0 ? 'GREEN' : 'RED'
  const ok = got === want
  held += ok
  console.log(`${name}: want=${want} got=${got} ${ok ? 'HELD' : 'ESCAPED'}`)
}
const base = run().status === 0 ? 'GREEN' : 'RED'
const dirty = execFileSync('git', ['status', '--short'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n')
  .filter((l) => l.trim() && !l.endsWith('tr-pano-mutasyon-karnesi.txt'))
console.log(`M0' restored, base: ${base}`)
console.log(`\nHELD ${held}/${M.length} · git status: ${dirty.length ? dirty.join(' | ') : 'clean'}`)
process.exit(held === M.length && base === 'GREEN' && !dirty.length ? 0 : 1)
