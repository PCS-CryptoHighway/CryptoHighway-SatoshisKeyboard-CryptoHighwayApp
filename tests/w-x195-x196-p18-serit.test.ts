// X195-web + X196-web (P18 `akis`, the publish gate) — the web twin of iOS sk-x195 (pinned with `git show`: the landed
// origin/sk commit: db99c796, X195 + X200 landed together; `SK_IOS_X195_REF` overrides; the branch sha was 046485ac):
//   R1 X195 the strip while the card is in its WINDOW = iOS SKP18Kapi.seritNoktalari: the server sends `seri: []` then, so
//      the card's symbol's watch strip is filtered to [W, W + WIN_MS); no card → the whole watch strip; a series → it; the
//      close hands over without a jump. The probe's own vectors (sk_p18_akis_probe.swift D2), case by case.
//   R2 X195 «This window» = iOS SKP18Kapi.buPencereGorunur: no card and WINDOW → shown; record / call / lock → hidden.
//      FlowView draws both through these two rules (frames: karne/web/w-x195).
//   R3 X196 bought / sold both at two fixed digits (iOS `hane: 2`): «80.06 / 99.10».
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CARD_STATES, measureRows, stripPoints, thisWindowShown, type StripPoint } from '../src/screens/train/patterns/flow/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_X195_REF ?? 'db99c796'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${IOS} ${REF}:${path} cannot be read - the pin cannot be measured`)
  }
}
const PARTS = git('CryptoHighway/SK/Train/SKP18Parcalari.swift')
const PROBE = git('tools/numbers/sk_p18_akis_probe.swift')
const KALIP = git('CryptoHighway/SK/Train/Kalip/SKKalipAkis.swift')
const FLOW = readFileSync(join(ROOT, 'src/screens/train/patterns/Flow.tsx'), 'utf8')

const W = 1_700_000_100_000 - (1_700_000_100_000 % 900_000)
const win = 900_000
const N = (m: number, v: number | null): StripPoint => ({ dakikaMs: W + m * 60_000, birikimli: v })

describe('R1 · X195 the strip in the card’s WINDOW', () => {
  it('iOS: the rule and its callers (the strip and the forming row go through it)', () => {
    expect(PARTS).toContain('guard k.seri.isEmpty, k.durum == .PENCERE else { return k.seri }')
    expect(PARTS).toContain('return nobet.filter { n in n.dakikaMs >= k.W && (winMs.map { n.dakikaMs < k.W + $0 } ?? true) }')
    expect(KALIP).toContain('SKP18Kapi.seritNoktalari(kart: etkin.map { ($0.W, $0.durum, $0.seri) }, winMs: winMs,')
    expect(KALIP).toContain('if SKP18Kapi.buPencereGorunur(etkinDurum: etkin?.durum), seferAcik, let n = izlemeSatiri(s) {')
  })
  it('the probe’s D2 vectors, one by one', () => {
    // The vectors as the probe writes them (iOS minute offsets and values); a drift in the probe turns this red.
    expect(PROBE).toContain('let onceki = [SKTrainAkisSeritNoktasi(dakikaMs: W - 120_000, birikimli: 40), SKTrainAkisSeritNoktasi(dakikaMs: W - 60_000, birikimli: 55)]')
    expect(PROBE).toContain('let pencere = [N(0, 3), N(1, -2.5), N(2, 7)]')
    expect(PROBE).toContain('let olusan = N(3, 9)')
    const onceki = [{ dakikaMs: W - 120_000, birikimli: 40 }, { dakikaMs: W - 60_000, birikimli: 55 }]
    const pencere = [N(0, 3), N(1, -2.5), N(2, 7)]
    const olusan = N(3, 9)
    const card = (durum: (typeof CARD_STATES)[number], seri: StripPoint[] = []) => ({ W, durum, seri })
    expect(stripPoints(null, win, [...onceki, ...pencere], olusan)).toEqual([...onceki, ...pencere, olusan])
    expect(stripPoints(card('PENCERE'), win, [...onceki, ...pencere], olusan)).toEqual([...pencere, olusan])
    expect(stripPoints(card('PENCERE'), win, [...onceki, ...pencere], olusan)).not.toHaveLength(0)
    expect(stripPoints(card('PENCERE'), win, [...onceki, ...pencere, N(15, 1)], null)).toEqual(pencere)
    expect(stripPoints(card('PENCERE'), null, [...onceki, ...pencere], null)).toEqual(pencere)
    const tam = Array.from({ length: 15 }, (_, m) => N(m, m - 4))
    expect(stripPoints(card('PENCERE'), win, [...onceki, ...tam], null)).toEqual(stripPoints(card('KAYIT', tam), win, [...onceki, ...tam], null))
    expect(stripPoints(card('KAYIT', tam), win, onceki, olusan)).toEqual(tam)
    expect(stripPoints(card('KILITLI'), win, [...onceki, ...pencere], olusan)).toEqual([])
    expect(stripPoints(card('PENCERE', [N(0, 1)]), win, [...onceki, ...pencere], olusan)).toEqual([N(0, 1)])
  })
})

describe('R2 · X195 «This window»', () => {
  it('iOS rule; shown with no card and in WINDOW, hidden in every other state; FlowView draws through both rules', () => {
    expect(PARTS).toContain('etkinDurum == nil || etkinDurum == .PENCERE')
    expect(thisWindowShown(null)).toBe(true)
    expect(CARD_STATES.filter((s) => thisWindowShown(s))).toEqual(['PENCERE'])
    expect(thisWindowShown('unknown')).toBe(false)
    expect(FLOW).toContain('const points = stripPoints(active ? { W: active.W, durum: active.durum, seri: active.seri } : null, p.setup.winMs, row(chartSym)?.serit ?? [], row(chartSym)?.olusan ?? null)')
    // X224: the «This window» row is the title of its card now (same rule, same gate)
    expect(FLOW).toContain('{thisWindowShown(active?.durum ?? null) && p.campaignOpen && row(chartSym) && <WindowCard row={row(chartSym)!} note={active == null} w={w} />}')
    expect(FLOW).toContain("<Row label={w.t('p18.buPencere')} value={formingText(row.olusan, w.lang)} />")
    expect(FLOW).not.toMatch(/const points = active \? active\.seri/)
  })
})

describe('R3 · X196 bought / sold at two fixed digits', () => {
  it('iOS `hane: 2` both sides; the web prints «80.06 / 99.10» (EN) and «80,06 / 99,10» (TR)', () => {
    expect(PARTS).toContain('alinanSatilan: SKSayi.sayi(o.alinan, hane: 2, dil: dil) + " / " + SKSayi.sayi(o.satilan, hane: 2, dil: dil),')
    const o = { pX: 1.5, dX: 0.01, alinan: 80.06, satilan: 99.1, atr: 12 }
    expect(measureRows(o as Parameters<typeof measureRows>[0], 'en').alinanSatilan).toBe('80.06 / 99.10')
    expect(measureRows(o as Parameters<typeof measureRows>[0], 'tr').alinanSatilan).toBe('80,06 / 99,10')
    expect(measureRows({ ...o, alinan: 5, satilan: 0 } as Parameters<typeof measureRows>[0], 'en').alinanSatilan).toBe('5.00 / 0.00')
  })
})
