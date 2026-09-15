import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { DEMO } from '../config/demo-params'
import type { MarketId } from '../config/markets'
import { createRng } from '../core/rng'
import type { ArcadeSide, Pools, Settlement } from '../sim/arcade'
import { demoAddress, makeHandle } from '../sim/handles'
import { batteryCost, leverageOf, type Mode, type Tier } from '../sim/keyboard'
import type { ClosedTrade, Position } from '../sim/perps'
import { sessionSecret, signTrade, type SignedTrade } from '../sim/trade-log'

const STORAGE_KEY = 'sk:state:v2'

export const TRIAL_PARAGON_ID = 'trial-paragon'
export const STANDARD_ID = 'standard-1'

function newWorldSeed(): string {
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

const cents = (n: number) => Math.round(n * 100) / 100

export function utcDayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export type WalletKind = 'passkey' | 'social-google' | 'social-x' | 'social-apple' | 'phantom' | 'jupiter' | 'metamask' | 'jupiter-mobile'

export type Wallet = { kind: WalletKind; handle: string; address: string; connectedAt: number; sessionExpiresAt: number }

export type Keyboard = {
  id: string
  tier: Tier
  plus: number
  season: number
  serial: number
  batteries: number
  trialEndsAt: number | null
}

export type ArcadeEntry = {
  roundId: string
  market: MarketId
  side: ArcadeSide
  stake: number
  lockAt: number
  closeAt: number
  lockPrice: number | null
  closePrice: number | null
  finalPools: Pools | null
  settlement: Settlement | null
}

export type Balances = { usd: number; gold: number; h2o: number }

type GameState = {
  schema: number
  worldSeed: string
  audioOn: boolean
  infoMode: boolean
  presenterOpen: boolean

  onboardingDone: boolean
  firstStrikeRewarded: boolean
  wallet: Wallet | null
  balances: Balances
  keyboards: Keyboard[]
  equippedId: string | null
  positions: Position[]
  history: SignedTrade[]
  arcade: ArcadeEntry[]
  streak: { days: number; lastDay: string | null }
  trialStartedAt: number | null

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
  loadBattery: (keyboardId: string, mode: Mode) => boolean
  buyDemoGold: (amount: number) => void
  openPosition: (pos: Position) => 'ok' | 'no-battery' | 'busy' | 'no-funds'
  patchPosition: (id: string, patch: Partial<Position>) => void
  settlePosition: (trade: ClosedTrade) => SignedTrade | null
  enterArcade: (entry: ArcadeEntry) => 'ok' | 'already' | 'no-gold' | 'no-funds'
  patchArcade: (roundId: string, patch: Partial<ArcadeEntry>) => void
  settleArcade: (roundId: string, closePrice: number, settlement: Settlement) => void
}

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      schema: 2,
      worldSeed: newWorldSeed(),
      audioOn: true,
      infoMode: false,
      presenterOpen: false,

      onboardingDone: false,
      firstStrikeRewarded: false,
      wallet: null,
      balances: { usd: 0, gold: 0, h2o: 0 },
      keyboards: [],
      equippedId: null,
      positions: [],
      history: [],
      arcade: [],
      streak: { days: 0, lastDay: null },
      trialStartedAt: null,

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
          keyboards: [
            ...s.keyboards,
            { id: TRIAL_PARAGON_ID, tier: t.tier, plus: t.plus, season: 1, serial: 0, batteries: 0, trialEndsAt: now + DEMO.trial.durationMs },
          ],
          equippedId: TRIAL_PARAGON_ID,
        })
      },

      finishFirstStrike: (pnl, won) => {
        const s = get()
        const gold = s.firstStrikeRewarded ? 0 : won ? DEMO.firstStrike.rewardGold.win : DEMO.firstStrike.rewardGold.loss
        set({
          firstStrikeRewarded: true,
          balances: {
            usd: s.wallet ? s.balances.usd : cents(DEMO.firstStrike.margin + pnl),
            gold: s.balances.gold + gold,
            h2o: s.balances.h2o,
          },
        })
        return gold
      },

      connectWallet: (kind, now) => {
        const s = get()
        if (s.wallet) return s.wallet
        const rng = createRng(`${s.worldSeed}:wallet:${kind}`)
        const wallet: Wallet = {
          kind,
          handle: makeHandle(rng),
          address: demoAddress(rng),
          connectedAt: now,
          sessionExpiresAt: now + DEMO.session.keyTtlMs,
        }
        const keyboards = s.keyboards.some((k) => k.id === STANDARD_ID)
          ? s.keyboards
          : [...s.keyboards, { id: STANDARD_ID, tier: 'standard' as const, plus: 0, season: 1, serial: rng.int(1, 9_999), batteries: 0, trialEndsAt: null }]
        set({
          wallet,
          keyboards,
          equippedId: s.equippedId ?? STANDARD_ID,
          balances: {
            usd: DEMO.starterPack.usd,
            gold: s.balances.gold + DEMO.starterPack.gold,
            h2o: s.balances.h2o + DEMO.starterPack.h2o,
          },
        })
        return wallet
      },

      markStreak: (now) => {
        const s = get()
        const today = utcDayKey(now)
        if (s.streak.lastDay === today) return s.streak.days
        const days = s.streak.lastDay === utcDayKey(now - 86_400_000) ? s.streak.days + 1 : 1
        set({ streak: { days, lastDay: today } })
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

      loadBattery: (keyboardId, mode) => {
        const s = get()
        const kb = s.keyboards.find((k) => k.id === keyboardId)
        if (!kb) return false
        const cost = batteryCost(mode, leverageOf(kb.tier, kb.plus))
        if (s.balances.gold + 1e-9 < cost.gold || s.balances.h2o + 1e-9 < cost.h2o) return false
        set({
          balances: { ...s.balances, gold: cents(s.balances.gold - cost.gold), h2o: cents(s.balances.h2o - cost.h2o) },
          keyboards: s.keyboards.map((k) => (k.id === keyboardId ? { ...k, batteries: k.batteries + 1 } : k)),
        })
        return true
      },

      buyDemoGold: (amount) => set((s) => ({ balances: { ...s.balances, gold: cents(s.balances.gold + amount) } })),

      openPosition: (pos) => {
        const s = get()
        const kb = s.keyboards.find((k) => k.id === pos.keyboardId)
        if (!kb || kb.batteries < 1) return 'no-battery'
        if (s.positions.some((p) => p.keyboardId === pos.keyboardId)) return 'busy'
        if (s.balances.usd + 1e-9 < pos.margin) return 'no-funds'
        set({
          positions: [...s.positions, pos],
          balances: { ...s.balances, usd: cents(s.balances.usd - pos.margin) },
          keyboards: s.keyboards.map((k) => (k.id === kb.id ? { ...k, batteries: k.batteries - 1 } : k)),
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
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        schema: s.schema,
        worldSeed: s.worldSeed,
        audioOn: s.audioOn,
        onboardingDone: s.onboardingDone,
        firstStrikeRewarded: s.firstStrikeRewarded,
        wallet: s.wallet,
        balances: s.balances,
        keyboards: s.keyboards,
        equippedId: s.equippedId,
        positions: s.positions,
        history: s.history,
        arcade: s.arcade,
        streak: s.streak,
        trialStartedAt: s.trialStartedAt,
      }),
    },
  ),
)
