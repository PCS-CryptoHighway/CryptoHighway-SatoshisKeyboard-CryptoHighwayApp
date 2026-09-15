// The first 60 seconds, beat by beat. The presenter panel can jump to any beat.

export const BEATS = [
  { id: 'intro', label: '0.0 s · Typing on a black screen' },
  { id: 'prompt', label: '4 s · Press any key' },
  { id: 'awake', label: '5 s · Keyboard wakes, live BTC' },
  { id: 'strike-offer', label: '9 s · LONG or SHORT' },
  { id: 'strike-live', label: '12 s · First Strike' },
  { id: 'strike-result', label: '27 s · Result card' },
  { id: 'leaderboard', label: '28 s · Live leaderboard' },
  { id: 'connect', label: '33 s · Connect a wallet' },
  { id: 'identity', label: '40 s · Handle and trial bar' },
  { id: 'arcade-call', label: '48 s · Arcade round call' },
  { id: 'arcade-locked', label: '55 s · Round locked, Day 1' },
  { id: 'arcade-result', label: '1:55 · Round result' },
] as const

export type BeatId = (typeof BEATS)[number]['id'] | 'waking'
