import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { ArcadeMarketId } from '../config/arcade-markets'
import { DEMO } from '../config/demo-params'
import { KEY_PER_KEYS } from '../core/format'
import { createRng } from '../core/rng'
import { sha256Hex } from '../core/sha256'
import type { ArcadeSide, Pools, Settlement } from '../sim/arcade'
import { randomSeedHex, rollBps, type SeedCommit } from '../sim/dice'
import { eventPayout, type EventMarket } from '../sim/events'
import type { ForgeItemKind, Forgeable, StepCost } from '../sim/forge'
import { demoAddress, makeHandle } from '../sim/handles'
import { batteryCost, leverageOf, type Mode, type Tier } from '../sim/keyboard'
import { demoMintAddress } from '../sim/nft'
import { BUYBACK_RATE, PACK_BY_ID, buybackAmount, pickCosmetic, pickOdds, type PackCurrency, type PackDef } from '../sim/packs'
import type { ClosedTrade, Position } from '../sim/perps'
import { sessionSecret, signTrade, type SignedTrade } from '../sim/trade-log'
import { nextCutoffAt, utcMidnight } from '../sim/competition'
import { PLAYER_TEAM_ID } from '../sim/craft-field'
import { STREAK_MILESTONES, streakGold } from '../sim/growth'
import { LEGEND_PRICE_KEY, type KeeperRecord } from '../sim/legend'
import { TRIAL_UNLOCKS, trialIdOf } from '../sim/trial'
import { previewForge } from './forgeRules'

const STORAGE_KEY = 'sk:state:v2'
const STORE_VERSION = 3

export const TRIAL_PARAGON_ID = 'trial-paragon'
export const STANDARD_ID = 'standard-1'
export const MASTER_ID = 'master-1'

function newWorldSeed(): string {
  return randomSeedHex(8)
}

function newDice(): DiceState {
  const serverSeed = randomSeedHex(16)
  return { serverSeed, hash: sha256Hex(serverSeed), clientSeed: randomSeedHex(6), nonce: 0, revealed: [] }
}

const cents = (n: number) => Math.round(n * 100) / 100

export function utcDayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export type WalletKind = 'passkey' | 'social-google' | 'social-x' | 'social-apple' | 'phantom' | 'jupiter' | 'metamask' | 'jupiter-mobile'

export type Wallet = { kind: WalletKind; handle: string; address: string; connectedAt: number; sessionExpiresAt: number }

export type NftInfo = { mint: string; mintedAt: number; h2oPaid: number }

export type Keyboard = {
  id: string
  tier: Tier
  plus: number
  season: number
  serial: number
  // Play batteries cost gold; Craft batteries cost gold and H2O.
  batteries: number
  craftBatteries: number
  trialEndsAt: number | null
  nft: NftInfo | null
  // Governance weight: KEYS spent on this item's forge, in key.
  keysSpent: number
  positions: number
  bestRank: number | null
  // The one Satoshi's Keyboard: a Primal Ancient Legendary that paid 21,000,000 key.
  legend?: boolean
}

export type Master = { id: string; tier: Tier; plus: number; season: number; serial: number; nft: NftInfo | null; keysSpent: number }

export type Scrolls = { copy: number; boost: number; copyNft: number; boostNft: number }

export type OwnedCosmetic = { id: string; defId: string; season: number; serial: number; nft: NftInfo | null; acquiredAt: number; source: 'pack' | 'gift' | 'streak' }

export type DiceState = { serverSeed: string; hash: string; clientSeed: string; nonce: number; revealed: SeedCommit[] }

export type ForgeLogEntry = {
  at: number
  kind: ForgeItemKind
  itemId: string
  step: 'level' | 'transform'
  from: Forgeable
  to: Forgeable
  outcome: 'success' | 'fail'
  chanceBps: number
  rollBps: number
  nonce: number
  hash: string
  clientSeed: string
  cost: StepCost
  boost: boolean
  mintH2O: number
}

export type PackOpening = {
  id: string
  packId: PackDef['id']
  currency: PackCurrency
  price: number
  chainFee: number
  gift: boolean
  oddsId: string
  rollBps: number
  pickBps: number | null
  nonce: number
  hash: string
  clientSeed: string
  reward: { type: 'scrolls'; copy: number; boost: number } | { type: 'cosmetic'; cosmeticId: string; ownedId: string }
  soldBack: boolean
  // Presenter override: this roll was forced and will not verify.
  forced: boolean
  at: number
}

export type ArcadeEntry = {
  roundId: string
  market: ArcadeMarketId
  side: ArcadeSide
  stake: number
  lockAt: number
  closeAt: number
  lockPrice: number | null
  closePrice: number | null
  finalPools: Pools | null
  settlement: Settlement | null
  // Presenter override: this round was forced to a jackpot and won't match the live price.
  forced?: boolean
}

export type EventPosition = { id: string; marketId: string; side: 'yes' | 'no'; shares: number; cost: number; priceCents: number; at: number; payout: number | null }

// usd, gold and h2o as amounts; key as integer key (1 KEYS = 100,000,000 key).
export type Balances = { usd: number; gold: number; h2o: number; key: number }

export type TerminalMode = 'play' | 'craft'

export type Notice = { id: string; kind: 'liquidation' | 'reward' | 'dropped'; title: string; body: string; at: number; read: boolean }

export type RewardLine = { lane: string; label: string; rank: number | null; value: number | null; key: number; h2o: number; gold: number; share: number | null }

export type CutoffRecord = {
  id: string
  cutoffAt: number
  windowStart: number
  scheduled: boolean
  lines: RewardLine[]
  grossKey: number
  rentKey: number
  // KEYS that landed, in key, after the first-reward rent.
  totalKey: number
  h2o: number
  gold: number
  summary: string
  txSignature: string
  confirmMs: number
  tradeAvg: number | null
  account: number | null
  craftTrades: number
  // Presenter override: the ranks were set from the presenter panel.
  forced?: boolean
  // Satoshi's Keyboard shield taken from the reward before it was sent, in key.
  protectionKey?: number
  keeper?: 'protected' | 'vulnerable' | null
}

export type Competition = { windowStart: number; startBalance: number; firstKeysPaid: boolean; teamId: number | null }

export type LegendState = {
  // Keepers after the demo world's own history, newest first: the player and whoever took it from them.
  chain: KeeperRecord[]
  // Whether the keeper who isn't the player earned a shield at the last cutoff (presenter switch).
  botProtected: boolean
  // The player's shield, paid from a Craft reward at a cutoff, holds until the next cutoff.
  playerProtectedUntil: number | null
}

export type ThroneShow = { kind: 'claimed' | 'lost'; keeperNo: number; from: string; to: string; at: number }

export type VoteEntry = { proposalId: string; optionId: string; lockedKey: number; weightKey: number; at: number; endsAt: number; returned: boolean }

export type InviteEntry = { id: string; handle: string; createdAt: number; rewarded: boolean }

export type GiftEntry = {
  id: string
  code: string
  h2o: number
  feeH2O: number
  createdAt: number
  expiresAt: number
  status: 'waiting' | 'claimed' | 'returned' | 'clawed-back'
  settledAt: number | null
  friend: string | null
}

export type StreakPing = { days: number; gold: number; milestone: number | null; at: number }

export type ForgeResult = { status: 'blocked'; reason: string } | { status: 'done'; entry: ForgeLogEntry; minted: NftInfo | null }
export type PackResult = { status: 'blocked'; reason: string } | { status: 'done'; opening: PackOpening }

type GameState = {
  schema: number
  worldSeed: string
  audioOn: boolean
  infoMode: boolean
  presenterOpen: boolean
  forceRelic: boolean
  forceCutoffTop: boolean

  onboardingDone: boolean
  firstStrikeRewarded: boolean
  wallet: Wallet | null
  balances: Balances
  keyboards: Keyboard[]
  masters: Master[]
  scrolls: Scrolls
  cosmetics: OwnedCosmetic[]
  equippedId: string | null
  positions: Position[]
  history: SignedTrade[]
  arcade: ArcadeEntry[]
  streak: { days: number; lastDay: string | null }
  trialStartedAt: number | null
  dice: DiceState
  forgeHot: number
  forgeKitGranted: boolean
  forgeLog: ForgeLogEntry[]
  packOpenings: PackOpening[]
  giftPackOpened: boolean
  serialCounter: number
  terminalMode: TerminalMode
  craftIntroSeen: boolean
  craftPrivacy: { hideLive: boolean; blockCopy: boolean }
  competition: Competition
  cutoffs: CutoffRecord[]
  notices: Notice[]
  cutoffShow: CutoffRecord | null
  trialGranted: string[]
  trialEndedAt: number | null
  trialUnlockShow: { tier: Tier; plus: number } | null
  trialEndShow: { tiers: Tier[]; at: number } | null
  legend: LegendState
  throneShow: ThroneShow | null
  votes: VoteEntry[]
  questsClaimed: string[]
  streakMilestones: number[]
  streakPing: StreakPing | null
  invites: InviteEntry[]
  gifts: GiftEntry[]
  notifyOptIn: boolean
  visited: string[]
  usMarketForced: boolean
  forceArcadeJackpot: boolean
  eventMarkets: EventMarket[]
  eventPositions: EventPosition[]

  setAudioOn: (on: boolean) => void
  toggleInfoMode: () => void
  setInfoMode: (on: boolean) => void
  togglePresenter: () => void
  resetDemo: () => void
  setOnboardingDone: (done: boolean) => void

  grantTrial: (now: number) => void
  finishFirstStrike: (pnl: number, won: boolean) => number
  connectWallet: (kind: WalletKind, now: number) => Wallet
  markStreak: (now: number) => number
  equip: (keyboardId: string) => void
  removeKeyboard: (keyboardId: string) => void
  loadBattery: (keyboardId: string, mode: Mode, feeH2O?: number) => boolean
  buyDemoGold: (amount: number) => void
  openPosition: (pos: Position) => 'ok' | 'no-battery' | 'busy' | 'no-funds' | 'trial-in-craft'
  patchPosition: (id: string, patch: Partial<Position>) => void
  settlePosition: (trade: ClosedTrade) => SignedTrade | null
  enterArcade: (entry: ArcadeEntry) => 'ok' | 'already' | 'no-gold' | 'no-funds'
  patchArcade: (roundId: string, patch: Partial<ArcadeEntry>) => void
  settleArcade: (roundId: string, closePrice: number, settlement: Settlement) => void

  setClientSeed: (seed: string) => void
  grantForgeKit: () => boolean
  forgeStrike: (args: { kind: ForgeItemKind; id: string; boost: boolean; material: 'copy' | string; solUsd: number; now: number }) => ForgeResult
  openPack: (args: { packId: PackDef['id']; currency: PackCurrency; gift: boolean; now: number }) => PackResult
  sellBack: (openingId: string) => boolean
  convertCosmetic: (ownedId: string, h2o: number, now: number) => boolean
  convertScroll: (kind: 'copy' | 'boost', h2o: number) => boolean

  grantKeys: (keys: number) => void
  grantScrolls: (copy: number, boost: number) => void
  setForceRelic: (on: boolean) => void
  setForceCutoffTop: (on: boolean) => void
  maxStandardItems: () => void

  setTerminalMode: (mode: TerminalMode) => void
  markCraftIntroSeen: () => void
  setCraftPrivacy: (patch: Partial<{ hideLive: boolean; blockCopy: boolean }>) => void
  applyCutoff: (record: CutoffRecord) => void
  dismissCutoffShow: () => void
  pushNotice: (notice: Omit<Notice, 'id' | 'read'>) => void
  markNoticesRead: () => void

  grantTrialUnlock: (tier: Tier, plus: number, now: number, show: boolean) => void
  endTrial: (now: number, show: boolean) => void
  setTrialStart: (startedAt: number, now: number) => void
  dismissTrialUnlock: () => void
  dismissTrialEnd: () => void
  markVisited: (key: string) => void
  claimQuest: (id: string, gold: number) => boolean
  setNotifyOptIn: (on: boolean) => void
  claimThrone: (args: { keyboardId: string; fromHandle: string; fromNo: number; now: number }) => 'ok' | 'no-pal' | 'no-keys' | 'protected'
  loseThrone: (rival: string, palSerial: number, now: number) => boolean
  setBotProtected: (on: boolean) => void
  grantPalKeyboard: (now: number) => void
  dismissThroneShow: () => void
  castVote: (vote: Omit<VoteEntry, 'returned'>) => 'ok' | 'voted' | 'no-keys' | 'no-weight'
  settleVotes: (now: number) => number
  sendInvite: (handle: string, now: number) => void
  rewardInvite: (id: string) => void
  sendGift: (args: { h2o: number; feeH2O: number; code: string; now: number }) => boolean
  claimGift: (id: string, friend: string, now: number) => void
  clawBackGift: (id: string, now: number) => void
  expireGifts: (now: number) => void

  setUsMarketForced: (on: boolean) => void
  setForceArcadeJackpot: (on: boolean) => void
  listEventMarkets: (markets: EventMarket[]) => void
  buyEvent: (args: { marketId: string; side: 'yes' | 'no'; usd: number; priceCents: number; now: number }) => 'ok' | 'closed' | 'no-funds'
  resolveEventMarket: (id: string, yes: boolean, price: number | null, now: number) => void
}

function newKeyboard(partial: Pick<Keyboard, 'id' | 'tier' | 'plus' | 'serial'> & Partial<Keyboard>): Keyboard {
  return { season: 1, batteries: 0, craftBatteries: 0, trialEndsAt: null, nft: null, keysSpent: 0, positions: 0, bestRank: null, ...partial }
}

function advanceDice(dice: DiceState, used: number): DiceState {
  const nonce = dice.nonce + used
  if (Math.floor(nonce / DEMO.forge.seedRotateEvery) === Math.floor(dice.nonce / DEMO.forge.seedRotateEvery)) return { ...dice, nonce }
  // Rotate: reveal the used seed so every past roll can be checked, and commit to a new one.
  const fresh = randomSeedHex(16)
  return {
    serverSeed: fresh,
    hash: sha256Hex(fresh),
    clientSeed: dice.clientSeed,
    nonce,
    revealed: [{ serverSeed: dice.serverSeed, hash: dice.hash }, ...dice.revealed].slice(0, 20),
  }
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      schema: STORE_VERSION,
      worldSeed: newWorldSeed(),
      audioOn: true,
      infoMode: false,
      presenterOpen: false,
      forceRelic: false,
      forceCutoffTop: false,

      onboardingDone: false,
      firstStrikeRewarded: false,
      wallet: null,
      balances: { usd: 0, gold: 0, h2o: 0, key: 0 },
      keyboards: [],
      masters: [],
      scrolls: { copy: 0, boost: 0, copyNft: 0, boostNft: 0 },
      cosmetics: [],
      equippedId: null,
      positions: [],
      history: [],
      arcade: [],
      streak: { days: 0, lastDay: null },
      trialStartedAt: null,
      dice: newDice(),
      forgeHot: 0,
      forgeKitGranted: false,
      forgeLog: [],
      packOpenings: [],
      giftPackOpened: false,
      serialCounter: 0,
      terminalMode: 'play',
      craftIntroSeen: false,
      craftPrivacy: { hideLive: false, blockCopy: false },
      competition: { windowStart: utcMidnight(Date.now()), startBalance: DEMO.starterPack.usd, firstKeysPaid: false, teamId: PLAYER_TEAM_ID },
      cutoffs: [],
      notices: [],
      cutoffShow: null,
      trialGranted: [],
      trialEndedAt: null,
      trialUnlockShow: null,
      trialEndShow: null,
      legend: { chain: [], botProtected: false, playerProtectedUntil: null },
      throneShow: null,
      votes: [],
      questsClaimed: [],
      streakMilestones: [],
      streakPing: null,
      invites: [],
      gifts: [],
      notifyOptIn: false,
      visited: [],
      usMarketForced: false,
      forceArcadeJackpot: false,
      eventMarkets: [],
      eventPositions: [],

      setAudioOn: (on) => set({ audioOn: on }),
      toggleInfoMode: () => set((s) => ({ infoMode: !s.infoMode })),
      setInfoMode: (on) => set({ infoMode: on }),
      togglePresenter: () => set((s) => ({ presenterOpen: !s.presenterOpen })),
      resetDemo: () => {
        try {
          for (const key of Object.keys(localStorage)) {
            if (key.startsWith('sk:')) localStorage.removeItem(key)
          }
        } catch {
          // storage unavailable: nothing to clear
        }
        window.location.assign('/')
      },
      setOnboardingDone: (done) => set({ onboardingDone: done }),

      grantTrial: (now) => {
        const s = get()
        if (s.trialStartedAt != null) return
        const t = DEMO.firstStrike.trial
        set({
          trialStartedAt: now,
          keyboards: [...s.keyboards, newKeyboard({ id: TRIAL_PARAGON_ID, tier: t.tier, plus: t.plus, serial: 0, trialEndsAt: now + DEMO.trial.durationMs })],
          equippedId: TRIAL_PARAGON_ID,
          trialGranted: [TRIAL_PARAGON_ID],
          trialEndedAt: null,
        })
      },

      finishFirstStrike: (pnl, won) => {
        const s = get()
        const gold = s.firstStrikeRewarded ? 0 : won ? DEMO.firstStrike.rewardGold.win : DEMO.firstStrike.rewardGold.loss
        set({
          firstStrikeRewarded: true,
          balances: { ...s.balances, usd: s.wallet ? s.balances.usd : cents(DEMO.firstStrike.margin + pnl), gold: s.balances.gold + gold },
        })
        return gold
      },

      connectWallet: (kind, now) => {
        const s = get()
        if (s.wallet) return s.wallet
        const rng = createRng(`${s.worldSeed}:wallet:${kind}`)
        const wallet: Wallet = { kind, handle: makeHandle(rng), address: demoAddress(rng), connectedAt: now, sessionExpiresAt: now + DEMO.session.keyTtlMs }
        const keyboards = s.keyboards.some((k) => k.id === STANDARD_ID) ? s.keyboards : [...s.keyboards, newKeyboard({ id: STANDARD_ID, tier: 'standard', plus: 0, serial: rng.int(1_000, 9_999) })]
        const masters = s.masters.length > 0 ? s.masters : [{ id: MASTER_ID, tier: 'standard' as const, plus: 0, season: 1, serial: rng.int(1_000, 9_999), nft: null, keysSpent: 0 }]
        set({
          wallet,
          keyboards,
          masters,
          equippedId: s.equippedId ?? STANDARD_ID,
          balances: { usd: DEMO.starterPack.usd, gold: s.balances.gold + DEMO.starterPack.gold, h2o: s.balances.h2o + DEMO.starterPack.h2o, key: s.balances.key },
        })
        return wallet
      },

      markStreak: (now) => {
        const s = get()
        const today = utcDayKey(now)
        if (s.streak.lastDay === today) return s.streak.days
        const days = s.streak.lastDay === utcDayKey(now - 86_400_000) ? s.streak.days + 1 : 1
        const gold = streakGold(days)
        // Milestones (day 7, 30, 100) add a streak cosmetic and a badge.
        const milestone = STREAK_MILESTONES.find((m) => m.day === days && !s.streakMilestones.includes(m.day)) ?? null
        const earned: OwnedCosmetic[] = milestone
          ? [milestone.cosmeticId, milestone.badgeId].map((defId, i) => ({ id: `streak-${milestone.day}-${i}-${now}`, defId, season: 1, serial: 1_000 + s.serialCounter + i + 1, nft: null, acquiredAt: now, source: 'streak' as const }))
          : []
        set({
          streak: { days, lastDay: today },
          balances: { ...s.balances, gold: cents(s.balances.gold + gold) },
          streakMilestones: milestone ? [...s.streakMilestones, milestone.day] : s.streakMilestones,
          cosmetics: earned.length > 0 ? [...earned, ...s.cosmetics] : s.cosmetics,
          serialCounter: s.serialCounter + earned.length,
          streakPing: { days, gold, milestone: milestone?.day ?? null, at: now },
        })
        return days
      },

      equip: (keyboardId) => {
        if (get().keyboards.some((k) => k.id === keyboardId)) set({ equippedId: keyboardId })
      },

      removeKeyboard: (keyboardId) => {
        const s = get()
        const keyboards = s.keyboards.filter((k) => k.id !== keyboardId)
        set({ keyboards, equippedId: s.equippedId === keyboardId ? (keyboards[0]?.id ?? null) : s.equippedId })
      },

      loadBattery: (keyboardId, mode, feeH2O = 0) => {
        const s = get()
        const kb = s.keyboards.find((k) => k.id === keyboardId)
        if (!kb) return false
        const cost = batteryCost(mode, leverageOf(kb.tier, kb.plus))
        const h2o = cost.h2o + feeH2O
        if (s.balances.gold + 1e-9 < cost.gold || s.balances.h2o + 1e-9 < h2o) return false
        set({
          balances: { ...s.balances, gold: cents(s.balances.gold - cost.gold), h2o: cents(s.balances.h2o - h2o) },
          keyboards: s.keyboards.map((k) =>
            k.id !== keyboardId ? k : mode === 'craft' ? { ...k, craftBatteries: (k.craftBatteries ?? 0) + 1 } : { ...k, batteries: k.batteries + 1 },
          ),
        })
        return true
      },

      buyDemoGold: (amount) => set((s) => ({ balances: { ...s.balances, gold: cents(s.balances.gold + amount) } })),

      openPosition: (pos) => {
        const s = get()
        const kb = s.keyboards.find((k) => k.id === pos.keyboardId)
        const craft = pos.mode === 'craft'
        if (kb && craft && kb.trialEndsAt != null) return 'trial-in-craft'
        if (!kb || (craft ? (kb.craftBatteries ?? 0) : kb.batteries) < 1) return 'no-battery'
        if (s.positions.some((p) => p.keyboardId === pos.keyboardId)) return 'busy'
        if (s.balances.usd + 1e-9 < pos.margin) return 'no-funds'
        set({
          positions: [...s.positions, pos],
          balances: { ...s.balances, usd: cents(s.balances.usd - pos.margin) },
          keyboards: s.keyboards.map((k) =>
            k.id !== kb.id
              ? k
              : craft
                ? { ...k, craftBatteries: (k.craftBatteries ?? 0) - 1, positions: k.positions + 1 }
                : { ...k, batteries: k.batteries - 1, positions: k.positions + 1 },
          ),
        })
        return 'ok'
      },

      patchPosition: (id, patch) => set((s) => ({ positions: s.positions.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),

      settlePosition: (trade) => {
        const s = get()
        if (!s.positions.some((p) => p.id === trade.id)) return null
        const signed = signTrade(trade, sessionSecret(s.worldSeed, s.wallet?.address ?? 'guest'))
        set({
          positions: s.positions.filter((p) => p.id !== trade.id),
          balances: { ...s.balances, usd: cents(s.balances.usd + trade.payout) },
          history: [signed, ...s.history].slice(0, 100),
        })
        return signed
      },

      enterArcade: (entry) => {
        const s = get()
        if (s.arcade.some((e) => e.roundId === entry.roundId)) return 'already'
        if (s.balances.gold + 1e-9 < DEMO.arcade.entryGold) return 'no-gold'
        if (s.balances.usd + 1e-9 < entry.stake) return 'no-funds'
        set({
          arcade: [entry, ...s.arcade].slice(0, 50),
          balances: { ...s.balances, usd: cents(s.balances.usd - entry.stake), gold: cents(s.balances.gold - DEMO.arcade.entryGold) },
        })
        return 'ok'
      },

      patchArcade: (roundId, patch) => set((s) => ({ arcade: s.arcade.map((e) => (e.roundId === roundId ? { ...e, ...patch } : e)) })),

      settleArcade: (roundId, closePrice, settlement) => {
        const s = get()
        const entry = s.arcade.find((e) => e.roundId === roundId)
        if (!entry || entry.settlement) return
        set({
          arcade: s.arcade.map((e) => (e.roundId === roundId ? { ...e, closePrice, settlement } : e)),
          balances: { ...s.balances, usd: cents(s.balances.usd + settlement.payout) },
        })
      },

      setClientSeed: (seed) => set((s) => ({ dice: { ...s.dice, clientSeed: seed.slice(0, 64) || s.dice.clientSeed } })),

      grantForgeKit: () => {
        const s = get()
        if (s.forgeKitGranted || !s.wallet) return false
        const kit = DEMO.forge.kit
        set({ forgeKitGranted: true, scrolls: { ...s.scrolls, copy: s.scrolls.copy + kit.copy, boost: s.scrolls.boost + kit.boost } })
        return true
      },

      forgeStrike: ({ kind, id, boost, material, solUsd, now }) => {
        const s = get()
        const pre = previewForge(s, { kind, id, boost, material, solUsd })
        const { item, step } = pre
        if (pre.problem || !item || !step || step.type === 'max') return { status: 'blocked', reason: pre.problem ?? 'Nothing to forge.' }
        const { cost, chance, minting, mintH2O, duplicate } = pre
        const roll = rollBps(s.dice.serverSeed, s.dice.clientSeed, s.dice.nonce)
        const success = roll < chance
        const minted: NftInfo | null = success && minting ? { mint: demoMintAddress(`${s.worldSeed}:${kind}:${id}`), mintedAt: now, h2oPaid: mintH2O } : null

        const spendScroll = (have: number, haveNft: number) => (have > 0 ? { plain: have - 1, nft: haveNft } : { plain: have, nft: haveNft - 1 })
        const copies = material === 'copy' ? spendScroll(s.scrolls.copy, s.scrolls.copyNft) : { plain: s.scrolls.copy, nft: s.scrolls.copyNft }
        const boosts = boost ? spendScroll(s.scrolls.boost, s.scrolls.boostNft) : { plain: s.scrolls.boost, nft: s.scrolls.boostNft }

        const upgrade = <T extends Keyboard | Master>(it: T): T =>
          it.id !== id ? it : { ...it, ...(success ? step.to : {}), keysSpent: it.keysSpent + cost.key, nft: minted ?? it.nft }

        const entry: ForgeLogEntry = {
          at: now,
          kind,
          itemId: id,
          step: step.type,
          from: step.from,
          to: step.to,
          outcome: success ? 'success' : 'fail',
          chanceBps: chance,
          rollBps: roll,
          nonce: s.dice.nonce,
          hash: s.dice.hash,
          clientSeed: s.dice.clientSeed,
          cost,
          boost,
          mintH2O: minted ? mintH2O : 0,
        }

        set({
          keyboards: (kind === 'keyboard' ? s.keyboards.map(upgrade) : s.keyboards).filter((k) => k.id !== duplicate?.id),
          masters: kind === 'master' ? s.masters.map(upgrade) : s.masters,
          scrolls: { copy: copies.plain, copyNft: copies.nft, boost: boosts.plain, boostNft: boosts.nft },
          balances: {
            usd: cents(s.balances.usd - cost.usd),
            gold: cents(s.balances.gold - cost.gold),
            h2o: cents(s.balances.h2o - (minted ? mintH2O : 0)),
            key: s.balances.key - cost.key,
          },
          dice: advanceDice(s.dice, 1),
          forgeHot: success ? s.forgeHot + 1 : 0,
          forgeLog: [entry, ...s.forgeLog].slice(0, 60),
          equippedId: s.equippedId === duplicate?.id ? id : s.equippedId,
        })
        return { status: 'done', entry, minted }
      },

      openPack: ({ packId, currency, gift, now }) => {
        const s = get()
        const pack = PACK_BY_ID[packId]
        if (!s.wallet) return { status: 'blocked', reason: 'Connect a wallet to open packs.' }
        if (gift && (s.giftPackOpened || packId !== 'cosmetic')) return { status: 'blocked', reason: 'The gift pack is already open.' }
        const price = gift ? 0 : pack.price[currency]
        const fee = gift ? 0 : pack.chainFee[currency]
        const total = price + fee
        const balance = currency === 'gold' ? s.balances.gold : currency === 'h2o' ? s.balances.h2o : s.balances.key / KEY_PER_KEYS
        if (balance + 1e-9 < total) return { status: 'blocked', reason: `Not enough ${currency === 'keys' ? 'KEYS' : currency === 'h2o' ? 'H2O' : 'gold'}.` }

        const roll = s.forceRelic ? 9_999 : rollBps(s.dice.serverSeed, s.dice.clientSeed, s.dice.nonce)
        const row = pickOdds(pack, roll)
        let pickBps: number | null = null
        let serialCounter = s.serialCounter
        let cosmetics = s.cosmetics
        let scrolls = s.scrolls
        let reward: PackOpening['reward']
        if (row.reward.type === 'cosmetic') {
          pickBps = rollBps(s.dice.serverSeed, s.dice.clientSeed, s.dice.nonce + 1)
          const def = pickCosmetic(row.reward.rarity, pickBps)
          serialCounter += 1
          const owned: OwnedCosmetic = { id: `cos-${now}-${s.dice.nonce}`, defId: def.id, season: 1, serial: 1_000 + serialCounter, nft: null, acquiredAt: now, source: gift ? 'gift' : 'pack' }
          cosmetics = [owned, ...s.cosmetics]
          reward = { type: 'cosmetic', cosmeticId: def.id, ownedId: owned.id }
        } else {
          scrolls = { ...s.scrolls, copy: s.scrolls.copy + row.reward.copy, boost: s.scrolls.boost + row.reward.boost }
          reward = { type: 'scrolls', copy: row.reward.copy, boost: row.reward.boost }
        }

        const opening: PackOpening = {
          id: `pack-${now}-${s.dice.nonce}`,
          packId,
          currency: gift ? 'gold' : currency,
          price,
          chainFee: fee,
          gift,
          oddsId: row.id,
          rollBps: roll,
          pickBps,
          nonce: s.dice.nonce,
          hash: s.dice.hash,
          clientSeed: s.dice.clientSeed,
          reward,
          soldBack: false,
          forced: s.forceRelic,
          at: now,
        }

        set({
          balances: {
            ...s.balances,
            gold: currency === 'gold' ? cents(s.balances.gold - total) : s.balances.gold,
            h2o: currency === 'h2o' ? cents(s.balances.h2o - total) : s.balances.h2o,
            key: currency === 'keys' ? s.balances.key - Math.round(total * KEY_PER_KEYS) : s.balances.key,
          },
          cosmetics,
          scrolls,
          serialCounter,
          giftPackOpened: s.giftPackOpened || gift,
          forceRelic: false,
          dice: advanceDice(s.dice, pickBps == null ? 1 : 2),
          packOpenings: [opening, ...s.packOpenings].slice(0, 30),
        })
        return { status: 'done', opening }
      },

      // Only the latest opening, and only while its item is untouched.
      sellBack: (openingId) => {
        const s = get()
        const o = s.packOpenings[0]
        if (!o || o.id !== openingId || o.soldBack) return false
        const pack = PACK_BY_ID[o.packId]
        const refund = o.gift ? Math.round(DEMO.packs.giftPackValueGold * BUYBACK_RATE * 100) / 100 : buybackAmount(pack, o.currency)
        let cosmetics = s.cosmetics
        let scrolls = s.scrolls
        if (o.reward.type === 'cosmetic') {
          const ownedId = o.reward.ownedId
          const owned = s.cosmetics.find((c) => c.id === ownedId)
          if (!owned || owned.nft) return false
          cosmetics = s.cosmetics.filter((c) => c.id !== ownedId)
        } else {
          if (s.scrolls.copy < o.reward.copy || s.scrolls.boost < o.reward.boost) return false
          scrolls = { ...s.scrolls, copy: s.scrolls.copy - o.reward.copy, boost: s.scrolls.boost - o.reward.boost }
        }
        const currency = o.gift ? 'gold' : o.currency
        set({
          cosmetics,
          scrolls,
          balances: {
            ...s.balances,
            gold: currency === 'gold' ? cents(s.balances.gold + refund) : s.balances.gold,
            h2o: currency === 'h2o' ? cents(s.balances.h2o + refund) : s.balances.h2o,
            key: currency === 'keys' ? s.balances.key + Math.round(refund * KEY_PER_KEYS) : s.balances.key,
          },
          packOpenings: s.packOpenings.map((p, i) => (i === 0 ? { ...p, soldBack: true } : p)),
        })
        return true
      },

      convertCosmetic: (ownedId, h2o, now) => {
        const s = get()
        const owned = s.cosmetics.find((c) => c.id === ownedId)
        if (!owned || owned.nft || s.balances.h2o + 1e-9 < h2o) return false
        const nft: NftInfo = { mint: demoMintAddress(`${s.worldSeed}:cosmetic:${ownedId}`), mintedAt: now, h2oPaid: h2o }
        set({
          cosmetics: s.cosmetics.map((c) => (c.id === ownedId ? { ...c, nft } : c)),
          balances: { ...s.balances, h2o: cents(s.balances.h2o - h2o) },
        })
        return true
      },

      convertScroll: (kind, h2o) => {
        const s = get()
        if (s.scrolls[kind] < 1 || s.balances.h2o + 1e-9 < h2o) return false
        set({
          scrolls: kind === 'copy' ? { ...s.scrolls, copy: s.scrolls.copy - 1, copyNft: s.scrolls.copyNft + 1 } : { ...s.scrolls, boost: s.scrolls.boost - 1, boostNft: s.scrolls.boostNft + 1 },
          balances: { ...s.balances, h2o: cents(s.balances.h2o - h2o) },
        })
        return true
      },

      grantKeys: (keys) => set((s) => ({ balances: { ...s.balances, key: s.balances.key + Math.round(keys * KEY_PER_KEYS) } })),
      grantScrolls: (copy, boost) => set((s) => ({ scrolls: { ...s.scrolls, copy: s.scrolls.copy + copy, boost: s.scrolls.boost + boost } })),
      setForceRelic: (on) => set({ forceRelic: on }),
      setForceCutoffTop: (on) => set({ forceCutoffTop: on }),
      maxStandardItems: () =>
        set((s) => ({
          keyboards: s.keyboards.map((k) => (k.tier === 'standard' && k.trialEndsAt == null ? { ...k, plus: 10 } : k)),
          masters: s.masters.map((m) => (m.tier === 'standard' ? { ...m, plus: 10 } : m)),
        })),

      setTerminalMode: (mode) => set({ terminalMode: mode }),
      markCraftIntroSeen: () => set({ craftIntroSeen: true }),
      setCraftPrivacy: (patch) => set((s) => ({ craftPrivacy: { ...s.craftPrivacy, ...patch } })),

      applyCutoff: (record) => {
        const s = get()
        if (s.cutoffs.some((c) => c.id === record.id)) return
        const rewarded = record.totalKey > 0 || record.h2o > 0 || record.gold > 0
        set({
          balances: { ...s.balances, key: s.balances.key + record.totalKey, h2o: cents(s.balances.h2o + record.h2o), gold: cents(s.balances.gold + record.gold) },
          competition: { ...s.competition, windowStart: record.cutoffAt, startBalance: s.balances.usd, firstKeysPaid: s.competition.firstKeysPaid || record.grossKey > 0 },
          legend: record.keeper ? { ...s.legend, playerProtectedUntil: record.keeper === 'protected' ? nextCutoffAt(record.cutoffAt) : null } : s.legend,
          cutoffs: [record, ...s.cutoffs].slice(0, 60),
          notices: [
            { id: `n-${record.id}`, kind: 'reward' as const, title: rewarded ? 'Rewards landed in your wallet' : 'Cutoff: no reward this time', body: record.summary, at: record.cutoffAt, read: false },
            ...s.notices,
          ].slice(0, 40),
          cutoffShow: record,
        })
      },

      dismissCutoffShow: () => set({ cutoffShow: null }),

      pushNotice: (notice) =>
        set((s) => ({ notices: [{ ...notice, id: `n-${notice.at}-${Math.random().toString(36).slice(2, 8)}`, read: false }, ...s.notices].slice(0, 40) })),

      markNoticesRead: () => set((s) => ({ notices: s.notices.map((n) => (n.read ? n : { ...n, read: true })) })),

      grantTrialUnlock: (tier, plus, now, show) => {
        const s = get()
        const id = trialIdOf(tier)
        if (s.trialStartedAt == null || s.trialEndedAt != null || s.trialGranted.includes(id)) return
        const endsAt = s.trialStartedAt + DEMO.trial.durationMs
        if (now >= endsAt) return
        set({
          keyboards: s.keyboards.some((k) => k.id === id) ? s.keyboards : [...s.keyboards, newKeyboard({ id, tier, plus, serial: 0, trialEndsAt: endsAt })],
          trialGranted: [...s.trialGranted, id],
          trialUnlockShow: show ? { tier, plus } : s.trialUnlockShow,
        })
      },

      // Minute 30: every trial keyboard turns to embers and flows back to the forge.
      endTrial: (now, show) => {
        const s = get()
        if (s.trialEndedAt != null) return
        const tiers = s.keyboards.filter((k) => k.trialEndsAt != null).map((k) => k.tier)
        const keyboards = s.keyboards.filter((k) => k.trialEndsAt == null)
        const equippedId = keyboards.some((k) => k.id === s.equippedId) ? s.equippedId : (keyboards.find((k) => k.id === STANDARD_ID)?.id ?? keyboards[0]?.id ?? null)
        set({ keyboards, equippedId, trialEndedAt: now, trialUnlockShow: null, trialEndShow: show && tiers.length > 0 ? { tiers, at: now } : null })
      },

      // Presenter: put the first 30 minutes at any minute.
      setTrialStart: (startedAt, now) => {
        const s = get()
        const elapsed = now - startedAt
        const endsAt = startedAt + DEMO.trial.durationMs
        const due = TRIAL_UNLOCKS.filter((u) => u.atMs <= elapsed)
        const dueIds = new Set(due.map((u) => trialIdOf(u.tier)))
        const dropped = new Set(s.keyboards.filter((k) => k.trialEndsAt != null && !dueIds.has(k.id)).map((k) => k.id))
        const refund = s.positions.filter((p) => dropped.has(p.keyboardId)).reduce((n, p) => n + p.margin, 0)
        let keyboards = s.keyboards.filter((k) => !dropped.has(k.id)).map((k) => (k.trialEndsAt != null ? { ...k, trialEndsAt: endsAt } : k))
        for (const u of due) {
          const id = trialIdOf(u.tier)
          if (!keyboards.some((k) => k.id === id)) keyboards = [...keyboards, newKeyboard({ id, tier: u.tier, plus: u.plus, serial: 0, trialEndsAt: endsAt })]
        }
        const latest = due[due.length - 1]
        set({
          trialStartedAt: startedAt,
          trialEndedAt: null,
          trialGranted: [...dueIds],
          keyboards,
          positions: s.positions.filter((p) => !dropped.has(p.keyboardId)),
          balances: { ...s.balances, usd: cents(s.balances.usd + refund) },
          equippedId: latest ? trialIdOf(latest.tier) : keyboards.some((k) => k.id === s.equippedId) ? s.equippedId : (keyboards[0]?.id ?? null),
          trialUnlockShow: null,
          trialEndShow: null,
        })
      },

      dismissTrialUnlock: () => set({ trialUnlockShow: null }),
      dismissTrialEnd: () => set({ trialEndShow: null }),

      markVisited: (key) => {
        if (!get().visited.includes(key)) set((s) => ({ visited: [...s.visited, key] }))
      },

      claimQuest: (id, gold) => {
        const s = get()
        if (s.questsClaimed.includes(id)) return false
        set({ questsClaimed: [...s.questsClaimed, id], balances: { ...s.balances, gold: cents(s.balances.gold + gold) } })
        return true
      },

      setNotifyOptIn: (on) => set({ notifyOptIn: on }),

      // Any Primal Ancient Legendary plus 21,000,000 key takes the keyboard from a keeper without a shield.
      claimThrone: ({ keyboardId, fromHandle, fromNo, now }) => {
        const s = get()
        const kb = s.keyboards.find((k) => k.id === keyboardId)
        if (!kb || kb.tier !== 'pal' || kb.trialEndsAt != null || kb.legend) return 'no-pal'
        const current = s.legend.chain[0]
        if (current?.you || s.legend.botProtected) return 'protected'
        if (s.balances.key < LEGEND_PRICE_KEY) return 'no-keys'
        const no = fromNo + 1
        const record: KeeperRecord = { no, handle: s.wallet?.handle ?? 'you', since: now, until: null, how: `Claimed from Keeper No. ${fromNo} on a vulnerable day`, palSerial: kb.serial, you: true }
        set({
          keyboards: s.keyboards.map((k) => (k.id === keyboardId ? { ...k, legend: true, keysSpent: k.keysSpent + LEGEND_PRICE_KEY } : k)),
          balances: { ...s.balances, key: s.balances.key - LEGEND_PRICE_KEY },
          legend: { ...s.legend, chain: [record, ...s.legend.chain.map((r, i) => (i === 0 ? { ...r, until: now } : r))], playerProtectedUntil: null },
          equippedId: keyboardId,
          throneShow: { kind: 'claimed', keeperNo: no, from: fromHandle, to: record.handle, at: now },
        })
        return 'ok'
      },

      // A rival PAL owner pays on a day the player's shield is down: the player loses the keyboard and the PAL inside it.
      loseThrone: (rival, palSerial, now) => {
        const s = get()
        const current = s.legend.chain[0]
        if (!current?.you) return false
        if (s.legend.playerProtectedUntil != null && s.legend.playerProtectedUntil > now) return false
        const kb = s.keyboards.find((k) => k.legend)
        const refund = kb ? s.positions.filter((p) => p.keyboardId === kb.id).reduce((n, p) => n + p.margin, 0) : 0
        const keyboards = s.keyboards.filter((k) => !k.legend)
        const record: KeeperRecord = { no: current.no + 1, handle: rival, since: now, until: null, how: `Claimed from Keeper No. ${current.no} on a vulnerable day`, palSerial, you: false }
        set({
          keyboards,
          positions: kb ? s.positions.filter((p) => p.keyboardId !== kb.id) : s.positions,
          balances: { ...s.balances, usd: cents(s.balances.usd + refund) },
          equippedId: keyboards.some((k) => k.id === s.equippedId) ? s.equippedId : (keyboards[0]?.id ?? null),
          legend: { chain: [record, { ...current, until: now }, ...s.legend.chain.slice(1)], botProtected: false, playerProtectedUntil: null },
          throneShow: { kind: 'lost', keeperNo: record.no, from: current.handle, to: rival, at: now },
        })
        return true
      },

      setBotProtected: (on) => set((s) => ({ legend: { ...s.legend, botProtected: on } })),

      // Presenter: a forged Primal Ancient Legendary, as if the whole ladder had been climbed.
      grantPalKeyboard: (now) => {
        const s = get()
        const id = `pal-${now}`
        const serial = 1_000 + s.serialCounter + 1
        const nft: NftInfo = { mint: demoMintAddress(`${s.worldSeed}:pal:${id}`), mintedAt: now, h2oPaid: 3.2 }
        set({ keyboards: [...s.keyboards, newKeyboard({ id, tier: 'pal', plus: 0, serial, nft, keysSpent: 14_265 * KEY_PER_KEYS })], serialCounter: s.serialCounter + 1 })
      },

      dismissThroneShow: () => set({ throneShow: null }),

      castVote: (vote) => {
        const s = get()
        if (s.votes.some((v) => v.proposalId === vote.proposalId)) return 'voted'
        if (vote.lockedKey > s.balances.key) return 'no-keys'
        if (vote.weightKey <= 0) return 'no-weight'
        set({ votes: [{ ...vote, returned: false }, ...s.votes].slice(0, 40), balances: { ...s.balances, key: s.balances.key - vote.lockedKey } })
        return 'ok'
      },

      // Locked KEYS come back when the vote ends.
      settleVotes: (now) => {
        const s = get()
        const due = s.votes.filter((v) => !v.returned && v.endsAt <= now)
        if (due.length === 0) return 0
        const back = due.reduce((n, v) => n + v.lockedKey, 0)
        set({ votes: s.votes.map((v) => (!v.returned && v.endsAt <= now ? { ...v, returned: true } : v)), balances: { ...s.balances, key: s.balances.key + back } })
        return back
      },

      sendInvite: (handle, now) => set((s) => ({ invites: [{ id: `invite-${now}`, handle, createdAt: now, rewarded: false }, ...s.invites].slice(0, 20) })),

      rewardInvite: (id) => {
        const s = get()
        const invite = s.invites.find((i) => i.id === id)
        if (!invite || invite.rewarded) return
        set({ invites: s.invites.map((i) => (i.id === id ? { ...i, rewarded: true } : i)), balances: { ...s.balances, gold: cents(s.balances.gold + DEMO.invite.inviterGold) } })
      },

      sendGift: ({ h2o, feeH2O, code, now }) => {
        const s = get()
        if (h2o <= 0 || s.balances.h2o + 1e-9 < h2o + feeH2O) return false
        const gift: GiftEntry = { id: `gift-${now}`, code, h2o, feeH2O, createdAt: now, expiresAt: now + DEMO.gift.expiryMs, status: 'waiting', settledAt: null, friend: null }
        set({ gifts: [gift, ...s.gifts].slice(0, 20), balances: { ...s.balances, h2o: cents(s.balances.h2o - h2o - feeH2O) } })
        return true
      },

      claimGift: (id, friend, now) =>
        set((s) => ({ gifts: s.gifts.map((g) => (g.id === id && g.status === 'waiting' ? { ...g, status: 'claimed' as const, settledAt: now, friend } : g)) })),

      clawBackGift: (id, now) => {
        const s = get()
        const gift = s.gifts.find((g) => g.id === id && g.status === 'waiting')
        if (!gift) return
        set({ gifts: s.gifts.map((g) => (g.id === id ? { ...g, status: 'clawed-back' as const, settledAt: now } : g)), balances: { ...s.balances, h2o: cents(s.balances.h2o + gift.h2o) } })
      },

      setUsMarketForced: (on) => set({ usMarketForced: on }),
      setForceArcadeJackpot: (on) => set({ forceArcadeJackpot: on }),

      listEventMarkets: (markets) => {
        const s = get()
        const known = new Set(s.eventMarkets.map((m) => m.id))
        const fresh = markets.filter((m) => !known.has(m.id))
        if (fresh.length === 0) return
        const all = [...fresh, ...s.eventMarkets]
        set({ eventMarkets: [...all.filter((m) => !m.resolved), ...all.filter((m) => m.resolved).slice(0, 30)] })
      },

      // A share of the chosen side at the price on screen; it pays $1 if that side is right.
      buyEvent: ({ marketId, side, usd, priceCents, now }) => {
        const s = get()
        const market = s.eventMarkets.find((m) => m.id === marketId)
        if (!market || market.resolved || now >= market.closesAt) return 'closed'
        if (usd <= 0 || s.balances.usd + 1e-9 < usd) return 'no-funds'
        const paid = side === 'yes' ? priceCents : 100 - priceCents
        const position: EventPosition = { id: `event-${now}`, marketId, side, shares: Math.floor((usd / (paid / 100)) * 100) / 100, cost: usd, priceCents: paid, at: now, payout: null }
        set({ eventPositions: [position, ...s.eventPositions].slice(0, 60), balances: { ...s.balances, usd: cents(s.balances.usd - usd) } })
        return 'ok'
      },

      resolveEventMarket: (id, yes, price, now) => {
        const s = get()
        const market = s.eventMarkets.find((m) => m.id === id)
        if (!market || market.resolved) return
        let paid = 0
        const eventPositions = s.eventPositions.map((p) => {
          if (p.marketId !== id || p.payout != null) return p
          const payout = eventPayout(p.shares, p.side, yes)
          paid += payout
          return { ...p, payout }
        })
        set({
          eventMarkets: s.eventMarkets.map((m) => (m.id === id ? { ...m, resolved: { yes, at: now, price } } : m)),
          eventPositions,
          balances: { ...s.balances, usd: cents(s.balances.usd + paid) },
        })
      },

      // Unclaimed gifts go back to the sender when they expire.
      expireGifts: (now) => {
        const s = get()
        const due = s.gifts.filter((g) => g.status === 'waiting' && g.expiresAt <= now)
        if (due.length === 0) return
        set({
          gifts: s.gifts.map((g) => (g.status === 'waiting' && g.expiresAt <= now ? { ...g, status: 'returned' as const, settledAt: now } : g)),
          balances: { ...s.balances, h2o: cents(s.balances.h2o + due.reduce((n, g) => n + g.h2o, 0)) },
        })
      },
    }),
    {
      name: STORAGE_KEY,
      version: STORE_VERSION,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Record<string, unknown>
        if (version < 3) {
          const keyboards = (p.keyboards as Keyboard[] | undefined) ?? []
          p.keyboards = keyboards.map((k) => newKeyboard(k))
          const balances = (p.balances as Partial<Balances> | undefined) ?? {}
          p.balances = { usd: balances.usd ?? 0, gold: balances.gold ?? 0, h2o: balances.h2o ?? 0, key: 0 }
          if (p.wallet) p.masters = [{ id: MASTER_ID, tier: 'standard', plus: 0, season: 1, serial: 1_000 + Math.floor(Math.random() * 9_000), nft: null, keysSpent: 0 }]
          p.schema = STORE_VERSION
        }
        return p as unknown as GameState
      },
      partialize: (s) => ({
        schema: s.schema,
        worldSeed: s.worldSeed,
        audioOn: s.audioOn,
        onboardingDone: s.onboardingDone,
        firstStrikeRewarded: s.firstStrikeRewarded,
        wallet: s.wallet,
        balances: s.balances,
        keyboards: s.keyboards,
        masters: s.masters,
        scrolls: s.scrolls,
        cosmetics: s.cosmetics,
        equippedId: s.equippedId,
        positions: s.positions,
        history: s.history,
        arcade: s.arcade,
        streak: s.streak,
        trialStartedAt: s.trialStartedAt,
        dice: s.dice,
        forgeHot: s.forgeHot,
        forgeKitGranted: s.forgeKitGranted,
        forgeLog: s.forgeLog,
        packOpenings: s.packOpenings,
        giftPackOpened: s.giftPackOpened,
        serialCounter: s.serialCounter,
        terminalMode: s.terminalMode,
        craftIntroSeen: s.craftIntroSeen,
        craftPrivacy: s.craftPrivacy,
        competition: s.competition,
        cutoffs: s.cutoffs,
        notices: s.notices,
        trialGranted: s.trialGranted,
        trialEndedAt: s.trialEndedAt,
        legend: s.legend,
        votes: s.votes,
        questsClaimed: s.questsClaimed,
        streakMilestones: s.streakMilestones,
        invites: s.invites,
        gifts: s.gifts,
        notifyOptIn: s.notifyOptIn,
        visited: s.visited,
        eventMarkets: s.eventMarkets,
        eventPositions: s.eventPositions,
      }),
    },
  ),
)
