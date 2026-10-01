import type { Msg } from '../content/msg'

// What the shared core needs from the platform it runs on. Each client fills these once (web: browser APIs; React
// Native: MMKV, react-native-audio-api, haptic feedback, its own toast — ANDROID-MIMARI-NOTU §3.1, step A-6).
// Each shape is taken from the code that does the job today; the source is named above it. Nothing in the package
// calls a platform API directly (src/platform.d.ts lists the only two globals it reads).

// Key-value storage, sync or async. zustand's persist storage shape, which the web store uses over localStorage
// (src/store/store.ts `createJSONStorage(() => localStorage)`); MMKV fills it on React Native.
export interface StoragePort {
  getItem(key: string): string | null | Promise<string | null>
  setItem(key: string, value: string): void | Promise<void>
  removeItem(key: string): void | Promise<void>
}

// The game clock. Web: src/core/clock.ts (real time, presenter speed and jump, the server time offset).
export interface ClockPort {
  now(): number
}

// Named sound effects. Web: src/fx/audio.ts `play(name, { gain, rate })` and `setMuted`.
export interface AudioPort<Name extends string = string> {
  play(name: Name, opts?: { gain?: number; rate?: number }): void
  setMuted(muted: boolean): void
}

// A physical tap. The web has none; the styles are the ones iOS SK uses (UIImpactFeedbackGenerator).
export type HapticStyle = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'
export interface HapticsPort {
  impact(style: HapticStyle): void
}

// A short notice. Web: src/components/fx/toastStore.ts `pushToast({ tone, title, body }, ttlMs)`; title and body are
// messages, translated where they are shown.
export type ToastTone = 'info' | 'good' | 'risk'
export interface ToastPort {
  push(toast: { tone: ToastTone; title: Msg; body?: Msg }, ttlMs?: number): void
}

// Timers. Web: setTimeout, setInterval and requestAnimationFrame. Each call hands back its own cancel.
export interface SchedulerPort {
  after(ms: number, run: () => void): () => void
  every(ms: number, run: () => void): () => void
  frame(run: (now: number) => void): () => void
}

// Product events for the game server's log (POST /logs). Web: the input-latency and perf telemetry (WEB-MIMARI-NOTU
// §7, W8 row); names and fields are the server's.
export interface AnalyticsPort {
  event(name: string, fields?: Record<string, string | number | boolean | null>): void
}

export interface Ports {
  storage: StoragePort
  clock: ClockPort
  audio: AudioPort
  haptics: HapticsPort
  toast: ToastPort
  scheduler: SchedulerPort
  analytics: AnalyticsPort
}
