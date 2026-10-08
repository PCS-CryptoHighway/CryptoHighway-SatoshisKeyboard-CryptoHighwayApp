// RC2 (KARAR 59 d, d′) web: the mechanic "combo" reads "kombo" on every Turkish surface (counter, sentence, banner,
// info). The Combo Ladder's ten step names (SPARK · COMBO · HIGH COMBO · … · ABSOLUTE) are a title set and stay English
// in both languages: they are excepted BY NAME below, never silently.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resources } from '../src/i18n'

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : []
  })

// {file, key, value pattern, KARAR}: the ladder names inside a Turkish line.
const LADDER = [{ ns: 'info', key: 'overlay.tier.how.0', names: /COMBO'dan HIGH COMBO, MASSIVE/, karar: '59 d′' }]

describe('RC2: Turkish "combo" 0', () => {
  it('no Turkish catalog line writes "combo" outside the ladder names', () => {
    const bad: string[] = []
    for (const [ns, cat] of Object.entries(resources.tr)) {
      for (const [key, value] of Object.entries(cat)) {
        const text = value.replace(/\{\{[^}]*\}\}/g, '')
        if (!/combo/i.test(text)) continue
        const kept = LADDER.find((l) => l.ns === ns && l.key === key)
        if (!kept || !kept.names.test(text)) bad.push(`${ns}:${key} = ${text.slice(0, 80)}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('every ladder exception still holds its names (a removed exception is noticed)', () => {
    for (const l of LADDER) expect(resources.tr[l.ns]?.[l.key], `${l.ns}:${l.key} (KARAR ${l.karar})`).toMatch(l.names)
  })

  it('no player-facing "COMBO" is written into code (banners come from the catalog)', () => {
    const bad: string[] = []
    for (const f of files('src')) {
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (/(['`"])[^'`"]*\bCOMBO\b[^'`"]*\1/.test(l) && !l.trim().startsWith('//')) bad.push(`${f}:${i + 1}`)
      })
    }
    expect(bad).toEqual([])
  })
})
