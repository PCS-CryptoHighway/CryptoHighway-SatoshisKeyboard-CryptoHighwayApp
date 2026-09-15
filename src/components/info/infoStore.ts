import { create } from 'zustand'
import type { InfoId } from '../../content/info'

export type LiveValues = () => Array<[string, string]>

type InfoSheetState = {
  openId: InfoId | null
  live: LiveValues | null
  open: (id: InfoId, live?: LiveValues) => void
  close: () => void
}

export const useInfoSheet = create<InfoSheetState>()((set) => ({
  openId: null,
  live: null,
  open: (id, live) => set({ openId: id, live: live ?? null }),
  close: () => set({ openId: null, live: null }),
}))
