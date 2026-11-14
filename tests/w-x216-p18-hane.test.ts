// X216-web (iOS d2439be4 in sk 3870710f, `SKP18Kapi.olusanHanesi` / `olusanMetni`): the P18 «This window» value (the forming
// minute's cumulative bought − sold, base units) at a FIXED 2 digits — the same role as BOUGHT / SOLD (X196, 2); the old
// 0…2 put «−26.91» beside «−26.9». Signed as iOS: `(v > 0 ? "+" : "") + SKSayi.sayi(v, hane: 2)` (a zero body unsigned).
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FORMING_DIGITS, formingText } from '../src/screens/train/patterns/flow/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_X216_REF ?? '3870710f'
const show = (path: string) => execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
const n = (birikimli: number | null) => ({ dakikaMs: 1, birikimli })

describe('X216 · «This window» at a fixed 2 digits', () => {
  it('iOS: olusanHanesi 2, the rule, the row through it, the probe vectors', () => {
    const parts = show('CryptoHighway/SK/Train/SKP18Parcalari.swift')
    expect(parts).toContain('static let olusanHanesi = 2')
    expect(parts).toContain('(v > 0 ? "+" : "") + SKSayi.sayi(v, hane: olusanHanesi, dil: dil)')
    expect(parts).toContain('return SKP18Kapi.olusanMetni(v, dil: dil)')
    expect(show('tools/numbers/sk_p18_akis_probe.swift')).toContain('for (v, en, tr) in [(-26.9, "-26.90", "-26,90"), (-26.91, "-26.91", "-26,91"), (26.9, "+26.90", "+26,90"), (0.0, "0.00", "0,00"),')
  })
  it('the web prints the probe vectors; never a 0- or 1-digit value; «—» without a value', () => {
    expect(FORMING_DIGITS).toBe(2)
    const V = [[-26.9, '-26.90', '-26,90'], [-26.91, '-26.91', '-26,91'], [26.9, '+26.90', '+26,90'], [0, '0.00', '0,00'], [1234.5, '+1,234.50', '+1.234,50'], [-0.004, '0.00', '0,00']] as const
    for (const [v, en, tr] of V) expect([formingText(n(v), 'en'), formingText(n(v), 'tr')], String(v)).toEqual([en, tr])
    for (let x = -300; x <= 300; x += 3.7) expect(formingText(n(x), 'en')).toMatch(/[.]\d\d$/)
    expect([formingText(n(null), 'en'), formingText(null, 'en')]).toEqual(['—', '—'])
    // iOS's sign comes from the raw value (`v > 0`): a tiny positive prints «+0.00», as iOS
    expect(formingText(n(0.004), 'en')).toBe('+0.00')
  })
  it('X224 (iOS d2cb76cb) took the raw single row off the screen: «This window» is the title of the pilot card now', () => {
    // the forming minute stays on the strip; the pilot writes no raw cumulative number (iOS removed olusanMetni)
    expect(readFileSync(join(ROOT, 'src/screens/train/patterns/Flow.tsx'), 'utf8')).not.toMatch(/formingText\(row/)
  })
})
