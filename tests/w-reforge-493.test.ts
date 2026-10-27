// Web Blok 493 (KARAR 57 f, KUYRUK 3): the screen is QUANTUM REFORGE on every surface and the act is "reforge". Measured
// at main 2927e61: 25 EN catalog lines said the bare "forge" (nav FORGE, "the forge", "forge KEYS", "Your first forge"),
// plus 4 TR lines (liveForge "forge KEYS'i" ×2, liveGrowth "Forge", agent help "open forge") and 11 prose literals in
// sk-core / store / presenter. The Server's approved ⓘ already says "reforge KEYS" (vote.icerik, legend.icerik) and
// iOS 725f2379 / RN 4f550b52 have no bare forge in this role; the web was behind.
//   R1 no web catalog (src/i18n/en|tr, src/content/info) says a bare forge word; code names are not text: the ⓘ
//      group id ("group": "forge", source.json trApprovedGroups) is the only named exception.
//   R2 no prose string literal (a literal with a space) in src/ or packages/sk-core/src says it; the Tailwind class
//      token font-forge and the route /forge… are code names and are stripped before the check.
//   R3 the bytes this slice wrote, pinned (nav, vote weight, live rows, trial end, agent help).
//   R4 the agent's command and glossary still take "forge" and now take "reforge" (the help line says "open reforge").
//   R5 the detector catches synthetic bare forms and lets Reforge / code names through (vacuum floor).
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseCommand } from '../packages/sk-core/src/rules/agent'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T

/** A bare forge word: forge · forged · forges · forging, any case, not inside reforge / liveForge / font-forge. */
const BARE = /(?<![\p{L}-])forg(?:e|ed|es|ing)?(?!\p{L})/iu
const bare = (s: string) => BARE.test(s)

function flatten(o: unknown, path: string, out: Array<[string, string]>) {
  if (typeof o === 'string') out.push([path, o])
  else if (Array.isArray(o)) o.forEach((v, i) => flatten(v, `${path}[${i}]`, out))
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) flatten(v, path ? `${path}.${k}` : k, out)
}
const values = (rel: string) => {
  const out: Array<[string, string]> = []
  flatten(json<unknown>(rel), '', out)
  return out
}
const jsonFiles = (dir: string) =>
  readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((n) => n.endsWith('.json'))
    .map((n) => `${dir}/${n}`)
    .sort()

/** The ⓘ group id is a code name (the catalog's grouping key), not player text. Named, not a pattern. */
const CODE_NAME = (rel: string, path: string) =>
  (rel === 'src/content/info/structure.json' && path.endsWith('.group')) || (rel === 'src/content/info/source.json' && path.startsWith('trApprovedGroups['))

const catalogHits = () =>
  ['src/i18n/en', 'src/i18n/tr', 'src/content/info']
    .flatMap(jsonFiles)
    .flatMap((rel) => values(rel).filter(([p, v]) => bare(v) && !CODE_NAME(rel, p)).map(([p, v]) => `${rel} ${p}: ${v}`))

const LITERAL = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g
const codeFiles = (dir: string) =>
  readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((n) => /\.tsx?$/.test(n) && !n.includes('node_modules'))
    .map((n) => `${dir}/${n}`)
    .sort()
const stripCodeNames = (s: string) => s.replace(/font-forge/g, '').replace(/\/forge[\w/-]*/g, '')
export function proseHits(text: string, rel = 'x.ts'): string[] {
  const out: string[] = []
  text.split('\n').forEach((line, i) => {
    const s = line.trim()
    if (s.startsWith('//') || s.startsWith('*') || s.startsWith('/*') || s.startsWith('import ')) return
    for (const m of line.matchAll(LITERAL)) {
      const v = m[1] ?? m[2] ?? m[3] ?? ''
      if (v.includes(' ') && bare(stripCodeNames(v))) out.push(`${rel}:${i + 1}: ${v}`)
    }
  })
  return out
}
const codeHits = () => ['src', 'packages/sk-core/src'].flatMap(codeFiles).flatMap((rel) => proseHits(read(rel), rel))

describe('R1 · no web catalog says the bare forge (KARAR 57 f)', () => {
  it('EN, TR and the ⓘ content: 0 lines; the ⓘ group id is the only named code name', () => {
    expect(catalogHits()).toEqual([])
  })
  it('the code-name exception still names something (a dead exception is red)', () => {
    const groups = values('src/content/info/structure.json').filter(([p, v]) => CODE_NAME('src/content/info/structure.json', p) && v === 'forge')
    expect(groups.length).toBeGreaterThan(0)
  })
})

describe('R2 · no prose literal in the code says the bare forge', () => {
  it('src/ and packages/sk-core/src: 0 literals (font-forge and /forge… stripped as code names)', () => {
    expect(codeHits()).toEqual([])
  })
})

describe('R3 · the bytes Blok 493 wrote', () => {
  const en = (ns: string) => json<Record<string, string>>(`src/i18n/en/${ns}.json`)
  const tr = (ns: string) => json<Record<string, string>>(`src/i18n/tr/${ns}.json`)
  it('nav and guide', () => {
    expect(en('appbar')['nav.forge']).toBe('QUANTUM REFORGE')
    expect(en('appbar')['guide.step.forge.title']).toBe('Your first reforge')
    expect(en('appbar')['guide.step.end.body']).toBe('Trial keyboards turn to embers and flow back to the Quantum Reforge.')
  })
  it('vote weight says reforge KEYS (the Server ⓘ vote.icerik / legend.icerik byte)', () => {
    expect(en('community')['vote.forgeKeys']).toBe('REFORGE KEYS')
    expect(en('community')['vote.dlForge']).toBe('Reforge KEYS')
    expect(en('community')['vote.refused.NO_WEIGHT']).toBe("No weight yet: weight is a keyboard's reforge KEYS or KEYS locked here.")
    expect(en('liveForge')['weight.keyboards']).toBe("Keyboards' reforge KEYS")
    expect(en('liveForge')['weight.master']).toBe("Master's reforge KEYS, not counted")
    expect(tr('liveForge')['weight.keyboards']).toBe("Klavyelerin reforge KEYS'i")
    expect(tr('liveForge')['weight.master']).toBe("Master'ın reforge KEYS'i, sayılmaz")
  })
  it('the trial end and the throne go back to the Quantum Reforge', () => {
    expect(en('terminalScreen')['server.code.TRIAL_ENDED']).toBe('This trial keyboard has gone back to the Quantum Reforge.')
    expect(en('liveAccount')['trial.backToForge']).toBe('ended: back to the Quantum Reforge')
    expect(en('fx')['throne.backToForge']).toBe('Back to the Quantum Reforge')
  })
  it('the agent help names the command it parses', () => {
    expect(en('agent')['help.game']).toBe('Game · gold · quests · my position · trial · ranked · open reforge')
    expect(tr('agent')['help.game']).toBe('Oyun · gold · quests · my position · trial · ranked · open reforge')
  })
})

describe('R4 · the agent takes both words', () => {
  const base = { mode: 'fun', tier: 'standard', leverage: 1 } as unknown as Parameters<typeof parseCommand>[1]
  it('open reforge and open forge navigate to the Quantum Reforge', () => {
    expect(parseCommand('open reforge', base).action).toEqual({ type: 'navigate', to: '/forge' })
    expect(parseCommand('open forge', base).action).toEqual({ type: 'navigate', to: '/forge' })
  })
})

describe('R5 · the detector', () => {
  it('catches the bare forms', () => {
    for (const s of ['the forge', 'FORGE', 'Forge KEYS', 'forged Paragon', 'forging', "Keyboards' forge KEYS", 'Forge.']) expect(bare(s), s).toBe(true)
  })
  it('lets the role name and code names through', () => {
    for (const s of ['reforge', 'REFORGE KEYS', 'the Quantum Reforge', 'liveForge', 'forgeKeys', "reforge'un", 'Reforged']) expect(bare(s), s).toBe(false)
    expect(proseHits("const c = 'mt-1 font-forge text-4xl'\nconst r = 'go to /forge/log now'")).toEqual([])
    expect(proseHits("const x = 'back to the forge'")).toHaveLength(1)
    expect(proseHits("// back to the forge\nconst y = 'single'")).toEqual([])
  })
})
