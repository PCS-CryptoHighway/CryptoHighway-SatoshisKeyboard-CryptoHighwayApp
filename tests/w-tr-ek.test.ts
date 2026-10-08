// W-tr-ek: the Arcade countdown line in Turkish (the iOS / Server word, `sk.arcade.kilitSonraki` "SONRAKİ TUR
// KİLİTLENİR"), and the feed status words on screens that still typed LIVE / OFFLINE in code (DERSLER KARAR 58 b:
// the status is named the way the badge shows it, so it comes from the catalog, never a literal).
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PENDING, resources } from '../src/i18n'

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : /\.tsx$/.test(f) ? [p] : []
  })

describe('Arcade countdown line', () => {
  it('TR reads the iOS / Server words, not pending', () => {
    expect(PENDING.arcadeScreen ?? []).not.toContain('desk.nextLocksIn')
    expect(resources.tr.arcadeScreen?.['desk.nextLocksIn']).toBe('sonraki tur kilitlenir ')
  })
})

describe('feed status words come from the catalog (KARAR 58 b)', () => {
  it('no screen writes LIVE / OFFLINE / live / offline as visible text', () => {
    // A visible literal: a status word as a ternary branch (`? 'LIVE' : 'OFFLINE'`). Comparisons with server data
    // (`=== 'LIVE'`) and object fields (`tone: 'live'`) are not text.
    const literal = /(\?|(?<!\w):)\s*(['"`])(?:\s·\s)?(LIVE|OFFLINE|live|offline)\2/
    const bad = files('src')
      .flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l] as const))
      .filter(([, , l]) => literal.test(l))
      .map(([f, i]) => `${f}:${i}`)
    expect(bad).toEqual([])
  })

  it('the catalog words the screens use exist in both languages', () => {
    expect(resources.en.terminalScreen?.['feed.live']).toBe('LIVE')
    expect(resources.tr.terminalScreen?.['feed.live']).toBe('CANLI')
    expect(resources.tr.terminalScreen?.['feed.offline']).toBe('ÇEVRİMDIŞI')
  })
})
