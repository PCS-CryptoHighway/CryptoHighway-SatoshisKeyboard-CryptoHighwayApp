// X151-web — the Open Source Licenses page (Profile › legal, next to Terms of Use and Privacy Policy). The list is
// generated (tools/lisans/uret.mjs, from what `vite build` ships); this file is the `acik_kaynak` guard in the web gate
// and pins the page, its entry point and the generated data's contract. RN twin: sk-x151-lisans 2f85d50f.
//   L1 the guard: `--dogrula` is green (red 0, and "not measured" is not green).
//   L2 the guard turns red on each drift, on a copy: lock closure · a new package import in src · output byte ·
//      vendored text · installed version · installed license file; no node_modules → not measured (2).
//   L3 lock closure: nested resolution first, workspace link, optional missing skipped, required missing named.
//   L4 package specifiers: from / side-effect / dynamic / CSS @import, scoped, relative and node: skipped.
//   L5 parcala: the standard Apache body is one shared link; a filled APPENDIX copyright stays; the template sentence
//      ("…as the copyright notice…") does not leak; text outside the body stays byte for byte.
//   L6 the data: every recorded component is on the page with ≥1 part; Apache-2.0 shared text = the vendored one; the
//      packages that ship no license file carry their upstream text; fonts and Tailwind CSS are listed.
//   L7 the page: title + one intro sentence EN and TR (TR read 278 bytes: the title ONAY, the intro the reader's
//      DÜZELT bytes); the list and texts are lang="en"; the route is lazy at /licenses; Profile's legal list links it
//      after Terms and Privacy; TR read 278 is on record (karne/web/x151-onay-278/okuma.json), what was read ships,
//      the ledger is empty and the named exception (BLOK_X151_ROWS, ledgerButX151) is gone.
//   L8 the flow (X177, RN twin sk-x177): a paragraph and a numbered/bulleted clause flow (hanging indent), a table / a
//      mixed-indent block / a rule line stays as written, CRLF flows, GPL copies without blank lines split, words lost
//      0 (the generator stops on a loss); the data carries no fixed line break in a flowing block and Apache §2–§9 are
//      clauses; the page draws a clause as marker + body side by side.
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { i18n } from '../src/i18n'
import { listedOrRead } from './helpers/tr-onay'
// @ts-expect-error -- plain ESM tool, no types
import * as lisans from '../tools/lisans/uret.mjs'

vi.mock('../src/components/layout/AppBar', () => ({ AppBar: () => null }))

type Dogrula = (o?: { kok?: string; tam?: boolean }) => [number, string[]]
const L = lisans as {
  dogrula: Dogrula
  kilitKapanisi: (k: unknown) => string[]
  paketBelirtecleri: (t: string) => { ad: string; css: boolean }[]
  parcala: (t: string) => ({ metin: string } | { ortak: string })[]
  bloklar: (t: string) => Blok[]
  blokMetni: (b: Blok[]) => string
  sozcukDenetimi: (t: string, b: Blok[]) => Blok[]
  KOK: string
}
type Blok = { t: 'p'; g: number; i: number; x: string } | { t: 'm'; g: number; m: string; x: string } | { t: 'v'; x: string; c?: boolean }
const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
type Kayit = { izi: Record<string, string>; bilesenler: { ad: string; surum: string; lisans: string; tur: string; dizin: string }[]; sayim: { bilesen: number; tur: Record<string, number> } }
type Veri = { bilesenler: { ad: string; surum: string; lisans: string; tur: string; parcalar: ({ bloklar: Blok[] } | { ortak: string })[] }[]; ortak: Record<string, Blok[]> }
const kayit = json<Kayit>('tools/lisans/kayit.json')
const veri = json<Veri>('src/content/lisanslar/lisanslar.json')

describe('L1 · the guard', () => {
  it('--dogrula is green on the tree (red 0; not measured is not green)', () => {
    expect(L.KOK).toBe(ROOT)
    const [kod, satir] = L.dogrula()
    expect(satir.join('\n')).toMatch(/bileşen/)
    expect(kod, satir.join('\n')).toBe(0)
  })
})

// A copy of what the guard reads; node_modules is a directory of links to the real packages, except `idb`, copied so
// a test can change it.
const TMP = mkdtempSync(join(tmpdir(), 'w-x151-'))
afterAll(() => rmSync(TMP, { recursive: true, force: true }))
let n = 0
function copy(): string {
  const k = join(TMP, `k${n++}`)
  for (const rel of ['package.json', 'package-lock.json', 'vite.config.ts', 'scripts/sk-core-alias.ts', 'packages/sk-core/package.json', 'tools/lisans', 'src', 'packages/sk-core/src']) {
    cpSync(join(ROOT, rel), join(k, rel), { recursive: true })
  }
  mkdirSync(join(k, 'node_modules'))
  for (const e of readdirSync(join(ROOT, 'node_modules'))) {
    if (e === 'idb') cpSync(join(ROOT, 'node_modules', e), join(k, 'node_modules', e), { recursive: true })
    else symlinkSync(join(ROOT, 'node_modules', e), join(k, 'node_modules', e))
  }
  return k
}
const edit = (k: string, rel: string, f: (s: string) => string) => writeFileSync(join(k, rel), f(readFileSync(join(k, rel), 'utf8')))

describe('L2 · the guard turns red on each drift (on a copy)', () => {
  it('the untouched copy is green', () => {
    expect(L.dogrula({ kok: copy() })[0]).toBe(0)
  })
  it('the lock closure changes (a new production dependency)', () => {
    const k = copy()
    edit(k, 'package-lock.json', (s) => {
      const l = JSON.parse(s)
      l.packages[''].dependencies['left-pad'] = '1.3.0'
      l.packages['node_modules/left-pad'] = { version: '1.3.0', license: 'WTFPL' }
      return JSON.stringify(l, null, 2)
    })
    const [kod, satir] = L.dogrula({ kok: k })
    expect(kod).toBe(1)
    expect(satir[0]).toMatch(/kilit/)
  })
  it('src imports an installed package the list did not ship', () => {
    const k = copy()
    writeFileSync(join(k, 'src/yeni.ts'), "import KeenSlider from 'keen-slider'\nexport default KeenSlider\n")
    const [kod, satir] = L.dogrula({ kok: k })
    expect(kod).toBe(1)
    expect(satir[0]).toMatch(/iceAktarim/)
  })
  it('the output JSON is edited by hand', () => {
    const k = copy()
    edit(k, 'src/content/lisanslar/lisanslar.json', (s) => s.replace('"MIT"', '"ISC"'))
    const [kod, satir] = L.dogrula({ kok: k })
    expect(kod).toBe(1)
    expect(satir.join('\n')).toMatch(/kayıttaki bayt değil/)
  })
  it('a vendored upstream text changes', () => {
    const k = copy()
    edit(k, 'tools/lisans/sabit/metin/fancy-canvas-LICENSE.txt', (s) => s.replace('2019', '2020'))
    const [kod, satir] = L.dogrula({ kok: k })
    expect(kod).toBe(1)
    expect(satir[0]).toMatch(/sabit/)
  })
  it('an installed package moves to another version', () => {
    const k = copy()
    edit(k, 'node_modules/idb/package.json', (s) => s.replace('"version": "7.1.1"', '"version": "7.1.2"'))
    const [kod, satir] = L.dogrula({ kok: k })
    expect(kod).toBe(1)
    expect(satir.join('\n')).toMatch(/idb: kurulu 7\.1\.2, listede 7\.1\.1/)
  })
  it("an installed package's license file changes", () => {
    const k = copy()
    edit(k, 'node_modules/idb/LICENSE', (s) => `${s}\nextra\n`)
    const [kod, satir] = L.dogrula({ kok: k })
    expect(kod).toBe(1)
    expect(satir.join('\n')).toMatch(/idb@7\.1\.1: lisans dosyası değişti/)
  })
  it('no node_modules: the installed half is not measured (2), never green', () => {
    const k = copy()
    rmSync(join(k, 'node_modules'), { recursive: true, force: true })
    const [kod, satir] = L.dogrula({ kok: k })
    expect(kod).toBe(2)
    expect(satir.join('\n')).toMatch(/ölçülemedi/)
  })
})

describe('L3 · lock closure', () => {
  it('nested first, then up; links followed; optional missing skipped; required missing named', () => {
    const lock = {
      packages: {
        '': { dependencies: { a: '1', w: '0.1.0' }, optionalDependencies: { gone: '1' } },
        'node_modules/a': { version: '1.0.0', dependencies: { b: '^2' }, peerDependencies: { c: '1', d: '1' }, peerDependenciesMeta: { d: { optional: true } } },
        'node_modules/a/node_modules/b': { version: '2.1.0' },
        'node_modules/b': { version: '3.0.0' },
        'node_modules/c': { version: '1.2.0', dependencies: { b: '3', x: '1' } },
        'node_modules/w': { resolved: 'packages/w', link: true },
        'packages/w': { version: '0.1.0', dependencies: { b: '3' } },
      },
    }
    expect(L.kilitKapanisi(lock)).toEqual([
      'node_modules/a/node_modules/b@2.1.0',
      'node_modules/a@1.0.0',
      'node_modules/b@3.0.0',
      'node_modules/c@1.2.0',
      'node_modules/w -> packages/w',
      'packages/w@0.1.0',
      'x (kilitte yok)',
    ])
  })
})

describe('L4 · package specifiers', () => {
  it('reads from / side-effect / dynamic / CSS @import; skips relative and node:', () => {
    const src = [
      "import { a } from 'react'",
      "import '@fontsource/cinzel/700.css'",
      "const m = await import('lightweight-charts')",
      "export * from '@tanstack/react-router'",
      "import x from './yerel'",
      "import fs from 'node:fs'",
      '@import "tailwindcss";',
      "@import '../theme/tokens.css';",
    ].join('\n')
    expect(L.paketBelirtecleri(src)).toEqual([
      { ad: 'react', css: false },
      { ad: '@fontsource/cinzel', css: true },
      { ad: 'lightweight-charts', css: false },
      { ad: '@tanstack/react-router', css: false },
      { ad: 'tailwindcss', css: true },
    ])
  })
})

describe('L5 · parcala', () => {
  const apache = read('tools/lisans/sabit/metin/Apache-2.0.txt')
  it('the vendored Apache text is one shared link', () => {
    expect(L.parcala(apache)).toEqual([{ ortak: 'Apache-2.0' }])
  })
  it('a filled APPENDIX copyright stays; the template sentence does not leak; outside text stays', () => {
    const filled = apache.replace('Copyright [yyyy] [name of copyright owner]', 'Copyright 2023 TradingView, Inc.')
    const t = `Preface line.\n\n${filled}\n----\nBSD part\n`
    const p = L.parcala(t)
    // The apache.org text opens with a blank line, so the preface keeps it (bytes outside the body are not trimmed).
    expect(p).toEqual([{ metin: 'Preface line.\n\n\n' }, { ortak: 'Apache-2.0' }, { metin: 'Copyright 2023 TradingView, Inc.\n' }, { metin: '\n----\nBSD part\n' }])
    expect(JSON.stringify(p)).not.toMatch(/printed page/)
  })
})

describe('L6 · the data', () => {
  it('every recorded component is on the page, each with a text or a shared link', () => {
    expect(kayit.sayim.bilesen).toBe(kayit.bilesenler.length)
    expect(kayit.bilesenler.length).toBeGreaterThanOrEqual(68)
    const sayfa = new Map(veri.bilesenler.map((b) => [`${b.ad}@${b.surum}`, b]))
    for (const b of kayit.bilesenler) {
      const s = sayfa.get(`${b.ad}@${b.surum}`)
      expect(s, b.ad).toBeDefined()
      expect(s!.lisans).toBe(b.lisans)
      expect(s!.parcalar.length, b.ad).toBeGreaterThan(0)
    }
    expect(veri.bilesenler.length).toBe(kayit.bilesenler.length)
  })
  it('Apache-2.0 shared text = the vendored apache.org text word for word; every Apache component links it', () => {
    const words = (t: string) => t.split(/\s+/).filter(Boolean)
    expect(words(L.blokMetni(veri.ortak['Apache-2.0']!))).toEqual(words(read('tools/lisans/sabit/metin/Apache-2.0.txt')))
    for (const b of veri.bilesenler.filter((x) => x.lisans === 'Apache-2.0')) expect(b.parcalar.some((p) => 'ortak' in p && p.ortak === 'Apache-2.0'), b.ad).toBe(true)
  })
  it('the packages that ship no license file carry their upstream text', () => {
    const text = (ad: string) => veri.bilesenler.find((b) => b.ad === ad)!.parcalar.map((p) => ('bloklar' in p ? L.blokMetni(p.bloklar) : `[${p.ortak}]`)).join('\n')
    for (const ad of ['firebase', '@firebase/app', '@firebase/auth', '@firebase/component', '@firebase/logger', '@firebase/util']) {
      expect(text(ad), ad).toMatch(/licensed under Apache-2\.0 apart from the protobuf library/)
      expect(text(ad), ad).toMatch(/\[Apache-2\.0\]/)
    }
    expect(text('fancy-canvas')).toMatch(/^Copyright \(c\) 2019 TradingView, Inc/)
    expect(text('react-remove-scroll-bar')).toMatch(/Copyright \(c\) 2025 Anton Korzunov/)
    expect(text('lightweight-charts')).toMatch(/TradingView Lightweight Charts™/)
  })
  it('the fonts and the Tailwind CSS that ship are listed', () => {
    const tur = Object.fromEntries(kayit.bilesenler.map((b) => [b.ad, `${b.tur} ${b.lisans}`]))
    expect(tur['@fontsource/cinzel']).toBe('font OFL-1.1')
    expect(tur['@fontsource/jetbrains-mono']).toBe('font OFL-1.1')
    expect(tur.tailwindcss).toBe('css MIT')
    expect(kayit.bilesenler.every((b) => !b.ad.startsWith('@ch/'))).toBe(true)
  })
})

describe('L7 · the page', () => {
  const render = async (lang: 'en' | 'tr') => {
    await i18n.changeLanguage(lang)
    const { Licenses } = await import('../src/screens/Licenses')
    return renderToStaticMarkup(createElement(Licenses))
  }
  afterAll(() => void i18n.changeLanguage('en'))
  it('title and one intro sentence, EN and TR (TR read 278 bytes); the list stays English', async () => {
    const en = await render('en')
    expect(en).toContain('>Open Source Licenses</h1>')
    expect(en).toContain('This app includes open-source software. Each component&#x27;s license and copyright notice are listed below.')
    const tr = await render('tr')
    expect(tr).toContain('>Açık Kaynak Lisansları</h1>')
    expect(tr).toContain('Bu uygulama açık kaynak yazılım içerir. Her bileşenin lisansı ve telif hakkı bildirimi aşağıda yer alır.')
    expect(tr.match(/<div lang="en"/g)?.length).toBe(2)
    expect(tr).toContain('id="lisans-Apache-2.0"')
    for (const b of kayit.bilesenler) expect(tr).toContain(`>${b.ad.replace(/&/g, '&amp;')}</span>`)
  })
  it('route /licenses is lazy; Profile links it after Terms and Privacy', () => {
    expect(read('src/router.tsx')).toMatch(/path: '\/licenses',\n {2}component: lazyRouteComponent\(\(\) => import\('\.\/screens\/Licenses'\), 'Licenses'\)/)
    expect(read('src/router.tsx')).toMatch(/\n {2}licensesRoute,\n/)
    const p = read('src/screens/Profile.tsx')
    const legal = p.slice(p.indexOf('function LegalSection'), p.indexOf('function GuestName'))
    expect(legal).toMatch(/LEGAL_PAGES\.map[\s\S]*<Link className=\{row\} to="\/licenses">\s*<span className="min-w-0 truncate">\{t\('legal\.licenses'\)\}<\/span>/)
    expect(p).toContain("const LEGAL_PAGES = ['terms', 'privacy'] as const")
  })
  it('TR read 278 approved both rows: the record is what ships; the ledger is empty, the exception gone', () => {
    type Row = { id: string; hukum: string; en: string; tr: string; sha256: string; sha256_en: string }
    const r = json<{ kaynak: string; anlik: string; satirlar: Row[] }>('karne/web/x151-onay-278/okuma.json')
    expect(r.kaynak).toMatch(/^DENETIM-TR-ONAY-278\.md /)
    expect(r.satirlar.map((x) => x.id)).toEqual(['account:legal.licenses', 'account:legal.licensesIntro'])
    const sha12 = (v: string) => createHash('sha256').update(v, 'utf8').digest('hex').slice(0, 12)
    // The reader's sha256[:12] (DENETIM-TR-ONAY-278.md): title EN 2e6abab7cf7b · TR 669722a7e908; intro (DÜZELT
    // bytes) EN 6c012a2ddb4b · TR bb562de7474e.
    expect(r.satirlar.map((x) => `${x.sha256_en} ${x.sha256}`)).toEqual(['2e6abab7cf7b 669722a7e908', '6c012a2ddb4b bb562de7474e'])
    const en = json<Record<string, string>>('src/i18n/en/account.json')
    const tr = json<Record<string, string>>('src/i18n/tr/account.json')
    for (const x of r.satirlar) {
      const k = x.id.split(':')[1]!
      expect(x.hukum, x.id).toBe('ONAY')
      expect(en[k], x.id).toBe(x.en)
      expect(tr[k], x.id).toBe(x.tr)
      expect(sha12(en[k]!), x.id).toBe(x.sha256_en)
      expect(sha12(tr[k]!), x.id).toBe(x.sha256)
      expect(listedOrRead('account', k), x.id).toBe(true)
    }
    expect(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')).toEqual({})
    expect(json<Record<string, string[]>>('src/i18n/tr-pending.json').account).toEqual([])
    expect(read('tests/helpers/tr-onay.ts')).not.toMatch(/BLOK_X151_ROWS|ledgerButX151/)
  })
})

describe('L8 · the flow (X177)', () => {
  const L_ = ' that is long enough to have been wrapped'
  it('paragraphs and clauses flow; tables, rule lines and mixed indents stay; words lost 0', () => {
    const r = [
      `Para one line${L_}\nwraps here.`,
      `   same indent${L_}\n   flows too`,
      '  mixed indent first line that is long enough to have been wrapped\n      indent\n    stays',
      '- item one\n- item two',
      '   2. Grant of Copyright License. Subject to the terms and conditions of\n      this License, each Contributor hereby grants to You a perpetual,\n      worldwide license.',
      '   4. Redistribution. You may reproduce and distribute copies, provided\n      that You meet the following conditions:\n\n      (a) You must give any other recipients a copy of this License; and\n\n      (b) You must cause any modified files to carry prominent notices\n          stating that You changed the files; and',
      `CRLF line one${L_}\r\nflows on Windows.\r\n\r\nNext para.`,
      'Above the rule a long line that keeps going on\n----------------------------------------\nLicense for third_party/x:',
      'Component name for the table   Version   License   Notes\nfoo                             1.0       MIT       none',
      `  First paragraph of a GPL copy starts indented${L_}\nand wraps to column zero here.\n  Second paragraph starts indented again${L_}\nwith no blank line before it.`,
      '    b) in the case of each subsequent Contributor:\n        i) changes to the Program, and\n        ii) additions to the Program;',
      '1.1\t"Applicable Patent Rights" mean:  (a) in the case where Apple is the grantor\nof rights, (i) claims of patents that are now or hereafter acquired.',
    ].map((t) => L.sozcukDenetimi(t, L.bloklar(t)))
    expect(r[0]).toEqual([{ t: 'p', g: 0, i: 0, x: `Para one line${L_} wraps here.` }])
    expect(r[1]).toEqual([{ t: 'p', g: 0, i: 0, x: `same indent${L_} flows too` }])
    expect(r[2]).toEqual([{ t: 'v', x: 'mixed indent first line that is long enough to have been wrapped\n    indent\n  stays' }])
    expect(r[3]).toEqual([{ t: 'm', g: 0, m: '-', x: 'item one' }, { t: 'm', g: 0, m: '-', x: 'item two' }])
    expect(r[4]).toEqual([{ t: 'm', g: 0, m: '2.', x: 'Grant of Copyright License. Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide license.' }])
    expect(r[5]).toEqual([
      { t: 'm', g: 0, m: '4.', x: 'Redistribution. You may reproduce and distribute copies, provided that You meet the following conditions:' },
      { t: 'm', g: 3, m: '(a)', x: 'You must give any other recipients a copy of this License; and' },
      { t: 'm', g: 3, m: '(b)', x: 'You must cause any modified files to carry prominent notices stating that You changed the files; and' },
    ])
    expect(r[6]).toEqual([{ t: 'p', g: 0, i: 0, x: `CRLF line one${L_} flows on Windows.` }, { t: 'p', g: 0, i: 0, x: 'Next para.' }])
    expect(r[7]).toEqual([
      { t: 'p', g: 0, i: 0, x: 'Above the rule a long line that keeps going on' },
      { t: 'v', c: true, x: '----------------------------------------' },
      { t: 'p', g: 0, i: 0, x: 'License for third_party/x:' },
    ])
    expect(r[8]).toEqual([{ t: 'v', x: 'Component name for the table   Version   License   Notes\nfoo                             1.0       MIT       none' }])
    expect(r[9]).toEqual([
      { t: 'p', g: 0, i: 2, x: `First paragraph of a GPL copy starts indented${L_} and wraps to column zero here.` },
      { t: 'p', g: 0, i: 2, x: `Second paragraph starts indented again${L_} with no blank line before it.` },
    ])
    expect(r[10]).toEqual([
      { t: 'm', g: 0, m: 'b)', x: 'in the case of each subsequent Contributor:' },
      { t: 'm', g: 4, m: 'i)', x: 'changes to the Program, and' },
      { t: 'm', g: 4, m: 'ii)', x: 'additions to the Program;' },
    ])
    expect(r[11]).toEqual([{ t: 'm', g: 0, m: '1.1', x: '"Applicable Patent Rights" mean:  (a) in the case where Apple is the grantor of rights, (i) claims of patents that are now or hereafter acquired.' }])
  })
  it('a lost word stops the generator', () => {
    const t = 'one two\nthree four'
    const b = L.bloklar(t)
    b[0]!.x = b[0]!.x.replace(/\sthree/, '')
    expect(() => L.sozcukDenetimi(t, b)).toThrow(/^akış sözcük kaybetti \(4 → 3\) ilk sapma #2/)
  })
  it('the data flows: no fixed line break in a flowing block; Apache §2–§9 are clauses, (a)–(d) nested', () => {
    const hepsi = [...veri.bilesenler.flatMap((b) => b.parcalar.flatMap((p) => ('bloklar' in p ? p.bloklar : []))), ...Object.values(veri.ortak).flat()]
    const akan = hepsi.filter((b) => b.t !== 'v')
    expect(akan.length).toBeGreaterThan(400)
    expect(akan.filter((b) => b.x.includes('\n'))).toEqual([])
    const apache = veri.ortak['Apache-2.0']!
    expect(apache.filter((b) => b.t === 'm' && b.g === 0).map((b) => (b as { m: string }).m)).toEqual(['1.', '2.', '3.', '4.', '5.', '6.', '7.', '8.', '9.'])
    expect(apache.filter((b) => b.t === 'm' && b.g === 3).map((b) => (b as { m: string }).m)).toEqual(['(a)', '(b)', '(c)', '(d)'])
    expect(apache.filter((b) => b.t === 'v')).toEqual([{ t: 'v', x: expect.stringMatching(/^ *Apache License\n *Version 2\.0, January 2004\nhttp:\/\/www\.apache\.org\/licenses\/$/) }])
  })
  it('the page draws a clause as marker + body side by side, the nested one indented', async () => {
    await i18n.changeLanguage('en')
    const { Licenses } = await import('../src/screens/Licenses')
    const html = renderToStaticMarkup(createElement(Licenses))
    expect(html).toMatch(/<div class="flex break-words [^"]*"><span class="min-w-\[2\.5ch\] flex-none pr-\[1ch\]">2\.<\/span><span class="min-w-0">Grant of Copyright License\. Subject to the terms and conditions of this License, each Contributor/)
    expect(html).toMatch(/<div class="flex break-words [^"]*" style="margin-left:1\.5ch"><span class="min-w-\[2\.5ch\] flex-none pr-\[1ch\]">\(a\)<\/span>/)
    expect(html).toMatch(/<pre class="overflow-hidden whitespace-pre [^"]*">-{20,}<\/pre>/)
    // As written is never re-wrapped (that was the comb): it scrolls sideways inside itself.
    expect(html).toMatch(/<pre class="overflow-x-auto whitespace-pre font-mono [^"]*"> *Apache License\n/)
  })
})
