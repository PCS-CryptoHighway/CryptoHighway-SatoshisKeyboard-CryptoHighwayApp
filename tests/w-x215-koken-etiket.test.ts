// X215 (web): the Open Source Licenses page's origin label looks as iOS and RN draw the same role — `lisanslar.html`
// `.s,.t{color:var(--soluk);margin-left:6px;font-size:12px}.t{text-transform:uppercase;letter-spacing:.04em}`: the label
// (`.t`) is the version / license line's size and colour (`.s`, web `text-xs text-amber-dim`) with a .04em spacing, in
// capitals (X201). The web drew it in its own small-caps role (10 px, .15em, 70 % dim). X197b's template stays: a
// translated label keeps `lang` and gets `whitespace-nowrap`.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_X215_REF ?? 'bc9dd41d'
const show = (path: string) => execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
const PAGE = readFileSync(join(ROOT, 'src/screens/Licenses.tsx'), 'utf8')
const RULE = '.s,.t{color:var(--soluk);margin-left:6px;font-size:12px}.t{text-transform:uppercase;letter-spacing:.04em}'
const LABEL_X215 = 'uppercase text-[12px] tracking-[0.04em] text-amber-dim'

describe('X215 · the origin label = iOS / RN `.t`', () => {
  it('iOS: the generator and the page it writes carry the rule (12 px, the `.s` colour, .04em, capitals)', () => {
    expect(show('tools/lisans/uret.py')).toContain(RULE)
    expect(show('CryptoHighway/Resources/Lisanslar/lisanslar.html')).toContain(RULE)
  })
  it('the web label: 12 px, the version line’s colour (no 70 %), .04em; X197b’s nowrap template kept', () => {
    expect(PAGE).toContain("<span className={`" + LABEL_X215 + "${kind(c.tur).lang ? ' whitespace-nowrap' : ''}`} lang={kind(c.tur).lang}>")
    expect(PAGE).toContain('<span className="text-amber-dim tabular-nums">{c.surum}</span>')
    expect(PAGE).toMatch(/<div lang="en" className="[^"]*\btext-xs\b/)
    expect(PAGE).not.toMatch(/text-\[10px\] tracking-\[0\.15em\] text-amber-dim\/70/)
  })
})
