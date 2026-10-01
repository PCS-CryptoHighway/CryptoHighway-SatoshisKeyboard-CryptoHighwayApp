import { create } from 'zustand'
import type { MarketId } from '@ch/sk-core/config/markets'
import type { Side } from '@ch/sk-core/rules/perps'
import type { TerminalMode } from '../../store/store'

export type OrderForm = { side: Side; margin: string; tp: string; sl: string; trailPct: string }

type TerminalState = {
  marketId: MarketId
  form: OrderForm
  // Set when the AI prepares an action for the player to confirm.
  armedClose: number
  // When the AI or a copied player last filled the order form, and who it was.
  filledAt: number
  filledBy: string | null
  // A mode switch the AI asked for; the mode switch plays its veil and makes it.
  modeRequest: { to: TerminalMode; at: number } | null
  setMarket: (id: MarketId) => void
  patchForm: (patch: Partial<OrderForm>) => void
  fillForm: (patch: Partial<OrderForm> & { marketId?: MarketId }, by: string) => void
  armClose: () => void
  requestMode: (to: TerminalMode) => void
}

export const useTerminal = create<TerminalState>()((set) => ({
  marketId: 'BTC',
  form: { side: 'long', margin: '250', tp: '', sl: '', trailPct: '' },
  armedClose: 0,
  filledAt: 0,
  filledBy: null,
  modeRequest: null,
  setMarket: (marketId) => set((s) => ({ marketId, form: { ...s.form, tp: '', sl: '', trailPct: '' } })),
  patchForm: (patch) => set((s) => ({ form: { ...s.form, ...patch } })),
  fillForm: ({ marketId, ...patch }, by) =>
    set((s) => {
      const changing = marketId != null && marketId !== s.marketId
      const base = changing ? { ...s.form, tp: '', sl: '', trailPct: '' } : s.form
      return { marketId: marketId ?? s.marketId, form: { ...base, ...patch }, filledAt: Date.now(), filledBy: by }
    }),
  armClose: () => set({ armedClose: Date.now() }),
  requestMode: (to) => set({ modeRequest: { to, at: Date.now() } }),
}))
