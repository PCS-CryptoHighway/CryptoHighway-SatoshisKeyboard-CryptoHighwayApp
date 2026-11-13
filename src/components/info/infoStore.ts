import { create } from 'zustand'
import type { InfoId } from '../../content/info'

export type LiveValues = () => Array<[string, string]>

type InfoSheetState = {
  openId: InfoId | null
  live: LiveValues | null
  // The live section's own title (iOS SKCanliBaslik, e.g. P08 «IF YOU OPEN NOW»); null = the sheet's «Live values».
  liveTitle: string | null
  open: (id: InfoId, live?: LiveValues, liveTitle?: string | null) => void
  close: () => void
}

export const useInfoSheet = create<InfoSheetState>()((set) => ({
  openId: null,
  live: null,
  liveTitle: null,
  open: (id, live, liveTitle) => set({ openId: id, live: live ?? null, liveTitle: live ? (liveTitle ?? null) : null }),
  close: () => set({ openId: null, live: null, liveTitle: null }),
}))
