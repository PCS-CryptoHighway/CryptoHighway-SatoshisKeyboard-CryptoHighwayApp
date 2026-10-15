import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { serverPresent } from './helpers/server'

// Web Blok 252 (w-kesme-252) · DERSLER KARAR 91: the apostrophe between two letters is the straight ' everywhere the web
// writes or shows text, catalogs included. Blok 213 swept the web's own words; this block closes the last two lines that
// copied the Server (engel.rules.ts), now that Server 216 (6f7d7cb9) swept it, and the crowd chat lines in sk-core.
//   K1 git grep over the shipped sources (src, packages/sk-core/src, index.html, public): a letter’letter count of 0,
//      apart from the named code exception below (a pattern that reads what the player types, not a text shown).
//   K2 the two forge refusal lines are Server 216 engel.rules.ts byte for byte (read from the Server, not copied here).
// Quotes “ ” and dashes are out of scope. Test titles are not shipped text and are not counted.
const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const PRESENT = serverPresent(SERVER)
const SERVER_216 = '6f7d7cb9'
const json = (rel: string) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) as Record<string, string>

// agent.ts matches the player's own question: phones type ’, so the pattern keeps both spellings on purpose.
const CODE_EXCEPTIONS = new Set(['packages/sk-core/src/rules/agent.ts'])

const curly = (): string[] => {
  let out = ''
  try {
    out = execFileSync('git', ['-C', ROOT, 'grep', '-nP', '\\p{L}’\\p{L}', '--', 'src', 'packages/sk-core/src', 'index.html', 'public'], { encoding: 'utf8' })
  } catch {
    return [] // git grep exits 1 when nothing matches
  }
  return out.split('\n').filter(Boolean)
}

describe('Web Blok 252 · KARAR 91 straight apostrophe', () => {
  it('K1: no letter’letter in shipped sources outside the named code exception', () => {
    const found = curly().filter((l) => !CODE_EXCEPTIONS.has(l.split(':')[0]!))
    expect(found).toEqual([])
  })

  it('K1: the code exception is only the two question patterns, never a shown string', () => {
    const lines = curly().filter((l) => CODE_EXCEPTIONS.has(l.split(':')[0]!))
    expect(lines).toHaveLength(2)
    for (const l of lines) expect(l, l).toMatch(/\.test\(text\)/)
    // what’s · how’s: one each; a third ’ added to the pattern is counted, not hidden on an already-listed line.
    expect(lines.join('\n').match(/\p{L}’\p{L}/gu)).toHaveLength(2)
  })

  it.skipIf(!PRESENT)('K2: the forge refusal copies are Server 216 engel.rules.ts byte for byte', () => {
    const rules = execFileSync('git', ['-C', SERVER, 'show', `${SERVER_216}:src/features/sk-forge/engel.rules.ts`], { encoding: 'utf8' })
    const en = json('src/i18n/en/forge.json')['strike.refused.MATERIAL_NOT_IDENTICAL']!
    const tr = json('src/i18n/tr/forge.json')['strike.refused.MASTER_LEVEL']!
    expect(rules).toContain(`en: "${en}"`)
    expect(rules).toContain(`tr: \`${tr.replace('{{level}}', '${e.seviye}')}\``)
    expect(en + tr).not.toMatch(/’/)
  })
})
