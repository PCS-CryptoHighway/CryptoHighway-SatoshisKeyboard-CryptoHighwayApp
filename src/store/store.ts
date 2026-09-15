import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

const STORAGE_KEY = 'sk:state:v1'

function newWorldSeed(): string {
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

type GameState = {
  schema: number
  worldSeed: string
  audioOn: boolean
  landingDone: boolean
  infoMode: boolean
  presenterOpen: boolean
  setAudioOn: (on: boolean) => void
  setLandingDone: (done: boolean) => void
  toggleInfoMode: () => void
  setInfoMode: (on: boolean) => void
  togglePresenter: () => void
  resetDemo: () => void
}

export const useGame = create<GameState>()(
  persist(
    (set) => ({
      schema: 1,
      worldSeed: newWorldSeed(),
      audioOn: true,
      landingDone: false,
      infoMode: false,
      presenterOpen: false,
      setAudioOn: (on) => set({ audioOn: on }),
      setLandingDone: (done) => set({ landingDone: done }),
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
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        schema: s.schema,
        worldSeed: s.worldSeed,
        audioOn: s.audioOn,
        landingDone: s.landingDone,
      }),
    },
  ),
)
