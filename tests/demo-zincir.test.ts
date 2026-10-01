import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { resources } from '../src/i18n'

// W5 · "demo zincir kanıtı 0" — no made-up chain proof on the economy surfaces (wallet, packs, Quantum Reforge,
// inventory, the top bar). On the web nothing is on a blockchain (M2 D8): no address, no signature, no confirmation
// time, no mint, no Core NFT, no SOL or rent, no KEYS-priced pack. And no number from the in-browser economy: every
// balance and item comes from the game server (store/sunucu/ekonomi.ts). Read from the TypeScript source of each
// file, so a comment can't pass and a reintroduced call can't hide.

const ROOT = join(import.meta.dirname, '..')
const SCREENS = ['src/screens/Wallet.tsx', 'src/screens/Packs.tsx', 'src/screens/Forge.tsx', 'src/screens/Inventory.tsx']
const FORGE_DIR = 'src/screens/forge'
const APPBAR = 'src/components/layout/AppBar.tsx'
const FILES = [...SCREENS, ...readdirSync(join(ROOT, FORGE_DIR)).filter((f) => /\.tsx?$/.test(f)).map((f) => `${FORGE_DIR}/${f}`), APPBAR]

type Parsed = { file: string; sf: ts.SourceFile; imports: string[]; literals: string[]; templates: string[] }
function parse(file: string): Parsed {
  const raw = readFileSync(join(ROOT, file), 'utf8')
  const sf = ts.createSourceFile(file, raw, ts.ScriptTarget.ES2022, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const imports: string[] = []
  const literals: string[] = []
  const templates: string[] = []
  const visit = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) imports.push(n.moduleSpecifier.text)
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) literals.push(n.text)
    else if (ts.isTemplateExpression(n)) templates.push(n.head.text)
    n.forEachChild(visit)
  }
  visit(sf)
  return { file, sf, imports, literals, templates }
}
const PARSED = FILES.map(parse)

// Modules that make chain proof or price the in-browser economy.
const CHAIN_PROOF_MODULES = [
  /rules\/nft$/, // demoMintAddress, mintCostH2O
  /rules\/handles$/, // shortAddress of a made-up Solana address
  /rules\/rewards$/, // TOKEN_ACCOUNT_RENT_SOL
  /rules\/packs$/, // the local pack table with its KEYS column
  /store\/forgeRules$/, // the in-browser Quantum Reforge
  /store\/prices$/, // SOL price for a mint
]

// The EN text of anything these files show must not claim a chain.
const CHAIN_WORDS = /\bmint(ed|ing|s)?\b|\bNFTs?\b|Metaplex|confirmed in|token account|\bSOL\b|\brent\b|Phantom|explorer|session key|on chain|on-chain|\bKora\b|signature/i

// ⓘ pages about things that are not in the web game.
const CHAIN_INFO_IDS = ['inventory.nft', 'wallet.nfts', 'wallet.sol', 'wallet.rent', 'wallet.session', 'wallet.value', 'forge.nft']

// useGame (store/store.ts) is the in-browser economy. The top bar may still read the local wallet sheet's handle (G),
// the trial clock, the streak, the cutoff clock and the terminal mode — nothing that is a balance or an item.
const APPBAR_LOCAL = new Set(['wallet', 'keyboards', 'streak', 'competition', 'terminalMode'])

function namespacesOf(p: Parsed): string[] {
  const ns = new Set<string>()
  const visit = (n: ts.Node) => {
    if (ts.isCallExpression(n) && n.expression.getText(p.sf) === 'useTranslation' && n.arguments[0] && ts.isStringLiteral(n.arguments[0])) ns.add(n.arguments[0].text)
    n.forEachChild(visit)
  }
  visit(p.sf)
  for (const l of p.literals) {
    const m = /^([a-zA-Z]+):/.exec(l)
    if (m && resources.en[m[1]!]) ns.add(m[1]!)
  }
  return [...ns]
}

// Every catalog text a file can show: its literal keys in its namespaces, `ns:key` literals, and template-prefixed
// key families (`activity.kind.${kind}`).
function shownTexts(p: Parsed): Array<{ key: string; text: string }> {
  const out: Array<{ key: string; text: string }> = []
  const nss = namespacesOf(p)
  for (const l of p.literals) {
    const m = /^([a-zA-Z]+):(.+)$/.exec(l)
    if (m && resources.en[m[1]!]?.[m[2]!] != null) out.push({ key: l, text: resources.en[m[1]!]![m[2]!]! })
    for (const ns of nss) if (resources.en[ns]?.[l] != null) out.push({ key: `${ns}:${l}`, text: resources.en[ns]![l]! })
  }
  for (const head of p.templates) {
    const m = /^(?:([a-zA-Z]+):)?([a-z]+(?:\.[a-zA-Z]+)*\.)$/.exec(head)
    if (!m) continue
    for (const ns of m[1] ? [m[1]] : nss) for (const [k, v] of Object.entries(resources.en[ns] ?? {})) if (k.startsWith(m[2]!)) out.push({ key: `${ns}:${k}`, text: v })
  }
  return out
}

// The first property each `useGame(selector)` reads, and every `useGame.getState()` use.
function localStoreReads(p: Parsed): { selected: string[]; getState: number } {
  const selected: string[] = []
  let getState = 0
  const visit = (n: ts.Node) => {
    if (ts.isCallExpression(n) && n.expression.getText(p.sf) === 'useGame') {
      const fn = n.arguments[0]
      if (fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) && fn.parameters[0]) {
        const param = fn.parameters[0].name.getText(p.sf)
        const find = (m: ts.Node) => {
          if (ts.isPropertyAccessExpression(m) && m.expression.getText(p.sf) === param) selected.push(m.name.text)
          m.forEachChild(find)
        }
        find(fn.body)
      } else selected.push('<whole store>')
    }
    if (ts.isPropertyAccessExpression(n) && n.getText(p.sf) === 'useGame.getState') getState++
    n.forEachChild(visit)
  }
  visit(p.sf)
  return { selected, getState }
}

function propertyNames(p: Parsed): Set<string> {
  const names = new Set<string>()
  const visit = (n: ts.Node) => {
    if (ts.isPropertyAccessExpression(n)) names.add(n.name.text)
    n.forEachChild(visit)
  }
  visit(p.sf)
  return names
}

describe('demo chain proof 0 — wallet, packs, Quantum Reforge, inventory, top bar', () => {
  it('reads these files (vacuum check)', () => {
    expect(PARSED.length).toBeGreaterThanOrEqual(13)
    expect(PARSED.reduce((n, p) => n + shownTexts(p).length, 0)).toBeGreaterThan(150)
  })

  it('imports no module that makes chain proof or the in-browser economy', () => {
    for (const p of PARSED) for (const i of p.imports) for (const bad of CHAIN_PROOF_MODULES) expect(i, `${p.file} imports ${i}`).not.toMatch(bad)
  })

  it('shows no text that claims a chain', () => {
    for (const p of PARSED) for (const { key, text } of shownTexts(p)) expect(text, `${p.file} · ${key}`).not.toMatch(CHAIN_WORDS)
  })

  it('opens no ⓘ page about something that is not in the web game', () => {
    for (const p of PARSED) for (const id of CHAIN_INFO_IDS) expect(p.literals, `${p.file} · Info ${id}`).not.toContain(id)
  })

  it('draws no address and no mint: no `.address`, `.mint`, `.nft`, `.signature`, `.confirmMs`, `.txSignature`', () => {
    for (const p of PARSED) {
      const names = propertyNames(p)
      for (const bad of ['address', 'mint', 'nft', 'signature', 'confirmMs', 'txSignature', 'copyNft', 'boostNft', 'h2oPaid']) expect(names.has(bad), `${p.file} · .${bad}`).toBe(false)
    }
  })

  it('takes no balance or item from the in-browser economy (store/store.ts)', () => {
    for (const p of PARSED) {
      const { selected, getState } = localStoreReads(p)
      expect(getState, `${p.file} · useGame.getState()`).toBe(0)
      const allowed = p.file === APPBAR ? APPBAR_LOCAL : new Set<string>()
      for (const s of selected) expect(allowed.has(s), `${p.file} · useGame((s) => s.${s})`).toBe(true)
    }
  })

  it('every economy screen and the top bar read the game server (store/sunucu/ekonomi.ts)', () => {
    for (const file of [...SCREENS, APPBAR]) {
      const p = PARSED.find((x) => x.file === file)!
      expect(p.imports.some((i) => /store\/sunucu\/ekonomi$/.test(i)), file).toBe(true)
    }
  })

  it('no KEYS-priced pack: the pack screen knows gold and H2O only', () => {
    const packs = PARSED.find((p) => p.file === 'src/screens/Packs.tsx')!
    expect(packs.literals).not.toContain('keys')
    expect(packs.literals).not.toContain('packs:currency.keys')
    expect(shownTexts(packs).map((s) => s.key)).not.toContain('packs:currency.keys')
  })

  it('names the files it guards (so a moved file is not silently unguarded)', () => {
    expect(FILES.map((f) => relative(ROOT, join(ROOT, f)))).toEqual(expect.arrayContaining([...SCREENS, APPBAR, `${FORGE_DIR}/Anvil.tsx`, `${FORGE_DIR}/Recipe.tsx`, `${FORGE_DIR}/Fairness.tsx`]))
  })
})
