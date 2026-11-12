// TRAIN · the symbol tabs (iOS SKP03SembolSekmeleri · pilot `.sym-tabs`, P03-T014:17-20): equal columns, corner 6, a
// line edge; the symbol the chart shows has the accent edge. Each tab: the short symbol (label role, muted) over its
// word (the caller's, with its role class). A tab only switches the chart's symbol: silent (pilot :702, no tab sound).
export type TabItem = { id: string; label: string; word: string; wordClass: string }

export function Tabs({ items, shown, onSelect }: { items: ReadonlyArray<TabItem>; shown: string | null; onSelect: (id: string) => void }) {
  return (
    <div className="flex gap-1.5" role="tablist">
      {items.map((s) => {
        const on = s.id === shown
        return (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onSelect(s.id)}
            className={`flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md border px-1 ${on ? 'border-amber' : 'border-line'}`}
          >
            <span className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{s.label}</span>
            <span className={`truncate text-xs tabular-nums ${s.wordClass}`}>{s.word}</span>
          </button>
        )
      })}
    </div>
  )
}
