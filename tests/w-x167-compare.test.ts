// X167: the comparison role has its own colour token (`compare`) — iOS `rdlMenekse` (brandPurple, SKTema `menekse`).
//   C1 the bytes are iOS's: web `ch` = iOS Default (same ground and card), web `amber` = iOS V (the prototype), read from
//      SKTema.swift by git show; tokens.css carries the same (theme-lint holds palette.ts = tokens.css)
//   C2 contrast: the token on every web ground (ink · panel · panel-2) is WCAG AA for text (≥ 4.5) in both themes
//   C3 the role: P06's ALL NOW (table header, the ahead cell, the run chart's average line) wears `compare`, nothing in the
//      two-plan files wears `gold` (Reader rule: one role, one colour; gold is the amber role)
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PALETTES } from '../src/theme/palette'
import { PLAN_ROLE, ROLE_CLASS } from '../src/screens/train/patterns/zamana-yayma/IkiPlanTablosu'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'd3294306' // iOS origin/sk at X167
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const ios = (file: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${IOS_REF}:CryptoHighway/Extensions&Enums/${file}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}
const sktema = () => ios('SKTema.swift')
// One iOS theme's palette fields (`case .x: return SKPalet(… zemin: "…", kart: "…", … menekse: "…" …)`).
function iosTheme(src: string, id: string): Record<string, string> {
  const i = src.indexOf(`case .${id}:\n            return SKPalet(`)
  if (i < 0) throw new Error(`SKTema: no theme ${id}`)
  const body = src.slice(i, src.indexOf(')', src.indexOf('vurguUstu:', i)))
  return Object.fromEntries([...body.matchAll(/(\w+): "([0-9A-Fa-f]{6})"/g)].map((m) => [m[1], `#${m[2]!.toLowerCase()}`]))
}
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x! + 0.05) / (y! + 0.05)
}

describe(`C1 compare = iOS rdlMenekse (iOS ${IOS_REF})`, () => {
  const src = sktema()
  it('ch = iOS Default · amber = iOS V: the grounds match, the violet is the same byte', () => {
    if (!src) return void process.stderr.write('w-x167: NOT MEASURED - SKTema.swift not readable\n')
    for (const [web, ios] of [['ch', 'varsayilan'], ['amber', 'v']] as const) {
      const t = iosTheme(src, ios)
      expect({ web, ink: PALETTES[web].ink.toLowerCase(), panel: PALETTES[web].panel.toLowerCase() }).toEqual({ web, ink: t.zemin, panel: t.kart })
      expect({ web, compare: PALETTES[web].compare.toLowerCase() }).toEqual({ web, compare: t.menekse })
    }
    // rdlMenekse IS the theme's menekse: Color.swift `rdlMenekse = brandPurple`, `brandPurpleHex = TemaYonetici.palet.menekse`
    const color = ios('Color.swift') ?? ''
    expect(color).toMatch(/static var rdlMenekse: Color \{ brandPurple \}/)
    expect(color).toMatch(/static var brandPurpleHex: String \{ TemaYonetici\.palet\.menekse \}/)
  })
  it('tokens.css carries it in both themes', () => {
    const css = read('src/theme/tokens.css')
    expect(css).toContain(`--color-compare: ${PALETTES.ch.compare};`)
    expect(css).toContain(`--color-compare: ${PALETTES.amber.compare};`)
  })
})

describe('C2 contrast (WCAG AA text ≥ 4.5) on every ground', () => {
  it('ink · panel · panel-2, both themes', () => {
    for (const theme of ['ch', 'amber'] as const) {
      const p = PALETTES[theme]
      for (const ground of ['ink', 'panel', 'panel2'] as const) {
        const r = contrast(p.compare, p[ground])
        expect({ theme, ground, aa: r >= 4.5 }, `${theme} ${ground} ${r.toFixed(2)}`).toEqual({ theme, ground, aa: true })
      }
    }
  })
})

describe('C3 the comparison role wears compare', () => {
  it('table header + ahead cell (PLAN_ROLE now → compare) · the run chart average line · no gold in the two-plan files', () => {
    expect(ROLE_CLASS[PLAN_ROLE.now]).toBe('text-compare')
    expect(ROLE_CLASS[PLAN_ROLE.spread]).toBe('text-data')
    const v = read('src/screens/train/patterns/zamana-yayma/P06.tsx')
    expect(v).toMatch(/id: 'ikiplan\.simdi', price: g\.planlar\.now\.ort, color: palette\.compare,/)
    for (const f of ['P06.tsx', 'IkiPlanTablosu.tsx', 'sunum.ts', 'kip.ts', 'index.tsx']) {
      const s = read(`src/screens/train/patterns/zamana-yayma/${f}`).replace(/\/\/[^\n]*/g, '')
      expect({ f, gold: /\bgold\b/.test(s) }).toEqual({ f, gold: false })
    }
  })
})
