// X174 · web Train colour roles = iOS (the web mirror of RN X173).
//   Measured (karne/web/w-x174/olcum.md): the one shared gate `pnlClass` (parts.tsx) painted a zero amount with the GAIN
//   colour (text-amber, iOS rdlKazanc) — iOS skParaYonRengi says soluk. Its callers outside the W-12 files: the scorecard
//   round result (gross · funding · net) and the campaign balance, P03 (counterfactual, table NET, GROSS → NET), P08 (live
//   PnL, next funding). P02's preview SL / TP rows were painted by the money's direction (a TP with a negative net turned
//   red); iOS paints a level row with the level's role (SKTrainRolSunum.seviyeRolu: SL zarar · TP amber).
//   Y1 the iOS sources at the ref (skParaYonRengi · seviyeRolu · the P02 preview rows), sha12 pinned.
//   Y2 the gate: plus data · minus ember · a value that prints 0.00 dim (whole P1X and an R multiple alike).
//   Y3 the level table = iOS seviyeRolu through the web's role → class table (amber = text-gold, as the ledger).
//   Y4 the wiring: P02 SL / TP rows (preview and open trade) take LEVEL_CLASS, none takes the money direction.
//   Y5 doctrine: no Train file outside tp-sl-tur/ (W-12's, measured and reported) paints a money zero with the gain colour.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LEVEL_CLASS, pnlClass } from '../src/screens/train/parts'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_X174_REF ?? 'origin/sk'
const show = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${IOS} ${REF}:${path} cannot be read - the pin cannot be measured`)
  }
}
const sha12 = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const block = (src: string, from: string, lines: number) => {
  const all = src.split('\n')
  const i = all.findIndex((l) => l.includes(from))
  return i < 0 ? '' : all.slice(i, i + lines).join('\n')
}
// The web's role → class table (Ledger.tsx · BinaryParts ROLE_TEXT): iOS rdlVeri · rdlZarar · rdlSoluk · rdlAmber.
const ROLE_CLASS = { veri: 'text-data', zarar: 'text-ember', soluk: 'text-amber-dim', amber: 'text-gold', kazanc: 'text-amber' } as const

describe('Y1 the iOS sources at the ref', () => {
  const PARCA = show('CryptoHighway/SK/Bilesen/SKPiyasaParcalari.swift')
  const ROL = show('CryptoHighway/SK/Train/SKTrainRolSunum.swift')
  const SINYAL = show('CryptoHighway/SK/Train/Kalip/SKKalipSinyal.swift')
  // X364 01021f73 · X381 9d9b4ef5: the switch moved into the one direction gate skYonRengi (kar rdlVeri · zarar rdlZarar ·
  // notr rdlSoluk) fed by the same SKSanalDolar.yon (cents rounded; zero = 0). Same table as before: pnlClass stays as is.
  it('skParaYonRengi: 1 veri · -1 zarar · otherwise soluk', () => {
    const b = block(PARCA, 'func skParaYonRengi(_ usd: Double) -> Color {', 3)
    expect(b).toContain('skYonRengi(SKSanalDolar.yon(usd))')
    expect(sha12(b)).toBe('da8523093194')
    const g = block(PARCA, 'func skYonRengi(_ yon: Int', 3)
    expect(g).toContain('kar: Color = .rdlVeri, zarar: Color = .rdlZarar, notr: Color = .rdlSoluk')
    expect(g).toContain('yon > 0 ? kar : (yon < 0 ? zarar : notr)')
    expect(sha12(g)).toBe('cdf08eb056ca')
  })
  it('seviyeRolu: giris veri · tp amber · sl zarar', () => {
    const b = block(ROL, 'static func seviyeRolu(_ s: Seviye) -> SKDefterRol {', 7)
    expect(b).toContain('case .giris: return .veri\n        case .tp: return .amber\n        case .sl: return .zarar')
    expect(sha12(b)).toBe('7a0710fe9c4f')
  })
  it('the P02 rows (open trade + preview) take the level colour, not the money direction', () => {
    expect(SINYAL.match(/degerRengi: SKTrainRolSunum\.renk\(\.(sl|tp)\)\)/g)).toHaveLength(4)
    expect(SINYAL).toContain('Self.pnl(s.stopNetP1x, dil),\n                             degerRengi: SKTrainRolSunum.renk(.sl))')
    expect(SINYAL).toContain('Self.pnl(s.hedefNetP1x, dil),\n                             degerRengi: SKTrainRolSunum.renk(.tp))')
  })
})

describe('Y2 the gate pnlClass = skParaYonRengi', () => {
  const T: [number, string][] = [
    [1, ROLE_CLASS.veri],
    [125_000, ROLE_CLASS.veri],
    [-1, ROLE_CLASS.zarar],
    [-9_999, ROLE_CLASS.zarar],
    [0, ROLE_CLASS.soluk],
    [-0, ROLE_CLASS.soluk],
    [0.004, ROLE_CLASS.soluk],
    [-0.004, ROLE_CLASS.soluk],
    // an R multiple through the same gate (P01 open round): +0.30 prints, so it has a direction
    [0.3, ROLE_CLASS.veri],
    [-0.3, ROLE_CLASS.zarar],
    [0.005, ROLE_CLASS.veri],
  ]
  for (const [x, want] of T) it(`${x} → ${want}`, () => expect(pnlClass(x)).toBe(want))
  it('zero is never the gain colour', () => expect([0, -0, 0.001].map(pnlClass)).not.toContain(ROLE_CLASS.kazanc))
})

describe('Y3 the level table = iOS seviyeRolu', () => {
  it('giris veri · tp amber · sl zarar', () => expect(LEVEL_CLASS).toEqual({ giris: ROLE_CLASS.veri, tp: ROLE_CLASS.amber, sl: ROLE_CLASS.zarar }))
  it('the ledger draws the same level roles with the same classes (levelRole · Ledger.tsx)', () => {
    const ledger = read('src/screens/train/ledger/Ledger.tsx')
    expect(ledger).toContain(`amber: '${LEVEL_CLASS.tp}'`)
    expect(ledger).toContain(`zarar: '${LEVEL_CLASS.sl}'`)
    expect(read('src/screens/train/ledger/sunum.ts')).toContain("exit === 'TP' ? 'amber' : exit === 'SL' ? 'zarar' : null")
  })
})

describe('Y4 the wiring: P02 SL / TP rows', () => {
  const src = read('src/screens/train/patterns/SignalCampaign.tsx')
  it('four SL / TP rows, each with its level class', () => {
    const rows = src.split('\n').filter((l) => /label=\{t\('trainScreen:(sl|tp)'\)\}/.test(l))
    expect(rows).toHaveLength(4)
    for (const r of rows) expect(r).toMatch(/trainScreen:sl'\)\}.*valueClass=\{LEVEL_CLASS\.sl\}|trainScreen:tp'\)\}.*valueClass=\{LEVEL_CLASS\.tp\}/)
  })
  it('the money direction no longer colours a level row', () => {
    expect(src).not.toMatch(/valueClass=\{pnlClass\(chosen\.(stopNetP1x|targetNetP1x)\)\}/)
  })
})

describe('Y5 doctrine', () => {
  const DIR = join(ROOT, 'src/screens/train')
  const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]))
  const own = files(DIR).filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('/patterns/tp-sl-tur/') && !f.endsWith('/scorecard/byPattern.tsx'))
  it('no sign test outside tp-sl-tur paints zero with the gain colour', () => {
    for (const f of own) expect(readFileSync(f, 'utf8'), f).not.toMatch(/< ?0 \? 'text-ember' : 'text-amber'\)/)
  })
  it('the gate reads the printed digits, not the raw sign alone', () => {
    expect(read('src/screens/train/parts.tsx')).toContain("export const pnlClass = (p1x: number) => (!/[1-9]/.test(fmtNumber(Math.abs(p1x), 'en', { min: 2, max: 2 })) ? 'text-amber-dim'")
  })
})
