import { beforeEach, describe, expect, it, vi } from 'vitest'

// w-info-mint-gizle (Blok 74) · KARAR 75 (a): an ⓘ live row that counts something the game server has no source for
// is hidden — no counter, no "none" row. On the web nothing is minted (Server: no mint path, M2 §9 D8), the network
// fee the server sends is 0 H2O (no on-chain step), and KEYS and H2O have no dollar price in the game. So the rows
// that counted this browser's own NFTs or priced with the design numbers (DEMO.nft, DEMO.rewards.keysUsd) are gone
// from every ⓘ a screen opens. The catalog keys stay (liveAccount.json and the rest): a row comes back the day the
// server has a mint record to read it from. Static side: tests/demo-zincir.test.ts › KARAR 75 (a).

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
const store = await import('../src/store/sunucu/ilerleme')
const { INFO_LIVE } = await import('../src/content/info/live')
const { liveT } = await import('../src/content/info/live/lt')

const NOW = Date.UTC(2026, 9, 8, 12)
const SOL = { symbol: 'SOLUSDT', price: 200, at: NOW }
const ctx = () => ({ game: useGame.getState(), now: NOW, quote: (s: string) => (s === 'SOLUSDT' ? (SOL as never) : undefined), server: store.serverProgress() })
const rows = (id: string) => INFO_LIVE[id as keyof typeof INFO_LIVE]!(ctx())
const labels = (id: string) => rows(id).map((r) => r[0])

const A = liveT('liveAccount')
const F = liveT('liveForge')
const G = liveT('liveGrowth')
const P = liveT('livePlay')
const T = liveT('liveTerminal')
const NFT = { mint: 'local-mint', mintedAt: NOW - 1000, h2oPaid: 7 }

// This browser's own NFTs and scrolls, set to what the server never has.
beforeEach(() => {
  const s = useGame.getState()
  useGame.setState({
    wallet: { ...(s.wallet ?? {}), address: 'So1anaLocalAddress1111111111111111111111111', kind: 'passkey', connectedAt: NOW } as never,
    balances: { ...s.balances, key: 5_000_000, h2o: 40 },
    scrolls: { copy: 2, boost: 1, copyNft: 3, boostNft: 4 },
    cosmetics: [{ id: 'c1', nft: NFT } as never, { id: 'c2' } as never],
    lfa: { ...s.lfa, items: [{ id: 'i1', baseId: s.lfa.items[0]?.baseId, nft: NFT } as never] },
  })
})

describe('KARAR 75 (a) · the ⓘ rows with no server source are hidden', () => {
  it('bar.wallet: no NFTs row; KEYS, H2O stay (the address row went too, KARAR 75 a — w-kaynak-2)', () => {
    expect(labels('bar.wallet')).not.toContain('NFTs')
    expect(labels('bar.wallet')).toEqual(['KEYS', 'H2O'])
  })

  it('wallet.page: no NFTs row and no "at fixed prices" dollar value', () => {
    expect(labels('wallet.page')).toEqual(['KEYS', 'H2O'])
    expect(labels('wallet.page')).not.toContain(A('page.atFixedPrices'))
  })

  it('wallet.activity: no item mints row; the reward rows stay', () => {
    expect(labels('wallet.activity')).toEqual([A('activity.rewardTransfers'), A('activity.lastReward')])
  })

  it('bar.h2o: no H2O dollar value at the design price', () => {
    expect(labels('bar.h2o')).toEqual([A('balance'), A('wonAtCutoffs')])
  })

  it('bar.standard and forge.recipe count scrolls without the NFT ones', () => {
    useGame.setState({ keyboards: [{ id: 'k1', tier: 'standard', plus: 0, season: 1, serial: 1, trialEndsAt: null } as never], equippedId: 'k1' })
    expect(rows('bar.standard').find((r) => r[0] === A('standard.scrolls'))?.[1]).toBe('2 · 1')
    expect(rows('forge.recipe').slice(0, 2).map((r) => r[1])).toEqual(['2', '1'])
  })

  it('inventory.cosmetics: no NFT count; lfa.items: no Core NFT count', () => {
    expect(labels('inventory.cosmetics')).toEqual([F('cosmetics.owned')])
    expect(labels('lfa.items')).not.toContain(P('items.coreNfts'))
  })

  it('inventory.nft: no mint price; only your H2O', () => {
    expect(labels('inventory.nft')).toEqual([F('mint.yourH2O')])
  })

  it('gift.page and craft.fee: no network fee in H2O (the server sends it as 0, no on-chain step)', () => {
    expect(labels('gift.page')).not.toContain(G('gift.networkFee'))
    expect(labels('craft.fee')).not.toContain(T('fee.network'))
    expect(labels('craft.fee')).not.toContain(T('fee.solPrice'))
  })

  it('the ⓘ pages no screen opens keep their rows (nothing deleted)', () => {
    expect(labels('wallet.nfts')).toContain('NFTs')
    expect(labels('forge.nft')).toContain(F('mint.costNow'))
  })
})
