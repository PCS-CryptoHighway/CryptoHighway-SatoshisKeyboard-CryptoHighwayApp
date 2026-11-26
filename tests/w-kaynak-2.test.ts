import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// w-kaynak-2 (Blok 80) · values the game server never said, part two (DERSLER Kural 3, KARAR 75 a).
// (1) The LFK sheets (`lfa.*`) are opened by the browser's own LFK page and by the signed-in page (ServerLfk), which
//     draws GET /sk/lfk/me. The sheets read only the browser's game, so a signed-in player saw counts the page never
//     showed. One counter: a sheet reads the page's own source (ServerProgress `lfk`, the page's `own && me` pick);
//     a row the server does not say is not drawn.
// (2) `bar.wallet` and `wallet.handle` drew this browser's wallet address; the game server keeps none (sk-cuzdan).
//     KARAR 75 (a): the row is hidden, no "none" row, the `address` key stays in the catalog.

vi.stubEnv('VITE_SK_CROWD', 'server')

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const { useGame } = await import('../src/store/store')
const { useEconomy } = await import('../src/store/sunucu/ekonomi')
const { useM4 } = await import('../src/store/sunucu/m4')
const { serverProgress } = await import('../src/store/sunucu/ilerleme')
const { setSession } = await import('../src/api/session')
const { INFO_LIVE } = await import('../src/content/info/live')
const { liveT } = await import('../src/content/info/live/lt')
const { comboWindowMs, dropChance, loadoutEffects, passiveValue } = await import('@ch/sk-core/rules/lfa')
const { fmtClock, fmtDuration, fmtNum, fmtPercent } = await import('@ch/sk-core/core/format')

const ROOT = join(import.meta.dirname, '..')
const NOW = Date.UTC(2026, 9, 8, 12)
const ctx = () => ({ game: useGame.getState(), now: NOW, quote: () => undefined, server: serverProgress() })
const rows = (id: string) => INFO_LIVE[id as keyof typeof INFO_LIVE]!(ctx())
const labels = (id: string) => rows(id).map((r) => r[0])
const value = (id: string, label: string) => rows(id).find((r) => r[0] === label)?.[1]
const P = liveT('livePlay')
const A = liveT('liveAccount')

// The server's LFK answer: numbers far from the browser's own game, so a row that reads the wrong one shows it.
const item = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  baseId: 'sigil',
  name: 'Keycap Sigil',
  mode: 'both',
  rarity: 'epic',
  plus: 7,
  roll: 0.9,
  affix: 'drop',
  affixRoll: 0.8,
  passive: { label: 'drop chance', unit: '%', value: 9 },
  secondary: { label: 'drop chance', unit: '%', value: 7 },
  active: { id: 'lucky-strike', name: 'Lucky Strike', durationMs: 0 },
  equipped: true,
  serial: 1001,
  season: 1,
  reforges: 4,
  ...over,
})
const SIGIL = item('srv-1')
const LENS = item('srv-2', { baseId: 'lens', name: 'Focus Lens', affix: 'window', active: { id: 'slow-glow', name: 'Slow Glow', durationMs: 6000 }, reforges: 2, plus: 3 })
const BENCH = item('srv-3', { equipped: false, reforges: 1, plus: 1 })
const FOCUS = {
  sessionId: 'f1',
  status: 'OPEN',
  market: 'ETH',
  durationS: 600,
  startedAt: new Date(NOW - 120_000).toISOString(),
  endsAt: new Date(NOW + 480_000).toISOString(),
  remainingMs: 480_000,
  bankrollP1x: 87_654,
  stakeP1x: 100_000,
  batteryGold: 3,
  loadout: [SIGIL, LENS],
  powers: [{ itemId: 'srv-2', at: NOW - 60_000 }],
  result: null,
  leverage: 10,
  keyboardId: null,
}
const run = (over: Record<string, unknown>) => ({ kind: 'laser', id: 'r1', status: 'DONE', at: new Date(NOW - 60_000).toISOString(), points: 4321, grade: 'S', gold: 17, maxCombo: 30, market: null, pnlPct: null, voidReason: null, ...over })
const ME = {
  items: [SIGIL, LENS, BENCH],
  loadout: [SIGIL, LENS],
  slots: 3,
  runs: [run({}), run({ id: 'r0', kind: 'focus', grade: 'B', points: 900, gold: 5, at: new Date(NOW - 3_600_000).toISOString() })],
  openFocus: null as unknown,
  board: { rows: [], you: { rank: 2, userId: 'u', handle: 'me', you: true, value: 4321, count: 6, tier: 'standard', plus: 0 }, total: 9, windowStart: new Date(Date.UTC(2026, 9, 8)).toISOString() },
  forgeRequires: null,
  forgeOpen: true,
  forgeSeed: { hash: 'h', nonceCount: 42, rotateAt: 100 },
  focusKeyboard: null,
}
const SERVER_GOLD = 321

beforeEach(() => {
  const s = useGame.getState()
  // The browser's own LFK: one weak item, two old runs, its own focus session, its own gold and dice.
  const local = { id: 'loc-1', baseId: 'diode', rarity: 'common', plus: 0, roll: 0.1, affix: 'gold', affixRoll: 0.1, reforges: 9, at: NOW - 10 }
  useGame.setState({
    wallet: { ...(s.wallet ?? {}), address: 'So1anaLocalAddress1111111111111111111111111', kind: 'passkey', handle: 'local', connectedAt: NOW } as never,
    balances: { ...s.balances, gold: 777 },
    dice: { ...s.dice, nonce: 5 },
    // "Today" is the fixture's day, not the machine's: the store rolls its window at the real UTC midnight, so without
    // this the browser's run (NOW - 1 s) left "today" every night after 00:00 UTC (measured 2026-10-09 00:07 UTC).
    competition: { ...s.competition, windowStart: Date.UTC(2026, 9, 8) },
    lfa: {
      ...s.lfa,
      items: [local as never],
      loadout: ['loc-1', null, null] as never,
      runs: [{ id: 'l1', kind: 'reflex', at: NOW - 1000, score: 11, grade: 'D', gold: 1, maxCombo: 2, drops: 0 } as never],
      firstDropDone: true,
      focus: { coin: 'BTC', endsAt: NOW + 30_000, balance: 1000, position: null, combo: 2.5, points: 99, usedActives: [] } as never,
    },
  })
  // A new session clears the m4 and economy stores (subscribeSession): sign in first, then the server's answer arrives.
  setSession({ uid: 'u', token: async () => 't' })
  useEconomy.setState({ wallet: { data: { connected: true, provider: 'APPLE', account: { guest: false, linked: true }, balances: { usdCents: 1, gold: SERVER_GOLD, h2oCenti: 0, keyUnits: null }, equipped: null, activity: [], connectPrompt: null }, failure: null } as never })
  useM4.setState({ lfk: { data: { ...ME, openFocus: null } as never } })
})
afterEach(() => setSession(null))

describe('(1) the LFK sheets read the page\'s own source', () => {
  it('serverProgress carries the page\'s pick: the server answer with a session, null without', () => {
    expect(serverProgress().lfk?.runs[0]?.id).toBe('r1')
    expect(serverProgress().lfkBoard).toBe(true)
    setSession(null)
    expect(serverProgress().lfk).toBeNull()
    expect(serverProgress().lfkBoard).toBe(false)
    // An answer still in the store with nobody signed in is not the page's source (Lfa.tsx `own && me`).
    useM4.setState({ lfk: { data: ME as never } })
    expect(serverProgress().lfk).toBeNull()
    expect(serverProgress().lfkBoard).toBe(false)
    setSession({ uid: 'u', token: async () => 't' })
    useM4.setState({ lfk: undefined })
    expect(serverProgress().lfk).toBeNull()
  })

  it('lfa.page: runs and best today from the server board, items from the server', () => {
    expect(value('lfa.page', P('lfa.runsToday'))).toBe('6')
    expect(value('lfa.page', P('bestToday'))).toBe('4,321')
    expect(value('lfa.page', P('lfa.lfkItems'))).toBe('3')
    expect(value('lfa.page', P('lfa.focusSession'))).toBe(P('lfa.noneRunning'))
  })

  it('lfa.page and lfa.focus: the server\'s open session, its cash as the page draws it; no preview rows', () => {
    useM4.setState({ lfk: { data: { ...ME, openFocus: FOCUS } as never } })
    expect(value('lfa.page', P('lfa.focusSession'))).toBe(P('timeLeft', { name: 'ETH', time: fmtClock(480_000) }))
    expect(rows('lfa.focus')).toEqual([
      [P('focus.lockedOn'), P('timeLeft', { name: 'ETH', time: fmtClock(480_000) })],
      [P('focus.sessionCash'), '$876.54'],
    ])
    useM4.setState({ lfk: { data: { ...ME, openFocus: null } as never } })
    expect(rows('lfa.focus')).toEqual([[P('focus.session'), P('lfa.noneRunning')]])
  })

  it('lfa.items and lfa.powers: the server loadout and slots; powers used in the server session', () => {
    expect(rows('lfa.items')).toEqual([
      [P('items.items'), '3'],
      [P('items.equipped'), P('nOfMax', { n: '2', max: '3' })],
    ])
    useM4.setState({ lfk: { data: { ...ME, openFocus: FOCUS } as never } })
    expect(rows('lfa.powers')).toEqual([
      [P('powers.slot', { n: '1' }), 'Lucky Strike'],
      [P('powers.slot', { n: '2' }), P('powers.usedThisSession', { name: 'Slow Glow' })],
      [P('powers.slot', { n: '3' }), P('powers.empty')],
    ])
  })

  it('lfa.combo and lfa.drops: the shared rules on the server loadout; sure first item while the server holds none', () => {
    const stats = [SIGIL, LENS].map((i) => ({ baseId: i.baseId, rarity: i.rarity, plus: i.plus, roll: i.roll, affix: i.affix, affixRoll: i.affixRoll })) as never[]
    const e = loadoutEffects(stats)
    expect(e.windowMs).toBeGreaterThan(0)
    expect(passiveValue(stats[0]!)).toBeGreaterThan(0)
    expect(value('lfa.combo', P('combo.windowAt0'))).toBe(P('seconds', { n: fmtNum(comboWindowMs(0, e.windowMs) / 1000, 'en') }))
    expect(value('lfa.drops', P('drops.bonus'))).toBe(P('drops.bonusValue', { pct: fmtPercent(e.dropPct, 'en', { min: 1, max: 1 }) }))
    expect(value('lfa.drops', P('drops.chanceAt'))).toBe(`${fmtPercent(dropChance(10, e.dropPct) * 100, 'en')} · ${fmtPercent(dropChance(40, e.dropPct) * 100, 'en')}`)
    expect(value('lfa.drops', P('drops.sureFirst'))).toBe(P('used'))
    useM4.setState({ lfk: { data: { ...ME, items: [], loadout: [] } as never } })
    expect(value('lfa.drops', P('drops.sureFirst'))).toBe(P('drops.nextReflexRoll'))
  })

  it('lfa.grade: the server\'s newest run; a void run or none draws no row', () => {
    expect(rows('lfa.grade')).toEqual([
      [P('grade.last'), P('grade.reflex', { grade: 'S' })],
      [P('score'), '4,321'],
      [P('goldPaid'), P('gold', { n: '17' })],
    ])
    useM4.setState({ lfk: { data: { ...ME, runs: [run({ status: 'VOID', grade: null, points: null, gold: null })] } as never } })
    expect(rows('lfa.grade')).toEqual([])
    useM4.setState({ lfk: { data: { ...ME, runs: [] } as never } })
    expect(rows('lfa.grade')).toEqual([])
  })

  it('lfa.reforge and lfa.plus: wallet gold, the server items, the server dice counter', () => {
    expect(rows('lfa.reforge')).toEqual([
      [P('yourGold'), P('gold', { n: String(SERVER_GOLD) })],
      [P('reforge.done'), '7'],
      [P('diceNonce'), '42'],
    ])
    expect(rows('lfa.plus')).toEqual([
      [P('yourGold'), P('gold', { n: String(SERVER_GOLD) })],
      [P('plus.highest'), '+7'],
      [P('diceNonce'), '42'],
    ])
  })

  it('a value the server does not say draws no row: closed forge (no seed), an older server (reforges null), no wallet yet', () => {
    useM4.setState({ lfk: { data: { ...ME, forgeOpen: false, forgeSeed: null, items: [SIGIL, { ...LENS, reforges: null }] } as never } })
    expect(labels('lfa.reforge')).toEqual([P('yourGold')])
    expect(labels('lfa.plus')).toEqual([P('yourGold'), P('plus.highest')])
    useEconomy.setState({ wallet: undefined })
    expect(value('lfa.plus', P('yourGold'))).toBe('—')
  })

  it('lfa.board: the server board when the page draws it (session + server crowd)', () => {
    expect(rows('lfa.board')).toEqual([
      [P('yourBestToday'), '4,321'],
      [P('lfa.runsToday'), '6'],
      [P('cutoffIn'), fmtDuration(12 * 3_600_000)],
    ])
  })

  it('without the server answer every LFK sheet is the browser\'s game, as the page', () => {
    setSession(null)
    expect(value('lfa.page', P('lfa.runsToday'))).toBe('1')
    expect(value('lfa.page', P('lfa.lfkItems'))).toBe('1')
    expect(value('lfa.items', P('items.equipped'))).toBe(P('nOfMax', { n: '1', max: '3' }))
    expect(value('lfa.reforge', P('yourGold'))).toBe(P('gold', { n: '777' }))
    expect(value('lfa.reforge', P('diceNonce'))).toBe('5')
    expect(value('lfa.focus', P('focus.combo'))).toBeDefined()
    expect(value('lfa.board', P('yourBestToday'))).toBe('11')
    expect(value('lfa.grade', P('score'))).toBe('11')
  })

  it('the page picks the same source the sheets read (Lfa.tsx)', () => {
    const src = readFileSync(join(ROOT, 'src/screens/Lfa.tsx'), 'utf8')
    expect(src).toContain('const server = own && me ? me : null')
    expect(src).toMatch(/\{server && crowd \? <ServerLfkBoard me=\{server\}/)
    const m4 = readFileSync(join(ROOT, 'src/store/sunucu/m4.ts'), 'utf8')
    expect(m4).toMatch(/return own \? s\.lfk\?\.data : null|own \? s\.lfk\?\.data : null/)
  })
})

describe('(2) no wallet address in the sheets: the game server keeps none (KARAR 75 a)', () => {
  it('bar.wallet: KEYS and H2O only, no address row', () => {
    expect(labels('bar.wallet')).not.toContain(A('address'))
  })

  it('the same role: wallet.handle draws the handle, no address', () => {
    expect(labels('wallet.handle')).toEqual([A('handle')])
  })

  it('the key stays in the catalog (nothing deleted)', () => {
    for (const lang of ['en', 'tr']) {
      const cat = JSON.parse(readFileSync(join(ROOT, `src/i18n/${lang}/liveAccount.json`), 'utf8')) as Record<string, unknown>
      expect(cat.address, lang).toBeTypeOf('string')
    }
  })

  it('no live sheet reads a wallet address', () => {
    for (const f of ['account.ts', 'agent.ts', 'forge.ts', 'growth.ts', 'play.ts', 'terminal.ts']) {
      expect(readFileSync(join(ROOT, 'src/content/info/live', f), 'utf8'), f).not.toMatch(/\.address\b|shortAddress/)
    }
  })
})

// (3) KARAR 76 (KARAR-NOTU-BASIM-2026-10-08.md): the game server mints nothing (M2 §9 D8). The LFK item shelf's
//     "To NFT" button priced a mint with the design numbers, took this browser's H2O and said "Minted as a Metaplex
//     Core NFT". Behind the born-closed VITE_SK_MINT switch it is not drawn, nor its `inventory.nft` sheet; the code,
//     the rule and the catalog keys stay (no deletion), and the switch opens only when a real server mint exists.
describe('(3) no mint button while the game server mints nothing (KARAR 76)', () => {
  const src = readFileSync(join(ROOT, 'src/screens/lfa/LfaItems.tsx'), 'utf8')
  const sf = ts.createSourceFile('LfaItems.tsx', src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)
  // Every literal that names `needle`, and whether a `MINT_ON_SERVER && …` guard encloses it (`MINT_ON_SERVER && x`,
  // or the true branch of `MINT_ON_SERVER && c ? x : y`).
  const isGate = (n: ts.Node) => ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && n.left.getText(sf) === 'MINT_ON_SERVER'
  const gated = (needle: string): boolean[] => {
    const out: boolean[] = []
    const visit = (n: ts.Node, guard: boolean) => {
      if (ts.isStringLiteral(n) && n.text === needle) out.push(guard)
      if (ts.isConditionalExpression(n) && isGate(n.condition)) {
        visit(n.condition, guard)
        visit(n.whenTrue, true)
        visit(n.whenFalse, guard)
        return
      }
      const g = guard || isGate(n)
      n.forEachChild((c) => visit(c, g))
    }
    visit(sf, false)
    return out
  }

  it('the switch is born closed', async () => {
    const cfg = await import('../src/api/config')
    expect(cfg.MINT_ON_SERVER).toBe(false)
    expect(readFileSync(join(ROOT, 'src/api/config.ts'), 'utf8')).toMatch(/export const MINT_ON_SERVER: boolean = import\.meta\.env\?\.VITE_SK_MINT === 'server'/)
  })

  it('the mint button and its inventory.nft sheet are drawn only behind MINT_ON_SERVER', () => {
    expect(src).toMatch(/import \{[^}]*\bMINT_ON_SERVER\b[^}]*\} from '\.\.\/\.\.\/api\/config'/)
    for (const needle of ['detail.toNft', 'items.coreNft', 'detail.coreNftMint', 'inventory.nft']) {
      const g = gated(needle)
      expect(g.length, needle).toBeGreaterThan(0)
      expect(g.every(Boolean), needle).toBe(true)
    }
  })

  it('nothing else hides behind it: equip, + and reforge stay ungated', () => {
    for (const needle of ['detail.equip', 'detail.reforge', 'detail.inGame', 'lfa.plus', 'lfa.reforge']) {
      const g = gated(needle)
      expect(g.length, needle).toBeGreaterThan(0)
      expect(g.some(Boolean), needle).toBe(false)
    }
  })

  it('the SOL price is watched only for the mint', () => {
    expect(src).toMatch(/useWatchSymbols\(MINT_ON_SERVER \? SOL : NONE\)/)
  })

  it('the catalog keys and the local rule stay (nothing deleted)', () => {
    for (const lang of ['en', 'tr']) {
      const raw = readFileSync(join(ROOT, `src/i18n/${lang}/lfk.json`), 'utf8')
      for (const k of ['toNft', 'coreNft', 'minted', 'mintedBody', 'convertNoH2O']) expect(raw, `${lang} ${k}`).toMatch(new RegExp(`"[a-zA-Z.]*\\.${k}"`))
    }
    expect(readFileSync(join(ROOT, 'src/store/store.ts'), 'utf8')).toContain('convertLfa:')
    expect(src).toContain('useGame.getState().convertLfa(')
  })
})

// (4) KARAR 75 (b), Server Blok 73 (sk-manip-klavye 79694fd9): a manipulation position is opened on the equipped
//     keyboard and carries it (`keyboard`, the terminal's KlavyeOzeti; null on a row from before), and the trial's end
//     closes the manipulation positions on a trial keyboard too (`closeReason: 'trial-ended'`). The trial sheet's
//     "positions that will close" counted the terminal's only: it counts both, from the server's two answers, and reads
//     "—" while either is unanswered. The web reads GET /sk/manip/positions for it (held with the terminal's positions).
describe('(4) the trial closes manipulation positions too: the sheet counts them (KARAR 75 b)', async () => {
  const manip = await import('../src/api/manip')
  const { useServerTerminal } = await import('../src/store/sunucu/terminal')
  const { useIlerleme } = await import('../src/store/sunucu/ilerleme')
  const G = liveT('liveGrowth')
  const KB = (id: string | null) => ({ id, name: id ?? 'Standard', tier: 'standard', plus: 0, leverage: 5, serial: null, legend: false, trialEndsAt: null })
  const row = (id: string, status: string, keyboard: unknown, closeReason: unknown = null) => ({ id, instrument: 'L1', side: 'long', marginUsd: 100, leverage: 5, qty: 1, entry: 1, liq: 0.8, gold: 5, status, openedAt: new Date(NOW).toISOString(), closedAt: null, closePrice: null, pnlUsd: null, markPrice: 1, unrealizedUsd: 0, keyboard, closeReason })

  it('parseManipPositions: the server rows, keyboard as the terminal\'s summary; an older row null; a bad shape refused', () => {
    const out = manip.parseManipPositions({ positions: [row('m1', 'OPEN', KB('t1')), row('m2', 'CLOSED', null, 'trial-ended'), row('m3', 'OPEN', undefined)] })
    expect(out?.map((p) => [p.id, p.status, p.keyboard?.id ?? null, p.closeReason])).toEqual([
      ['m1', 'OPEN', 't1', null],
      ['m2', 'CLOSED', null, 'trial-ended'],
      ['m3', 'OPEN', null, null],
    ])
    expect(manip.parseManipPositions({ positions: [row('m1', 'OPEN', { id: 't1' })] })).toBeNull()
    expect(manip.parseManipPositions({ positions: [row('m1', 'OPEN', null, 'gone')] })).toBeNull()
    expect(manip.parseManipPositions({ open: [] })).toBeNull()
  })

  it('reads GET /sk/manip/positions with the session, held while the terminal holds its positions', () => {
    expect(readFileSync(join(ROOT, 'src/api/manip.ts'), 'utf8')).toContain("apiGet('/sk/manip/positions', parseManipPositions, { auth: true, signal })")
    const term = readFileSync(join(ROOT, 'src/store/sunucu/terminal.ts'), 'utf8')
    const start = term.slice(term.indexOf('export function startServerTerminal'))
    expect(start).toMatch(/holdPoll\('sk\/manip\/positions', POSITIONS_MS, fetchManipPositions, \(r\) => useServerTerminal\.setState\(\{ manipPositions: said\(r\) \}\), true\)/)
    // Another player's session sees none of these rows.
    expect(term).toMatch(/subscribeSession\(\(\) => \{[\s\S]*?useServerTerminal\.setState\(\{ positions: undefined, manipPositions: undefined,/)
  })

  it('trial.end: terminal + open manipulation positions on a trial keyboard; "—" while either is unanswered', () => {
    useIlerleme.setState({ guide: { data: { trial: { tier: 'ember', endsAt: new Date(NOW + 60_000).toISOString(), ended: false, keyboards: [{ id: 't1' }] } } as never, reason: null } })
    useServerTerminal.setState({ positions: { data: [{ keyboard: KB('t1') }, { keyboard: KB('own') }] as never } })
    const label = G('trial.positionsClosing')
    expect(serverProgress().manipPositions).toBeNull()
    expect(value('trial.end', label)).toBe('—')
    useServerTerminal.setState({ manipPositions: { data: manip.parseManipPositions({ positions: [row('m1', 'OPEN', KB('t1')), row('m2', 'CLOSED', KB('t1'), 'trial-ended'), row('m3', 'OPEN', KB('own')), row('m4', 'OPEN', null), row('m5', 'LIQUIDATED', KB('t1'), 'liquidation')] })! } })
    expect(serverProgress().manipPositions?.length).toBe(5)
    expect(value('trial.end', label)).toBe('2')
    useServerTerminal.setState({ positions: undefined })
    expect(value('trial.end', label)).toBe('—')
  })

  it('the manip.position sheet says what the server says (mirror of 79694fd9, then 75524aee, then 67f42daf, then b59befa4, then a527bcc7, then 8ec9b5c8, then 9a2ed6a2, then 6e300d8a, then b8bba9fa, then 220571a1, then 02904ccb, then 16c91987, then a79230ba, then b0455aec, then 3db04970, then ebdff89a, then 5453afec, then fee80f77): leverage from the equipped keyboard', () => {
    const en = JSON.parse(readFileSync(join(ROOT, 'src/i18n/en/info.json'), 'utf8')) as Record<string, string>
    const tr = JSON.parse(readFileSync(join(ROOT, 'src/i18n/tr/info.json'), 'utf8')) as Record<string, string>
    expect(en['manip.position.how.0']).toContain('The leverage comes from the keyboard you have equipped')
    expect(en['manip.position.how.0']).not.toContain('until keyboards arrive')
    expect(tr['manip.position.how.0']).toContain('Kaldıraç kuşandığın klavyeden gelir')
    expect(JSON.parse(readFileSync(join(ROOT, 'src/content/info/source.json'), 'utf8')).server.ref).toBe('36933f6d') // Web #214 (Server main 36933f6d) · Web #408 (Server #399, Onay 231 closed-root words) · Web X395 (Server sk-x395-aktif-odul, Onay 294 2.b-2.e) · Web Onay 287-289 (Server sk-onay-287-288-icerik, Onay 289 3c «Bedel:» ⊇ 94915533 ⊇ c5d9cf2f) · Web X224 (Server X223, no catalog change ⊇ 98d4b2ef) · Web X200 (Server Onay 280 p18.siradaki ⊇ cf94ee4a) · Web X145 (Server X132 P18 piyasaPayi ⊇ a2c60f4d) · Web X122 (Server Onay 271 ⊇ 52710750) · Web X110 · Web X121 (Server X120 ⊇ 4eb7a436) · Web X99 (Server X93 ⊇ c0aa922c) · Web X73-W (Server X73-S ⊇ de3ae23c) · Web Blok 509 (Server 506 ⊇ fa9206fc, Web Blok 481 ⊇ fee80f77)
  })
})
