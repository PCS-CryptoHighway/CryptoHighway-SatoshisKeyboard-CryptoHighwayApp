// X198-web (iOS X198 be8f5cad, landed in sk ad621233): a Train scorecard money cell takes its colour from the PRINTED value
// (cent-rounded, `SKSanalDolar.yon` / `yonRolu` / `SKKarne.renk`), never from a raw sign: «$0.00» is soluk, not the loss
// colour. The web's places of the same role:
//   P11 + P12 fee (`fee > 0 ? 'zarar' : 'metin'` → money(-fee)) · P01 «AVERAGE AT SL» (`al` always ember → the dollar gate) ·
//   P05 exit dot (`netP1x < 0` raw → the printed net's direction; zero → soluk) · P05 GREEN/RED badge (`net >= 0` raw → the
//   printed direction) · P12 closed-ticket badge tone (iOS `SKTrainPara.renk(netP1x)`).
// Not on the web: the P08 and P15 scorecards (byPattern null — their iOS breakdown / fee have no web twin yet); the P08 live
// fee cell stays the loss colour as iOS (`renk: .rdlZarar`). The P01 round trail reads `> 0` as iOS `turIzi` (Int nets).
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { headBadge } from '../src/screens/train/ledger/sunum'
import { p11Words } from '../src/screens/train/patterns/tp-sl-tur/shared'
import { kare4 } from '../src/screens/train/patterns/tp-sl-tur/P11Parts'
import { closedTicket, mirror } from '../src/screens/train/patterns/tp-sl-tur/P12Parts'
import { exitRole } from '../src/screens/train/patterns/tp-sl-tur/P05Parts'
import { moneyClass, moneyDir } from '../src/screens/train/patterns/tp-sl-tur/yon'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_X198_REF ?? 'ad621233'
const show = (path: string) => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${IOS} ${REF}:${path} cannot be read - the pin cannot be measured`)
  }
}
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const en = p11Words('en')
const T = 'src/screens/train/patterns/tp-sl-tur/'

describe('X198 · money colour from the PRINTED value', () => {
  it('iOS: the seven places go through the gate (the X198 guard anchors)', () => {
    expect(show('CryptoHighway/SK/Train/SKDefterSunum.swift')).toContain('return (SKSanalDolar.yon(SKTrainPara.dolar(net)) >= 0 ? rozet(soz.t("sk.train.p05.yesil", "GREEN"), .veri)')
    expect(show('CryptoHighway/SK/Train/SKKalipKarnesi.swift')).toContain('deger: KB.pnl(k.n("al")), degerRengi: KB.renk(k.n("al")))')
    const p05 = show('CryptoHighway/SK/Train/SKP05Parcalari.swift')
    expect(p05).toContain('guard mode == "enter", let netYon else { return .veri }')
    expect(p05).toContain('return netYon < 0 ? .zarar : (netYon == 0 ? .soluk : .veri)')
    expect(p05).toContain('cikisRolu: SKP05Sunum.cikisRolu(mode: mode, netYon: tur.netP1x.map { SKSanalDolar.yon(SKTrainPara.dolar($0)) }))')
    expect(show('CryptoHighway/SK/Train/SKP11Karnesi.swift')).toContain('ucret: oynandi ? para(sayi(k["ucretP1x"]).map { -$0 }, dil) : bos,')
    expect(show('CryptoHighway/SK/Train/SKP12Karnesi.swift')).toContain('ucret: oynandi ? para(sayi(z["ucretP1x"]).map { -$0 }, dil) : bos)')
    expect(show('CryptoHighway/SK/Train/SKP12Parcalari.swift')).toContain('renk: SKTrainPara.renk(netP1x))')
    // the P11 probe's own vector: 0.4 P1X prints «$0.00» → soluk · 0.6 P1X «-$0.01» → zarar
    expect(show('tools/numbers/sk_p11_karne_guard.py')).toMatch(/X198/)
  })
  it('the direction of what prints: −1 · 0 · +1 at the cent', () => {
    expect([-250, -1, -0.6, -0.4, 0, 0.4, 0.6, 1, 250].map(moneyDir)).toEqual([-1, -1, -1, 0, 0, 0, 1, 1, 1])
  })
  it('P11 and P12 fee: «$0.00» soluk, a cent or more zarar (a rebate veri), not a raw `> 0`', () => {
    const feeOf = (ucretP1x: number) => kare4({ n: 2, ucretP1x }, { target: 10, open: null, feeRate: null, nowMs: 0 }, en).fee
    expect([feeOf(0.4), feeOf(0.6), feeOf(150), feeOf(0)].map((c) => c.role)).toEqual(['soluk', 'zarar', 'zarar', 'soluk'])
    expect(feeOf(0.4).text).toBe('$0.00')
    const m12 = (ucretP1x: number) => mirror({ n: 2, ucretP1x }, 10, 0.001, en).fee
    expect([m12(0.4), m12(0.6), m12(150)].map((c) => c.role)).toEqual(['soluk', 'zarar', 'zarar'])
  })
  it('P12 closed ticket badge: the printed net (iOS SKTrainPara.renk)', () => {
    const tone = (net: number) => closedTicket({ res: 'TP' }, net, null, en).badgeTone
    expect([tone(150), tone(-150), tone(0)]).toEqual(['up', 'loss', 'amber'])
    expect(read(T + 'P12Parts.tsx')).not.toMatch(/badgeTone: netP1x > 0/)
  })
  it('P05 exit dot = the 546 guard’s new vector (a direction: −1 zarar · 0 soluk · +1 veri; not entered → veri)', () => {
    expect([exitRole('enter', -1), exitRole('enter', 1), exitRole('enter', 0), exitRole('pass', -1), exitRole('missed', null), exitRole('enter', null)]).toEqual(['zarar', 'veri', 'soluk', 'veri', 'veri', 'veri'])
    expect(read(T + 'P05Parts.tsx')).toContain('exitRole(mode, round.netP1x == null ? null : moneyDir(round.netP1x))')
  })
  it('P05 GREEN / RED badge from the printed net (−0.4 P1X prints «$0.00» → GREEN, as iOS)', () => {
    const b = (netP1x: number) => headBadge({ seq: 1, symbol: 'BTCUSDT', interval: '1m', state: 'KAPANDI', pattern: 'tp-sl-tur', netP1x, decision: {}, result: { ders: 'P05', mode: 'enter' } } as Parameters<typeof headBadge>[0]).piece.role
    expect([b(150), b(0), b(-0.4), b(-0.6), b(-150)]).toEqual(['veri', 'veri', 'veri', 'zarar', 'zarar'])
  })
  it('P01 AVERAGE AT SL through the dollar gate (never the loss colour on «$0.00»)', () => {
    expect(read(T + 'P01Parts.tsx')).toContain("<Row label={t('p01.slOrt')} value={avgPnl(al)} valueClass={avgClass(al)} />")
    expect([moneyClass(-0.4), moneyClass(-50), moneyClass(null)]).toEqual(['text-amber-dim', 'text-ember', 'text-amber-dim'])
  })
})
