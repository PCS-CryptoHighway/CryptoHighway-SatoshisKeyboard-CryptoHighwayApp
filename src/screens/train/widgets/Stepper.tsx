// TRAIN · the step picker (iOS SKKalipTpSlTur `katSatiri`): label (muted) · − · the value (big, the caller's colour) · +.
// The values are the server's grid (`secenekler`), already written; − / + move to the neighbour, an end closes its key.
// A step asks nothing of the server by itself (the line changes from the grid; the caller asks on its rhythm).
/** The index one step away, or null at an end (the key is closed there). */
export const stepTo = (index: number, length: number, dir: -1 | 1): number | null => {
  const n = index + dir
  return Number.isInteger(index) && n >= 0 && n < length ? n : null
}

// The key's sign as a drawn stroke (iOS SF `minus` / `plus`): no minus character in the text (KARAR 52 d).
function Glyph({ plus }: { plus: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className="h-3 w-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d={plus ? 'M2 6h8M6 2v8' : 'M2 6h8'} />
    </svg>
  )
}

export function Stepper({
  label,
  values,
  index,
  onIndex,
  valueClass = 'text-fg',
  open = true,
}: {
  label: string
  values: readonly string[]
  index: number
  onIndex: (i: number) => void
  valueClass?: string
  open?: boolean
}) {
  const down = stepTo(index, values.length, -1)
  const up = stepTo(index, values.length, 1)
  const key = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-amber text-sm font-bold text-amber shadow-[0_3px_0_var(--color-key-shadow)] disabled:border-line disabled:text-amber-dim disabled:shadow-none'
  return (
    <div className="flex items-center gap-2">
      <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className="flex-1" />
      <button type="button" disabled={!open || down == null} onClick={() => down != null && onIndex(down)} className={key}>
        <Glyph plus={false} />
      </button>
      <span className={`min-w-[88px] truncate text-center text-lg font-bold tabular-nums ${valueClass}`}>{values[index] ?? '—'}</span>
      <button type="button" disabled={!open || up == null} onClick={() => up != null && onIndex(up)} className={key}>
        <Glyph plus />
      </button>
    </div>
  )
}
