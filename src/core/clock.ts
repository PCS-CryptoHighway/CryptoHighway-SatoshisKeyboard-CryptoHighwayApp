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
