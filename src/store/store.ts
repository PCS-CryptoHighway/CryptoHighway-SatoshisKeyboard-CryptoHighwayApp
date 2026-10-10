import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { ArcadeMarketId } from '@ch/sk-core/config/arcade-markets'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { KEY_PER_KEYS } from '@ch/sk-core/core/format'
import { createRng } from '@ch/sk-core/core/rng'
import { sha256Hex } from '@ch/sk-core/core/sha256'
import type { ArcadeSide, Pools, Settlement } from '@ch/sk-core/rules/arcade'
import { randomSeedHex, rollBps, type SeedCommit } from '@ch/sk-core/rules/dice'
import { entryClosesAt, eventPayout, type EventMarket } from '@ch/sk-core/rules/events'
import type { ForgeItemKind, Forgeable, StepCost } from '@ch/sk-core/rules/forge'
import { demoAddress, makeHandle } from '@ch/sk-core/rules/handles'
import { batteryCost, displayName, leverageOf, type Mode, type Tier } from '@ch/sk-core/rules/keyboard'
import { demoMintAddress } from '@ch/sk-core/rules/nft'
import { BUYBACK_RATE, PACK_BY_ID, buybackAmount, pickCosmetic, pickOdds, type PackCurrency, type PackDef } from '@ch/sk-core/rules/packs'
import { closePosition, markPosition, openPosition, type ClosedTrade, type CloseReason, type Position } from '@ch/sk-core/rules/perps'
import { sessionSecret, signTrade, type SignedTrade } from '@ch/sk-core/rules/trade-log'
import { nextCutoffAt, utcMidnight } from '@ch/sk-core/rules/competition'
import { PLAYER_TEAM_ID } from '@ch/sk-core/rules/craft-field'
import { STREAK_MILESTONES, streakGold } from '@ch/sk-core/rules/growth'
import { LEGEND_PRICE_KEY, type KeeperRecord } from '@ch/sk-core/rules/legend'
import { TRIAL_UNLOCKS, trialIdOf } from '@ch/sk-core/rules/trial'
import { RESERVED_TICKERS, STEP_MS, applyPlayerTrade, initialToken, playerLaunch, stepOf, type ForcedFlow, type PlayerTokenTrade, type TokenDef } from '@ch/sk-core/rules/launchpad'
import { LOOKBACK_MS, MANIP_BY_ID, bookAt, crowdReaction, liquidationPrice, positionPnl, priceNow, walkBook, type Fill, type Impact, type ManipInstrumentId, type ManipPosition } from '@ch/sk-core/rules/manip-market'
import { previewForge } from './forgeRules'
import { findTokenDef, tokenStateAt } from './tokens'
import { MARKET_BY_ID, type MarketId } from '@ch/sk-core/config/markets'
import {
  FOCUS,
  LFA_BASE_BY_ID,
  LFA_MAX_PLUS,
  focusClose,
  focusDropCombo,
  focusEndPoints,
  focusQuality,
  gradeOf,
  loadoutEffects,
  plusChanceBps,
  plusCostGold,
  reflexQuality,
  reforgeAffix,
  reforgeCostGold,
  rollDrop,
  runGold,
  type FocusCloseResult,
  type LfaDrop,
  type LfaGrade,
  type LfaItemStats,
} from '@ch/sk-core/rules/lfa'
import { mfDropRoll, mfGold } from '@ch/sk-core/rules/merge-fall'
import {
  ARENA,
  botPnlPct,
  duelGold,
  duelOpponent,
  duelOutcome,
  duelPoints,
  eloDelta,
  nextOut,
  placeForOut,
  royaleBots,
  royaleCosmetic,
  royaleGold,
  royalePoints,
  royaleSchedule,
  type ArenaBot,
  type ArenaOutcome,
  type Contender,
} from '@ch/sk-core/rules/arena'
import type { AgentCondition } from '@ch/sk-core/rules/agent'
import { toggleFollow as toggleFollowList } from '@ch/sk-core/rules/social'
import { seedHash, unitHash } from '@ch/sk-core/rules/hash'
import { baseFromPath } from '../core/appPath'
import type { Msg } from '../i18n/msg'
import { rewardNotice } from './noticeText'

const STORAGE_KEY = 'sk:state:v2'
const STORE_VERSION = 5

// Catalog keys a saved notice may still name after its line moved (a notice outlives a release, store/noticeText.ts).
// Blok 112: the no-reward line is the Server's `kesimKayit:odulYok` (one role, one place).
const MOVED_NOTICE_KEYS: Record<string, string> = { 'growth:notify.reward.noneBody': 'kesimKayit:odulYok' }
const movedMsg = (m: Msg): Msg => (typeof m === 'string' || !MOVED_NOTICE_KEYS[m.key] ? m : { ...m, key: MOVED_NOTICE_KEYS[m.key]! })
export function migrateNotices<T extends { title: Msg; body: Msg }>(notices: readonly T[]): T[] {
  return notices.map((n) => ({ ...n, title: movedMsg(n.title), body: movedMsg(n.body) }))
}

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

export type OwnedCosmetic = { id: string; defId: string; season: number; serial: number; nft: NftInfo | null; acquiredAt: number; source: 'pack' | 'gift' | 'streak' | 'merge-fall' | 'arena' }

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

export type TerminalMode = 'fun' | 'ranked'

// title/body: catalog messages rendered where they are shown (store/noticeText.ts); older saved notices are plain text.
export type Notice = { id: string; kind: 'liquidation' | 'reward' | 'dropped'; title: Msg; body: Msg; at: number; read: boolean }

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

// no-market: the copy it was on has no market any more (KARAR 29), so it came back whole.
export type ManipCloseReason = 'manual' | 'liquidation' | 'trial-ended' | 'legend-lost' | 'no-market'

// Every order in the simulated market, kept for the records that open after the cutoff.
export type ManipOrderRecord = {
  id: string
  instrumentId: ManipInstrumentId
  side: 'buy' | 'sell'
  kind: 'open' | 'close' | 'liquidation'
  notional: number
  avgPrice: number
  midBefore: number
  midAfter: number
  levels: number
  at: number
  positionId: string
}

export type ManipClosed = {
  id: string
  instrumentId: ManipInstrumentId
  side: 'long' | 'short'
  margin: number
  leverage: number
  entry: number
  exit: number
  pnl: number
  payout: number
  reason: ManipCloseReason
  openedAt: number
  closedAt: number
}

// Tokens the player holds; dev = the launch bag bought with their own dev buy.
export type TokenBag = { tokenId: string; tokens: number; cost: number; dev: boolean }

// Realized simulated profit: what the manipulation board counts.
export type ManipRealized = { at: number; pnl: number; source: 'position' | 'token' | 'launch-bag' | 'fees'; ref: string }

export type ManipState = {
  // Pushes on the simulated market: the player's orders, the crowd's answers to them and presenter pushes.
  impacts: Impact[]
  positions: ManipPosition[]
  closed: ManipClosed[]
  orders: ManipOrderRecord[]
  launches: TokenDef[]
  tokenTrades: PlayerTokenTrade[]
  bags: TokenBag[]
  realized: ManipRealized[]
  feesClaimed: Record<string, number>
  forced: ForcedFlow[]
  // Graduations and rugs already celebrated.
  seen: string[]
}

export type ManipShow = {
  kind: 'graduated' | 'rugged'
  tokenId: string
  ticker: string
  name: string
  role: 'creator' | 'holder' | 'rugger' | 'watcher'
  marketCap: number
  // Graduation: the last three minutes. Rug: from the last trade before it.
  change: number
  proceeds: number | null
  at: number
}

export type ManipOpenResult =
  | { status: 'ok'; position: ManipPosition; fill: Fill; midBefore: number; reaction: Impact | null }
  | { status: 'no-keyboard' | 'no-funds' | 'too-big' }
  | { status: 'no-gold'; gold: number }

export type LaunchResult = { status: 'ok'; def: TokenDef } | { status: 'no-wallet' | 'bad-name' | 'bad-ticker' | 'taken' | 'no-gold' | 'no-funds' }

export type TokenTradeResult = { status: 'ok'; quote: number; tokens: number; fee: number; pnl: number | null } | { status: 'gone' | 'no-funds' | 'no-tokens' }

// An LFA item: its powers work only inside LFA.
export type LfaItem = LfaItemStats & { id: string; season: number; serial: number; nft: NftInfo | null; acquiredAt: number; source: 'reflex' | 'focus'; reforges: number }

export type LfaRun = {
  id: string
  kind: 'reflex' | 'focus'
  at: number
  score: number
  grade: LfaGrade
  maxCombo: number
  hits: number
  misses: number
  gold: number
  drops: number
  coin?: MarketId
  trades?: number
  pnl?: number
  pnlPct?: number
}

export type FocusTradeLog = { at: number; side: 'long' | 'short'; pnl: number; win: boolean; combo: number; points: number }

// A timed session locked onto one coin, with its own stake.
export type FocusSession = {
  id: string
  coin: MarketId
  startedAt: number
  endsAt: number
  stake: number
  balance: number
  keyboardId: string
  leverage: number
  position: Position | null
  trades: number
  wins: number
  combo: number
  maxCombo: number
  points: number
  gold: number
  drops: number
  lockOnUntil: number | null
  lucky: boolean
  usedActives: string[]
  log: FocusTradeLog[]
}

export type LfaState = { items: LfaItem[]; loadout: Array<string | null>; runs: LfaRun[]; firstDropDone: boolean; focus: FocusSession | null }

export type LfaGrant = { gold: number; item: LfaItem | null }

export type FocusTradeResult =
  | { status: 'ok'; closed: ClosedTrade | null; opened: boolean; outcome: FocusCloseResult | null; drop: LfaDrop | null; grant: LfaGrant | null }
  | { status: 'no-session' | 'no-price' | 'ended' }

export type MergeFallGame = { id: string; at: number; score: number; highestTier: number; merges: number; maxChain: number; pals: number; drops: number; gold: number; durationMs: number }

export type MergeFallState = { games: MergeFallGame[]; firstDropDone: boolean }

// A duel: both sides play the same market with the same balance, each with their own keyboard's leverage.
export type DuelSession = {
  id: string
  market: MarketId
  startedAt: number
  endsAt: number
  durationMs: number
  startPrice: number
  balance: number
  keyboardId: string
  leverage: number
  position: Position | null
  trades: number
  opponent: ArenaBot
  elo: number
}

export type DuelRecord = {
  id: string
  at: number
  market: MarketId
  durationMs: number
  youPct: number
  themPct: number
  outcome: ArenaOutcome
  eloBefore: number
  eloAfter: number
  opponent: { handle: string; tier: Tier; elo: number }
  gold: number
  points: number
  trades: number
  // Given up before the bell: a loss that pays no gold and no arena points.
  forfeit?: boolean
}

export type RoyaleOut = { id: string; at: number; pnlPct: number; place: number }

// A battle royale seat. slot names the scheduled royale and its field; startsAt can be moved by the presenter.
export type RoyaleSession = {
  id: string
  slot: number
  startsAt: number
  market: MarketId
  startPrice: number | null
  balance: number
  keyboardId: string
  leverage: number
  gold: number
  position: Position | null
  trades: number
  intervalMs: number
  nextOutAt: number
  outs: RoyaleOut[]
  yourPlace: number | null
  finished: boolean
  recorded: boolean
  // Set when one stands: the winner and their PnL, frozen at the finish.
  winner?: { id: string; pnlPct: number } | null
}

export type RoyaleRecord = { id: string; at: number; market: MarketId; place: number; gold: number; points: number; cosmetic: string | null; pnlPct: number }

export type ArenaState = { elo: number; duels: DuelRecord[]; royales: RoyaleRecord[]; duel: DuelSession | null; royale: RoyaleSession | null }

// The keyboard's AI: whether its panel is open in each mode, the markets it watches and the conditions it waits on.
export type AgentState = { panel: { fun: boolean; ranked: boolean }; watches: MarketId[]; conditions: AgentCondition[] }

export type FollowEntry = { handle: string; tier: Tier; plus: number }

export type RoyaleTickResult = { outs: RoyaleOut[]; record: RoyaleRecord | null }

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
  // When each trial keyboard was last replayed from the guide: one a day for each.
  trialReplays: Partial<Record<Tier, number>>
  trialUnlockShow: { tier: Tier; plus: number; replay?: boolean } | null
  trialEndShow: { tiers: Tier[]; at: number; replay?: boolean } | null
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
  manip: ManipState
  manipSelected: ManipInstrumentId
  launchSelected: string | null
  manipShow: ManipShow | null
  lfa: LfaState
  forceLfaRelic: boolean
  mergeFall: MergeFallState
  // Presenter: Primal keycaps still to serve, and a simulated BTC volatility spike.
  forceMergePrimal: number
  mergeVolSpikeUntil: number
  arena: ArenaState
  agent: AgentState
  social: { following: FollowEntry[] }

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
  setAgentPanel: (mode: TerminalMode, open: boolean) => void
  setWatches: (markets: MarketId[]) => void
  addCondition: (condition: AgentCondition) => void
  removeCondition: (id: string) => void
  clearConditions: () => void
  toggleFollow: (entry: FollowEntry) => void
  markCraftIntroSeen: () => void
  setCraftPrivacy: (patch: Partial<{ hideLive: boolean; blockCopy: boolean }>) => void
  applyCutoff: (record: CutoffRecord) => void
  dismissCutoffShow: () => void
  pushNotice: (notice: Omit<Notice, 'id' | 'read'>) => void
  markNoticesRead: () => void

  grantTrialUnlock: (tier: Tier, plus: number, now: number, show: boolean) => void
  endTrial: (now: number, show: boolean) => void
  setTrialStart: (startedAt: number, now: number) => void
  replayTrial: (tier: Tier, now: number, force?: boolean) => 'ok' | 'busy' | 'used' | 'no-wallet'
  endTrialReplay: (now: number) => void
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

  selectManip: (id: ManipInstrumentId) => void
  selectLaunch: (id: string | null) => void
  openManip: (args: { instrumentId: ManipInstrumentId; side: 'long' | 'short'; margin: number; now: number }) => ManipOpenResult
  closeManip: (positionId: string, now: number, reason: ManipCloseReason) => ManipClosed | null
  pushManipImpact: (kind: 'pump' | 'dump' | 'whale-buy' | 'whale-sell', now: number) => void
  launchToken: (args: { name: string; ticker: string; devBuy: number; antiSniper: boolean; vestPct: number; now: number }) => LaunchResult
  tradeToken: (args: { tokenId: string; side: 'buy' | 'sell'; quote?: number; tokens?: number; dev?: boolean; now: number }) => TokenTradeResult
  claimCreatorFees: (tokenId: string, now: number) => number
  forceTokenFlow: (kind: 'rug' | 'whale', tokenId: string, now: number) => void
  markManipSeen: (key: string) => void
  showManip: (show: ManipShow | null) => void

  grantLfaDrop: (drop: LfaDrop, source: 'reflex' | 'focus', now: number) => LfaGrant
  finishReflexRun: (r: { id: string; score: number; maxCombo: number; hits: number; misses: number; wrong: number; avgReactionRatio: number; drops: number; pouchGold: number; now: number }) => LfaRun
  equipLfa: (slot: number, itemId: string | null) => void
  reforgeLfa: (itemId: string) => 'ok' | 'no-gold' | 'missing'
  plusLfa: (itemId: string) => { status: 'success' | 'fail'; rollBps: number; chanceBps: number } | { status: 'no-gold' | 'max' | 'missing' }
  convertLfa: (itemId: string, h2o: number, now: number) => boolean
  startFocus: (args: { coin: MarketId; durationMs: number; now: number }) => 'ok' | 'no-wallet' | 'no-keyboard' | 'no-funds' | 'no-gold' | 'busy'
  focusTrade: (args: { action: 'long' | 'short' | 'close'; price: number; now: number; reason?: CloseReason }) => FocusTradeResult
  triggerFocusActive: (itemId: string, now: number) => boolean
  finishFocus: (price: number, now: number) => LfaRun | null
  setForceLfaRelic: (on: boolean) => void

  mergeFallDrop: (args: { gameId: string; index: number; tier: number; now: number }) => OwnedCosmetic | null
  finishMergeFall: (game: Omit<MergeFallGame, 'gold'>) => MergeFallGame
  takeForcedPrimal: () => boolean
  setForceMergePrimal: (count: number) => void
  setMergeVolSpike: (until: number) => void

  startDuel: (args: { market: MarketId; durationMs: number; price: number; now: number }) => 'ok' | 'no-wallet' | 'no-keyboard' | 'no-gold' | 'no-price' | 'busy' | 'no-opponent'
  duelTrade: (args: { action: 'long' | 'short' | 'close'; price: number; now: number; reason?: CloseReason }) => ClosedTrade | null
  finishDuel: (price: number, now: number, forfeit?: boolean) => DuelRecord | null
  joinRoyale: (now: number) => 'ok' | 'no-wallet' | 'no-keyboard' | 'no-gold' | 'busy' | 'no-players'
  leaveRoyale: (now: number) => void
  royaleTrade: (args: { action: 'long' | 'short' | 'close'; price: number; now: number; reason?: CloseReason }) => ClosedTrade | null
  royaleTick: (price: number, now: number) => RoyaleTickResult
  setRoyaleFast: (on: boolean, now: number) => void
  startRoyaleNow: (now: number) => void
}

function newKeyboard(partial: Pick<Keyboard, 'id' | 'tier' | 'plus' | 'serial'> & Partial<Keyboard>): Keyboard {
  return { season: 1, batteries: 0, craftBatteries: 0, trialEndsAt: null, nft: null, keysSpent: 0, positions: 0, bestRank: null, ...partial }
}

const EMPTY_MANIP: ManipState = { impacts: [], positions: [], closed: [], orders: [], launches: [], tokenTrades: [], bags: [], realized: [], feesClaimed: {}, forced: [], seen: [] }

// Pushes older than the lookback have faded out of every price.
function pruneImpacts(impacts: Impact[], now: number): Impact[] {
  return impacts.filter((e) => e.at > now - LOOKBACK_MS).slice(-400)
}

const EMPTY_LFA: LfaState = { items: [], loadout: [null, null, null], runs: [], firstDropDone: false, focus: null }

// The equipped LFA items, slot order.
export function lfaLoadout(lfa: LfaState): LfaItem[] {
  return lfa.loadout.map((id) => lfa.items.find((i) => i.id === id)).filter((i): i is LfaItem => i != null)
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
      terminalMode: 'fun',
      craftIntroSeen: false,
      craftPrivacy: { hideLive: false, blockCopy: false },
      competition: { windowStart: utcMidnight(Date.now()), startBalance: DEMO.starterPack.usd, firstKeysPaid: false, teamId: PLAYER_TEAM_ID },
      cutoffs: [],
      notices: [],
      cutoffShow: null,
      trialGranted: [],
      trialEndedAt: null,
      trialReplays: {},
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
      manip: EMPTY_MANIP,
      manipSelected: 'KEYS',
      launchSelected: null,
      manipShow: null,
      lfa: EMPTY_LFA,
      forceLfaRelic: false,
      mergeFall: { games: [], firstDropDone: false },
      forceMergePrimal: 0,
      mergeVolSpikeUntil: 0,
      arena: { elo: ARENA.eloStart, duels: [], royales: [], duel: null, royale: null },
      agent: { panel: { fun: true, ranked: false }, watches: [], conditions: [] },
      social: { following: [] },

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
        window.location.assign(baseFromPath(window.location.pathname))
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
            k.id !== keyboardId ? k : mode === 'ranked' ? { ...k, craftBatteries: (k.craftBatteries ?? 0) + 1 } : { ...k, batteries: k.batteries + 1 },
          ),
        })
        return true
      },

      buyDemoGold: (amount) => set((s) => ({ balances: { ...s.balances, gold: cents(s.balances.gold + amount) } })),

      openPosition: (pos) => {
        const s = get()
        const kb = s.keyboards.find((k) => k.id === pos.keyboardId)
        const craft = pos.mode === 'ranked'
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
          // The copy is used up; its batteries move to the keyboard that survives.
          keyboards: (kind === 'keyboard' ? s.keyboards.map(upgrade) : s.keyboards)
            .map((k) => (duplicate && k.id === id ? { ...k, batteries: k.batteries + duplicate.batteries, craftBatteries: (k.craftBatteries ?? 0) + (duplicate.craftBatteries ?? 0) } : k))
            .filter((k) => k.id !== duplicate?.id),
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
        if (!s.wallet) return { status: 'blocked', reason: 'Connect your account to open packs.' }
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
      setAgentPanel: (mode, open) => set((s) => ({ agent: { ...s.agent, panel: { ...s.agent.panel, [mode]: open } } })),
      setWatches: (markets) => set((s) => ({ agent: { ...s.agent, watches: [...new Set(markets)] } })),
      addCondition: (condition) => set((s) => ({ agent: { ...s.agent, conditions: [...s.agent.conditions, condition] } })),
      removeCondition: (id) => set((s) => ({ agent: { ...s.agent, conditions: s.agent.conditions.filter((c) => c.id !== id) } })),
      clearConditions: () => set((s) => ({ agent: { ...s.agent, conditions: [] } })),
      toggleFollow: (entry) => set((s) => ({ social: { following: toggleFollowList(s.social.following, entry) } })),
      markCraftIntroSeen: () => set({ craftIntroSeen: true }),
      setCraftPrivacy: (patch) => set((s) => ({ craftPrivacy: { ...s.craftPrivacy, ...patch } })),

      applyCutoff: (record) => {
        const s = get()
        if (s.cutoffs.some((c) => c.id === record.id)) return
        set({
          balances: { ...s.balances, key: s.balances.key + record.totalKey, h2o: cents(s.balances.h2o + record.h2o), gold: cents(s.balances.gold + record.gold) },
          competition: { ...s.competition, windowStart: record.cutoffAt, startBalance: s.balances.usd, firstKeysPaid: s.competition.firstKeysPaid || record.grossKey > 0 },
          legend: record.keeper ? { ...s.legend, playerProtectedUntil: record.keeper === 'protected' ? nextCutoffAt(record.cutoffAt) : null } : s.legend,
          cutoffs: [record, ...s.cutoffs].slice(0, 60),
          notices: [
            { id: `n-${record.id}`, kind: 'reward' as const, ...rewardNotice(record), at: record.cutoffAt, read: false },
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

      // The guide hands a trial keyboard back for five minutes, once a day for each tier. What it earns is
      // real: gold, H2O, cosmetics and PnL all count, batteries still cost gold, and Craft stays closed to it.
      replayTrial: (tier, now, force = false) => {
        const s = get()
        if (!s.wallet) return 'no-wallet'
        const unlock = TRIAL_UNLOCKS.find((u) => u.tier === tier)
        if (!unlock) return 'used'
        if (s.keyboards.some((k) => k.trialEndsAt != null && k.trialEndsAt > now) && !force) return 'busy'
        const last = s.trialReplays[tier]
        if (!force && last != null && utcDayKey(last) === utcDayKey(now)) return 'used'
        const id = trialIdOf(tier)
        // A forced replay from the presenter panel clears whatever trial keyboard is still out, margin returned.
        const dropped = new Set(s.keyboards.filter((k) => k.trialEndsAt != null).map((k) => k.id))
        const refund = s.positions.filter((p) => dropped.has(p.keyboardId)).reduce((n, p) => n + p.margin, 0)
        set({
          keyboards: [...s.keyboards.filter((k) => !dropped.has(k.id)), newKeyboard({ id, tier, plus: unlock.plus, serial: 0, trialEndsAt: now + DEMO.trial.replayMs })],
          positions: s.positions.filter((p) => !dropped.has(p.keyboardId)),
          balances: { ...s.balances, usd: cents(s.balances.usd + refund) },
          equippedId: id,
          terminalMode: 'fun',
          trialReplays: force ? s.trialReplays : { ...s.trialReplays, [tier]: now },
          trialUnlockShow: { tier, plus: unlock.plus, replay: true },
        })
        return 'ok'
      },

      // A replay runs out the way the first 30 minutes did: embers, and back to your own keyboard.
      endTrialReplay: (now) => {
        const s = get()
        const over = s.keyboards.filter((k) => k.trialEndsAt != null && k.trialEndsAt <= now)
        if (over.length === 0) return
        const ids = new Set(over.map((k) => k.id))
        const keyboards = s.keyboards.filter((k) => !ids.has(k.id))
        const equippedId = keyboards.some((k) => k.id === s.equippedId) ? s.equippedId : (keyboards.find((k) => k.id === STANDARD_ID)?.id ?? keyboards[0]?.id ?? null)
        set({ keyboards, equippedId, trialUnlockShow: null, trialEndShow: { tiers: over.map((k) => k.tier), at: now, replay: true } })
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
        const how = fromNo > 0 ? `Claimed from Keeper No. ${fromNo} on a vulnerable day` : 'First to pay 21,000,000 key with a Primal Ancient Legendary'
        const record: KeeperRecord = { no, handle: s.wallet?.handle ?? 'you', since: now, until: null, how, palSerial: kb.serial, you: true }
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
        // The manipulation positions on the lost keyboard are sold on the curve as `legend-lost` (the Server's rule,
        // manip.service pozisyonuEfsaneKaybiIleKapat), before the keyboard goes; the engine would otherwise call it a trial's end.
        if (kb) for (const p of s.manip.positions.filter((x) => x.keyboardId === kb.id)) get().closeManip(p.id, now, 'legend-lost')
        const after = get()
        const refund = kb ? s.positions.filter((p) => p.keyboardId === kb.id).reduce((n, p) => n + p.margin, 0) : 0
        const keyboards = s.keyboards.filter((k) => !k.legend)
        const record: KeeperRecord = { no: current.no + 1, handle: rival, since: now, until: null, how: `Claimed from Keeper No. ${current.no} on a vulnerable day`, palSerial, you: false }
        set({
          keyboards,
          positions: kb ? s.positions.filter((p) => p.keyboardId !== kb.id) : s.positions,
          balances: { ...after.balances, usd: cents(after.balances.usd + refund) },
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
        if (!market || market.resolved || now >= entryClosesAt(market)) return 'closed'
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

      selectManip: (id) => set({ manipSelected: id }),
      selectLaunch: (id) => set({ launchSelected: id }),

      // A market order on a virtual copy: it walks the simulated book at the keyboard's leverage and moves the price.
      openManip: ({ instrumentId, side, margin, now }) => {
        const s = get()
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        if (!kb) return { status: 'no-keyboard' }
        const leverage = leverageOf(kb.tier, kb.plus)
        const gold = batteryCost('fun', leverage).gold
        if (!(margin > 0) || s.balances.usd + 1e-9 < margin) return { status: 'no-funds' }
        if (s.balances.gold + 1e-9 < gold) return { status: 'no-gold', gold }
        const inst = MANIP_BY_ID[instrumentId]
        const mid = priceNow(s.worldSeed, inst, now, s.manip.impacts)
        const requested = margin * leverage
        const fill = walkBook(bookAt(s.worldSeed, inst, mid, now), inst, mid, side === 'long' ? 'buy' : 'sell', requested)
        if (fill.notional < requested * 0.999) return { status: 'too-big' }
        const id = `manip-${now}-${s.manip.orders.length}`
        const position: ManipPosition = {
          id,
          instrumentId,
          side,
          margin,
          leverage,
          notional: fill.notional,
          qty: fill.qty,
          entry: fill.avgPrice,
          liq: liquidationPrice(side, fill.avgPrice, leverage),
          openedAt: now,
          gold,
          keyboardId: kb.id,
          keyboardName: displayName(kb),
        }
        const push: Impact = { instrumentId, at: now, kind: 'you', logImpact: fill.logImpact, rampMs: 0, halfLifeMs: inst.halfLifeMs, size: fill.notional }
        const reaction = crowdReaction(s.worldSeed, inst, id, now, fill.logImpact)
        const order: ManipOrderRecord = { id: `${id}:open`, instrumentId, side: side === 'long' ? 'buy' : 'sell', kind: 'open', notional: fill.notional, avgPrice: fill.avgPrice, midBefore: mid, midAfter: fill.lastPrice, levels: fill.levels, at: now, positionId: id }
        set({
          balances: { ...s.balances, usd: cents(s.balances.usd - margin), gold: cents(s.balances.gold - gold) },
          manip: {
            ...s.manip,
            positions: [...s.manip.positions, position],
            impacts: pruneImpacts([...s.manip.impacts, push, ...(reaction ? [reaction] : [])], now),
            orders: [order, ...s.manip.orders].slice(0, 120),
          },
        })
        get().markStreak(now)
        return { status: 'ok', position, fill, midBefore: mid, reaction }
      },

      // Closing walks the book the other way. A liquidation loses the margin, and its forced close still hits the book.
      closeManip: (positionId, now, reason) => {
        const s = get()
        const pos = s.manip.positions.find((p) => p.id === positionId)
        if (!pos) return null
        const inst = MANIP_BY_ID[pos.instrumentId]
        const mid = priceNow(s.worldSeed, inst, now, s.manip.impacts)
        // KARAR 29: a copy with no market left has no price to close at. Nothing is gained or lost: the margin and the
        // gold come back, no order is recorded and the board counts nothing.
        if (!Number.isFinite(mid)) {
          const returned: ManipClosed = { id: pos.id, instrumentId: pos.instrumentId, side: pos.side, margin: pos.margin, leverage: pos.leverage, entry: pos.entry, exit: pos.entry, pnl: 0, payout: pos.margin, reason: 'no-market', openedAt: pos.openedAt, closedAt: now }
          set({
            balances: { ...s.balances, usd: cents(s.balances.usd + pos.margin), gold: cents(s.balances.gold + pos.gold) },
            manip: { ...s.manip, positions: s.manip.positions.filter((p) => p.id !== pos.id), closed: [returned, ...s.manip.closed].slice(0, 60) },
          })
          return returned
        }
        const side = pos.side === 'long' ? 'sell' : 'buy'
        const fill = walkBook(bookAt(s.worldSeed, inst, mid, now), inst, mid, side, pos.qty, 'qty')
        const liquidated = reason === 'liquidation'
        const exit = liquidated ? pos.liq : fill.avgPrice
        const payout = liquidated ? 0 : cents(Math.max(0, pos.margin + positionPnl(pos, exit)))
        const closed: ManipClosed = {
          id: pos.id,
          instrumentId: pos.instrumentId,
          side: pos.side,
          margin: pos.margin,
          leverage: pos.leverage,
          entry: pos.entry,
          exit,
          pnl: cents(payout - pos.margin),
          payout,
          reason,
          openedAt: pos.openedAt,
          closedAt: now,
        }
        const push: Impact = { instrumentId: pos.instrumentId, at: now, kind: liquidated ? 'liquidation' : 'you', logImpact: fill.logImpact, rampMs: 0, halfLifeMs: inst.halfLifeMs, size: fill.notional }
        const order: ManipOrderRecord = { id: `${pos.id}:${liquidated ? 'liquidation' : 'close'}`, instrumentId: pos.instrumentId, side, kind: liquidated ? 'liquidation' : 'close', notional: fill.notional, avgPrice: fill.avgPrice, midBefore: mid, midAfter: fill.lastPrice, levels: fill.levels, at: now, positionId: pos.id }
        set({
          balances: { ...s.balances, usd: cents(s.balances.usd + payout) },
          manip: {
            ...s.manip,
            positions: s.manip.positions.filter((p) => p.id !== pos.id),
            closed: [closed, ...s.manip.closed].slice(0, 60),
            impacts: pruneImpacts([...s.manip.impacts, push], now),
            orders: [order, ...s.manip.orders].slice(0, 120),
            realized: [{ at: now, pnl: closed.pnl, source: 'position' as const, ref: pos.id }, ...s.manip.realized].slice(0, 300),
          },
        })
        return closed
      },

      // Presenter: a pump, a dump or a whale on the instrument open in manipulation mode.
      pushManipImpact: (kind, now) => {
        const s = get()
        const inst = MANIP_BY_ID[s.manipSelected]
        const whale = kind === 'whale-buy' || kind === 'whale-sell'
        const magnitude = whale ? 0.05 : 0.12
        const push: Impact = {
          instrumentId: inst.id,
          at: now,
          kind,
          logImpact: kind === 'pump' || kind === 'whale-buy' ? magnitude : -magnitude,
          rampMs: whale ? 0 : 50_000,
          halfLifeMs: inst.halfLifeMs * (whale ? 1 : 1.5),
          size: inst.depth * (whale ? 14 : 9),
        }
        set({ manip: { ...s.manip, impacts: pruneImpacts([...s.manip.impacts, push], now) } })
      },

      launchToken: ({ name, ticker, devBuy, antiSniper, vestPct, now }) => {
        const s = get()
        if (!s.wallet) return { status: 'no-wallet' }
        const cleanName = name.trim().replace(/\s+/g, ' ')
        const cleanTicker = ticker.trim().toUpperCase()
        if (!/^[A-Za-z0-9 ]{2,24}$/.test(cleanName)) return { status: 'bad-name' }
        if (!/^[A-Z0-9]{2,6}$/.test(cleanTicker)) return { status: 'bad-ticker' }
        if (RESERVED_TICKERS.has(cleanTicker) || s.manip.launches.some((d) => d.ticker === cleanTicker)) return { status: 'taken' }
        const fee = DEMO.manipulation.launchFeeGold
        if (s.balances.gold + 1e-9 < fee) return { status: 'no-gold' }
        if (devBuy < 0 || s.balances.usd + 1e-9 < devBuy) return { status: 'no-funds' }
        const def = playerLaunch({ seed: s.worldSeed, id: `you-${now}`, ticker: cleanTicker, name: cleanName, creator: s.wallet.handle, launchedAt: now, antiSniper, vestPct, devBuy })
        const devTokens = initialToken(def).devTokens
        set({
          balances: { ...s.balances, usd: cents(s.balances.usd - devBuy), gold: cents(s.balances.gold - fee) },
          launchSelected: def.id,
          manip: {
            ...s.manip,
            launches: [def, ...s.manip.launches].slice(0, 40),
            bags: devTokens > 0 ? [{ tokenId: def.id, tokens: devTokens, cost: devBuy, dev: true }, ...s.manip.bags] : s.manip.bags,
          },
        })
        return { status: 'ok', def }
      },

      // A trade on the bonding curve (or the pool after graduation), applied to the same replayed state everyone sees.
      tradeToken: ({ tokenId, side, quote = 0, tokens = 0, dev = false, now }) => {
        const s = get()
        const def = findTokenDef(s.worldSeed, tokenId, s.manip.launches)
        if (!def || now < def.launchedAt) return { status: 'gone' }
        const bag = s.manip.bags.find((b) => b.tokenId === tokenId && b.dev === dev) ?? null
        if (side === 'buy' && (dev || !(quote > 0) || s.balances.usd + 1e-9 < quote)) return { status: 'no-funds' }
        if (side === 'sell' && (!bag || !(tokens > 0))) return { status: 'no-tokens' }
        const handle = s.wallet?.handle ?? 'you'
        const state = tokenStateAt(s.worldSeed, def, now, s.manip.tokenTrades, handle, s.manip.forced)
        const trade: PlayerTokenTrade = { tokenId, at: now, side, quote: side === 'buy' ? quote : 0, tokens: side === 'sell' && bag ? Math.min(tokens, bag.tokens) : 0, dev }
        const fill = applyPlayerTrade(def, state, trade, handle)
        let bags = s.manip.bags
        let realized = s.manip.realized
        let usd = s.balances.usd
        let pnl: number | null = null
        if (side === 'buy') {
          usd -= quote
          bags = bag ? bags.map((b) => (b === bag ? { ...b, tokens: b.tokens + fill.tokens, cost: b.cost + quote } : b)) : [{ tokenId, tokens: fill.tokens, cost: quote, dev: false }, ...bags]
        } else if (bag) {
          const costOut = bag.cost * Math.min(1, fill.tokens / bag.tokens)
          pnl = fill.quote - costOut
          usd += fill.quote
          const left = bag.tokens - fill.tokens
          bags = left < 1 ? bags.filter((b) => b !== bag) : bags.map((b) => (b === bag ? { ...b, tokens: left, cost: b.cost - costOut } : b))
          realized = [{ at: now, pnl, source: dev ? ('launch-bag' as const) : ('token' as const), ref: tokenId }, ...realized].slice(0, 300)
        }
        set({ balances: { ...s.balances, usd: cents(usd) }, manip: { ...s.manip, bags, realized, tokenTrades: [...s.manip.tokenTrades, trade].slice(-400) } })
        return { status: 'ok', quote: fill.quote, tokens: fill.tokens, fee: fill.fee, pnl }
      },

      // Half of every trading fee on the player's own launch, before and after graduation.
      claimCreatorFees: (tokenId, now) => {
        const s = get()
        const def = s.manip.launches.find((d) => d.id === tokenId)
        if (!def || now < def.launchedAt) return 0
        const state = tokenStateAt(s.worldSeed, def, now, s.manip.tokenTrades, s.wallet?.handle ?? 'you', s.manip.forced)
        const already = s.manip.feesClaimed[tokenId] ?? 0
        const amount = Math.floor((state.curve.creatorFees - already) * 100) / 100
        if (amount < 0.01) return 0
        set({
          balances: { ...s.balances, usd: cents(s.balances.usd + amount) },
          manip: {
            ...s.manip,
            feesClaimed: { ...s.manip.feesClaimed, [tokenId]: already + amount },
            realized: [{ at: now, pnl: amount, source: 'fees' as const, ref: tokenId }, ...s.manip.realized].slice(0, 300),
          },
        })
        return amount
      },

      // Presenter: lands on the next simulation step, so the live state and every replay agree.
      forceTokenFlow: (kind, tokenId, now) =>
        set((s) => ({ manip: { ...s.manip, forced: [...s.manip.forced, { tokenId, kind, at: (stepOf(now) + 1) * STEP_MS }].slice(-60) } })),

      markManipSeen: (key) => {
        if (!get().manip.seen.includes(key)) set((s) => ({ manip: { ...s.manip, seen: [...s.manip.seen, key].slice(-200) } }))
      },

      showManip: (show) => set({ manipShow: show }),

      // Gold goes straight to the balance; an item lands in the first free loadout slot.
      grantLfaDrop: (drop, source, now) => {
        const s = get()
        if (drop.kind === 'none') return { gold: 0, item: null }
        if (drop.kind === 'gold') {
          set({ balances: { ...s.balances, gold: cents(s.balances.gold + drop.gold) } })
          return { gold: drop.gold, item: null }
        }
        const serial = 1_000 + s.serialCounter + 1
        const item: LfaItem = {
          id: `lfa-${now}-${serial}`,
          baseId: drop.baseId,
          rarity: drop.rarity,
          plus: 0,
          roll: drop.roll,
          affix: drop.affix,
          affixRoll: drop.affixRoll,
          season: 1,
          serial,
          nft: null,
          acquiredAt: now,
          source,
          reforges: 0,
        }
        const loadout = [...s.lfa.loadout]
        const free = loadout.indexOf(null)
        if (free >= 0) loadout[free] = item.id
        set({ serialCounter: s.serialCounter + 1, forceLfaRelic: false, lfa: { ...s.lfa, items: [item, ...s.lfa.items].slice(0, 80), loadout, firstDropDone: true } })
        return { gold: 0, item }
      },

      finishReflexRun: (r) => {
        const s = get()
        const effects = loadoutEffects(lfaLoadout(s.lfa))
        const grade = gradeOf(reflexQuality(r))
        const endGold = r.hits > 0 ? runGold(grade, effects.goldPct) : 0
        const run: LfaRun = { id: r.id, kind: 'reflex', at: r.now, score: r.score, grade, maxCombo: r.maxCombo, hits: r.hits, misses: r.misses + r.wrong, gold: cents(endGold + r.pouchGold), drops: r.drops }
        set({ balances: { ...s.balances, gold: cents(s.balances.gold + endGold) }, lfa: { ...s.lfa, runs: [run, ...s.lfa.runs].slice(0, 60) } })
        return run
      },

      equipLfa: (slot, itemId) => {
        const s = get()
        if (slot < 0 || slot >= s.lfa.loadout.length) return
        const loadout = s.lfa.loadout.map((id) => (id === itemId ? null : id))
        loadout[slot] = itemId
        set({ lfa: { ...s.lfa, loadout } })
      },

      // Rerolls the secondary power with the forge's verifiable dice. The item never burns.
      reforgeLfa: (itemId) => {
        const s = get()
        const it = s.lfa.items.find((i) => i.id === itemId)
        if (!it) return 'missing'
        const cost = reforgeCostGold(it.rarity)
        if (s.balances.gold + 1e-9 < cost) return 'no-gold'
        const next = reforgeAffix(rollBps(s.dice.serverSeed, s.dice.clientSeed, s.dice.nonce), rollBps(s.dice.serverSeed, s.dice.clientSeed, s.dice.nonce + 1))
        set({
          balances: { ...s.balances, gold: cents(s.balances.gold - cost) },
          dice: advanceDice(s.dice, 2),
          lfa: { ...s.lfa, items: s.lfa.items.map((i) => (i.id === itemId ? { ...i, ...next, reforges: i.reforges + 1 } : i)) },
        })
        return 'ok'
      },

      // A + attempt: one verifiable roll against the level's chance. A failed attempt keeps the item as it was.
      plusLfa: (itemId) => {
        const s = get()
        const it = s.lfa.items.find((i) => i.id === itemId)
        if (!it) return { status: 'missing' }
        if (it.plus >= LFA_MAX_PLUS) return { status: 'max' }
        const cost = plusCostGold(it.plus)
        if (s.balances.gold + 1e-9 < cost) return { status: 'no-gold' }
        const chanceBps = plusChanceBps(it.plus)
        const roll = rollBps(s.dice.serverSeed, s.dice.clientSeed, s.dice.nonce)
        const success = roll < chanceBps
        set({
          balances: { ...s.balances, gold: cents(s.balances.gold - cost) },
          dice: advanceDice(s.dice, 1),
          lfa: success ? { ...s.lfa, items: s.lfa.items.map((i) => (i.id === itemId ? { ...i, plus: i.plus + 1 } : i)) } : s.lfa,
        })
        return { status: success ? 'success' : 'fail', rollBps: roll, chanceBps }
      },

      convertLfa: (itemId, h2o, now) => {
        const s = get()
        const it = s.lfa.items.find((i) => i.id === itemId)
        if (!it || it.nft || s.balances.h2o + 1e-9 < h2o) return false
        const nft: NftInfo = { mint: demoMintAddress(`${s.worldSeed}:lfa:${itemId}`), mintedAt: now, h2oPaid: h2o }
        set({ balances: { ...s.balances, h2o: cents(s.balances.h2o - h2o) }, lfa: { ...s.lfa, items: s.lfa.items.map((i) => (i.id === itemId ? { ...i, nft } : i)) } })
        return true
      },

      // A focus session takes its stake from the shared balance and one battery: 1 gold per 1x.
      startFocus: ({ coin, durationMs, now }) => {
        const s = get()
        if (!s.wallet) return 'no-wallet'
        if (s.lfa.focus) return 'busy'
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        if (!kb) return 'no-keyboard'
        const leverage = leverageOf(kb.tier, kb.plus)
        const gold = batteryCost('fun', leverage).gold
        if (s.balances.usd + 1e-9 < FOCUS.stake) return 'no-funds'
        if (s.balances.gold + 1e-9 < gold) return 'no-gold'
        const focus: FocusSession = {
          id: `focus-${now}`,
          coin,
          startedAt: now,
          endsAt: now + durationMs,
          stake: FOCUS.stake,
          balance: FOCUS.stake,
          keyboardId: kb.id,
          leverage,
          position: null,
          trades: 0,
          wins: 0,
          combo: 0,
          maxCombo: 0,
          points: 0,
          gold: 0,
          drops: 0,
          lockOnUntil: null,
          lucky: false,
          usedActives: [],
          log: [],
        }
        set({ balances: { ...s.balances, usd: cents(s.balances.usd - FOCUS.stake), gold: cents(s.balances.gold - gold) }, lfa: { ...s.lfa, focus } })
        get().markStreak(now)
        return 'ok'
      },

      // Long, short or close at the live price. A switch closes first; each close feeds the focus combo.
      focusTrade: ({ action, price, now, reason = 'manual' }) => {
        const s = get()
        const f = s.lfa.focus
        if (!f) return { status: 'no-session' }
        if (reason === 'manual' && now >= f.endsAt) return { status: 'ended' }
        if (!(price > 0)) return { status: 'no-price' }
        let session: FocusSession = f
        let closed: ClosedTrade | null = null
        let outcome: FocusCloseResult | null = null
        let drop: LfaDrop | null = null
        if (f.position) {
          const effects = loadoutEffects(lfaLoadout(s.lfa))
          closed = closePosition(f.position, price, now, reason)
          outcome = focusClose({ combo: f.combo, pnlNet: closed.pnlNet, balanceBefore: f.balance, keepLossPct: effects.keepLossPct, lockOn: f.lockOnUntil != null && now < f.lockOnUntil, pointsPct: effects.pointsPct })
          session = {
            ...f,
            position: null,
            balance: cents(closed.payout),
            trades: f.trades + 1,
            wins: f.wins + (outcome.win ? 1 : 0),
            combo: outcome.comboAfter,
            maxCombo: Math.max(f.maxCombo, outcome.comboAfter),
            points: f.points + outcome.points,
            log: [{ at: now, side: f.position.side, pnl: closed.pnlNet, win: outcome.win, combo: outcome.comboAfter, points: outcome.points }, ...f.log].slice(0, 30),
          }
          if (outcome.win && outcome.comboAfter >= 2) {
            drop = rollDrop({ seed: s.worldSeed, runId: f.id, index: session.trades, combo: focusDropCombo(outcome.comboAfter), bonusPct: effects.dropPct + (f.lucky ? 100 : 0), force: s.forceLfaRelic ? 'relic' : null })
            session = { ...session, lucky: false }
          }
        }
        const opened = action !== 'close' && reason === 'manual' && session.balance >= 1
        if (opened) {
          session = {
            ...session,
            position: openPosition({ id: `${f.id}-${session.trades + 1}`, market: MARKET_BY_ID[f.coin], side: action, margin: session.balance, leverage: f.leverage, markPrice: price, now, keyboardId: f.keyboardId }),
          }
        }
        set({ lfa: { ...s.lfa, focus: session } })
        let grant: LfaGrant | null = null
        if (drop && drop.kind !== 'none') {
          const g = get().grantLfaDrop(drop, 'focus', now)
          grant = g
          set((st) => ({ lfa: { ...st.lfa, focus: st.lfa.focus ? { ...st.lfa.focus, drops: st.lfa.focus.drops + 1, gold: cents(st.lfa.focus.gold + g.gold) } : null } }))
        }
        return { status: 'ok', closed, opened, outcome, drop, grant }
      },

      // Lock-on and Lucky Strike are the actives that work in a focus session; each once per session.
      triggerFocusActive: (itemId, now) => {
        const s = get()
        const f = s.lfa.focus
        const it = s.lfa.items.find((i) => i.id === itemId)
        if (!f || !it || f.usedActives.includes(itemId) || !s.lfa.loadout.includes(itemId)) return false
        const active = LFA_BASE_BY_ID[it.baseId].active
        if (active.id !== 'lock-on' && active.id !== 'lucky-strike') return false
        set({
          lfa: {
            ...s.lfa,
            focus: { ...f, usedActives: [...f.usedActives, itemId], lockOnUntil: active.id === 'lock-on' ? now + active.durationMs : f.lockOnUntil, lucky: active.id === 'lucky-strike' || f.lucky },
          },
        })
        return true
      },

      // Closes what's open, returns the balance, grades the session and pays its gold.
      finishFocus: (price, now) => {
        const before = get().lfa.focus
        if (!before) return null
        if (before.position) {
          if (!(price > 0)) return null
          get().focusTrade({ action: 'close', price, now, reason: now >= before.endsAt ? 'strike-timer' : 'manual' })
        }
        const s = get()
        const f = s.lfa.focus
        if (!f) return null
        const effects = loadoutEffects(lfaLoadout(s.lfa))
        const pnl = cents(f.balance - f.stake)
        const pnlPct = (pnl / f.stake) * 100
        const grade = gradeOf(focusQuality({ maxCombo: f.maxCombo, wins: f.wins, trades: f.trades, pnlPct }))
        const endGold = f.trades > 0 ? runGold(grade, effects.goldPct) : 0
        const run: LfaRun = {
          id: f.id,
          kind: 'focus',
          at: now,
          score: f.points + focusEndPoints(pnlPct, effects.pointsPct),
          grade,
          maxCombo: f.maxCombo,
          hits: f.wins,
          misses: f.trades - f.wins,
          gold: cents(endGold + f.gold),
          drops: f.drops,
          coin: f.coin,
          trades: f.trades,
          pnl,
          pnlPct,
        }
        set({
          balances: { ...s.balances, usd: cents(s.balances.usd + f.balance), gold: cents(s.balances.gold + endGold) },
          lfa: { ...s.lfa, focus: null, runs: [run, ...s.lfa.runs].slice(0, 60) },
        })
        return run
      },

      setForceLfaRelic: (on) => set({ forceLfaRelic: on }),

      // A merge that makes Ancient or higher may drop a cosmetic; the first Merge Fall drop is guaranteed.
      mergeFallDrop: ({ gameId, index, tier, now }) => {
        const s = get()
        const roll = mfDropRoll({ seed: s.worldSeed, gameId, index, tier, guaranteed: !s.mergeFall.firstDropDone && tier >= 2 })
        if (!roll) return null
        const def = pickCosmetic(roll.rarity, roll.pickBps)
        const serial = 1_000 + s.serialCounter + 1
        const owned: OwnedCosmetic = { id: `mf-${now}-${serial}`, defId: def.id, season: 1, serial, nft: null, acquiredAt: now, source: 'merge-fall' }
        set({ cosmetics: [owned, ...s.cosmetics], serialCounter: s.serialCounter + 1, mergeFall: { ...s.mergeFall, firstDropDone: true } })
        return owned
      },

      finishMergeFall: (g) => {
        const s = get()
        const game: MergeFallGame = { ...g, gold: mfGold(g.score) }
        set({ balances: { ...s.balances, gold: cents(s.balances.gold + game.gold) }, mergeFall: { ...s.mergeFall, games: [game, ...s.mergeFall.games].slice(0, 60) } })
        return game
      },

      takeForcedPrimal: () => {
        const n = get().forceMergePrimal
        if (n <= 0) return false
        set({ forceMergePrimal: n - 1 })
        return true
      },

      setForceMergePrimal: (count) => set({ forceMergePrimal: Math.max(0, count) }),
      setMergeVolSpike: (until) => set({ mergeVolSpikeUntil: until }),

      // Both duelists get the same balance on the same market. One battery (1 gold per 1x) powers your keyboard.
      startDuel: ({ market, durationMs, price, now }) => {
        const s = get()
        if (!s.wallet) return 'no-wallet'
        if (s.arena.duel) return 'busy'
        if (!(price > 0)) return 'no-price'
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        if (!kb) return 'no-keyboard'
        const leverage = leverageOf(kb.tier, kb.plus)
        const gold = batteryCost('fun', leverage).gold
        if (s.balances.gold + 1e-9 < gold) return 'no-gold'
        const id = `duel-${now}`
        // KARAR 21: only a real player is an opponent; with none matched, nothing starts and no gold is taken.
        const opponent = duelOpponent(s.worldSeed, id, s.arena.elo)
        if (!opponent) return 'no-opponent'
        const duel: DuelSession = {
          id,
          market,
          startedAt: now,
          endsAt: now + durationMs,
          durationMs,
          startPrice: price,
          balance: ARENA.balance,
          keyboardId: kb.id,
          leverage,
          position: null,
          trades: 0,
          opponent,
          elo: s.arena.elo,
        }
        set({ balances: { ...s.balances, gold: cents(s.balances.gold - gold) }, arena: { ...s.arena, duel } })
        get().markStreak(now)
        return 'ok'
      },

      // Long, short or close with the whole duel balance. A switch closes first.
      duelTrade: ({ action, price, now, reason = 'manual' }) => {
        const s = get()
        const d = s.arena.duel
        if (!d || !(price > 0) || (reason === 'manual' && now >= d.endsAt)) return null
        let next: DuelSession = d
        let closed: ClosedTrade | null = null
        if (d.position) {
          closed = closePosition(d.position, price, now, reason)
          next = { ...next, position: null, balance: cents(closed.payout), trades: d.trades + 1 }
        }
        if (action !== 'close' && reason === 'manual' && next.balance >= 1) {
          next = { ...next, position: openPosition({ id: `${d.id}-${next.trades + 1}`, market: MARKET_BY_ID[d.market], side: action, margin: next.balance, leverage: d.leverage, markPrice: price, now, keyboardId: d.keyboardId }) }
        }
        set({ arena: { ...s.arena, duel: next } })
        return closed
      },

      // The higher percent PnL wins; the ELO league moves by the expected result. A forfeit is a loss that pays nothing.
      finishDuel: (price, now, forfeit = false) => {
        const before = get().arena.duel
        if (!before) return null
        if (before.position) {
          if (!(price > 0)) return null
          get().duelTrade({ action: 'close', price, now, reason: 'strike-timer' })
        }
        const s = get()
        const d = s.arena.duel
        if (!d) return null
        const youPct = ((d.balance - ARENA.balance) / ARENA.balance) * 100
        const themPct = botPnlPct(d.opponent, Math.min(now, d.endsAt) - d.startedAt, price > 0 ? price / d.startPrice - 1 : 0)
        const outcome = forfeit ? 0 : duelOutcome(youPct, themPct)
        const delta = eloDelta(d.elo, d.opponent.elo, outcome)
        const gold = forfeit ? 0 : duelGold(outcome)
        const record: DuelRecord = {
          id: d.id,
          at: now,
          market: d.market,
          durationMs: d.durationMs,
          youPct,
          themPct,
          outcome,
          eloBefore: d.elo,
          eloAfter: d.elo + delta,
          opponent: { handle: d.opponent.handle, tier: d.opponent.tier, elo: d.opponent.elo },
          gold,
          points: forfeit ? 0 : duelPoints(outcome, d.elo, d.opponent.elo),
          trades: d.trades,
          forfeit,
        }
        set({ balances: { ...s.balances, gold: cents(s.balances.gold + gold) }, arena: { ...s.arena, elo: d.elo + delta, duel: null, duels: [record, ...s.arena.duels].slice(0, 60) } })
        return record
      },

      // A seat in the next scheduled royale. One battery (1 gold per 1x), refunded if you leave before it starts.
      joinRoyale: (now) => {
        const s = get()
        if (!s.wallet) return 'no-wallet'
        if (s.arena.royale && !s.arena.royale.finished) return 'busy'
        const kb = s.keyboards.find((k) => k.id === s.equippedId)
        if (!kb) return 'no-keyboard'
        const leverage = leverageOf(kb.tier, kb.plus)
        const gold = batteryCost('fun', leverage).gold
        if (s.balances.gold + 1e-9 < gold) return 'no-gold'
        const { startsAt, market } = royaleSchedule(now)
        // KARAR 21: a royale needs other real players; alone, no seat is sold.
        if (royaleBots(s.worldSeed, startsAt).length === 0) return 'no-players'
        const royale: RoyaleSession = {
          id: `royale-${startsAt}-${Math.round(now)}`,
          slot: startsAt,
          startsAt,
          market,
          startPrice: null,
          balance: ARENA.balance,
          keyboardId: kb.id,
          leverage,
          gold,
          position: null,
          trades: 0,
          intervalMs: ARENA.eliminationMs,
          nextOutAt: startsAt + ARENA.eliminationMs,
          outs: [],
          yourPlace: null,
          finished: false,
          recorded: false,
          winner: null,
        }
        set({ balances: { ...s.balances, gold: cents(s.balances.gold - gold) }, arena: { ...s.arena, royale } })
        get().markStreak(now)
        return 'ok'
      },

      leaveRoyale: (now) => {
        const s = get()
        const r = s.arena.royale
        if (!r || (!r.finished && r.yourPlace == null && now >= r.startsAt)) return
        const refund = !r.finished && now < r.startsAt ? r.gold : 0
        set({ balances: { ...s.balances, gold: cents(s.balances.gold + refund) }, arena: { ...s.arena, royale: null } })
      },

      royaleTrade: ({ action, price, now, reason = 'manual' }) => {
        const s = get()
        const r = s.arena.royale
        if (!r || r.finished || r.yourPlace != null || now < r.startsAt || !(price > 0)) return null
        let next: RoyaleSession = r
        let closed: ClosedTrade | null = null
        if (r.position) {
          closed = closePosition(r.position, price, now, reason)
          next = { ...next, position: null, balance: cents(closed.payout), trades: r.trades + 1 }
        }
        if (action !== 'close' && reason === 'manual' && next.balance >= 1) {
          next = { ...next, position: openPosition({ id: `${r.id}-${next.trades + 1}`, market: MARKET_BY_ID[r.market], side: action, margin: next.balance, leverage: r.leverage, markPrice: price, now, keyboardId: r.keyboardId }) }
        }
        set({ arena: { ...s.arena, royale: next } })
        return closed
      },

      // Every elimination tick the lowest PnL still standing is out, until one stands. Rewards land once your place is known.
      royaleTick: (price, now) => {
        const result: RoyaleTickResult = { outs: [], record: null }
        let r = get().arena.royale
        if (!r || !(price > 0) || now < r.startsAt) return result
        if (r.startPrice == null) r = { ...r, startPrice: price }
        const bots = royaleBots(get().worldSeed, r.slot)
        // A seat kept from before (KARAR 21): with nobody else in it, the royale doesn't run and the battery comes back.
        if (bots.length === 0) {
          const s = get()
          set({ balances: { ...s.balances, gold: cents(s.balances.gold + (r.yourPlace == null && !r.recorded ? r.gold : 0)) }, arena: { ...s.arena, royale: null } })
          return result
        }
        for (let guard = 0; !r.finished && now >= r.nextOutAt && guard < ARENA.royalePlayers; guard++) {
          const at: number = r.nextOutAt
          const ret = price / (r.startPrice ?? price) - 1
          const gone = new Set(r.outs.map((o) => o.id))
          const yourEquity = r.position ? markPosition(r.position, price, at).equity : r.balance
          const field: Contender[] = [
            ...bots.map((b) => ({ id: b.id, pnlPct: botPnlPct(b, at - r!.startsAt, ret), out: gone.has(b.id) })),
            { id: 'you', pnlPct: (yourEquity / ARENA.balance - 1) * 100, out: r.yourPlace != null },
          ]
          const outId = nextOut(field)
          if (!outId) break
          const out: RoyaleOut = { id: outId, at, pnlPct: field.find((c) => c.id === outId)!.pnlPct, place: placeForOut(r.outs.length) }
          let next: RoyaleSession = { ...r, outs: [...r.outs, out], nextOutAt: at + r.intervalMs }
          const closeYours = () => {
            if (!next.position) return
            const closed = closePosition(next.position, price, now, 'manual')
            next = { ...next, position: null, balance: cents(closed.payout), trades: next.trades + 1 }
          }
          if (outId === 'you') {
            closeYours()
            next = { ...next, yourPlace: out.place }
          }
          const standing = field.filter((c) => !c.out && c.id !== outId)
          if (standing.length === 1) {
            next = { ...next, finished: true, winner: { id: standing[0]!.id, pnlPct: standing[0]!.pnlPct } }
            if (standing[0]!.id === 'you') {
              closeYours()
              next = { ...next, yourPlace: 1 }
            }
          }
          result.outs.push(out)
          r = next
        }
        const s = get()
        if (r.yourPlace != null && !r.recorded) {
          const place = r.yourPlace
          const gold = royaleGold(place)
          const rarity = royaleCosmetic(place)
          let cosmetics = s.cosmetics
          let serialCounter = s.serialCounter
          let cosmetic: string | null = null
          if (rarity) {
            const def = pickCosmetic(rarity, Math.floor(unitHash(seedHash(`${s.worldSeed}:${r.id}:podium`), place) * 10_000))
            serialCounter += 1
            cosmetics = [{ id: `arena-${now}-${serialCounter}`, defId: def.id, season: 1, serial: 1_000 + serialCounter, nft: null, acquiredAt: now, source: 'arena' as const }, ...cosmetics]
            cosmetic = def.id
          }
          const record: RoyaleRecord = { id: r.id, at: now, market: r.market, place, gold, points: royalePoints(place), cosmetic, pnlPct: (r.balance / ARENA.balance - 1) * 100 }
          result.record = record
          set({ balances: { ...s.balances, gold: cents(s.balances.gold + gold) }, cosmetics, serialCounter, arena: { ...s.arena, royale: { ...r, recorded: true }, royales: [record, ...s.arena.royales].slice(0, 40) } })
        } else {
          set({ arena: { ...s.arena, royale: r } })
        }
        return result
      },

      // Presenter: eliminations every 10 seconds instead of every minute.
      setRoyaleFast: (on, now) => {
        const s = get()
        const r = s.arena.royale
        if (!r || r.finished) return
        const intervalMs = on ? ARENA.fastEliminationMs : ARENA.eliminationMs
        const base = Math.max(now, r.startsAt)
        set({ arena: { ...s.arena, royale: { ...r, intervalMs, nextOutAt: on ? Math.min(r.nextOutAt, base + intervalMs) : Math.max(r.nextOutAt, base + intervalMs) } } })
      },

      // Presenter: the lobby fills and the royale starts now.
      startRoyaleNow: (now) => {
        const s = get()
        const r = s.arena.royale
        if (!r || r.finished || now >= r.startsAt) return
        set({ arena: { ...s.arena, royale: { ...r, startsAt: now, nextOutAt: now + r.intervalMs } } })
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
        if (version < 4) {
          // Mode names became Fun and Ranked. Records already in this browser
          // still say 'play' and 'craft'; without this they would read as an
          // unknown mode and quietly drop out of the Ranked lanes. The numbers
          // are untouched -- only the name is mapped.
          const mode = (m: unknown) => (m === 'craft' ? 'ranked' : m === 'play' ? 'fun' : m)
          const history = (p.history as Array<Record<string, unknown>> | undefined) ?? []
          for (const t of history) if (t.mode !== undefined) t.mode = mode(t.mode)
          const positions = (p.positions as Array<Record<string, unknown>> | undefined) ?? []
          for (const pos of positions) if (pos.mode !== undefined) pos.mode = mode(pos.mode)
          p.terminalMode = mode(p.terminalMode) ?? 'fun'
          const agent = p.agent as { panel?: Record<string, unknown> } | undefined
          if (agent?.panel && ('play' in agent.panel || 'craft' in agent.panel)) {
            agent.panel = { fun: agent.panel.play ?? true, ranked: agent.panel.craft ?? false }
          }
          p.schema = STORE_VERSION
        }
        if (version < 5) {
          p.notices = migrateNotices((p.notices as Notice[] | undefined) ?? [])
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
        trialReplays: s.trialReplays,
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
        manip: s.manip,
        manipSelected: s.manipSelected,
        launchSelected: s.launchSelected,
        lfa: s.lfa,
        mergeFall: s.mergeFall,
        arena: s.arena,
        agent: s.agent,
        social: s.social,
      }),
    },
  ),
)
