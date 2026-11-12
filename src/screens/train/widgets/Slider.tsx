import { useRef } from 'react'

// TRAIN · the slider (iOS SKKaldiracKaydirici, pilot `input[type=range] min max step`, P08-T004:319): stateless — the
// value drawn is the caller's (the draft while dragging, else the server's). A drag starts only when it is HORIZONTAL
// first (a vertical pull stays the page's scroll, iOS P10 KUYRUK K1 · K4); a tap is one decision at its place; the
// keyboard steps one step (the assistive adjust). Its name and value come from the caller (P08 «LEVERAGE · 25x», P10
// «YOUR GUESS · +0.40»): the slider says no word of its own. Locked: visibly locked (opacity .55).

/** The position (0…1) → the stepped value; a rounding past the last FULL step stops there (no off-step value). */
export function sliderValue(ratio: number, min: number, max: number, step: number): number | null {
  if (!Number.isFinite(ratio) || min > max || step <= 0) return null
  const o = Math.max(0, Math.min(1, ratio))
  const n = Math.round((o * (max - min)) / step)
  return min + Math.min(n, Math.floor((max - min) / step)) * step
}
/** The value → the slider's ratio [0, 1]. */
export const sliderRatio = (v: number, min: number, max: number): number => (max > min ? Math.max(0, Math.min(1, (v - min) / (max - min))) : 0)
/** One step up or down, inside the range. */
export const stepBy = (v: number, dir: -1 | 1, min: number, max: number, step: number): number => Math.max(min, Math.min(max, v + dir * step))
/** A move is the slider's only when it is mostly horizontal (equal goes to the page). */
export const horizontalFirst = (dx: number, dy: number): boolean => Number.isFinite(dx) && Number.isFinite(dy) && Math.abs(dx) > Math.abs(dy)

export function Slider({
  value,
  min,
  max,
  step,
  label,
  valueText,
  open = true,
  onChange,
  onRelease,
}: {
  value: number
  min: number
  max: number
  step: number
  label: string
  valueText: string
  open?: boolean
  onChange: (v: number) => void
  onRelease: (v: number) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; on: boolean; last: number | null } | null>(null)
  const at = (clientX: number) => {
    const r = box.current?.getBoundingClientRect()
    return r && r.width > 0 ? sliderValue((clientX - r.left) / r.width, min, max, step) : null
  }
  const o = sliderRatio(value, min, max)
  return (
    <div
      ref={box}
      role="slider"
      tabIndex={open ? 0 : -1}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      aria-disabled={!open}
      className={`relative h-11 touch-pan-y select-none ${open ? '' : 'pointer-events-none opacity-55'}`}
      onPointerDown={(e) => (drag.current = { x: e.clientX, y: e.clientY, on: false, last: null })}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        if (!d.on) {
          if (!horizontalFirst(e.clientX - d.x, e.clientY - d.y)) return
          d.on = true
          e.currentTarget.setPointerCapture(e.pointerId)
        }
        const v = at(e.clientX)
        if (v != null && v !== d.last) onChange((d.last = v))
      }}
      onPointerUp={(e) => {
        const d = drag.current
        drag.current = null
        if (d?.on) {
          if (d.last != null) onRelease(d.last)
          return
        }
        const v = at(e.clientX)
        if (v != null) (onChange(v), onRelease(v))
      }}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e) => {
        const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
        if (!dir) return
        e.preventDefault()
        const v = stepBy(value, dir, min, max, step)
        if (v !== value) (onChange(v), onRelease(v))
      }}
    >
      <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-line" />
      <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-amber" style={{ width: `calc(100% * ${o})` }} />
      <div className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber" style={{ left: `calc(100% * ${o})` }} />
    </div>
  )
}
