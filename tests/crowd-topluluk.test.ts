import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { afterAll, describe, expect, it, vi } from 'vitest'

// W6 · KARAR 21 · D3 · D8, "product" project (generators off, as in a build). The community screens (keeper, council,
// vote, Hall, invite and gifts, ledger) read the game server and nothing else:
//   · with the build switch open and nobody signed in — today's web — not one request leaves, for reads or writes;
//   · with the switch closed, the same, and every surface says 'signed-out';
//   · no seeded proposal, seeded champion, seeded seat holder, generated keeper, local invite link or generated
//     gift code can reach a player: the screens do not even import what makes them.

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})
const fetchSpy = vi.fn(async () => {
  throw new Error('no request may leave without a session')
})
vi.stubGlobal('fetch', fetchSpy)

afterAll(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function load(crowd: 'server' | undefined) {
  vi.unstubAllEnvs()
  if (crowd) vi.stubEnv('VITE_SK_CROWD', crowd)
  vi.resetModules()
  const store = await import('../src/store/sunucu/topluluk')
  const { CROWD_SERVER } = await import('../src/api/config')
  const { SIM_CROWD } = await import('@ch/sk-core/rules/crowd')
  return { store, CROWD_SERVER, SIM_CROWD }
}

const SURFACES = ['legend', 'council', 'councilMe', 'vote', 'voteResults', 'hall', 'invite', 'gifts', 'ledger'] as const

describe('the community surfaces with the server switch open and nobody signed in', () => {
  it('runs with the generators off and the switch open', async () => {
    const { CROWD_SERVER, SIM_CROWD } = await load('server')
    expect(SIM_CROWD).toBe(false)
    expect(CROWD_SERVER).toBe(true)
  })

  it('holding every surface asks nothing and answers signed-out', async () => {
    const { store } = await load('server')
    expect(Object.keys(store.EVERY_MS).sort()).toEqual([...SURFACES].sort())
    for (const surface of SURFACES) {
      const stop = store.holdSurface(surface)
      await Promise.resolve()
      expect(store.useTopluluk.getState()[surface], surface).toEqual({ ok: false, reason: 'signed-out' })
      stop()
    }
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('every write without a session is signed-out, and nothing leaves', async () => {
    const { store } = await load('server')
    const writes = await Promise.all([
      store.claimThroneOnServer(),
      store.claimThroneOnServer('keyboard'),
      store.castVoteOnServer('option', 500_000_000),
      store.acceptInviteOnServer('code'),
      store.claimGiftOnServer('code'),
      store.sendGiftOnServer({ toUserId: 'friend', itemCode: 'ITEM', qty: 1 }),
    ])
    for (const r of writes) expect(r).toEqual({ ok: false, reason: 'signed-out' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("a session ends: the last player's rows do not stay", async () => {
    const { store } = await load('server')
    const { setSession } = await import('../src/api/session')
    store.useTopluluk.setState({ legend: { ok: false, reason: 'closed', status: 404 }, ledgerDays: { '2026-10-01': { ok: false, reason: 'offline' } } })
    setSession(null)
    setSession({ uid: 'someone', token: async () => null })
    expect(store.useTopluluk.getState().legend).toBeUndefined()
    expect(store.useTopluluk.getState().ledgerDays).toEqual({})
    setSession(null)
  })
})

describe('the community surfaces with the switch closed (the build default)', () => {
  it('nothing is held, nothing is written, nothing leaves', async () => {
    const { store, CROWD_SERVER } = await load(undefined)
    expect(CROWD_SERVER).toBe(false)
    for (const surface of SURFACES) store.holdSurface(surface)()
    expect(store.useTopluluk.getState()).toEqual({ ledgerDays: {} })
    expect(await store.claimThroneOnServer()).toEqual({ ok: false, reason: 'signed-out' })
    expect(await store.castVoteOnServer('option', 0)).toEqual({ ok: false, reason: 'signed-out' })
    expect(await store.acceptInviteOnServer('code')).toEqual({ ok: false, reason: 'signed-out' })
    expect(await store.claimGiftOnServer('code')).toEqual({ ok: false, reason: 'signed-out' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

// ── no seeded proposal and no demo code is drawn: the screens do not reach what makes them ────────────────────────

const ROOT = join(import.meta.dirname, '..')
const read = (file: string) => readFileSync(join(ROOT, file), 'utf8')
const SCREENS = ['Legend', 'Council', 'Vote', 'Hall', 'Invite', 'Transparency'].map((s) => `src/screens/${s}.tsx`)

// What generates a crowd, a proposal or a code on the player's screen (@ch/sk-core rules, the local store's copies).
const GENERATORS: Record<string, readonly string[]> = {
  '@ch/sk-core/rules/community': ['proposals', 'pastResults', 'hallOfChampions', 'palOwners', 'seatChanges', 'council', 'playerSeat'],
  '@ch/sk-core/rules/legend': ['worldKeepers', 'contenders', 'rivalHandle', 'daysHeld'],
  '@ch/sk-core/rules/growth': ['inviteCode', 'giftCode', 'inviteStage'],
  '@ch/sk-core/rules/handles': ['makeHandle'],
  '@ch/sk-core/rules/nft': ['demoMintAddress', 'networkFeeInH2O'],
  '@ch/sk-core/core/rng': ['createRng'],
}

function imports(file: string): Array<[string, string]> {
  const sf = ts.createSourceFile(file, read(file), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)
  const out: Array<[string, string]> = []
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue
    const bindings = st.importClause?.namedBindings
    if (bindings && ts.isNamedImports(bindings)) for (const el of bindings.elements) out.push([st.moduleSpecifier.text, (el.propertyName ?? el.name).text])
  }
  return out
}

// Transparency keeps its generated ledger only behind SIM_CROWD (tests/urun-yuzeyi.test.ts guards that gate); its
// product path is ServerLedger and the parts it draws.
function productPart(file: string): string {
  const text = read(file)
  if (!file.endsWith('Transparency.tsx')) return text
  const from = text.indexOf("// ── the game's own ledger")
  const to = text.indexOf('export function Transparency()')
  expect(from).toBeGreaterThan(0)
  expect(to).toBeGreaterThan(from)
  return text.slice(from, to)
}

describe('no seeded proposal, no generated crowd, no demo link or code on the community screens', () => {
  it('no screen imports a generator (Transparency: only its SIM_CROWD-gated ledger does)', () => {
    const found: string[] = []
    for (const file of SCREENS) {
      for (const [from, name] of imports(file)) {
        if (!GENERATORS[from]?.includes(name)) continue
        if (file.endsWith('Transparency.tsx') && ['demoMintAddress', 'createRng'].includes(name)) continue
        found.push(`${file}: ${name} from ${from}`)
      }
    }
    expect(found).toEqual([])
  })

  it('the product path of the ledger page calls no generator', () => {
    const part = productPart('src/screens/Transparency.tsx')
    for (const name of ['demoMintAddress', 'createRng', 'revenueOf', 'dayModel', 'fillCurve', 'worldSeed', 'DEMO_DAY']) expect(part, name).not.toContain(name)
    expect(read('src/screens/Transparency.tsx')).toMatch(/if \(!model \|\| !addresses\) \{\n\s+return <ServerLedger \/>\n\s+\}/)
  })

  it('no screen reads community rows from the local store', () => {
    for (const file of SCREENS) {
      const text = productPart(file)
      expect(text, file).not.toMatch(/useGame\(\(s\) => s\.(legend|votes|invites|gifts|worldSeed|keyboards|balances|wallet|streak)\b/)
      expect(text, file).not.toMatch(/useGame\.getState\(\)\.(claimThrone|castVote|sendInvite|sendGift|claimGift|clawBackGift)\(/)
    }
  })

  it('every community screen reads the server store', () => {
    const hooks: Record<string, RegExp> = {
      'src/screens/Legend.tsx': /useServerLegend\(\)/,
      'src/screens/Council.tsx': /useServerCouncil\(\)[\s\S]*useServerCouncilMe\(\)/,
      'src/screens/Vote.tsx': /useServerVote\(\)[\s\S]*useServerVoteResults\(\)/,
      'src/screens/Hall.tsx': /useServerHall\(\)/,
      'src/screens/Invite.tsx': /useServerInvite\(\)[\s\S]*useServerGifts\(\)/,
      'src/screens/Transparency.tsx': /useServerLedger\(\)[\s\S]*useServerLedgerDay\(/,
    }
    for (const [file, hook] of Object.entries(hooks)) expect(read(file), file).toMatch(hook)
  })

  it('the old local invite link and the generated H2O gift code are gone from the source', () => {
    for (const file of SCREENS) {
      const text = read(file)
      expect(text, file).not.toContain('ch1.online')
      expect(text, file).not.toContain('GIFT H2O · IN-GAME')
      expect(text, file).not.toContain('--------')
    }
  })

  it('the bundle guard knows the seeded proposals and the old local link', () => {
    const guard = read('scripts/crowd-guard.mjs')
    for (const m of [':votes:', 'ch1.online/i/']) expect(guard).toContain(`  ['${m}', `)
    // The marker is the seed string inside the generator's body: if the screen called it again, the build would carry it.
    expect(read('packages/sk-core/src/rules/community.ts')).toContain('`${seed}:votes:${opensAt}`')
  })
})
