import { useLayoutEffect, useRef, type ReactNode } from 'react'

// X234 (iOS `skTekSatir`: `lineLimit(1).minimumScaleFactor(SKMetinSozlesmesi.asgariOlcek)`, 0.76): a big value in an equal
// three-column row stays on one line and SHRINKS to fit its column instead of being cut («$100,000.…» told a wrong price).
// Measured X234 (karne/web/kucukler5/x234-olcum-once.json): at 375 a 6-digit price is 118.8 px in a 110.3 px column.
// Below 0.76 the ellipsis is the last resort, as on iOS. The line height is the class's own (text-lg: 1.75rem), so the row
// does not move when the value shrinks.

export const FIT_MIN = 0.76

// The font scale that fits `natural` px of text into `available` px; fits already → 1; never below `min`.
export function fitScale(available: number, natural: number, min = FIT_MIN): number {
  if (!(available > 0) || !(natural > 0) || natural <= available) return 1
  return Math.max(min, Math.floor((available / natural) * 1000) / 1000)
}

export function FitValue({ className = '', children, ...data }: { className?: string; children: ReactNode } & { [k: `data-${string}`]: string | undefined }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      el.style.fontSize = ''
      const base = parseFloat(getComputedStyle(el).fontSize)
      if (!(base > 0)) return
      let scale = fitScale(el.clientWidth, el.scrollWidth)
      // Sub-pixel rounding: step down until it fits or reaches the floor (at most a few steps).
      for (let i = 0; scale < 1 && i < 6; i++) {
        el.style.fontSize = `${base * scale}px`
        if (el.scrollWidth <= el.clientWidth || scale <= FIT_MIN) break
        scale = Math.max(FIT_MIN, scale - 0.01)
      }
    }
    fit()
    // The column's width (not the value's own box, which the shrink itself changes) re-fits it.
    const host = el.parentElement
    if (!host || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(fit)
    ro.observe(host)
    return () => ro.disconnect()
  }, [children])
  return (
    <span ref={ref} className={`block truncate ${className}`} {...data}>
      {children}
    </span>
  )
}
