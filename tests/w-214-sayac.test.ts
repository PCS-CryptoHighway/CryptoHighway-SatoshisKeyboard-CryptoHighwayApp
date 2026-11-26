// sk-orkestra 214 — web twins of iOS X341 · X347 (the live countdown prints at its cadence's resolution: seconds only in the
// last 5 minutes, before that the far form; the screen reader hears it unabbreviated) and iOS issue 432/433/435/437 on
// P16 (the Train clock reaching `sonKararMs` shuts the call: keys leave, the badge stops awaiting, «Pick one…» is not said).
// The cases are iOS's own: TimeWindow.uzak / sayac / sesli doc lines, CountdownCadence (300 s), SKKalipCagri.pencereKapandi.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { SECONDS_SHOWN_S, countdownText, farText, ledgerText, spokenCountdown } from '../src/core/sayac'
import { leftText, windowShut } from '../src/screens/train/patterns/Breakout'
import { left } from '../src/screens/train/patterns/regime/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '..', 'IOS'))
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8')
const ios = (p: string) => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `origin/sk:${p}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    return null
  }
}
afterAll(() => setLang('en'))

describe('S1 the one gate (iOS TimeWindow)', () => {
  it('seconds only at or under 300 s (iOS CountdownCadence.mediumThreshold)', () => {
    expect(SECONDS_SHOWN_S).toBe(300)
    const cad = ios('CryptoHighway/Utils/CountdownCadence.swift')
    if (cad) expect(cad).toContain('static let mediumThreshold: TimeInterval = 300')
    expect(countdownText(300, 'en', () => 'NEAR')).toBe('NEAR')
    expect(countdownText(301, 'en', () => 'NEAR')).toBe('5m')
  })
  it('the far form (iOS uzak · ledger, KARAR 58 d, Onay 291 B)', () => {
    expect([farText(14 * 60 + 59, 'en'), farText(14 * 60 + 59, 'tr')]).toEqual(['14m', '14 dk'])
    expect([farText(7 * 3600 + 3 * 60 + 59, 'en'), farText(7 * 3600 + 3 * 60, 'tr')]).toEqual(['7h 3m', '7 sa 3 dk'])
    expect([ledgerText(2 * 86_400 + 4 * 3600 + 59, 'en'), ledgerText(2 * 86_400 + 4 * 3600, 'tr')]).toEqual(['2d 4h', '2 gün 4 sa'])
    expect(farText(3599, 'en')).toBe('59m')
  })
  it('the spoken form: the visible resolution, unabbreviated', () => {
    expect([spokenCountdown(7 * 3600 + 3 * 60 + 40, 'en'), spokenCountdown(7 * 3600 + 3 * 60, 'tr')]).toEqual(['7 hours, 3 minutes', '7 saat 3 dakika'])
    expect(spokenCountdown(245, 'en')).toBe('4 minutes, 5 seconds')
    expect(spokenCountdown(0, 'en')).toBe('0 seconds')
  })
  it('P09 and the call countdown go through it (near forms unchanged)', () => {
    expect(left(1_000_000 + 44 * 60_000 + 10_000, 1_000_000, 'tr')).toBe('44 dk')
    expect(left(1_000_000 + 245_000, 1_000_000, 'en')).toBe('04:05')
    expect([leftText(37, 'en'), leftText(601, 'en')]).toEqual(['0:37', '10m'])
  })
})

describe('S2 P16 window gate (iOS SKKalipCagri.pencereKapandi: now ≥ sonKararMs)', () => {
  it('the gate', () => {
    expect([windowShut(1000, 999), windowShut(1000, 1000), windowShut(null, 5)]).toEqual([false, true, false])
    const k = ios('CryptoHighway/SK/Train/Kalip/SKKalipCagri.swift')
    if (k) expect(k).toContain('guard let bitis else { return false }\n        return simdi >= bitis')
  })
  it('the wiring: keys, badge, instruction line', () => {
    const src = read('src/screens/train/patterns/Impulse.tsx')
    expect(src).toContain('const shut = live && callShut(t, p.closedRound, p.nowMs)')
    expect(src).toContain('{shut ? (')
    expect(src).toContain("{!(shut && a.kind === 'talimat') && (")
    expect(src).toContain('const deciding = visibleOf(round)?.yol == null && !shut')
    expect(src).toContain('shut={callShut(p.awaiting, p.closedRound, p.nowMs)}')
  })
})
