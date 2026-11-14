// Web W-P (Blok 574, TRAIN-ESLIK K6): the pattern DTO layer is generated from the Server's Zod, never written by hand.
//   S1 src/api/train-sozlesme.ts equals the generator's output at the Server commit source.json names
//   S2 one file per Server pattern (src/api/train/<kalip>.ts), its lessons = the Server's lesson files of that pattern
//   S3 every Server-shaped iOS contract fixture (tools/numbers/*_t9 · p12a) reads through its lesson's contract
//   S4 the shape check refuses a broken answer and keeps what a newer Server may add
//   S5 T-hesap (R8): no money arithmetic in the pattern, ledger, scorecard and widget files (RN nobet.sh «hesap yok»)
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PATTERNS, SCHEMA_NAMES, SERVER_REF, TRAIN_ERRORS, readShape, type PatternContract, type PatternPart, type SchemaName } from '../src/api/train-sozlesme'
import { CONTRACT as akis } from '../src/api/train/akis'
import { CONTRACT as bolge } from '../src/api/train/bolge'
import { CONTRACT as cagri } from '../src/api/train/cagri'
import { CONTRACT as ikili } from '../src/api/train/ikili'
import { CONTRACT as itki } from '../src/api/train/itki'
import { CONTRACT as kabulRet } from '../src/api/train/kabul-ret'
import { CONTRACT as likidite } from '../src/api/train/likidite'
import { CONTRACT as rejim } from '../src/api/train/rejim'
import { CONTRACT as sikisma } from '../src/api/train/sikisma'
import { CONTRACT as sinyalSeferi } from '../src/api/train/sinyal-seferi'
import { CONTRACT as tasfiye } from '../src/api/train/tasfiye'
import { CONTRACT as tpSlTur } from '../src/api/train/tp-sl-tur'
import { CONTRACT as zamanaYayma } from '../src/api/train/zamana-yayma'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? '39a00438' // iOS sk with the X223 mirror (P18 fixture carries pencere; Blok 574 was eeedea9d)
const SOURCE = JSON.parse(readFileSync(join(ROOT, 'src/content/info/source.json'), 'utf8')) as { server: { commit: string } }
const git = (dir: string, ref: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
const notMeasured = (what: string) => void process.stderr.write(`w-train-sozlesme: NOT MEASURED - ${what}\n`)
const CONTRACTS: readonly PatternContract[] = [tpSlTur, sinyalSeferi, cagri, bolge, zamanaYayma, likidite, tasfiye, rejim, ikili, sikisma, itki, kabulRet, akis]
const lessonOf = (id: string) => CONTRACTS.flatMap((c) => (c.lessons[id] ? [c.lessons[id]] : []))[0]

describe('S1 generated from the Server', () => {
  it('equals the generator at the source.json commit (not measured without a checkout)', () => {
    if (!existsSync(join(SERVER, '.git'))) return notMeasured(`no Server checkout at ${SERVER}`)
    const r = spawnSync('node', [join(ROOT, 'scripts/train-sozlesme-uret.mjs'), '--check'], { encoding: 'utf8', env: { ...process.env, SK_SERVER_DIR: SERVER } })
    expect(r.status, r.stderr).toBe(0)
  })
  it('names its commit; the error codes and the endpoint schemas are there', () => {
    expect(SOURCE.server.commit.startsWith(SERVER_REF)).toBe(true)
    expect(Object.keys(TRAIN_ERRORS)).toEqual(expect.arrayContaining(['MARKET_OFFLINE', 'BOX_CHANGED', 'PENCERE_ESKI', 'KART_ACIK', 'INVALID_DECISION']))
    expect(TRAIN_ERRORS.INVALID_DECISION).toBe(400)
    expect(SCHEMA_NAMES).toEqual(expect.arrayContaining(['DersKartiDto', 'TurDto', 'SeferDto', 'CumleSatiri', 'TrainHataKodu']))
    // the card's sunucuAcar is a field the client reads, never derived from the pattern's name (Blok 532)
    expect(readFileSync(join(ROOT, 'src/api/train-sozlesme.ts'), 'utf8')).toMatch(/export type DersKartiDto = \{[^\n]*\bsunucuAcar: boolean;/)
  })
})

describe('S2 one contract file per Server pattern', () => {
  it('13 files, one per pattern, in the Server order', () => {
    const files = readdirSync(join(ROOT, 'src/api/train')).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3)).sort()
    expect(files).toEqual([...PATTERNS].sort())
    expect(CONTRACTS.map((c) => c.pattern)).toEqual([...PATTERNS])
  })
  it("each file's lessons are the Server's lesson files of that pattern (P13 has none)", () => {
    const ids = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18'].map((n) => `P${n}`)
    const byPattern: Record<string, string[]> = {}
    let read = 0
    for (const id of ids) {
      const t = git(SERVER, SOURCE.server.commit, `src/content/sk/train/dersler/${id.toLowerCase()}.json`)
      if (t === null) continue
      read++
      const k = (JSON.parse(t) as { kalip: string }).kalip
      ;(byPattern[k] ??= []).push(id)
    }
    if (!read) return notMeasured(`no Server lessons at ${SERVER}`)
    expect(read).toBe(17)
    for (const c of CONTRACTS) expect(Object.keys(c.lessons), c.pattern).toEqual(byPattern[c.pattern])
  })
  it('a pattern file holds names only: no parser, no fetch, no path', () => {
    for (const f of readdirSync(join(ROOT, 'src/api/train'))) {
      const src = readFileSync(join(ROOT, 'src/api/train', f), 'utf8')
      expect(src, f).not.toMatch(/typeof |JSON\.parse|apiGet|apiPost|\/sk\/train/)
    }
  })
})

// The iOS twin's Server-shaped fixtures (each one says which Server commit's Zod it passed). part → the fixture key.
const FIXTURES: ReadonlyArray<{ file: string; lesson: string; keys: Partial<Record<PatternPart | 'watch', string>> }> = [
  { file: 'sk_p09_t9_fikstur.json', lesson: 'P09', keys: { preview: 'onizleme', visible: 'gorunurDurum' } },
  { file: 'sk_p10_t9_fikstur.json', lesson: 'P10', keys: { preview: 'onizleme', visible: 'gorunurDurum' } },
  { file: 'sk_p11_t9_fikstur.json', lesson: 'P11', keys: { preview: 'onizleme', visible: 'gorunurDurum' } },
  { file: 'sk_p12_t9_fikstur.json', lesson: 'P12', keys: { preview: 'onizleme', visible: 'gorunurDurum' } },
  { file: 'sk_p12a_fikstur.json', lesson: 'P12', keys: { preview: 'onizleme', visible: 'gorunurDurum' } },
  { file: 'sk_p15_t9_fikstur.json', lesson: 'P15', keys: { preview: 'onizleme', visible: 'gorunurDurum', result: 'sonuc', scorecard: 'karne', watch: 'izleme' } },
  { file: 'sk_p16_t9_fikstur.json', lesson: 'P16', keys: { preview: 'onizleme', visible: 'gorunurDurum', result: 'sonuc', scorecard: 'karne', watch: 'izleme' } },
  { file: 'sk_p17_t9_fikstur.json', lesson: 'P17', keys: { preview: 'onizleme', visible: 'gorunurDurum', roundScorecard: 'turKarnesi', scorecard: 'dersKarnesi' } },
  { file: 'sk_p18_t9_fikstur.json', lesson: 'P18', keys: { preview: 'onizleme', visible: 'gorunurDurum', scorecard: 'karne', watch: 'izleme' } },
]
// SeferDto's watch field → its schema (the generated SeferDto names them; a list of rows reads row by row).
const WATCH: Record<string, SchemaName> = { p15Izleme: 'P15Izleme', p16Izleme: 'P16Izleme', p18Izleme: 'P18Izleme' }

describe('S3 the iOS contract fixtures read through the contract', () => {
  it(`every case of every fixture fits (iOS ${IOS_REF})`, () => {
    let cases = 0
    for (const f of FIXTURES) {
      const t = git(IOS, IOS_REF, `tools/numbers/${f.file}`)
      if (t === null) return notMeasured(`no ${f.file} at ${IOS} @ ${IOS_REF}`)
      const j = JSON.parse(t) as Record<string, Array<{ ad: string; yanit: unknown }>>
      const lesson = lessonOf(f.lesson)!
      for (const [part, key] of Object.entries(f.keys)) {
        const schema = part === 'watch' ? WATCH[lesson.watch!]! : lesson[part as PatternPart]!
        expect(schema, `${f.lesson} ${part}`).toBeTruthy()
        for (const c of j[key]!) {
          cases++
          expect(c.yanit, `${f.file} ${key} ${c.ad}`).not.toBeNull()
          expect(readShape(schema, c.yanit), `${f.file} ${key} ${c.ad} → ${schema}`).not.toBeNull()
        }
      }
    }
    expect(cases).toBeGreaterThanOrEqual(80)
  })
})

describe('S4 the shape check', () => {
  const p09 = (): Record<string, unknown> | null => {
    const t = git(IOS, IOS_REF, 'tools/numbers/sk_p09_t9_fikstur.json')
    return t === null ? null : ((JSON.parse(t) as { gorunurDurum: Array<{ yanit: Record<string, unknown> }> }).gorunurDurum[1]!.yanit)
  }
  it('a missing field, a wrong type or a broken list is a broken answer', () => {
    const v = p09()
    if (!v) return notMeasured('no P09 fixture')
    expect(readShape('RejimGorunurDurum', v)).toBe(v)
    for (const k of Object.keys(v)) {
      const { [k]: _, ...rest } = v
      expect(readShape('RejimGorunurDurum', rest), `without ${k}`).toBeNull()
      expect(readShape('RejimGorunurDurum', { ...v, [k]: Symbol('x') }), `${k} as a symbol`).toBeNull()
    }
    expect(readShape('RejimGorunurDurum', null)).toBeNull()
    expect(readShape('RejimGorunurDurum', [v])).toBeNull()
  })
  it('an unknown key and an unknown enum value are kept (a newer Server), an unknown tag is not', () => {
    const card = { id: 'P99', baslik: 't', vaat: 'v', kalip: 'yarinin-kalibi', tur: 'KARAR', yol: null, sure: null, yayma: null, turSuresi: null, bitis: null, okuma: null, bolge: null, tahmin: null, mumSecimi: null, adim: null, itki: null, kaynakIzleri: [], oyuncuDurumu: 'acik', kosul: null, sunucuAcar: false, yeniSeferAcilis: null }
    expect(readShape('DersKartiDto', card)).toBe(card)
    expect(readShape('DersKartiDto', { ...card, yarinkiAlan: 1 })).not.toBeNull()
    expect(readShape('DersKartiDto', { ...card, sunucuAcar: 'true' })).toBeNull()
    expect(readShape('DersKartiDto', { ...card, kalip: '' })).toBeNull()
    const kesik = { W: 0, sym: 'BTCUSDT', kesik: true }
    expect(readShape('AkisKesik', kesik)).toBe(kesik)
    expect(readShape('AkisKesik', { ...kesik, kesik: false })).toBeNull()
    expect(readShape('SikismaKarari', { secim: 'GIT' })).not.toBeNull()
    expect(readShape('AkisKarari', { islem: 'YARIN' })).toBeNull()
  })
})

describe('S5 T-hesap: the client computes no money', () => {
  const walk = (d: string): string[] => (existsSync(d) ? readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : /\.tsx?$/.test(f) ? [join(d, f)] : [])) : [])
  // the unit conversion's one home is parts.tsx usdOf/pnlOf (RN «birim çevirisi yalnız para/sanalDolar»)
  const FILES = ['src/api/train', 'src/screens/train/patterns', 'src/screens/train/ledger', 'src/screens/train/scorecard', 'src/screens/train/widgets'].flatMap((d) => walk(join(ROOT, d)))
  // the one ×100 allowed: a funding RATE into its percent unit (iOS SKFundingSatiri `oran * 100`), never money
  const UNIT = 'const ratePercent = (rate: number) => rate * 100'
  // and its mirror: the server's percent into a 0…1 place on the P05 trail (iOS statikIz `pct / 100`), never money (Blok 580)
  const SHARE = 'const share = (percent: number) => percent / 100'
  it('no ×100 · ÷100 · P1x arithmetic', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(15)
    const hits = FILES.flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .flatMap((l, i) => (/\* ?100\b|\/ ?100\b|P1x ?[-+*/] ?[a-zA-Z0-9]/.test(l) && !/^\s*(\*|\/\/)/.test(l) && l.trim() !== UNIT && l.trim() !== SHARE ? [`${f.slice(ROOT.length + 1)}:${i + 1}`] : [])),
    )
    expect(hits).toEqual([])
  })
})
