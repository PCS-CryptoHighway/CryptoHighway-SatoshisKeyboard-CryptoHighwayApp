import { create } from 'zustand'
import type { RealTxRequest } from '@ch/sk-core/rules/agent'

// The one real transaction the AI prepared and the player is looking at, if any. Game orders never come here.
type RealTxState = { tx: RealTxRequest | null; openedAt: number; open: (tx: RealTxRequest) => void; close: () => void }

export const useRealTx = create<RealTxState>()((set) => ({
  tx: null,
  openedAt: 0,
  open: (tx) => set({ tx, openedAt: Date.now() }),
  close: () => set({ tx: null }),
}))
