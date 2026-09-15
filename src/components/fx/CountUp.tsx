import { useEffect, useLayoutEffect, useRef } from 'react'

// Rolls a number to its new value by writing text directly; no React render per frame.
export function CountUp({
  value,
  format,
  durationMs = 450,
  className,
}: {
  value: number
  format: (n: number) => string
  durationMs?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)
  const formatRef = useRef(format)

  useLayoutEffect(() => {
    formatRef.current = format
  })

  useLayoutEffect(() => {
    if (ref.current) ref.current.textContent = formatRef.current(shown.current)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const from = shown.current
    if (from === value) {
      el.textContent = formatRef.current(value)
      return
    }
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      shown.current = from + (value - from) * (1 - Math.pow(1 - t, 3))
      el.textContent = formatRef.current(shown.current)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, durationMs])

  return <span ref={ref} className={className} />
}
