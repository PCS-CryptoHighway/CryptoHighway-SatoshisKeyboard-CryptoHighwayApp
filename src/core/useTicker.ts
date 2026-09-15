import { useEffect, useState } from 'react'
import { clock } from './clock'

// Re-renders at a steady rate while active and returns the game clock time.
export function useClockNow(intervalMs = 250, active = true): number {
  const [now, setNow] = useState(() => clock.now())
  useEffect(() => {
    if (!active) return
    setNow(clock.now())
    const id = window.setInterval(() => setNow(clock.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs, active])
  return now
}

// Re-renders every animation frame while active and returns the frame timestamp.
export function useFrameNow(active = true): number {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    if (!active) return
    let raf = 0
    const loop = (t: number) => {
      setNow(t)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [active])
  return now
}
