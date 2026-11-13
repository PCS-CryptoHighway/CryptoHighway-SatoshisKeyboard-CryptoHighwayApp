// X191 + X188 (web `patterns/tp-sl-tur/`, pinned to iOS origin/sk; X181 is pinned in w-train-p12 «one home»):
//   Y1 two gates, as iOS: P1X money's direction from the CENTS it prints (SKKarne.renk(ortalama:) → skParaYonRengi(dolar))
//      and a multiple's (R · ATR) from its own two digits (AFTER YOU LET GO: skParaYonRengi(a)); zero is soluk, never the
//      gain colour; no raw sign left in tp-sl-tur (the three places X174 measured: shared AFTER YOU LET GO · P11 cells ·
//      the P01/P05 scorecard averages; P01's R through the multiple gate).
//   Y2 X188 P11's preview failure is drawn as P01/P12 draw it: `FailureLine` (no account → AccountGate), 429 its own line.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { moneyClass, moneyRole, multipleClass, multipleRole } from '../src/screens/train/patterns/tp-sl-tur/yon'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_REF ?? 'origin/sk'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${IOS} ${REF}:${path} cannot be read - the pin cannot be measured`)
  }
}
const DIR = 'src/screens/train/patterns/tp-sl-tur/'
const read = (f: string) => readFileSync(join(ROOT, DIR, f), 'utf8')

describe('Y1 · X191 money and multiple: two gates, read from the printed digits', () => {
  it('iOS: averages through the dollar gate; AFTER YOU LET GO through the multiple gate; the gate reads cents', () => {
    expect(git('CryptoHighway/SK/Train/SKKarne.swift')).toContain('static func renk(ortalama p1x: Double) -> Color { skParaYonRengi(dolar(ortalama: p1x)) }')
    expect(git('CryptoHighway/SK/Train/Kalip/SKKalipTpSlTur.swift')).toMatch(/AFTER YOU LET GO"\),\n\s+deger: SKSayi\.carpan\(a, dil: dil, hane: 2\.\.\.2\) \+ " ATR", degerRengi: skParaYonRengi\(a\)\)/)
    expect(git('CryptoHighway/SK/Cekirdek/SKSanalDolar.swift')).toMatch(/guard let sent = mutlakSent\(usd\), sent != 0 else \{ return 0 \}/)
  })
  it('the dollar gate: an average under half a cent prints $0.00 → soluk; a cent or more → veri / zarar', () => {
    expect([0, 0.3, -0.4, 0.6, -1, 150, -250].map(moneyRole)).toEqual(['soluk', 'soluk', 'soluk', 'veri', 'zarar', 'veri', 'zarar'])
    expect([moneyClass(0.3), moneyClass(null), moneyClass(-120)]).toEqual(['text-amber-dim', 'text-amber-dim', 'text-ember'])
  })
  it('the multiple gate: +0.30R stays veri (the dollar rule would dim it); 0.004 prints 0.00 → soluk', () => {
    expect([0.3, -0.3, 0.004, 0, -0.004, 1.25].map(multipleRole)).toEqual(['veri', 'zarar', 'soluk', 'soluk', 'soluk', 'veri'])
    expect([multipleClass(0), multipleClass(null), multipleClass(2)]).toEqual(['text-amber-dim', 'text-amber-dim', 'text-data'])
  })
  it('the three places use the gates; no raw sign picks a direction colour in tp-sl-tur', () => {
    expect(read('shared.tsx')).toMatch(/t\('p05\.birakSonrasi'\)[^\n]*valueClass=\{multipleClass\(after\)\}/)
    const p01 = read('P01Parts.tsx')
    expect(p01).toContain('valueClass={multipleClass(open.R)}')
    expect(p01).toContain('const avgClass = (x: number | null) => moneyClass(x)')
    const p05 = read('P05Parts.tsx')
    expect(p05).toContain("valueClass={moneyClass(n(k, 'brutP1x'))}")
    expect(p05).toContain("valueClass={moneyClass(n(k, 'netP1x'))}")
    const p11 = read('P11Parts.tsx')
    expect(p11).toContain('role: moneyRole(net) })')
    expect(read('shared.tsx')).toContain('role: moneyRole(p1x) }')
    for (const f of ['shared.tsx', 'P01Parts.tsx', 'P05Parts.tsx', 'P11Parts.tsx', 'P12Parts.tsx', 'P01.tsx', 'P05.tsx', 'P11.tsx', 'P12.tsx']) {
      // P05's exit MARKER role (not a money direction) is iOS SKP05Sunum.cikisRolu verbatim — pinned below, excluded here.
      // P11's FEE cell is a cost, not a direction: iOS SKP11Karnesi `rol: $0 > 0 ? .zarar : .metin` verbatim — pinned below.
      const s = read(f).replace(/^export const exitRole = .*$/m, '').replace(/role: fee > 0 \? 'zarar' : 'metin'/, '')
      expect({ f, raw: /[<>] 0 \? '(veri|zarar|text-data|text-ember)'/.test(s) }).toEqual({ f, raw: false })
      expect({ f, pnlClassOnMultiple: /pnlClass\((open\.R|after)\)/.test(s) }).toEqual({ f, pnlClassOnMultiple: false })
    }
    expect(git('CryptoHighway/SK/Train/SKP05Parcalari.swift')).toContain('mode == "enter" && (netP1x ?? 0) < 0 ? .zarar : .veri')
    expect(read('P05Parts.tsx')).toContain("(mode === 'enter' && (netP1x ?? 0) < 0 ? 'zarar' : 'veri')")
    expect(git('CryptoHighway/SK/Train/SKP11Karnesi.swift')).toContain('rol: $0 > 0 ? .zarar : .metin)')
    expect(read('P11Parts.tsx')).toContain("role: fee > 0 ? 'zarar' : 'metin' }")
  })
})

describe('Y2 · X188 P11 preview failure = the P01/P12 drawing', () => {
  it('P11 draws it through FailureLine (no account → AccountGate) and 429 as its own line; the rows draw what they are given', () => {
    const p11 = read('P11.tsx')
    expect(p11).toMatch(/preview == null && previewFailure\?\.failure \? \(\n\s+<FailureLine failure=\{previewFailure\.failure\}>\{w\.failure\(previewFailure\.failure\)\}<\/FailureLine>/)
    expect(p11).toMatch(/previewFailure\?\.state === 'sinirli' \? \(\n\s+<StatusLine>\{t\('trainScreen:rateLimited'\)\}<\/StatusLine>/)
    expect(p11).toContain('failure={failureLine} />')
    const rows = read('P11Parts.tsx')
    expect(rows).toContain("failure: React.ReactNode }")
    expect(rows).not.toContain('<StatusLine>{failure}</StatusLine>')
    // P12 draws its preview failure the same way (the twin this follows).
    expect(read('P12.tsx')).toContain('<FailureLine failure={previewFailure.failure}>{w.failure(previewFailure.failure)}</FailureLine>')
  })
})
