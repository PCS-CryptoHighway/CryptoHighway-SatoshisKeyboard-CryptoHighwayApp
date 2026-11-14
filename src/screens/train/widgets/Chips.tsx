// TRAIN · the choice chip (iOS SKSecimCipi, SKPiyasaParcalari): margin · amount · risk chips. Selected = accent text on
// an accent 15% ground with a 2 px accent edge; otherwise body text on the input ground with a 1 px line. 44 px tall,
// corner 4, equal width in a row. Silent (iOS: a light haptic, no sound). The label is the caller's, already written.
export type ChipItem<T> = { value: T; label: string }

export const chipClass = (selected: boolean) =>
  selected ? 'border-2 border-amber bg-amber/15 text-amber' : 'border border-line bg-panel-deep text-fg'

// The «next» state (KARAR 155 c, P18; iOS SKSecimCipi `siradaki`, 407f9ae8): a chip that is not the selected one but holds
// the player's NEXT choice — a 1.5 px accent edge on the input ground, and a filled accent badge (the caller's word) on the
// top edge, raised 12 px so most of it sits above the chip and never covers the coin (iOS 61cf39fc `offset(y: -12)`). The
// caller keeps room above the row; the chip itself does not move. No note → the two states above.
export const nextChipClass = 'border-[1.5px] border-amber bg-panel-deep text-fg'
export const nextBadgeClass = 'pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm border border-amber bg-amber px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-[0.12em] text-ink'

// X224 (P18, pilot `.sym-tabs .satir`): an optional second line under the label (the caller's word, already written); none →
// the chip as before.
const ChipLine = ({ line }: { line: string | null }) => (line == null ? null : <span className="min-w-0 truncate text-[10px] font-normal tracking-normal" data-chip-line>{line}</span>)

export function Chip({ label, selected, onSelect, disabled = false, note = null, line = null }: { label: string; selected: boolean; onSelect: () => void; disabled?: boolean; note?: string | null; line?: string | null }) {
  if (note != null && !selected)
    return (
      <button
        type="button"
        aria-pressed={false}
        disabled={disabled}
        onClick={onSelect}
        className={`relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded px-2 text-xs font-bold tabular-nums tracking-[0.12em] disabled:opacity-55 ${nextChipClass}`}
        data-chip-next=""
      >
        <span className="min-w-0 truncate">{label}</span>
        <ChipLine line={line} />
        <span className={nextBadgeClass}>{note}</span>
      </button>
    )
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={`flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center truncate rounded px-2 text-xs font-bold tabular-nums tracking-[0.12em] disabled:opacity-55 ${chipClass(selected)}`}
    >
      {line == null ? label : <span className="min-w-0 truncate">{label}</span>}
      <ChipLine line={line} />
    </button>
  )
}

export function Chips<T>({ items, selected, onSelect, disabled = false }: { items: ReadonlyArray<ChipItem<T>>; selected: T | null; onSelect: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="flex gap-1.5" role="group">
      {items.map((c, i) => (
        <Chip key={i} label={c.label} selected={c.value === selected} onSelect={() => onSelect(c.value)} disabled={disabled} />
      ))}
    </div>
  )
}
