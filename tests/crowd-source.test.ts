import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// KARAR 21 source guard ("product" project). Reads src/ and @ch/sk-core as text and proves there is no ungated path to a generated
// player: every call that makes a handle or a fake address sits behind `if (!SIM_CROWD) return …` (or a
// `SIM_CROWD ? … : …` branch), directly or through every caller of the private helper it lives in. The build guard
// (scripts/crowd-guard.mjs) proves the same on dist/: the gated bodies are not in the bundle.

const ROOT = join(__dirname, '..')
const SRC = join(ROOT, 'src')
// The rules moved to @ch/sk-core (packages/sk-core/src); they ship in the same product, so they are read too.
const CORE = join(ROOT, 'packages', 'sk-core', 'src')

// Makers of another player's identity.
const MAKERS = new Set(['makeHandle', 'demoAddress'])

// The only ungated makers, each with its reason. Anything else is a failure.
const ALLOWED: Record<string, string> = {
  // The player's own name and wallet address: KARAR 21 (d), "the player's own account and name stay".
  'store/store.ts:connectWallet': 'own handle and address',
  // Crowd trades on a token are written as "anon" (Launch.tsx), their handles never shown; the launchpad flow is a
  // rule engine (WEB-MIMARI-NOTU §2.2 "kalır"). Its crowd buys and holders stay an open item (DURUM K9).
  '@ch/sk-core/rules/launchpad.ts:hashesOf': 'token flow handles, never displayed',
}

function files(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...files(p))
    else if (/\.tsx?$/.test(name) && !name.endsWith('.d.ts')) out.push(p)
  }
  return out
}

const sources = [...files(SRC), ...files(CORE)].map((f) => ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.ES2022, true, f.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS))
const rel = (sf: ts.SourceFile) => (sf.fileName.startsWith(CORE) ? `@ch/sk-core/${relative(CORE, sf.fileName)}` : relative(SRC, sf.fileName))

// `if (!SIM_CROWD) return …` / `if (!SIM_CROWD) { …; return … }`
function isGate(st: ts.Statement): boolean {
  if (!ts.isIfStatement(st)) return false
  const e = st.expression
  if (!(ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.ExclamationToken && ts.isIdentifier(e.operand) && e.operand.text === 'SIM_CROWD')) return false
  const then = st.thenStatement
  return ts.isReturnStatement(then) || (ts.isBlock(then) && then.statements.some(ts.isReturnStatement))
}

function functionName(fn: ts.Node): string | null {
  if ((ts.isFunctionDeclaration(fn) || ts.isMethodDeclaration(fn)) && fn.name && ts.isIdentifier(fn.name)) return fn.name.text
  if ((ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) && ts.isVariableDeclaration(fn.parent) && ts.isIdentifier(fn.parent.name)) return fn.parent.name.text
  if ((ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) && ts.isPropertyAssignment(fn.parent) && ts.isIdentifier(fn.parent.name)) return fn.parent.name.text
  return null
}

const isFn = (n: ts.Node) => ts.isFunctionDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isMethodDeclaration(n)

// Every use of an identifier by name across src (declarations and imports excluded).
function usesOf(name: string): Array<{ node: ts.Node; sf: ts.SourceFile }> {
  const out: Array<{ node: ts.Node; sf: ts.SourceFile }> = []
  for (const sf of sources) {
    const visit = (n: ts.Node) => {
      if (ts.isIdentifier(n) && n.text === name) {
        const p = n.parent
        const declared = (ts.isFunctionDeclaration(p) || ts.isVariableDeclaration(p)) && p.name === n
        const imported = ts.isImportSpecifier(p) || ts.isImportClause(p)
        if (!declared && !imported) out.push({ node: n, sf })
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }
  return out
}

// Where a call sits, the path that proves it gated (or why not).
function gated(node: ts.Node, sf: ts.SourceFile, seen = new Set<string>()): { ok: boolean; why: string } {
  let child: ts.Node = node
  for (let n: ts.Node | undefined = node.parent; n; child = n, n = n.parent) {
    if (ts.isBlock(n) || ts.isSourceFile(n)) {
      const stmts = n.statements as ts.NodeArray<ts.Statement>
      const at = stmts.indexOf(child as ts.Statement)
      if (at > 0 && stmts.slice(0, at).some(isGate)) return { ok: true, why: 'gate above' }
    }
    if (ts.isConditionalExpression(n) && ts.isIdentifier(n.condition) && n.condition.text === 'SIM_CROWD' && child === n.whenTrue) return { ok: true, why: 'SIM_CROWD ? … branch' }
    if (isFn(n)) {
      const name = functionName(n)
      const key = `${rel(sf)}:${name ?? '?'}`
      if (name && ALLOWED[key]) return { ok: true, why: `allowed: ${ALLOWED[key]}` }
      // A helper is gated when every one of its callers is. Top-level helpers only; nested closures keep climbing.
      const topLevel = ts.isSourceFile(n.parent) || (ts.isVariableDeclaration(n.parent) && ts.isVariableDeclarationList(n.parent.parent) && ts.isVariableStatement(n.parent.parent.parent) && ts.isSourceFile(n.parent.parent.parent.parent))
      if (name && topLevel) {
        if (seen.has(key)) return { ok: true, why: 'recursion' }
        seen.add(key)
        const uses = usesOf(name).filter((u) => !(u.sf === sf && u.node.getStart() >= n.getStart() && u.node.getEnd() <= n.getEnd()))
        if (uses.length === 0) return { ok: false, why: `${key} is never called, yet makes a crowd identity` }
        for (const u of uses) {
          const g = gated(u.node, u.sf, seen)
          if (!g.ok) return { ok: false, why: `${key} ← ${g.why}` }
        }
        return { ok: true, why: `every caller of ${key} is gated` }
      }
    }
  }
  return { ok: false, why: `${rel(sf)}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1} ungated` }
}

function makerCalls(): Array<{ node: ts.CallExpression; sf: ts.SourceFile }> {
  const out: Array<{ node: ts.CallExpression; sf: ts.SourceFile }> = []
  for (const sf of sources) {
    if (rel(sf) === '@ch/sk-core/rules/handles.ts') continue
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && MAKERS.has(n.expression.text)) out.push({ node: n, sf })
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }
  return out
}

// Crowd generators that must open with the gate (KARAR 21 (a): the generators' own output lines).
const GENERATORS: Array<[string, string]> = [
  ['@ch/sk-core/rules/field.ts', 'strikeField'],
  ['@ch/sk-core/rules/field.ts', 'playBoard'],
  ['@ch/sk-core/rules/craft-field.ts', 'craftBoards'],
  ['@ch/sk-core/rules/craft-field.ts', 'periodBoard'],
  ['@ch/sk-core/rules/arcade.ts', 'crowdPools'],
  ['@ch/sk-core/rules/arcade.ts', 'arcadeBoard'],
  ['@ch/sk-core/rules/arena.ts', 'duelOpponent'],
  ['@ch/sk-core/rules/arena.ts', 'royaleBots'],
  ['@ch/sk-core/rules/arena.ts', 'leagueLadder'],
  ['@ch/sk-core/rules/arena.ts', 'arenaBoard'],
  ['@ch/sk-core/rules/manip-board.ts', 'manipBoard'],
  ['@ch/sk-core/rules/lfa.ts', 'lfaBoard'],
  ['@ch/sk-core/rules/merge-fall.ts', 'mergeFallBoard'],
  ['@ch/sk-core/rules/chat.ts', 'slotMessage'],
  ['@ch/sk-core/rules/chat.ts', 'reactTo'],
  ['@ch/sk-core/rules/chat.ts', 'crowdReact'],
  ['@ch/sk-core/rules/legend.ts', 'worldKeepers'],
  ['@ch/sk-core/rules/legend.ts', 'contenders'],
  ['@ch/sk-core/rules/legend.ts', 'rivalHandle'],
  ['@ch/sk-core/rules/community.ts', 'palOwners'],
  ['@ch/sk-core/rules/community.ts', 'hallOfChampions'],
  ['@ch/sk-core/rules/community.ts', 'pastResults'],
  ['@ch/sk-core/rules/social.ts', 'botPosition'],
  ['@ch/sk-core/rules/launchpad.ts', 'recentLaunches'],
  ['@ch/sk-core/rules/manip-market.ts', 'pushesBetween'],
  ['@ch/sk-core/rules/manip-market.ts', 'pushHandle'],
  ['@ch/sk-core/rules/perps-flow.ts', 'seedBook'],
  ['@ch/sk-core/rules/perps-flow.ts', 'slotOpen'],
  ['@ch/sk-core/rules/perps-flow.ts', 'whaleLiquidation'],
  // screens/Arcade.tsx feedLines is gone (W-5, Blok 467): the live-entries box reads the server, which has no feed.
]

describe('KARAR 21 source guard: no ungated path to a generated player', () => {
  it('opens every crowd generator with the gate', () => {
    const missing: string[] = []
    for (const [file, name] of GENERATORS) {
      const sf = sources.find((s) => rel(s) === file)
      let ok = false
      const visit = (n: ts.Node) => {
        if (ts.isFunctionDeclaration(n) && n.name?.text === name && n.body) ok = ok || n.body.statements.slice(0, 3).some(isGate)
        ts.forEachChild(n, visit)
      }
      if (sf) visit(sf)
      if (!ok) missing.push(`${file}:${name}`)
    }
    expect(missing).toEqual([])
  })

  it('makes every other player’s handle or address only behind the gate', () => {
    const calls = makerCalls()
    expect(calls.length).toBeGreaterThan(20)
    const bad = calls.map((c) => gated(c.node, c.sf)).filter((g) => !g.ok).map((g) => g.why)
    expect(bad).toEqual([])
    // ~2 s alone (here and at e1fee16, measured 2026-10-02); in the full parallel run on a loaded machine it took
    // 7.3 s and 10.7 s, past the 5 s default: the time limit is generous, as in tests/urun-yuzeyi.test.ts.
  }, 60_000)

  it('shows the fake 3,000 nowhere: DEMO.field.playersLive only feeds a generator', () => {
    const shown: string[] = []
    for (const sf of sources) {
      const f = rel(sf)
      if (!f.startsWith('screens/') && !f.startsWith('components/')) continue
      const visit = (n: ts.Node) => {
        if (ts.isPropertyAccessExpression(n) && n.getText() === 'DEMO.field.playersLive') {
          const asInput = ts.isPropertyAssignment(n.parent) && n.parent.name.getText() === 'playersLive'
          if (!asInput) shown.push(`${f}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`)
        }
        ts.forEachChild(n, visit)
      }
      visit(sf)
    }
    expect(shown).toEqual([])
  })

  it('builds and serves with the generators off', () => {
    const vite = readFileSync(join(ROOT, 'vite.config.ts'), 'utf8')
    expect(vite).toMatch(/define:\s*\{\s*__SK_SIM_CROWD__:\s*'false'\s*\}/)
    // The server source opens only with the build switch, born closed (H: api/config.ts); it never generates anyone.
    const crowd = readFileSync(join(SRC, 'store/crowd.ts'), 'utf8')
    expect(crowd).toMatch(/export const CROWD_SOURCE: CrowdSource = CROWD_SERVER \? 'server' : 'none'/)
    const config = readFileSync(join(SRC, 'api/config.ts'), 'utf8')
    expect(config).toMatch(/export const CROWD_SERVER: boolean = import\.meta\.env\?\.VITE_SK_CROWD === 'server'/)
    expect(vite).not.toMatch(/VITE_SK_CROWD/)
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> }
    expect(pkg.scripts.build).toMatch(/vite build && node scripts\/crowd-guard\.mjs/)
  })
})
