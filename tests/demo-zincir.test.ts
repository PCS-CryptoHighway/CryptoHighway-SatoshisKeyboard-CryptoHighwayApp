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
// The forge ladder's real-world comparison names a real exchange by its role (KARAR 90, DENETIM-TR-ONAY-4 §G-5,
// Server ⓘ terminal "an on-chain perps exchange's cap"): it says where a real cap lives, not that this demo is on a chain.
// Exact text only; any other wording on that key is checked like every other line.
const REAL_WORLD: Record<string, string> = { 'forge:ladder.real.pal': "An on-chain perps exchange's cap" }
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
    for (const p of PARSED)
      for (const { key, text } of shownTexts(p)) if (REAL_WORLD[key] !== text) expect(text, `${p.file} · ${key}`).not.toMatch(CHAIN_WORDS)
  })

  it('the one real-world line names another venue, not this demo, word for word', () => {
    const seen = PARSED.flatMap((p) => shownTexts(p)).filter(({ key }) => key in REAL_WORLD)
    expect(seen.map(({ key, text }) => [key, text])).toEqual(Object.entries(REAL_WORLD))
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

// KARAR 75 (a) · the same rule for the ⓘ live rows: an ⓘ some screen opens counts nothing the game server has no
// source for. No local NFT read (`.nft`, `copyNft`, `boostNft`, `h2oPaid`, the account map's `nftCount` /
// `mintedItems`) and no design price (`DEMO.nft`, `DEMO.rewards.keysUsd`) in its live function or in any helper it
// reaches in the live maps. The keys stay in the catalog (liveAccount.json): a row comes back the day the server has a
// mint record to read it from. ⓘ pages no screen opens (`wallet.nfts/sol/rent/value`) are not drawn today; open one
// and this goes red.
const LIVE_DIR = 'src/content/info/live'
const LIVE_FILES = readdirSync(join(ROOT, LIVE_DIR)).filter((f) => f.endsWith('.ts')).map((f) => `${LIVE_DIR}/${f}`)
const LOCAL_NFT_NAMES = new Set(['nft', 'copyNft', 'boostNft', 'h2oPaid'])
const DESIGN_PRICE = /^DEMO\.(nft\b|rewards\.keysUsd\b)/

type LiveSrc = { sf: ts.SourceFile; decls: Map<string, ts.Node>; imports: Map<string, string>; entries: Map<string, ts.Node> }
const LIVE_SRC = new Map<string, LiveSrc>(
  LIVE_FILES.map((file) => {
    const sf = ts.createSourceFile(file, readFileSync(join(ROOT, file), 'utf8'), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS)
    const decls = new Map<string, ts.Node>()
    const imports = new Map<string, string>()
    const entries = new Map<string, ts.Node>()
    for (const st of sf.statements) {
      if (ts.isFunctionDeclaration(st) && st.name) decls.set(st.name.text, st)
      if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && st.moduleSpecifier.text.startsWith('./')) {
        const named = st.importClause?.namedBindings
        if (named && ts.isNamedImports(named)) for (const el of named.elements) imports.set(el.name.text, `${LIVE_DIR}/${st.moduleSpecifier.text.slice(2)}.ts`)
      }
      if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) {
          if (!ts.isIdentifier(d.name) || !d.initializer) continue
          decls.set(d.name.text, d.initializer)
          if (ts.isObjectLiteralExpression(d.initializer)) {
            for (const p of d.initializer.properties) if (ts.isPropertyAssignment(p) && ts.isStringLiteral(p.name)) entries.set(p.name.text, p.initializer)
          }
        }
      }
    }
    return [file, { sf, decls, imports, entries }]
  }),
)

// What a live function reads, following the helpers it calls in the live maps. `pick` names what one node reads.
function liveReads(file: string, root: ts.Node, pick: (m: ts.Node, sf: ts.SourceFile) => string | null): string[] {
  const out = new Set<string>()
  const seen = new Set<ts.Node>()
  const walk = (src: LiveSrc, fileName: string, n: ts.Node) => {
    if (seen.has(n)) return
    seen.add(n)
    const visit = (m: ts.Node) => {
      const got = pick(m, src.sf)
      if (got) out.add(got)
      if (ts.isIdentifier(m) && !(ts.isPropertyAccessExpression(m.parent) && m.parent.name === m)) {
        const local = src.decls.get(m.text)
        if (local && local !== root) walk(src, fileName, local)
        const from = src.imports.get(m.text)
        const other = from ? LIVE_SRC.get(from) : undefined
        const there = other?.decls.get(m.text)
        if (other && there) walk(other, from!, there)
      }
      m.forEachChild(visit)
    }
    visit(n)
  }
  walk(LIVE_SRC.get(file)!, file, root)
  return [...out].sort()
}

const localChainReads = (file: string, root: ts.Node) =>
  liveReads(file, root, (m, sf) => {
    if (ts.isPropertyAccessExpression(m)) {
      if (LOCAL_NFT_NAMES.has(m.name.text) && m.expression.getText(sf) !== 'DEMO') return `.${m.name.text}`
      const text = m.getText(sf)
      if (DESIGN_PRICE.test(text) && !ts.isPropertyAccessExpression(m.parent)) return text
    }
    if (ts.isBindingElement(m)) {
      const name = (m.propertyName ?? m.name).getText(sf)
      if (LOCAL_NFT_NAMES.has(name)) return `{ ${name} }`
    }
    return null
  })

// w-sunucu-deger (Blok 76) · a balance (USD, gold, H2O, KEYS) is the game server's (GET /sk/wallet), the one the top bar
// and the wallet screen draw: an ⓘ a screen opens reads no `game.balances` (this browser's own economy).
const localBalanceReads = (file: string, root: ts.Node) =>
  liveReads(file, root, (m, sf) => (ts.isPropertyAccessExpression(m) && m.name.text === 'balances' && /(^|\.)game$/.test(m.expression.getText(sf)) ? m.getText(sf) : null))

// Every ⓘ id a screen or a component opens: any string literal outside the ⓘ content that names a live entry.
function gatedInfoIds(): Set<string> {
  const live = new Set([...LIVE_SRC.values()].flatMap((s) => [...s.entries.keys()]))
  const gated = new Set<string>()
  const walkDir = (dir: string): string[] =>
    readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkDir(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []))
  for (const file of walkDir('src').filter((f) => !f.startsWith('src/content/info/'))) {
    for (const l of parse(file).literals) if (live.has(l)) gated.add(l)
  }
  return gated
}

describe('KARAR 75 (a) — ⓘ live rows a screen opens read no local NFT and no design price', () => {
  const gated = gatedInfoIds()

  it('finds the gates (vacuum check)', () => {
    expect(gated.size).toBeGreaterThan(100)
    for (const id of ['bar.wallet', 'wallet.page', 'wallet.activity']) expect(gated.has(id), id).toBe(true)
  })

  it('the guard sees a local NFT read and a design price where one is (control)', () => {
    const acc = LIVE_SRC.get(`${LIVE_DIR}/account.ts`)!
    expect(localChainReads(`${LIVE_DIR}/account.ts`, acc.entries.get('wallet.nfts')!)).toEqual(expect.arrayContaining(['.nft', '.h2oPaid', 'DEMO.nft.h2oUsd', 'DEMO.nft.mintSol']))
    expect(localChainReads(`${LIVE_DIR}/account.ts`, acc.entries.get('wallet.value')!)).toEqual(expect.arrayContaining(['DEMO.rewards.keysUsd', 'DEMO.nft.h2oUsd']))
  })

  it('no gated ⓘ reads a local NFT or a design price', () => {
    const bad: string[] = []
    for (const [file, src] of LIVE_SRC) {
      for (const [id, fn] of src.entries) {
        if (!gated.has(id)) continue
        const reads = localChainReads(file, fn)
        if (reads.length) bad.push(`${id} (${file.slice(LIVE_DIR.length + 1)}): ${reads.join(', ')}`)
      }
    }
    expect(bad).toEqual([])
  })
})

// The gate: the ⓘ the economy screens and the top bar open (FILES above) — the surfaces that draw only the server's
// balances. Other screens (terminal, manipulation, LFK, vote, legend) still run on this browser's engine and their ⓘ
// read the same engine as the screen does (one counter there too); they move with their screens.
describe('w-sunucu-deger · ⓘ the economy screens and the top bar open read no balance of this browser', () => {
  const live = new Set([...LIVE_SRC.values()].flatMap((s) => [...s.entries.keys()]))
  const gated = new Set(PARSED.flatMap((p) => p.literals.filter((l) => live.has(l))))

  it('finds the gates (vacuum check)', () => {
    for (const id of ['bar.usd', 'bar.gold', 'bar.h2o', 'bar.wallet', 'wallet.page', 'wallet.keys', 'wallet.connect', 'forge.recipe', 'forge.keys', 'packs.currency']) expect(gated.has(id), id).toBe(true)
  })

  it('the guard sees a local balance read where one is (control: wallet.value, no screen opens it)', () => {
    const acc = LIVE_SRC.get(`${LIVE_DIR}/account.ts`)!
    expect(gated.has('wallet.value')).toBe(false)
    expect(localBalanceReads(`${LIVE_DIR}/account.ts`, acc.entries.get('wallet.value')!)).toEqual(['c.game.balances'])
  })

  it('no gated ⓘ reads game.balances', () => {
    const bad: string[] = []
    for (const [file, src] of LIVE_SRC) {
      for (const [id, fn] of src.entries) {
        if (!gated.has(id)) continue
        const reads = localBalanceReads(file, fn)
        if (reads.length) bad.push(`${id} (${file.slice(LIVE_DIR.length + 1)}): ${reads.join(', ')}`)
      }
    }
    expect(bad).toEqual([])
  })
})

// w-sunucu-deger (Blok 76) · the screens price nothing with the design numbers either: no network fee or mint cost
// from DEMO.nft / DEMO.rewards.keysUsd on the terminal's order panel (the server sends `battery.networkFeeH2o`).
describe('w-sunucu-deger · the order panel prices nothing with the design numbers', () => {
  const p = parse('src/screens/terminal/OrderPanel.tsx')
  it('no rules/nft import and no design price', () => {
    expect(p.imports.filter((i) => /rules\/nft$/.test(i))).toEqual([])
    const bad: string[] = []
    const visit = (n: ts.Node) => {
      if (ts.isPropertyAccessExpression(n) && DESIGN_PRICE.test(n.getText(p.sf)) && !ts.isPropertyAccessExpression(n.parent)) bad.push(n.getText(p.sf))
      n.forEachChild(visit)
    }
    visit(p.sf)
    expect(bad).toEqual([])
  })
})
