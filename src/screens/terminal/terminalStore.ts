import { create } from 'zustand'
import type { MarketId } from '../../config/markets'
import type { Side } from '../../sim/perps'

export type OrderForm = { side: Side; margin: string; tp: string; sl: string; trailPct: string }

type TerminalState = {
  marketId: MarketId
  form: OrderForm
  // Set when the AI prepares an action for the player to confirm.
  armedClose: number
  setMarket: (id: MarketId) => void
  patchForm: (patch: Partial<OrderForm>) => void
  armClose: () => void
}

export const useTerminal = create<TerminalState>()((set) => ({
  marketId: 'BTC',
  form: { side: 'long', margin: '250', tp: '', sl: '', trailPct: '' },
  armedClose: 0,
  setMarket: (marketId) => set((s) => ({ marketId, form: { ...s.form, tp: '', sl: '', trailPct: '' } })),
  patchForm: (patch) => set((s) => ({ form: { ...s.form, ...patch } })),
  armClose: () => set({ armedClose: Date.now() }),
}))
