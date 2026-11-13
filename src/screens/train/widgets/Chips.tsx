// TRAIN · the choice chip (iOS SKSecimCipi, SKPiyasaParcalari): margin · amount · risk chips. Selected = accent text on
// an accent 15% ground with a 2 px accent edge; otherwise body text on the input ground with a 1 px line. 44 px tall,
// corner 4, equal width in a row. Silent (iOS: a light haptic, no sound). The label is the caller's, already written.
export type ChipItem<T> = { value: T; label: string }

export const chipClass = (selected: boolean) =>
  selected ? 'border-2 border-amber bg-amber/15 text-amber' : 'border border-line bg-panel-deep text-fg'

// The «next» state (KARAR 155 c, P18): a chip that is not the selected one but holds the player's NEXT choice — a 1 px accent
// edge on the input ground and its note (already written by the caller) under the label. No note → the two states above.
export const nextChipClass = 'border border-amber bg-panel-deep text-fg'

export function Chip({ label, selected, onSelect, disabled = false, note = null }: { label: string; selected: boolean; onSelect: () => void; disabled?: boolean; note?: string | null }) {
  const next = note != null && !selected
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={`flex min-h-11 min-w-0 flex-1 items-center justify-center truncate rounded px-2 text-xs font-bold tabular-nums tracking-[0.12em] disabled:opacity-55 ${next ? `flex-col gap-0.5 ${nextChipClass}` : chipClass(selected)}`}
      data-chip-next={next ? '' : undefined}
    >
      {next ? (
        <>
          <span className="max-w-full truncate">{label}</span>
          <span className="max-w-full truncate text-[9px] tracking-[0.15em] text-amber">{note}</span>
        </>
      ) : (
        label
      )}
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
