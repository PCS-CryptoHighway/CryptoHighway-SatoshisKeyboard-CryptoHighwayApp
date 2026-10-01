import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import map from '../src/i18n/surface-map.json'
import { INFO, infoEntry, type InfoId } from '../src/content/info'
import { NAMESPACES, SURFACE_CHANGED, resources, setLang } from '../src/i18n'
import { BRAND_PATTERN, KEEP, PROTOTYPE_PATTERN, surfaceText } from '../src/i18n/surface'
import { parseCommand } from '@ch/sk-core/rules/agent'

// Product-surface guard (KARAR 22 brand names, KARAR 24 "prototype"). What the player can read
// is checked after the wording table ran: every catalog string in EN and TR, every info sheet
// field including its decision line, and every string written in the source code.

const LANGS = ['en', 'tr'] as const
const BRAND = new RegExp(BRAND_PATTERN.source, 'g')
const PROTO = new RegExp(PROTOTYPE_PATTERN.source, 'gi')
const DECISION_KEEP = map.keep.decisionRef.allow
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
const SOURCES = ['src', 'packages/sk-core/src'].flatMap(sourceFiles).map((file) => ({ file, text: withoutComments(readFileSync(file, 'utf8')) }))

// KARAR 22 (c): outside the brand set. Asset name "Jupiter" for JUP and the price source label.
const SOURCE_KEEP: Record<string, { why: string; allow: string[] }> = {
  'packages/sk-core/src/config/arcade-markets.ts': { why: 'asset name + dataSource', allow: ["name: 'Jupiter'", "source: 'Jupiter · SPCX'", "source: 'Jupiter'"] },
  'packages/sk-core/src/config/markets.ts': { why: 'asset name', allow: ["name: 'Jupiter'"] },
  'packages/sk-core/src/rules/community.ts': { why: 'dataSource', allow: ['Jupiter verified'] },
}
// KARAR 24: the presenter panel is a separate tool, not the product. `landing.prototype` is an
// info id owned by the Server (never drawn); surface.ts is the table machinery itself.
const PRESENTER = /^src\/presenter\/|^src\/i18n\/surface\.ts$/
const PROTO_IDS = ['landing.prototype']

describe('KARAR 22 · no third-party brand name on the product surface', () => {
  it('catalog strings, EN and TR, after the wording table', () => {
    expect(leaks(BRAND)).toEqual([])
  })

  it('info sheets as drawn, every field and the decision line, EN and TR', () => {
    const found: string[] = []
    for (const lang of LANGS) {
      setLang(lang)
      for (const id of Object.keys(INFO) as InfoId[]) {
        const e = infoEntry(id)
        const fields = [e.title, e.what, ...e.how, e.connects.product, e.connects.here, ...(e.tradeoffs ?? [])]
        // A TR sheet shows English where the key is pending, so both languages' kept phrases apply.
        for (const f of fields) if (BRAND_PATTERN.test(strip(f, INFO_KEEP))) found.push(`${lang} ${id} → ${f}`)
        if (BRAND_PATTERN.test(strip(e.decisionRef, DECISION_KEEP))) found.push(`${lang} ${id} decision → ${e.decisionRef}`)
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
    const decisions = Object.values(INFO).map((i) => i.decisionRef)
    for (const phrase of DECISION_KEEP) expect(decisions.some((d) => d.includes(phrase)), phrase).toBe(true)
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
    expect(SURFACE_CHANGED.en).toBeGreaterThan(0)
    expect(SURFACE_CHANGED.tr).toBeGreaterThan(0)
    const roles = resources.en.brands!
    expect(surfaceText('Scan with Jupiter Mobile', 'en', roles)).toBe('Scan with a mobile wallet')
    expect(surfaceText('JUPITER PERPS · FLOW', 'en', roles)).toBe('LEVERAGED FLOW')
    expect(surfaceText('Kora pays {{fee}}.', 'en', roles)).toBe('The network-fee payer pays {{fee}}.')
    expect(surfaceText('Talep etmek yalnız Jupiter Mobile\'da çalışır.', 'tr', resources.tr.brands!)).toBe('Talep etmek yalnız mobil cüzdanda çalışır.')
    expect(surfaceText('prices from Jupiter', 'en', roles, ['prices from Jupiter'])).toBe('prices from Jupiter')
  })

  it('the real-swap examples the player is told to type still reach the real-swap path', () => {
    const ctx = { leverage: 5, keyboardName: 'Test' }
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

  it('info sheets as drawn; the decision line may cite a design document by its title', () => {
    const found: string[] = []
    for (const lang of LANGS) {
      setLang(lang)
      for (const id of Object.keys(INFO) as InfoId[]) {
        const e = infoEntry(id)
        for (const f of [e.title, e.what, ...e.how, e.connects.product, e.connects.here, ...(e.tradeoffs ?? [])]) if (PROTOTYPE_PATTERN.test(f)) found.push(`${lang} ${id} → ${f}`)
        if (PROTOTYPE_PATTERN.test(strip(e.decisionRef, DECISION_KEEP))) found.push(`${lang} ${id} decision → ${e.decisionRef}`)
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
    expect(resources.en.info!['landing.prototype.title']).toBe('Live data · Virtual $')
  })
})

afterAll(() => {
  const kept = LANGS.map((l) => `${l} ${Object.keys(KEEP[l]).length}`).join(' · ')
  console.info(`product surface: rewritten EN ${SURFACE_CHANGED.en} · TR ${SURFACE_CHANGED.tr} strings; kept (KARAR 22 c) ${kept}; decision-line citations ${DECISION_KEEP.length}`)
})
