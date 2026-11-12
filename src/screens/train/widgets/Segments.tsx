import { chipClass } from './Chips'

// TRAIN · the segment picker (iOS SKSegmentSecici, SKP06Parcalari · pilot `.seg`): equal-width choices, the selected one
// with the accent edge (the chip's look); `sub` is a small second line (a live price). A locked group stays visible and
// locked (pilot `.seg button:disabled{opacity:.55}`, P06-Y012:17); single items can be closed (P10: the second coin
// cannot be the first). The sub line is the item's value, not part of its name (iOS d2 finding 5).
export const LOCKED_OPACITY = 0.55
export type SegmentItem<T> = { value: T; label: string; sub?: string }

export function Segments<T>({
  items,
  selected,
  onSelect,
  open = true,
  closed = [],
}: {
  items: ReadonlyArray<SegmentItem<T>>
  selected: T | null
  onSelect: (v: T) => void
  open?: boolean
  closed?: ReadonlyArray<T>
}) {
  return (
    <div className="flex gap-1.5" role="radiogroup">
      {items.map((o, i) => {
        const s = o.value === selected
        const off = !open || closed.includes(o.value)
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={s}
            aria-label={o.label}
            aria-description={o.sub}
            disabled={off}
            onClick={() => onSelect(o.value)}
            className={`flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded px-1 disabled:opacity-55 ${chipClass(s)}`}
          >
            <span className="truncate text-xs font-bold tabular-nums tracking-[0.12em]">{o.label}</span>
            {o.sub && <span className="truncate text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{o.sub}</span>}
          </button>
        )
      })}
    </div>
  )
}
