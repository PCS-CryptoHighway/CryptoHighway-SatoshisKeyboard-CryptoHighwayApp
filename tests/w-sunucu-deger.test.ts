import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// w-sunucu-deger (Blok 76) · two numbers the screen showed that the game server never said (DERSLER Kural 3, KARAR 75 a).
// (i) The terminal's order panel priced a Ranked "network fee" in H2O from the design numbers (DEMO.nft: SOL fallback,
//     H2O price, margin). The server sends `battery.networkFeeH2o` with every quote (terminal.rules.ts: 0 — no on-chain
//     step) and Ranked is closed there. The row is the server's number or it is not drawn: no "none" row, no counter.
// (ii) The ⓘ live rows about a balance (USD, gold, H2O, KEYS) read this browser's own `game.balances` while the top bar
//     and the wallet screen draw GET /sk/wallet. One counter: the ⓘ reads the same answer the screen holds; "—" before
//     it answers; no KEYS row when the server does not say KEYS (keyUnits null), as the wallet screen.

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
const { serverProgress } = await import('../src/store/sunucu/ilerleme')
const { INFO_LIVE } = await import('../src/content/info/live')
const { liveT } = await import('../src/content/info/live/lt')
const order = await import('../src/screens/terminal/OrderPanel')

const ROOT = join(import.meta.dirname, '..')
const NOW = Date.UTC(2026, 9, 8, 12)
const ctx = () => ({ game: useGame.getState(), now: NOW, quote: () => undefined, server: serverProgress() })
const rows = (id: string) => INFO_LIVE[id as keyof typeof INFO_LIVE]!(ctx())
const value = (id: string, label: string) => rows(id).find((r) => r[0] === label)?.[1]
const A = liveT('liveAccount')

// This browser's own balances, set far from what the server says, so a row that reads them shows it.
const LOCAL = { usd: 9_999, gold: 777, h2o: 40, key: 5_000_000 }
const SERVER = { usdCents: 123_456, gold: 321, h2oCenti: 1_250, keyUnits: 250_000_000 }
const wallet = (balances: Partial<Omit<typeof SERVER, 'keyUnits'>> & { keyUnits?: number | null }) => ({
  data: { connected: true, provider: 'APPLE' as const, account: { guest: false, linked: true }, balances: { ...SERVER, ...balances }, equipped: null, activity: [], connectPrompt: null },
  failure: null,
})

beforeEach(() => {
  const s = useGame.getState()
  useGame.setState({
    wallet: { ...(s.wallet ?? {}), address: 'So1anaLocalAddress1111111111111111111111111', kind: 'passkey', handle: 'local', connectedAt: NOW } as never,
    balances: { ...s.balances, ...LOCAL },
  })
  useEconomy.setState({ wallet: wallet({}) as never })
})

describe('(i) the order panel: the network fee is the server\'s number or no row', () => {
  it('serverNetworkFee: the quote\'s fee when the server charges one; null for 0 and for no quote', () => {
    expect(order.serverNetworkFee({ gold: 3, h2o: 3, networkFeeH2o: 0.42 })).toBe(0.42)
    expect(order.serverNetworkFee({ gold: 3, h2o: 0, networkFeeH2o: 0 })).toBeNull()
    expect(order.serverNetworkFee(null)).toBeNull()
    expect(order.serverNetworkFee(undefined)).toBeNull()
  })

  const src = readFileSync(join(ROOT, 'src/screens/terminal/OrderPanel.tsx'), 'utf8')
  const sf = ts.createSourceFile('OrderPanel.tsx', src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX)
  const fn = (name: string) => sf.statements.find((s): s is ts.FunctionDeclaration => ts.isFunctionDeclaration(s) && s.name?.text === name)!
  const text = (n: ts.Node) => n.getText(sf)

  it('prices nothing with the design numbers: no rules/nft, no DEMO.nft, no networkFeeInH2O', () => {
    const imports = sf.statements.filter(ts.isImportDeclaration).map((d) => (d.moduleSpecifier as ts.StringLiteral).text)
    expect(imports.filter((i) => /rules\/nft$/.test(i))).toEqual([])
    expect(src).not.toMatch(/DEMO\.nft\b/)
    expect(src).not.toMatch(/networkFeeInH2O/)
  })

  it('the browser engine draws no network fee row and charges no fee it cannot show', () => {
    const local = text(fn('LocalOrderPanel'))
    expect(local).not.toContain('order.row.networkFee')
    expect(local).not.toContain('order.costWithFee')
    expect(local).not.toMatch(/loadBattery\([^)]*,[^)]*,[^)]*\)/)
  })

  it('the server panel draws the row only behind serverNetworkFee(quote battery)', () => {
    const server = text(fn('ServerOrderPanel'))
    expect(server).toMatch(/serverNetworkFee\(q\??\.battery\)/)
    const row = /\{(\w+) != null && <Row label=\{t\('terminal:k\.networkFee'\)\} value=\{t\('order\.networkFeeValue', \{ fee: fmtAmount\(\1, /.exec(server)
    expect(row, 'networkFee row gated by the server fee').not.toBeNull()
    expect(server).toMatch(new RegExp(`const ${row![1]} = serverNetworkFee\\(q\\??\\.battery\\)`))
  })
})

describe('(ii) the ⓘ balance rows read the game server\'s wallet, as the screen', () => {
  it('serverProgress carries the wallet balances the top bar draws', () => {
    expect(serverProgress().balances).toEqual(SERVER)
    useEconomy.setState({ wallet: undefined })
    expect(serverProgress().balances).toBeNull()
  })

  it('wallet.page and bar.wallet: KEYS and H2O are the server\'s', () => {
    for (const id of ['wallet.page', 'bar.wallet']) {
      expect(value(id, 'KEYS'), id).toBe('2.5000 KEYS')
      expect(value(id, 'H2O'), id).toBe('12.5 H2O')
    }
  })

  it('bar.h2o: the balance is the server\'s', () => {
    expect(value('bar.h2o', A('balance'))).toBe('12.5 H2O')
  })

  it('the same role: bar.usd, bar.gold, wallet.keys, wallet.connect, wallet.starter', () => {
    expect(value('bar.usd', A('usd.free'))).toBe('$1,234.56')
    expect(value('bar.gold', A('balance'))).toBe(A('unit.gold', { n: '321' }))
    expect(value('wallet.keys', A('balance'))).toBe('2.5000 KEYS')
    expect(value('wallet.keys', A('keys.inKey'))).toBe('250,000,000')
    expect(value('wallet.starter', A('starter.virtualNow'))).toBe('$1,234.56')
    useGame.setState({ wallet: null })
    expect(value('wallet.connect', A('connect.goldWaiting'))).toBe(A('unit.gold', { n: '321' }))
  })

  it('before the server answers: "—", never the browser\'s own number', () => {
    useEconomy.setState({ wallet: undefined })
    for (const [id, label] of [['wallet.page', 'KEYS'], ['wallet.page', 'H2O'], ['bar.wallet', 'H2O'], ['bar.h2o', A('balance')], ['bar.usd', A('usd.free')], ['bar.gold', A('balance')], ['wallet.keys', A('balance')], ['wallet.starter', A('starter.virtualNow')]] as const) {
      expect(value(id, label), `${id} · ${label}`).toBe('—')
    }
  })

  it('no KEYS row when the server does not say KEYS (keyUnits null), as the wallet screen', () => {
    useEconomy.setState({ wallet: wallet({ keyUnits: null }) as never })
    expect(rows('wallet.page').map((r) => r[0])).toEqual(['H2O'])
    expect(rows('bar.wallet').map((r) => r[0])).not.toContain('KEYS')
    expect(rows('wallet.keys').map((r) => r[0])).not.toContain(A('balance'))
    expect(rows('wallet.keys').map((r) => r[0])).not.toContain(A('keys.inKey'))
  })
})
