// Small live line with an optional dashed baseline (for example an Arcade lock price).
export function Sparkline({
  points,
  baseline,
  height = 64,
  className = '',
}: {
  points: readonly number[]
  baseline?: number | null
  height?: number
  className?: string
}) {
  const width = 300
  if (points.length < 2) return <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} className={className} aria-hidden="true" />
  let min = Math.min(...points)
  let max = Math.max(...points)
  if (baseline != null) {
    min = Math.min(min, baseline)
    max = Math.max(max, baseline)
  }
  const span = max - min || max * 0.0001 || 1
  const y = (v: number) => height - 6 - ((v - min) / span) * (height - 12)
  const x = (i: number) => (i / (points.length - 1)) * width
  const d = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const last = points[points.length - 1]
  const above = baseline == null || last >= baseline
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" className={className} aria-hidden="true">
      {baseline != null && (
        <line x1="0" x2={width} y1={y(baseline)} y2={y(baseline)} strokeWidth="1" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" className="stroke-amber-dim" />
      )}
      <path d={d} fill="none" strokeWidth="1.8" vectorEffect="non-scaling-stroke" className={above ? 'stroke-data' : 'stroke-ember'} />
    </svg>
  )
}
