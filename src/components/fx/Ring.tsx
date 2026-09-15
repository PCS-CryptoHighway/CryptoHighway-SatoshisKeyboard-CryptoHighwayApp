// Countdown ring. progress runs from 0 (empty) to 1 (full).
export function Ring({
  progress,
  size = 56,
  stroke = 3,
  className = '',
  barClass = 'stroke-amber',
}: {
  progress: number
  size?: number
  stroke?: number
  className?: string
  barClass?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const p = Math.min(1, Math.max(0, progress))
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={`-rotate-90 ${className}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-amber-faint" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - p)}
        className={barClass}
      />
    </svg>
  )
}
