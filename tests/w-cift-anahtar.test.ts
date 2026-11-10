// Web Blok 349 · TR read 57 §D D-2 (orkestra KARAR: a copy-line clean-up, not a reduction): `src/i18n/tr/appbar.json`
// defined `badge.virtual` twice — line 24 «VIRTUAL $» and line 85 «CANLI VERİ · SANAL $». JSON.parse keeps the last
// one, so the player always read «CANLI VERİ · SANAL $» (canli-dil.test.ts, urun-yuzeyi.test.ts pin it); line 24 was
// dead and misleading (the EN role term in TR, KARAR 52 g note). The dead first definition goes.
//   A1 no duplicate key in any JSON object of any i18n / content JSON under src/ (all depths), EN and TR.
//   A2 behaviour unchanged: the parsed TR appbar catalog = the one at 6e6f983 (same keys, same values), the badge
//      still «CANLI VERİ · SANAL $» (EN "LIVE DATA · VIRTUAL $"), and the raw file defines it once, with no «VIRTUAL $».
//   A3 the scanner itself finds a duplicate (nested too) and does not flag the same key in sibling objects.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const BEFORE = '6e6f983' // w-laser-349 before the clean-up: tr/appbar.json still had both definitions

/** Every key that appears twice in one JSON object (any depth), as "path › key". JSON.parse hides these. */
function duplicateKeys(text: string): string[] {
  const out: string[] = []
  // one frame per open container: an object keeps its keys; an array keeps none
  const stack: Array<{ obj: boolean; keys: Set<string>; expectKey: boolean; path: string; last: string }> = []
  let i = 0
  const readString = (): string => {
    let s = ''
    i++ // opening quote
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\') {
        s += text.slice(i, i + 2)
        i += 2
      } else s += text[i++]
    }
    i++ // closing quote
    return JSON.parse(`"${s}"`) as string
  }
  while (i < text.length) {
    const c = text[i]!
    const top = stack[stack.length - 1]
    if (c === '"') {
      const s = readString()
      if (top?.obj && top.expectKey) {
        if (top.keys.has(s)) out.push(`${top.path} › ${s}`)
        top.keys.add(s)
        top.expectKey = false
        top.last = s
      }
      continue
    }
    if (c === '{' || c === '[') {
      const path = top ? (top.obj ? `${top.path}.${top.last}` : `${top.path}[]`) : '$'
      stack.push({ obj: c === '{', keys: new Set(), expectKey: c === '{', path, last: '' })
    } else if (c === '}' || c === ']') stack.pop()
    else if (c === ',' && top?.obj) top.expectKey = true
    i++
  }
  return out
}

const jsonFiles = (): string[] =>
  execFileSync('git', ['-C', ROOT, 'ls-files', '--cached', '--others', '--exclude-standard', 'src/i18n', 'src/content'], { encoding: 'utf8' })
    .split('\n')
    .filter((p) => p.endsWith('.json'))
    .sort()

describe('A · D-2: one definition per key in the i18n JSON', () => {
  it('A1 no JSON object under src/i18n or src/content defines a key twice (all depths)', () => {
    const files = jsonFiles()
    expect(files.filter((f) => f.startsWith('src/i18n/en/')).length).toBeGreaterThan(40)
    expect(files.filter((f) => f.startsWith('src/i18n/tr/')).length).toBeGreaterThan(40)
    const hits = files.flatMap((f) => duplicateKeys(read(f)).map((d) => `${f} ${d}`))
    expect(hits).toEqual([])
  })
  it('A2 behaviour unchanged: the parsed TR appbar = the one before, the badge still «CANLI VERİ · SANAL $»', () => {
    const was = execFileSync('git', ['-C', ROOT, 'show', `${BEFORE}:src/i18n/tr/appbar.json`], { encoding: 'utf8' })
    const now = read('src/i18n/tr/appbar.json')
    expect(duplicateKeys(was)).toEqual(['$ › badge.virtual']) // the measured duplicate, before
    // 546 web TR: the two nav lines mirrored from approved surfaces (nav.forge · nav.coins) and the two guide lines of Onay 267
    // are additions, not behaviour change.
    const { 'nav.forge': _forge, 'nav.coins': _coins, 'guide.step.terminal.body': _g1, 'guide.step.end.body': _g2, ...rest } = JSON.parse(now) as Record<string, string>
    expect([_forge, _coins]).toEqual(['QUANTUM REFORGE', 'COIN'])
    expect([_g1, _g2].every((v) => typeof v === 'string' && v.length > 0)).toBe(true) // Onay 267 (DENETIM-TR-ONAY-267.md 16 · 17)
    expect(rest).toEqual(JSON.parse(was))
    expect((JSON.parse(now) as Record<string, string>)['badge.virtual']).toBe('CANLI VERİ · SANAL $')
    expect((JSON.parse(read('src/i18n/en/appbar.json')) as Record<string, string>)['badge.virtual']).toBe('LIVE DATA · VIRTUAL $')
    expect(now.match(/"badge\.virtual"/g)).toHaveLength(1)
    expect(now).not.toMatch(/VIRTUAL/u)
  })
  it('A3 the scanner: a duplicate is found at the top and nested; the same key in sibling objects is not', () => {
    expect(duplicateKeys('{"a": 1, "b": "x,\\"a\\"", "a": 2}')).toEqual(['$ › a'])
    expect(duplicateKeys('{"o": {"k": [1, {"k": 1}], "k": 2}}')).toEqual(['$.o › k'])
    expect(duplicateKeys('{"o": {"k": 1}, "p": {"k": 1}, "q": [{"k": 1}, {"k": 2}]}')).toEqual([])
  })
})
