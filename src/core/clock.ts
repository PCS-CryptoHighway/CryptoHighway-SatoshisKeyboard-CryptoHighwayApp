// Game clock. Real time by default; the presenter panel can speed it up or jump ahead.

export type GameClock = {
  now: () => number
  speed: () => number
  setSpeed: (speed: number) => void
  jump: (ms: number) => void
  reset: () => void
  isWarped: () => boolean
}

export function createClock(realNow: () => number = () => Date.now()): GameClock {
  let anchorReal = realNow()
  let anchorGame = anchorReal
  let rate = 1

  const now = () => anchorGame + (realNow() - anchorReal) * rate

  return {
    now,
    speed: () => rate,
    setSpeed(speed) {
      anchorGame = now()
      anchorReal = realNow()
      rate = speed
    },
    jump(ms) {
      anchorGame = now() + ms
      anchorReal = realNow()
    },
    reset() {
      anchorReal = realNow()
      anchorGame = anchorReal
      rate = 1
    },
    isWarped() {
      return rate !== 1 || Math.abs(now() - realNow()) > 1000
    },
  }
}

// The game server's clock minus this browser's, measured from GET /sk/time (api/sync.ts); 0 until measured. Once it
// is, a wrong device clock no longer moves the cutoff, the rounds or the windows away from the server's.
let serverOffsetMs = 0

export function serverOffset(): number {
  return serverOffsetMs
}

export function setServerOffset(ms: number): void {
  if (Number.isFinite(ms)) serverOffsetMs = Math.round(ms)
}

export const clock = createClock(() => Date.now() + serverOffsetMs)

// The Train clock (iOS issue 500 · SKOyunSaati.trainSaat, Server issue 436 path 1): the server keeps Train on the WALL clock — a
// decision window is born from exchange tick / candle time — so the Train countdowns and the one window gate read the same
// GET /sk/time answer's wall instant `epochMs − saatOfsetMs` (the presenter offset, 0 in production; absent on an older
// server → 0), never the shifted game clock above and never the presenter's speed / jump. Not measured yet → the device
// clock (0). Surfaces outside Train (streak, day, cutoff, arena) stay on `clock` / `serverOffset`.
let trainOffsetMs = 0

export function trainOffset(): number {
  return trainOffsetMs
}

export function setTrainOffset(ms: number): void {
  if (Number.isFinite(ms)) trainOffsetMs = Math.round(ms)
}

/** The Train clock's now: the device clock aligned to the server's wall instant (`epochMs − saatOfsetMs`). */
export const trainNow = () => Date.now() + trainOffsetMs
