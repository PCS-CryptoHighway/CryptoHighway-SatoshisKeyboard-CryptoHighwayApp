import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import ts from 'typescript'
import map from '../src/i18n/surface-map.json'
import { INFO, infoEntry, type InfoId } from '../src/content/info'
import { NAMESPACES, SURFACE_CHANGED, resources, setLang } from '../src/i18n'
import { BRAND_PATTERN, BRAND_PATTERN_SHOUT, KEEP, PROTOTYPE_PATTERN, surfaceText } from '../src/i18n/surface'
import { parseCommand } from '@ch/sk-core/rules/agent'

// Product-surface guard (KARAR 22 brand names, KARAR 24 "prototype" and the live-language words of K6). What the
// player can read is checked after the wording table ran: every catalog string in EN and TR, every info sheet
// field as drawn, and every string written in the source code. (The decision line is no longer mirrored or drawn
// since W-izi: a builder note; tests/kaynak-izi.test.ts holds the drawn sheet to that.)

const LANGS = ['en', 'tr'] as const
const BRAND = new RegExp(BRAND_PATTERN.source, 'g')
const BRAND_SHOUT = new RegExp(BRAND_PATTERN_SHOUT.source, 'g')
const PROTO = new RegExp(PROTOTYPE_PATTERN.source, 'gi')
const INFO_KEEP = LANGS.flatMap((l) => Object.entries(KEEP[l]).flatMap(([id, k]) => (id.startsWith('info:') ? k.allow : [])))

const strip = (text: string, allow: readonly string[] = []) => allow.reduce((s, phrase) => s.split(phrase).join(' '), text)

function leaks(pattern: RegExp, skipBrands = true): string[] {
  const found: string[] = []
  for (const lang of LANGS) {
    for (const ns of NAMESPACES) {
      if (skipBrands && ns === 'brands') continue
      for (const [key, value] of Object.entries(resources[lang][ns] ?? {})) {
        const text = strip(value, KEEP[lang][`${ns}:${key}`]?.allow)
        for (const m of text.match(pattern) ?? []) found.push(`${lang} ${ns}:${key} → ${m}`)
      }
    }
  }
  return found
}

// Source strings the player can see: comments removed, identifiers are lower case and never match.
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(name) ? [path] : []
  })
}
const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1').replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
// @ch/sk-core ships inside the same product (the web bundles its source), so its source is read too.
const SOURCES = ['src', 'packages/sk-core/src'].flatMap(sourceFiles).map((file) => ({ file, raw: readFileSync(file, 'utf8'), text: withoutComments(readFileSync(file, 'utf8')) }))

// KARAR 22 (c): outside the brand set. Asset name "Jupiter" for JUP and the price source label.
const SOURCE_KEEP: Record<string, { why: string; allow: string[] }> = {
  'packages/sk-core/src/config/arcade-markets.ts': { why: 'asset name + dataSource', allow: ["name: 'Jupiter'", "source: 'Jupiter · SPCX'", "source: 'Jupiter'"] },
  'packages/sk-core/src/config/markets.ts': { why: 'asset name', allow: ["name: 'Jupiter'"] },
  'packages/sk-core/src/rules/community.ts': { why: 'dataSource', allow: ['Jupiter verified'] },
}
// KARAR 24: the presenter panel is a separate tool, not the product (its scene list, config/scenes.ts, is
// imported by the presenter alone; checked below). `landing.prototype` is an info id owned by the Server
// (never drawn); surface.ts is the table machinery itself.
const PRESENTER = /^src\/presenter\/|^packages\/sk-core\/src\/config\/scenes\.ts$|^src\/i18n\/surface\.ts$/
const PROTO_IDS = ['landing.prototype']

describe('KARAR 22 · no third-party brand name on the product surface', () => {
  it('catalog strings, EN and TR, after the wording table (a label in capitals included)', () => {
    expect(leaks(BRAND)).toEqual([])
    expect(leaks(BRAND_SHOUT)).toEqual([])
  })

  it('info sheets as drawn, every field, EN and TR (no decision line: a builder note, never drawn)', () => {
    const found: string[] = []
    for (const lang of LANGS) {
      setLang(lang)
      for (const id of Object.keys(INFO) as InfoId[]) {
        const e = infoEntry(id)
        const fields = [e.title, e.what, ...e.how, e.inGame, ...(e.tradeoffs ?? [])]
        // A TR sheet shows English where the key is pending, so both languages' kept phrases apply.
        for (const f of fields) if (BRAND_PATTERN.test(strip(f, INFO_KEEP)) || BRAND_PATTERN_SHOUT.test(strip(f, INFO_KEEP))) found.push(`${lang} ${id} → ${f}`)
      }
    }
    setLang('en')
    expect(found).toEqual([])
  })

  it('strings written in the source code', () => {
    const found: string[] = []
    for (const { file, text } of SOURCES) {
      for (const m of strip(text, SOURCE_KEEP[file]?.allow).match(BRAND) ?? []) found.push(`${file} → ${m}`)
    }
    expect(found).toEqual([])
  })

  it('every kept phrase is still there (a stale exception fails, it does not linger)', () => {
    for (const lang of LANGS) {
      for (const [id, keep] of Object.entries(KEEP[lang])) {
        const [ns, key] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]
        const raw = resources[lang][ns]?.[key]
        expect(raw, `${lang} ${id}`).toBeDefined()
        expect(['dataSource', 'sourceTrail', 'legal'], `${lang} ${id}`).toContain(keep.why)
        for (const phrase of keep.allow) expect(raw, `${lang} ${id}`).toContain(phrase)
      }
    }
    for (const [file, keep] of Object.entries(SOURCE_KEEP)) {
      const text = SOURCES.find((s) => s.file === file)?.text
      for (const phrase of keep.allow) expect(text, file).toContain(phrase)
    }
  })

  it('each role has one name per language, used by every rule', () => {
    expect(Object.keys(resources.tr.brands!).sort()).toEqual(Object.keys(resources.en.brands!).sort())
    for (const lang of LANGS) {
      for (const [pattern, to] of map.rules[lang]) {
        for (const [, role] of to!.matchAll(/\{([\w.]+)\}/g)) expect(resources[lang].brands, `${lang} ${pattern} → {${role}}`).toHaveProperty([role!])
      }
      for (const word of Object.values(resources[lang].brands!)) expect(word).not.toMatch(BRAND_PATTERN)
    }
  })

  it('the table changes the text, not the placeholders', () => {
    // The mirrored Server sheets come already worded (sk-marka); the web catalogs still need the table in English.
    expect(SURFACE_CHANGED.en).toBeGreaterThan(0)
    const roles = resources.en.brands!
    expect(surfaceText('Scan with Jupiter Mobile', 'en', roles)).toBe('Scan with a mobile wallet')
    expect(surfaceText('JUPITER PERPS · FLOW', 'en', roles)).toBe('LEVERAGED FLOW')
    expect(surfaceText('Kora pays {{fee}}.', 'en', roles)).toBe('The network-fee payer pays {{fee}}.')
    expect(surfaceText('Talep etmek yalnız Jupiter Mobile\'da çalışır.', 'tr', resources.tr.brands!)).toBe('Talep etmek yalnız mobil cüzdanda çalışır.')
    expect(surfaceText('prices from Jupiter', 'en', roles, ['prices from Jupiter'])).toBe('prices from Jupiter')
  })

  it('rules are case-sensitive like the Server dictionary: Turkish "kora döner" (kor = ember) stays', () => {
    const tr = resources.tr.brands!
    expect(surfaceText('30. dakikada her deneme klavyesi kora döner.', 'tr', tr)).toBe('30. dakikada her deneme klavyesi kora döner.')
    expect(surfaceText('Kora üzerinden ödenir.', 'tr', tr)).toBe('Ağ ücreti ödeyicisi üzerinden ödenir.')
    // The mirrored Server sheets say it, and the table leaves it alone.
    expect(resources.tr.info!['trial.end.what']).toContain('kora döner')
    expect(resources.tr.info!['trial.path.how.2']).toContain('kora döner')
    // A label written in capitals is still the brand.
    expect(surfaceText('IN PHANTOM', 'en', resources.en.brands!)).toBe('IN YOUR WALLET')
    expect(surfaceText('GIFT H2O · JUPITER SEND', 'en', resources.en.brands!)).toBe('GIFT H2O')
  })

  it('the web table holds every Server brand rule, in the Server order', () => {
    // Server src/content/sk/marka/sozluk.json › kurallar at sk-marka 86ee3f2b: EN 41, TR 24; the web adds its own rules after them.
    // None since W-izi: K6's two product-line rules ('the simulated order book', 'simulated with virtual dollars') went
    // idle when the product line stopped being mirrored (a builder note), and an idle rule does not linger.
    const k6 = { en: [] as string[], tr: [] as string[] }
    for (const lang of LANGS) {
      const own = map.rules[lang].filter(([p]) => k6[lang].includes(p!))
      expect(own.map(([p]) => p)).toEqual(k6[lang])
      expect(map.rules[lang].slice(map.rules[lang].length - own.length)).toEqual(own)
    }
    expect(map.rules.en.length - k6.en.length).toBe(41)
    expect(map.rules.tr.length - k6.tr.length).toBe(24)
    expect(map.rules.en).toContainEqual(['\\bin Phantom too\\b', 'in your wallet app too'])
    expect(map.rules.tr).toEqual(expect.arrayContaining([["Jupiter['’]daki", '{perpsVenue}daki'], ["Phantom['’]da da\\b", 'cüzdan uygulamanda da'], ['Jupiter Send', '{giftSend}'], ["Jupiter Perps['’]in", '{perpsVenue}nın']]))
  })

  it('the real-swap examples the player is told to type still reach the real-swap path', () => {
    const ctx = { lang: 'en' as const, leverage: 5, keyboardName: 'Test' }
    for (const lang of LANGS) {
      for (const text of [resources[lang].agent?.['realTx.how'], resources[lang].info?.['agent.realtx.how.0']]) {
        const examples = [...(text ?? '').matchAll(/"([^"]+)"/g)].map((m) => m[1]!)
        if (lang === 'en') expect(examples.length).toBeGreaterThan(0)
        for (const ex of examples) expect(parseCommand(ex, ctx).action?.type, `${lang}: ${ex}`).toBe('realtx')
      }
    }
  })
})

describe('KARAR 24 · "prototype" is not a name for the product', () => {
  it('catalog strings, EN and TR, after the wording table', () => {
    expect(leaks(PROTO, false)).toEqual([])
  })

  it('info sheets as drawn (no decision line: a builder note, never drawn)', () => {
    const found: string[] = []
    for (const lang of LANGS) {
      setLang(lang)
      for (const id of Object.keys(INFO) as InfoId[]) {
        const e = infoEntry(id)
        for (const f of [e.title, e.what, ...e.how, e.inGame, ...(e.tradeoffs ?? [])]) if (PROTOTYPE_PATTERN.test(f)) found.push(`${lang} ${id} → ${f}`)
      }
    }
    setLang('en')
    expect(found).toEqual([])
  })

  it('strings written in the source code (presenter excepted)', () => {
    const found: string[] = []
    for (const { file, text } of SOURCES) {
      if (PRESENTER.test(file)) continue
      for (const m of strip(text, PROTO_IDS).match(PROTO) ?? []) found.push(`${file} → ${m}`)
    }
    expect(found).toEqual([])
  })

  it('the landing strip and the top-bar badge say what the build is', () => {
    for (const lang of LANGS) {
      expect(resources[lang].landing!.strip).toMatch(/VIRTUAL\s\$|Virtual\s\$/u)
      expect(resources[lang].appbar!['badge.virtual']).toBe('VIRTUAL $')
      expect(resources[lang].appbar).not.toHaveProperty('prototype')
    }
    expect(resources.en.info!['landing.prototype.title']).toBe('Live Data · Virtual $')
    expect(resources.tr.info!['landing.prototype.title']).toBe('Canlı veri · Sanal $')
  })
})

// ---- K6 · live language (KARAR 24 language: "VIRTUAL $", "Live prices"; DENETIM-WEB X4) ----------------------------
// demo / simulated / fake / mock / prototype (+ the "sim" short form and the Turkish forms) where the player can read
// them. The product is named for what it is; a part that is missing says so on its own element (KARAR 24 c).
// A word stays only with its reason, as an exact phrase, and a phrase that disappears fails the run (it never lingers):
//   threat    names what the game defends against; it does not describe the game
//   negation  says the game has none of it
//   generated an honest label on content this web build still generates. Taking the word away would hide that
//             (KARAR 24 b: "durum neyse o söylenir"); the owner who closes it is named, and the word goes with the content
//   simOnly   drawn only behind SIM_CROWD (KARAR 21): never in a build; the gate is checked below
//   term      a market term about the real market, not about the game (Train lesson "Breakout: real or fake?")
// Word edges by letter, not by \b: Turkish \"İsim\" (name) is not \"sim\".
const LIVE = /(?<!\p{L})(?:demos?|sim|fak(?:e|ed|es|ing)|mock\p{L}*)(?!\p{L})|simulat|simül|sahte|prototyp|prototip/giu

type LiveKeep = { why: 'threat' | 'negation' | 'generated' | 'simOnly' | 'term'; allow: string[]; owner?: string; gate?: RegExp; file?: string }
const MANIP = 'synthetic manipulation market (sim/manip-market.ts): KAYNAK İZİ EKT800A0 · DURUM K9 açık (1) — KARAR 21 path, closes when the screen reads the server market'
const LIVE_KEEP: Record<'en' | 'tr', Record<string, LiveKeep>> = {
  en: {
    'info:craft.trial.how.1': { why: 'threat', allow: ['fake accounts'] },
    'info:trial.unlock.how.2': { why: 'threat', allow: ['fake accounts'] },
    'terminal:intro.trial.body': { why: 'threat', allow: ['fake accounts'] },
    'info:wallet.nfts.how.1': { why: 'negation', allow: ['no fake discounts'] },
    'info:train.ders.p03.title': { why: 'term', allow: ['real or fake?'] },
    'manipulation:chart.simBadge': { why: 'generated', allow: ['SIM'], owner: MANIP },
    'transparency:eyebrow': { why: 'simOnly', allow: ['DEMO DATA'], file: 'src/screens/Transparency.tsx', gate: /if \(!SIM_CROWD\) return null[\s\S]*if \(!model \|\| !addresses\) \{[\s\S]*?\n {2}\}[\s\S]*t\('eyebrow', \{ day: DEMO_DAY \}\)/ },
    'transparency:addresses': { why: 'simOnly', allow: ['demo accounts'], file: 'src/screens/Transparency.tsx', gate: /if \(!SIM_CROWD\) return null[\s\S]*if \(!model \|\| !addresses\) \{[\s\S]*?\n {2}\}[\s\S]*t\('addresses'\)/ },
    // W6-topluluk (2026-10-02): the invite screen reads the game server; its demo friend and demo claim left with
    // their keys (growth:invite.tryDemo, growth:gift.friendClaims), so their two simOnly entries left too.
  },
  tr: {
    'info:craft.trial.how.1': { why: 'threat', allow: ['sahte hesap'] },
    'info:trial.unlock.how.2': { why: 'threat', allow: ['sahte hesaplara'] },
    'info:wallet.nfts.how.1': { why: 'negation', allow: ['sahte indirim'] },
    'info:train.ders.p03.title': { why: 'term', allow: ['gerçek mi, sahte mi?'] },
  },
}
const LIVE_SOURCE_KEEP: Record<string, LiveKeep> = {
  'packages/sk-core/src/rules/manip-market.ts': {
    why: 'generated',
    owner: MANIP,
    allow: ['Sim KEYS', '1 sim KEYS = 100,000,000 sim key', 'Sim H2O', '1 sim H2O', 'Sim gold', '100 sim gold', 'Sim Paragon keyboard', 'floor of one sim Paragon keyboard NFT', 'Sim Primal Ancient Legendary keyboard', 'floor of one sim Primal Ancient Legendary keyboard NFT', 'Sim relic cosmetic', 'floor of one sim relic cosmetic NFT'],
  },
  'src/content/info/live/growth.ts': { why: 'generated', owner: MANIP, allow: ['Sim price'] },
  // src/store is the H session's file (core store); its toast says the same as the screen until the market is real.
  'src/store/engine.ts': { why: 'generated', owner: `${MANIP} · file of the H session (src/store)`, allow: ['Margin lost. The forced close hit the simulated book.', ' in the simulated market'] },
  'packages/sk-core/src/rules/events.ts': {
    why: 'generated',
    owner: 'generated sports and economics events (demoMarkets): K4 / DURUM K9 açık (2) — KARAR 21 path; header and note already say IN-GAME',
    allow: ['Demo inflation print above 3.0%?', 'A demo economic release with a simulated result.', 'Demo rate decision: rates held?', 'A demo central bank meeting with a simulated result.', 'A demo match with a simulated result.'],
  },
  // The chat crowd lines run only behind SIM_CROWD; tests/crowd-gate.test.ts proves the chat generators are empty in the product run.
  'packages/sk-core/src/rules/chat.ts': { why: 'simOnly', allow: ['sKEYS pumping on the sim market'] },
}

// Text the player can read in a source file: string literals, template text and JSX text. A single token with
// a dot, colon, slash, underscore or dash is an identifier (an i18n key, a market symbol, a storage key), not text.
const identifierLike = (s: string) => !/\s/.test(s) && /[.:/_-]/.test(s)
const TEXTS = new Map<string, string[]>()
function sourceTexts(file: string, raw: string): string[] {
  const cached = TEXTS.get(file)
  if (cached) return cached
  const sf = ts.createSourceFile(file, raw, ts.ScriptTarget.ES2022, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const out: string[] = []
  const visit = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)) {
      if (!identifierLike(n.text)) out.push(n.text)
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  TEXTS.set(file, out)
  return out
}
// Parsing every source file takes seconds on a loaded machine; the parse is shared, the time limit generous.
const AST_TIMEOUT = 60_000

function liveLeaks(text: string, allow: readonly string[] = []): string[] {
  return strip(text, allow).match(LIVE) ?? []
}

describe('K6 · live language: no demo, simulated, fake, mock or prototype on the product surface', () => {
  it('catalog strings, EN and TR, after the wording table', () => {
    const found: string[] = []
    for (const lang of LANGS) {
      for (const ns of NAMESPACES) {
        for (const [key, value] of Object.entries(resources[lang][ns] ?? {})) {
          for (const m of liveLeaks(value, LIVE_KEEP[lang][`${ns}:${key}`]?.allow)) found.push(`${lang} ${ns}:${key} → ${m}`)
        }
      }
    }
    expect(found).toEqual([])
  })

  it('info sheets as drawn, every field, EN and TR (no decision line: a builder note, never drawn)', () => {
    const allow = LANGS.flatMap((l) => Object.entries(LIVE_KEEP[l]).flatMap(([id, k]) => (id.startsWith('info:') ? k.allow : [])))
    const found: string[] = []
    for (const lang of LANGS) {
      setLang(lang)
      for (const id of Object.keys(INFO) as InfoId[]) {
        const e = infoEntry(id)
        for (const f of [e.title, e.what, ...e.how, e.inGame, ...(e.tradeoffs ?? [])]) for (const m of liveLeaks(f, allow)) found.push(`${lang} ${id} → ${m}: ${f}`)
      }
    }
    setLang('en')
    expect(found).toEqual([])
  })

  it('strings written in the source code (presenter excepted)', () => {
    const found: string[] = []
    for (const { file, raw } of SOURCES) {
      if (PRESENTER.test(file)) continue
      for (const text of sourceTexts(file, raw)) for (const m of liveLeaks(text, LIVE_SOURCE_KEEP[file]?.allow)) found.push(`${file} → ${m}: ${text.trim().slice(0, 80)}`)
    }
    expect(found).toEqual([])
  }, AST_TIMEOUT)

  it('every kept word is still there, with its reason; a word drawn only behind SIM_CROWD sits behind the gate', () => {
    for (const lang of LANGS) {
      for (const [id, keep] of Object.entries(LIVE_KEEP[lang])) {
        const [ns, key] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]
        const raw = resources[lang][ns]?.[key]
        expect(raw, `${lang} ${id}`).toBeDefined()
        for (const phrase of keep.allow) expect(raw, `${lang} ${id}`).toContain(phrase)
        if (keep.why === 'generated') expect(keep.owner, id).toBeTruthy()
        if (keep.why === 'simOnly') {
          expect(SOURCES.find((x) => x.file === keep.file)?.text, id).toMatch(keep.gate!)
          // The key is drawn once, inside the gate, and nowhere else (in its namespace).
          const call = new RegExp(`t\\('${key.replace(/\./g, '\\.')}'[,)]`, 'g')
          const users = SOURCES.filter((x) => new RegExp(call.source).test(x.text) && x.text.includes(`useTranslation('${ns}'`)).map((x) => x.file)
          expect(users, id).toEqual([keep.file])
          expect(SOURCES.find((x) => x.file === keep.file)!.text.match(call)?.length, `${id}: drawn once`).toBe(1)
        }
      }
    }
    for (const [file, keep] of Object.entries(LIVE_SOURCE_KEEP)) {
      const texts = sourceTexts(file, SOURCES.find((x) => x.file === file)!.raw)
      for (const phrase of keep.allow) expect(texts.some((t) => t.includes(phrase)), `${file}: ${phrase}`).toBe(true)
      if (keep.why === 'generated') expect(keep.owner, file).toBeTruthy()
    }
    // The presenter's scene list is the presenter's alone.
    const importers = SOURCES.filter((x) => /from '(?:(?:\.\.?\/)+|@ch\/sk-core\/)config\/scenes'/.test(x.text)).map((x) => x.file)
    expect(importers.every((f) => /^src\/presenter\//.test(f)), importers.join(', ')).toBe(true)
  }, AST_TIMEOUT)

  it('the strip, the wallet and the landing sheet say what the build is (KARAR 24 language)', () => {
    expect(resources.en.landing!.strip).toMatch(/Live\sprices/u)
    expect(resources.en.account!['wallet.eyebrow']).toBe('WALLET · VIRTUAL $')
    expect(resources.en.info!['landing.prototype.how.1']).toContain('virtual $')
    // The decision line ("… demo player field" on strike.result) is a builder note: not mirrored, so not drawn (W-izi).
    expect(infoEntry('strike.result')).not.toHaveProperty('decisionRef')
    expect(Object.values(infoEntry('strike.result')).flat().join(' ')).not.toMatch(LIVE)
  })
})

afterAll(() => {
  const kept = LANGS.map((l) => `${l} ${Object.keys(KEEP[l]).length}`).join(' · ')
  const live = LANGS.map((l) => `${l} ${Object.keys(LIVE_KEEP[l]).length}`).join(' · ')
  console.info(`product surface: rewritten EN ${SURFACE_CHANGED.en} · TR ${SURFACE_CHANGED.tr} strings; kept (KARAR 22 c) ${kept}; live-language words kept ${live} · source files ${Object.keys(LIVE_SOURCE_KEEP).length}`)
})
