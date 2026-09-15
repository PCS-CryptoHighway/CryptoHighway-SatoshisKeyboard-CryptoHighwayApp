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

export const clock = createClock()
