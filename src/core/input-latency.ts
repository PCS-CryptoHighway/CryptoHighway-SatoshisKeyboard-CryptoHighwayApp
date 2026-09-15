// Measures how fast the screen answers input. Target: the very next frame
// (~8.3 ms at 120 Hz, ~16.7 ms at 60 Hz).

type Sample = { kind: string; toNextFrameMs: number }

const samples: Sample[] = []
const MAX = 240
let started = false

function push(sample: Sample) {
  samples.push(sample)
  if (samples.length > MAX) samples.shift()
}

// Time from the browser receiving the input event to the start of the next rendered frame.
export function markInput(event: Event) {
  const t0 = event.timeStamp
  requestAnimationFrame((frameTime) => {
    push({ kind: event.type, toNextFrameMs: Math.max(0, frameTime - t0) })
  })
}

export function startInputLatencyObserver() {
  if (started || typeof window === 'undefined') return
  started = true
  const opts: AddEventListenerOptions = { capture: true, passive: true }
  window.addEventListener('pointerdown', markInput, opts)
  window.addEventListener('keydown', markInput, opts)
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  return sorted[idx]
}

export function latencyStats() {
  const values = samples.map((s) => s.toNextFrameMs)
  return {
    count: values.length,
    p50: percentile(values, 50),
    p95: percentile(values, 95),
    last: values.length ? values[values.length - 1] : 0,
  }
}
