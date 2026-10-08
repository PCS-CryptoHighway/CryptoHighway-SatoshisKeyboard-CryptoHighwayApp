// W-info-x (2) and (3): "how long ago" in the interface language (TR sn · dk · sa, the words the web and iOS already
// use: "1 sa", "15 dk"), and the Turkish of the terminal feed's OFFLINE line.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { PENDING, resources, setLang } from '../src/i18n'
import { fmtAgoT } from '../src/i18n/ago'

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : []
  })

afterEach(() => setLang('en'))

describe('fmtAgoT', () => {
  it('EN keeps 42s · 7m · 3h 05m; TR writes 42 sn · 7 dk · 3 sa 05 dk', () => {
    setLang('en')
    expect([fmtAgoT(42_000), fmtAgoT(7 * 60_000), fmtAgoT(185 * 60_000)]).toEqual(['42s', '7m', '3h 05m'])
    setLang('tr')
    expect([fmtAgoT(42_000), fmtAgoT(7 * 60_000), fmtAgoT(185 * 60_000)]).toEqual(['42 sn', '7 dk', '3 sa 05 dk'])
    expect(fmtAgoT(-5)).toBe('0 sn')
  })

  it('no screen uses the English-only fmtAgo', () => {
    const bad = files('src')
      .filter((f) => !f.startsWith('src/i18n/'))
      .flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l] as const))
      .filter(([, , l]) => /\bfmtAgo\(/.test(l))
      .map(([f, i]) => `${f}:${i}`)
    expect(bad).toEqual([])
  })
})

describe('OFFLINE in Turkish is one word (role rule)', () => {
  it('the terminal feed line is Turkish, not pending', () => {
    expect(PENDING.terminalScreen ?? []).not.toContain('feed.offline')
    expect(resources.tr.terminalScreen?.['feed.offline']).toBe('ÇEVRİMDIŞI')
  })

  it('every Turkish line whose English is OFFLINE reads ÇEVRİMDIŞI', () => {
    const bad = Object.entries(resources.en).flatMap(([ns, cat]) =>
      Object.entries(cat)
        .filter(([k, v]) => v === 'OFFLINE' && resources.tr[ns]?.[k] != null && resources.tr[ns]![k] !== 'ÇEVRİMDIŞI')
        .map(([k]) => `${ns}:${k} = ${resources.tr[ns]![k]}`),
    )
    expect(bad).toEqual([])
  })
})
