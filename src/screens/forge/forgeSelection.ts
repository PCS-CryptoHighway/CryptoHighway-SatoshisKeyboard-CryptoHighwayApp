import { create } from 'zustand'
import type { ForgeItemKind } from '@ch/sk-core/rules/forge'

type ForgeSelection = {
  kind: ForgeItemKind
  id: string | null
  boost: boolean
  // 'copy' uses a Copy Scroll; otherwise the id of an identical keyboard.
  material: 'copy' | string
  select: (kind: ForgeItemKind, id: string) => void
  setBoost: (on: boolean) => void
  setMaterial: (material: 'copy' | string) => void
}

export const useForgeSelection = create<ForgeSelection>()((set) => ({
  kind: 'master',
  id: null,
  boost: true,
  material: 'copy',
  select: (kind, id) => set({ kind, id, material: 'copy' }),
  setBoost: (boost) => set({ boost }),
  setMaterial: (material) => set({ material }),
}))
