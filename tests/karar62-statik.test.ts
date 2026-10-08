// KARAR 62 (b, c) on the web's own static text (W10): a leverage or any other multiplier is the number with a small
// ASCII x after it, no space: 5x, 1.0x (TR 1,0x), "UP 3x", "3x Copy Scroll". No × glyph and no leading x/×. The
// arithmetic sign "a × b" (spaced, between two quantities) stays. The info catalog and `iz` are the server's
// (scripts/info-tr-al.ts): they move with the server's slice, not here.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(import.meta.dirname, '..')
const SERVER_OWNED = new Set(['src/i18n/en/info.json', 'src/i18n/tr/info.json', 'src/i18n/en/iz.json', 'src/i18n/tr/iz.json'])

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) files(p, out)
    else if (/\.(json|ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(p)
  }
  return out
}

// What a line may not carry (comments are not text a player reads).
const RULES: Array<[string, RegExp]> = [
  ['× glyph next to a number or a placeholder', /\d×|×\d|×\{|\}×|×\$\{/],
  // Not an SVG coordinate (x1=…) and not an upper-case id (X10).
  ['leading x before a number', /(^|[\s"'`(▲▼·>])x(\d+(?:[.,]\d+)?|\{\{[^}]*\}\})(?![=\w])/],
  ['quantity written with ×', /\}\} × /],
]
const TR_RULE: [string, RegExp] = ['TR multiplier with a decimal point', /\d\.\d+x\b/]

function offences(text: string, tr: boolean): string[] {
  const found: string[] = []
  text.split('\n').forEach((line, i) => {
    const code = line.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/\s.*$/, '')
    for (const [what, re] of tr ? [...RULES, TR_RULE] : RULES) if (re.test(code)) found.push(`${i + 1}: ${what}: ${line.trim().slice(0, 120)}`)
  })
  return found
}

describe('KARAR 62 · the web’s own static multipliers', () => {
  it('the rules catch what W10 fixed (each old form is red)', () => {
    for (const old of ['"COMBO ×{{n}}"', '"×{{multiple}} if it wins"', '"{{side}} x{{n}}"', '"{{n}} × Copy Scroll"', '"Standard +0 · 1.0×."', '`×${fmtInt(f.combo, \'en\')}`', '"drop {{pct}}% from ×2"', '{s}×'])
      expect(offences(old, false), old).not.toHaveLength(0)
    expect(offences('"1.0x"', true)).not.toHaveLength(0)
    // Arithmetic and the right forms stay green.
    for (const ok of ['"Leverage × 1 gold + leverage × 1 H2O"', '"3 Ranked lanes × 625 KEYS"', '"COMBO {{n}}x"', '"{{n}}x Copy Scroll"', '"UP 3x"', '"0x1f"', '"1,0x"'])
      expect(offences(ok, true), ok).toHaveLength(0)
  })

  it('no web-owned catalog, content or screen breaks it', () => {
    const all = [...files(join(ROOT, 'src')), ...files(join(ROOT, 'packages', 'sk-core', 'src'))]
    const bad: string[] = []
    for (const p of all) {
      const rel = relative(ROOT, p)
      if (SERVER_OWNED.has(rel)) continue
      for (const o of offences(readFileSync(p, 'utf8'), rel.startsWith('src/i18n/tr/'))) bad.push(`${rel}:${o}`)
    }
    expect(bad).toEqual([])
  })
})
