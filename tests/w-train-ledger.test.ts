// Web W-C (Blok 574): the ledger's pure presenter is iOS SKDefterSunum's twin, pinned to the iOS fixture.
//   L1 every case of tools/numbers/sk_defter_sunum_534_fikstur.json (Server-shaped round → the expected piece table,
//      EN + TR) comes out piece for piece: text, role, badge, numeric
//   L2 the money and state tables: which patterns show money (iOS SKTrainKalip.paraliMi), the state role table
//   L3 Ledger.tsx draws the presenter only (no text, number or colour of its own) and LessonPlayer has no ledger left
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { PATTERNS } from '../src/api/train-sozlesme'
import { fillLine, fundingLines, ledgerRound, moneyPattern, stateRole, type LedgerLine } from '../src/screens/train/ledger/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'eeedea9d' // iOS sk (Blok 574 brief)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const ios = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${IOS_REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}

type Piece = { m: string; r: string; b?: 'rozet'; n?: true }
type Expected = { sol: Piece[]; sag: Piece[] } | { etiket: string; deger: string; rol: string }
type Case = {
  ad: string
  dil: 'en' | 'tr'
  turSuresiMs?: number
  kararSuresiMs?: number
  secimYazili?: boolean
  tur: { sira: number; sembol: string; aralik: string; durum: string; kalip: string; netP1x: number | null; ucretP1x?: number; karar: Record<string, unknown>; sonuc: Record<string, unknown> | null }
  beklenen: Expected[]
}
// The presenter's lines in the fixture's own notation (m text · r role · b badge · n numeric).
const asFixture = (lines: LedgerLine[]): Expected[] =>
  lines.map((l) =>
    'label' in l
      ? { etiket: l.label, deger: l.value, rol: l.role }
      : { sol: l.left.map(p), sag: l.right.map(p) },
  )
const p = (x: { text: string; role: string; badge?: true; numeric?: true }): Piece => ({ m: x.text, r: x.role, ...(x.badge ? { b: 'rozet' as const } : {}), ...(x.numeric ? { n: true as const } : {}) })

afterAll(() => setLang('en'))

describe('L1 the iOS ledger fixture, piece for piece', () => {
  it(`every case EN + TR (iOS ${IOS_REF})`, () => {
    const raw = ios('tools/numbers/sk_defter_sunum_534_fikstur.json')
    if (raw === null) return void process.stderr.write(`w-train-ledger: NOT MEASURED - no ledger fixture at ${IOS} @ ${IOS_REF}\n`)
    const cases = (JSON.parse(raw) as { turlar: Case[] }).turlar
    expect(cases.length).toBeGreaterThanOrEqual(40)
    expect(new Set(cases.map((c) => c.dil))).toEqual(new Set(['en', 'tr']))
    for (const c of cases) {
      setLang(c.dil)
      const g = c.tur
      const lines = ledgerRound(
        { seq: g.sira, symbol: g.sembol, interval: g.aralik, state: g.durum, pattern: g.kalip, netP1x: g.netP1x, feeP1x: g.ucretP1x ?? null, decision: g.karar, result: g.sonuc, choiceWritten: c.secimYazili ?? false },
        { roundMs: c.turSuresiMs ?? null, flagMs: c.kararSuresiMs ?? null },
      )
      expect(asFixture(lines), c.ad).toEqual(c.beklenen)
    }
  })
})

describe('L2 the tables', () => {
  it('money is shown by the patterns that buy (iOS paraliMi), every Server pattern decided', () => {
    expect(PATTERNS.filter(moneyPattern)).toEqual(['tp-sl-tur', 'sinyal-seferi', 'cagri', 'bolge', 'zamana-yayma', 'likidite', 'tasfiye', 'sikisma'])
    expect(moneyPattern('yarinin-kalibi')).toBe(false)
    const src = ios('CryptoHighway/SK/Train/SKTrainModelleri.swift')
    if (src === null) return void process.stderr.write('w-train-ledger: NOT MEASURED - no SKTrainModelleri.swift\n')
    const body = /var paraliMi: Bool \{([\s\S]*?)\n {4}\}/.exec(src)?.[1] ?? ''
    const iosMoney = [...body.matchAll(/case ([^:]+): return true/g)].flatMap((m) => m[1]!.split(',').map((x) => x.trim().replace(/^\./, '')))
    const ID: Record<string, string> = { tpSlTur: 'tp-sl-tur', sinyalSeferi: 'sinyal-seferi', zamanaYayma: 'zamana-yayma', kabulRet: 'kabul-ret' }
    expect(iosMoney.map((x) => ID[x] ?? x).sort()).toEqual(PATTERNS.filter(moneyPattern).sort())
  })
  it('state roles: open live, waiting amber (dim once the server wrote the choice), the rest dim', () => {
    expect(['ACIK', 'BEKLIYOR', 'KAPANDI', 'VOID', 'KACIRILDI_GECERLI', 'SURESI_DOLDU', 'yarinin-durumu'].map((s) => stateRole(s))).toEqual(['vurgu', 'amber', 'soluk', 'soluk', 'soluk', 'soluk', 'soluk'])
    expect(stateRole('BEKLIYOR', true)).toBe('soluk')
  })
})

describe('L2b the evidence lines (iOS SKDolumSatiri · SKFundingSatiri)', () => {
  it('a fill and a funding row, EN and TR', () => {
    setLang('en')
    expect(fillLine({ at: 'x', price: '81108.11', amount: '0.0123', side: 'BUY', feeP1x: 10, source: 'binance' })).toEqual({
      left: [{ text: 'BUY', role: 'veri' }, { text: '$81,108.11 × 0.0123', role: 'govde', numeric: true }],
      right: [{ text: 'FEE · $0.10', role: 'etiket', numeric: true }],
    })
    const funding = { funding: { satirlar: [{ anMs: Date.UTC(2026, 10, 13, 8, 0), oran: -0.0001, tutarP1x: 25 }, { oran: 0.0002 }, 'bozuk'] } }
    expect(fundingLines(funding)).toEqual([
      { left: [{ text: 'FUNDING', role: 'etiket' }, { text: '08:00 UTC', role: 'etiket', numeric: true }, { text: '-0.01%', role: 'etiket', numeric: true }], right: [{ text: '+$0.25', role: 'veri', numeric: true }] },
      { left: [{ text: 'FUNDING', role: 'etiket' }, { text: '+0.02%', role: 'etiket', numeric: true }], right: [] },
    ])
    setLang('tr')
    expect(fillLine({ at: 'x', price: '81108.11', amount: '0.0123', side: 'SELL', feeP1x: 10, source: 'binance' }).left).toEqual([{ text: 'SAT', role: 'zarar' }, { text: '$81.108,11 × 0,0123', role: 'govde', numeric: true }])
    expect(fundingLines(funding)[0]!.left.map((x) => x.text)).toEqual(['FONLAMA', '08:00 UTC', '-%0,01'])
    expect(fundingLines(null)).toEqual([])
  })
})

describe('L3 one home', () => {
  it('Ledger.tsx draws the presenter: no catalog key, no number format, no literal colour', () => {
    const src = read('src/screens/train/ledger/Ledger.tsx')
    expect(src).toMatch(/ledgerRound\(/)
    expect(src).not.toMatch(/fmt[A-Z]\w*\(|#[0-9a-fA-F]{3,8}\b|rgba?\(|\.result\?\.|\.sonuc\b/)
    // its only words are the card's label and the empty line
    expect(src.match(/\bt\('[^']+'/g)).toEqual(["t('etiket.defter'", "t('trainScreen:ledgerEmpty'"])
  })
  it('LessonPlayer imports the ledger; its own copy is gone', () => {
    const player = read('src/screens/train/LessonPlayer.tsx')
    expect(player).toMatch(/import \{ Ledger \} from '\.\/ledger\/Ledger'/)
    expect(player).not.toMatch(/function Ledger\(|function FillLine\(|function FundingLine\(/)
  })
})
