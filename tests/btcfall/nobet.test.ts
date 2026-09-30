import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { resources } from '../../src/i18n'
import { TIERS } from '../../src/games/btcfall/rules'

// Guard for the BTC Fall screen: every word the player reads comes from the i18next `btcfall`
// catalog, and every colour the canvas paints comes from src/theme. Parsed with the TypeScript
// compiler, so a literal hidden in a ternary or a template is found as well.

const DIR = 'src/games/btcfall'
const FILES = readdirSync(DIR)
  .filter((name) => /\.(ts|tsx)$/.test(name))
  .map((name) => {
    const file = join(DIR, name)
    const text = readFileSync(file, 'utf8')
    return { file, text, source: ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, name.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS) }
  })

const LETTER = /\p{L}/u
// Attributes whose value is code, not copy.
const CODE_ATTRS = new Set(['className', 'type', 'key', 'id', 'role', 'draggable', 'decoding', 'loading'])
// Attributes a screen reader or tooltip reads out.
const TEXT_ATTRS = new Set(['alt', 'title', 'aria-label', 'aria-description', 'placeholder'])

type Hit = string

function where(node: ts.Node): string {
  const sf = node.getSourceFile()
  const { line } = sf.getLineAndCharacterOfPosition(node.getStart())
  return `${sf.fileName}:${line + 1}`
}

function literalText(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(' ')
  return null
}

function walk(node: ts.Node, visit: (n: ts.Node) => void) {
  visit(node)
  node.forEachChild((child) => walk(child, visit))
}

function isTCall(node: ts.Node | undefined): boolean {
  return !!node && ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't'
}

function insideJsx(node: ts.Node): boolean {
  for (let p = node.parent; p; p = p.parent) if (ts.isJsxElement(p) || ts.isJsxSelfClosingElement(p) || ts.isJsxFragment(p)) return true
  return false
}

function attrOf(node: ts.Node): string | null {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isJsxAttribute(p)) return p.name.getText()
    if (ts.isJsxElement(p) || ts.isJsxSelfClosingElement(p)) return null
  }
  return null
}

function stringLeaks(files = FILES): Hit[] {
  const hits: Hit[] = []
  for (const { source } of files) {
    walk(source, (node) => {
      // A private catalog: only the i18next hub may load catalog files.
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && /i18n\/(en|tr)\/|\.json$|\/i18n'?$/.test(node.moduleSpecifier.text)) {
        if (node.moduleSpecifier.text !== '../../i18n') hits.push(`${where(node)} import ${node.moduleSpecifier.text}`)
      }
      if (ts.isJsxText(node) && LETTER.test(node.text)) hits.push(`${where(node)} text "${node.text.trim()}"`)
      // Canvas text drawn from a literal.
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && /^(fill|stroke)Text$/.test(node.expression.name.text)) {
        const arg = node.arguments[0]
        const text = arg && literalText(arg)
        if (text && LETTER.test(text)) hits.push(`${where(node)} canvas "${text}"`)
      }
      const text = literalText(node)
      if (text === null || !LETTER.test(text) || !insideJsx(node)) return
      if (ts.isTemplateSpan(node.parent) || ts.isTemplateExpression(node.parent)) return
      if (isTCall(node.parent) && (node.parent as ts.CallExpression).arguments[0] === node) return
      // A state compared against an identifier ('live', 'sensor') is code.
      if (ts.isBinaryExpression(node.parent) && /^[!=]==?$/.test(node.parent.operatorToken.getText())) return
      const attr = attrOf(node)
      if (attr && CODE_ATTRS.has(attr) && !TEXT_ATTRS.has(attr)) return
      hits.push(`${where(node)} literal "${text}"${attr ? ` in ${attr}` : ''}`)
    })
  }
  return hits
}

// Keys the screen asks for; a template key contributes its prefix.
function usedKeys(): { exact: string[]; prefixes: string[] } {
  const exact: string[] = []
  const prefixes: string[] = []
  for (const { source } of FILES) {
    walk(source, (node) => {
      if (!isTCall(node)) return
      const arg = (node as ts.CallExpression).arguments[0]
      if (!arg) return
      if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) exact.push(arg.text)
      else if (ts.isTemplateExpression(arg)) prefixes.push(arg.head.text)
    })
  }
  return { exact, prefixes }
}

const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/
const FUNC = /\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(/i
const NAMED = /^(?:white|black|red|green|blue|yellow|orange|purple|gray|grey|lime|cyan|magenta|gold|transparent)$/i

function colourLeaks(files = FILES): Hit[] {
  const hits: Hit[] = []
  for (const { source } of files) {
    walk(source, (node) => {
      const text = literalText(node)
      if (text !== null) {
        if (HEX.test(text) || FUNC.test(text) || NAMED.test(text.trim())) hits.push(`${where(node)} colour "${text}"`)
        if (/--color-/.test(text)) hits.push(`${where(node)} reads a CSS token directly "${text}"`)
      }
      // A numeric colour table ({ color: [r, g, b] }) belongs in src/theme too.
      if (ts.isPropertyAssignment(node) && /colou?r/i.test(node.name.getText()) && ts.isArrayLiteralExpression(node.initializer)) {
        hits.push(`${where(node)} colour table ${node.name.getText()}`)
      }
    })
  }
  return hits
}

const probe = (name: string, text: string) => [
  { file: name, text, source: ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, name.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS) },
]

describe('btcfall guard: copy only from i18next', () => {
  it('has no literal copy, no private catalog, no literal canvas text', () => {
    expect(stringLeaks()).toEqual([])
  })

  it('reads the btcfall namespace through the i18next hub', () => {
    const screen = readFileSync(join(DIR, 'BtcFall.tsx'), 'utf8')
    expect(screen).toMatch(/from '\.\.\/\.\.\/i18n'/)
    expect(screen).toMatch(/useTranslation\('btcfall'\)/)
  })

  it('asks only for keys the EN catalog has', () => {
    const en = Object.keys(resources.en.btcfall ?? {})
    const { exact, prefixes } = usedKeys()
    expect(exact.length).toBeGreaterThan(10)
    for (const key of exact) expect(en, key).toContain(key)
    for (const prefix of prefixes) expect(en.some((k) => k.startsWith(prefix)), prefix).toBe(true)
  })

  it('catches what it is meant to catch', () => {
    expect(stringLeaks(probe('x.tsx', 'const a = <p>Score</p>'))).toHaveLength(1)
    expect(stringLeaks(probe('x.tsx', 'const a = <img alt="Coin" />'))).toHaveLength(1)
    expect(stringLeaks(probe('x.tsx', "const a = <p>{ok ? 'Ready' : '—'}</p>"))).toHaveLength(1)
    expect(stringLeaks(probe('x.ts', "import en from '../../i18n/en/btcfall.json'"))).toHaveLength(1)
    expect(stringLeaks(probe('x.ts', "ctx.fillText('GO', 0, 0)"))).toHaveLength(1)
    expect(stringLeaks(probe('x.tsx', "const a = <p className=\"text-amber\" title={t('title')}>{t('kicker')} · 9 {phase === 'live' ? '—' : ''}</p>"))).toEqual([])
  })
})

describe('btcfall guard: colours only from src/theme', () => {
  it('has no colour literal and no colour table in src/games/btcfall', () => {
    expect(colourLeaks()).toEqual([])
    expect(TIERS.every((spec) => !('color' in spec))).toBe(true)
  })

  it('paints the canvas from src/theme/btcfall', () => {
    expect(readFileSync(join(DIR, 'render.ts'), 'utf8')).toMatch(/from '\.\.\/\.\.\/theme\/btcfall'/)
  })

  it('catches what it is meant to catch', () => {
    expect(colourLeaks(probe('x.ts', "ctx.fillStyle = '#fff'"))).toHaveLength(1)
    expect(colourLeaks(probe('x.ts', "ctx.strokeStyle = 'rgba(0, 255, 0, 0.9)'"))).toHaveLength(1)
    expect(colourLeaks(probe('x.ts', 'ctx.fillStyle = `rgba(255, ${g}, ${g}, 1)`'))).toHaveLength(1)
    expect(colourLeaks(probe('x.ts', "ctx.fillStyle = 'white'"))).toHaveLength(1)
    expect(colourLeaks(probe('x.ts', "getComputedStyle(el).getPropertyValue('--color-ink')"))).toHaveLength(1)
    expect(colourLeaks(probe('x.ts', 'const T = [{ tier: 1, color: [0, 1, 0] }]'))).toHaveLength(1)
    expect(colourLeaks(probe('x.ts', 'ctx.fillStyle = tierCss(1, 0.8)'))).toEqual([])
  })
})
