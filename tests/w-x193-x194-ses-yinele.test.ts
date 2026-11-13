// X193 + X194 (web Train, pinned to iOS origin/sk):
//   S1 X193 the P18 card the screen opens by itself is silent: `silentOpen` = iOS SKDersOynatici.turAc `akisKarti`
//      (`kalip == .akis && karar["islem"] == .metin("kart")`), which skips the press sound AND the accept sound; the
//      error sound is not skipped. The web's `openRound` plays press/accept only through `silentOpen`, error always.
//   S2 X194 the answers worth asking again soon = iOS SKTrainHatasi.yinelenir (ulasilamadi · istemde · sinirli ·
//      eszamanli) and how iOS classifies them (429 → sinirli · 400 INVALID_DECISION neden ESZAMANLI → eszamanli); every
//      web TrainFailure value is classified, nothing else is retryable (no flood); the back-off the card uses with it
//      (2 · 4 · 8 s, cap 4 tries) is iOS SKP18Kapi.kartGeriCekilme.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HATA_409, trainFailure, type TrainFailure } from '../src/api/train'
import { CARD_TRY_CAP, cardBackoff } from '../src/screens/train/patterns/flow/sunum'
import { refusalOf, retryable, silentOpen } from '../src/store/sunucu/train'
import { transient } from '../src/screens/train/patterns/Flow'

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
const OYNATICI = git('CryptoHighway/SK/Train/SKDersOynatici.swift')
const SERVIS = git('CryptoHighway/SK/Train/SKTrainServisi.swift')
const P18 = git('CryptoHighway/SK/Train/SKP18Parcalari.swift')
const STORE = readFileSync(join(ROOT, 'src/store/sunucu/train.ts'), 'utf8')
const FLOW = readFileSync(join(ROOT, 'src/screens/train/patterns/Flow.tsx'), 'utf8')

describe('S1 · X193 the self-opened P18 card is silent', () => {
  it('iOS: `akisKarti` = akis + islem kart; it skips the press and the accept sound, not the error sound', () => {
    const turAc = OYNATICI.slice(OYNATICI.indexOf('func turAc('), OYNATICI.indexOf('private func idemKapsami'))
    expect(turAc).toContain('let akisKarti = ders.kart.kalip == .akis && karar["islem"] == .metin("kart")')
    expect(turAc).toMatch(/if !akisKarti \{ SKTrainRolSunum\.cal\(SKTrainRolSunum\.basisSesi\) \}/)
    expect(turAc).toMatch(/if !akisKarti \{ kabulSesi\(/)
    // The error sound in the catch is not behind the gate.
    expect(turAc).toMatch(/hataYaz\(h, \.karar\)\n\s+hataSesi\(h\)/)
  })
  it('web `silentOpen` is the same rule', () => {
    expect(silentOpen('akis', { islem: 'kart', sembol: 'BTCUSDT' })).toBe(true)
    expect(silentOpen('akis', { islem: 'sec', W: 1, okuma: 'H' })).toBe(false)
    expect(silentOpen('akis', {})).toBe(false)
    expect(silentOpen('bolge', { islem: 'kart' })).toBe(false)
    expect(silentOpen('esik', { yon: 'long' })).toBe(false)
  })
  it('web `openRound` plays press and accept only through `silentOpen`; the error sound always', () => {
    const open = STORE.slice(STORE.indexOf('const openRound = useCallback('), STORE.indexOf('const decide = useCallback('))
    expect(open).toContain('const silent = silentOpen(pattern, decision)')
    expect(open.match(/playTrain\('action'\)/g)).toHaveLength(1)
    expect(open).toContain("if (!silent) playTrain('action')")
    expect(open.match(/playTrain\('open'\)/g)).toHaveLength(1)
    expect(open).toContain("if (!silent) playTrain('open')")
    expect(open).toContain("if (f === 'INVALID_DECISION') playTrain('error')")
    expect(open).not.toMatch(/silent[^\n]*playTrain\('error'\)/)
  })
})

describe('S2 · X194 the retryable set = iOS `yinelenir`', () => {
  it('iOS: the set and how its two server answers are classified', () => {
    expect(SERVIS).toContain('var yinelenir: Bool { self == .ulasilamadi || self == .istemde || self == .sinirli || self == .eszamanli }')
    expect(SERVIS).toMatch(/case \(429, _\): return \.sinirli/)
    expect(SERVIS).toMatch(/case \(400, "INVALID_DECISION"\) where ayrinti\(mesaj, "neden"\) == "ESZAMANLI": return \.eszamanli/)
  })
  it('the web classifies the same answers the same way (429 → limited · 400 ESZAMANLI → INVALID_DECISION + refusal)', () => {
    const r429 = { ok: false as const, reason: 'refused' as const, status: 429, code: 'RATE_LIMITED_USER' }
    expect(trainFailure(r429)).toBe('limited')
    const esz = { ok: false as const, reason: 'refused' as const, status: 400, code: 'INVALID_DECISION', details: { neden: 'ESZAMANLI' } }
    expect(trainFailure(esz)).toBe('INVALID_DECISION')
    expect(refusalOf(esz)).toBe('ESZAMANLI')
    expect(trainFailure({ ok: false, reason: 'offline' })).toBe('offline')
  })
  it('every web failure is classified: only offline · limited · ESZAMANLI are retried', () => {
    const all: TrainFailure[] = [...HATA_409, 'INVALID_DECISION', 'notReady', 'notFound', 'closed', 'account', 'limited', 'refused', 'offline']
    const yes = all.filter((f) => retryable(f))
    expect(yes).toEqual(['limited', 'offline'])
    expect(retryable('INVALID_DECISION', 'ESZAMANLI')).toBe(true)
    for (const n of ['MAXZ', 'FIYATI_KAPSIYOR', 'TUR_DOLU', null]) expect(retryable('INVALID_DECISION', n), String(n)).toBe(false)
    // A 409 that happens to carry a reason is still a refusal.
    expect(retryable('MARKET_OFFLINE', 'ESZAMANLI')).toBe(false)
    expect(retryable(null)).toBe(false)
  })
  it('the P18 card uses it: `transient` is the set, the refusal read NOW (the answer just set it), not the render copy', () => {
    expect([transient('offline'), transient('limited'), transient('INVALID_DECISION', 'ESZAMANLI'), transient('INVALID_DECISION', 'TUR_DOLU'), transient('WINDOW_CLOSED')]).toEqual([true, true, true, false, false])
    expect(FLOW).toContain('const wait = cardBackoff(transient(f, player.refusalNow?.() ?? null), n)')
    const open = STORE.slice(STORE.indexOf('const openRound = useCallback('), STORE.indexOf('const decide = useCallback('))
    expect(open).toMatch(/refusalRef\.current = null/)
    expect(open).toMatch(/refusalRef\.current = refusalOf\(r\)\n\s+setRefusal\(refusalRef\.current\)/)
  })
  it('the card back-off it feeds = iOS kartGeriCekilme (2 · 4 · 8 s, cap 4 tries; not retryable → never)', () => {
    expect(P18).toContain('static let kartDenemeTavani = 4')
    expect(P18).toMatch(/guard yinelenir, deneme >= 1, deneme < kartDenemeTavani else \{ return nil \}\n\s+return Double\(1 << deneme\)/)
    expect(CARD_TRY_CAP).toBe(4)
    expect([1, 2, 3, 4].map((n) => cardBackoff(true, n))).toEqual([2, 4, 8, null])
    expect(cardBackoff(false, 1)).toBeNull()
  })
})
