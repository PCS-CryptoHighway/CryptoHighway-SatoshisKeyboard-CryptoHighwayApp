// X201 — the origin label on the Open Source Licenses page is drawn in capitals, as on iOS and RN (one role, one look;
// iOS is the source). iOS `Resources/Lisanslar/lisanslar.html` and RN `assets/lisanslar/lisanslar.html` keep the
// generator's bytes («SPM», «bundled», «npm», «notice», «Maven») and draw them with `.t{text-transform:uppercase}`; the
// iOS X197 script gives a translated label its `lang`, so the capitals follow that language (KARAR 110 e: «GÖMÜLÜ»).
// The web does the same: the bytes (data + Onay 279 word) stay, the label element is CSS `uppercase`, and the capitals
// come from the element's language — the list is `lang="en"` (npm → NPM, css → CSS, font → FONT), the Turkish word
// carries `lang="tr"` (yazı tipi → YAZI TİPİ, never a dotless «TIPI»).
//   K1 iOS and RN draw the label in capitals (pinned at origin/sk); the iOS X197 script writes `lang` on a translated label.
//   K2 the web label element is `uppercase` and keeps `lang` for a translated word; the bytes do not change.
//   K3 what a reader sees, per language: EN NPM · CSS · FONT; TR NPM · CSS · YAZI TİPİ (the element's own language).
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { i18n } from '../src/i18n'

vi.mock('../src/components/layout/AppBar', () => ({ AppBar: () => null }))

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const RN = resolve(process.env.SK_RN_DIR ?? join(ROOT, '..', 'RN'))
const show = (dir: string, ref: string, path: string): string => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${dir} ${ref}:${path} cannot be read - the pin cannot be measured`)
  }
}
const IOS_REF = process.env.SK_IOS_REF ?? 'origin/sk'
const RN_REF = process.env.SK_RN_REF ?? 'origin/sk'
const veri = JSON.parse(readFileSync(join(ROOT, 'src/content/lisanslar/lisanslar.json'), 'utf8')) as { bilesenler: { tur: string }[] }
const LABEL = 'uppercase text-[10px] tracking-[0.15em] text-amber-dim/70'

describe('K1 · iOS and RN draw the origin label in capitals', () => {
  it('iOS lisanslar.html and RN lisanslar.html: `.t` is uppercase, the bytes stay lower case in the page', () => {
    const ios = show(IOS, IOS_REF, 'CryptoHighway/Resources/Lisanslar/lisanslar.html')
    const rn = show(RN, RN_REF, 'android/app/src/main/assets/lisanslar/lisanslar.html')
    for (const [name, h] of [['iOS', ios], ['RN', rn]] as const) {
      expect(h, name).toContain('.t{text-transform:uppercase;letter-spacing:.04em}')
      expect(h, name).toMatch(/<span class="t">(bundled|npm|notice)</)
    }
  })
  it('iOS X197 (sk-x197, when present): a translated label gets its `lang`, so CSS capitals follow that language', () => {
    let src: string
    try {
      src = show(IOS, process.env.SK_IOS_X197_REF ?? 'sk-x197', 'CryptoHighway/NewComponents/Sheets/OpenSourceLicensesSheet.swift')
    } catch {
      src = show(IOS, IOS_REF, 'CryptoHighway/NewComponents/Sheets/OpenSourceLicensesSheet.swift')
      expect(src).toContain('lisanslar')
      return
    }
    expect(src).toContain("setAttribute('lang',d)")
  })
})

describe('K2 · the web label', () => {
  it('the element is CSS `uppercase` and keeps `lang` for a translated word; the bytes are unchanged', () => {
    const page = readFileSync(join(ROOT, 'src/screens/Licenses.tsx'), 'utf8')
    // X197b: a translated label also never splits (`whitespace-nowrap`), the capitals class stays on every label.
    expect(page).toContain(`<span className={\`${LABEL}\${kind(c.tur).lang ? ' whitespace-nowrap' : ''}\`} lang={kind(c.tur).lang}>`)
    expect(page).not.toMatch(/toLocaleUpperCase|toUpperCase/)
    expect([...new Set(veri.bilesenler.map((b) => b.tur))].sort()).toEqual(['css', 'font', 'npm'])
    const en = JSON.parse(readFileSync(join(ROOT, 'src/i18n/en/account.json'), 'utf8')) as Record<string, string>
    const tr = JSON.parse(readFileSync(join(ROOT, 'src/i18n/tr/account.json'), 'utf8')) as Record<string, string>
    expect([en['legal.licensesKind.font'], tr['legal.licensesKind.font']]).toEqual(['font', 'yazı tipi'])
  })
})

describe('K3 · what the reader sees', () => {
  const render = async (lang: 'en' | 'tr') => {
    await i18n.changeLanguage(lang)
    const { Licenses } = await import('../src/screens/Licenses')
    return renderToStaticMarkup(createElement(Licenses))
  }
  afterAll(() => void i18n.changeLanguage('en'))
  // A CSS `uppercase` element is capitalised by its own language: its `lang`, else the nearest one (the list's "en").
  const seen = (h: string) =>
    [...h.matchAll(/<span class="([^"]*)"( lang="([a-z]+)")?>([^<]*)<\/span>/g)]
      // X197b: a translated label (it has a lang) carries whitespace-nowrap too; every other one is LABEL exactly.
      .filter((m) => m[1] === (m[3] ? `${LABEL} whitespace-nowrap` : LABEL))
      .map((m) => m[4]!.toLocaleUpperCase(m[3] ?? 'en'))
  const tally = (xs: string[]) => Object.fromEntries([...new Set(xs)].sort().map((x) => [x, xs.filter((y) => y === x).length]))
  const n = (tur: string) => veri.bilesenler.filter((b) => b.tur === tur).length

  it('EN: NPM · CSS · FONT, one per component', async () => {
    const s = seen(await render('en'))
    expect(s).toHaveLength(veri.bilesenler.length)
    expect(tally(s)).toEqual({ CSS: n('css'), FONT: n('font'), NPM: n('npm') })
  })
  it('TR: NPM · CSS (tool names, English) · YAZI TİPİ (Turkish capitals; no dotless «TIPI»)', async () => {
    const h = await render('tr')
    const s = seen(h)
    expect(s).toHaveLength(veri.bilesenler.length)
    expect(tally(s)).toEqual({ CSS: n('css'), NPM: n('npm'), 'YAZI TİPİ': n('font') })
    expect(s.join(' ')).not.toMatch(/TIPI/)
    expect(h.match(/<div lang="en"/g)?.length).toBe(2)
  })
})
