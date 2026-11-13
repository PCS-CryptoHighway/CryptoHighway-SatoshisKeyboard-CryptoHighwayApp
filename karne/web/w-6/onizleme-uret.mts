// W-6 vitrin data, produced by the SERVER's own code from REAL books (no number typed by hand):
//   the P07 preview = Server `likiditeOnizlemesi` (src/features/sk-train/kalip.kayit.ts) run on the Server vector
//   tests/sk/train/vektorler/p07.json `anliklar[i].secim` — raw Binance depth-100 bodies fetched 2026-10-01 from
//   data-api.binance.vision (the vector's own record), in the pilot's shuffled column order `pilotSutunlari`. The vector
//   has no 24 h volume → the server answers `hacim: null` (drawn «—»). The lesson constants: Server dersler/p07.json.
// Read-only on the Server checkout (imports its source; writes only karne/web/w-6/onizleme.json).
// Usage: npx tsx karne/web/w-6/onizleme-uret.mts <server-dir>
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const server = resolve(process.argv[2] ?? '../Server')
const ref = execFileSync('git', ['-C', server, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim()
const show = (p: string) => execFileSync('git', ['-C', server, 'show', `HEAD:${p}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const lesson = JSON.parse(show('src/content/sk/train/dersler/p07.json'))
const vector = JSON.parse(show('tests/sk/train/vektorler/p07.json'))
const { likiditeOnizlemesi } = await import(pathToFileURL(resolve(server, 'src/features/sk-train/kalip.kayit.ts')).href)
const out: Record<string, unknown> = { source: { server: ref, lesson: 'src/content/sk/train/dersler/p07.json', vector: 'tests/sk/train/vektorler/p07.json anliklar[].secim (Binance depth-100, raw bodies)', function: 'kalip.kayit.ts likiditeOnizlemesi' }, constants: lesson.sabitler, snapshots: [] }
for (const a of vector.anliklar) {
  const books = new Map<string, { bids: [number, number][]; asks: [number, number][]; alindiMs: number }>()
  for (const s of a.secim) {
    const g = typeof s.govde === 'string' ? JSON.parse(s.govde) : s.govde
    const num = (r: [string, string][]) => r.map(([p, q]) => [Number(p), Number(q)] as [number, number])
    books.set(s.sembol, { bids: num(g.bids), asks: num(g.asks), alindiMs: Number(s.alindiMs) })
  }
  const order: string[] = a.pilotSutunlari
  const now = Math.max(...[...books.values()].map((b) => b.alindiMs))
  const preview = await likiditeOnizlemesi({
    sabitler: lesson.sabitler,
    sorgu: {},
    simdiMs: now,
    acikTur: async () => ({ durum: 'BEKLIYOR', durumVerisi: { asama: 'tahmin', sira: order } }),
    derinlik: async (sym: string) => (books.has(sym) ? { durum: 'VAR', defter: books.get(sym)! } : { durum: 'OFFLINE' }),
    hacim24: async () => ({ durum: 'OFFLINE' }),
  })
  ;(out.snapshots as unknown[]).push({ id: a.id, fetched: a.cekildi, order, preview })
}
writeFileSync(new URL('./onizleme.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log(`ok · Server ${ref} · ${(out.snapshots as unknown[]).length} snapshots`)
