// Synthesized sound kit. No audio files: every sound is generated once into an AudioBuffer
// right after the first user gesture, then played instantly.

export type SoundName =
  | 'click'
  | 'thock'
  | 'tick'
  | 'heartbeat'
  | 'chime'
  | 'hiss'
  | 'whoosh'
  | 'clang'
  | 'wake'
  | 'hammer'
  | 'stamp'
  | 'rarity'
  | 'crate'
  | 'fire'
  | 'zap'
  | 'target'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let muted = false
const buffers = new Map<SoundName, AudioBuffer>()

type Gen = (t: number, i: number) => number

function render(ac: AudioContext, seconds: number, gen: Gen): AudioBuffer {
  const sr = ac.sampleRate
  const len = Math.max(1, Math.floor(seconds * sr))
  const buf = ac.createBuffer(1, len, sr)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = gen(i / sr, i)
  let peak = 0
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(data[i]))
  if (peak > 0) for (let i = 0; i < len; i++) data[i] = (data[i] / peak) * 0.9
  return buf
}

// Two-pole resonator: turns noise into a pitched "material" ring.
function resonator(freq: number, sr: number, r: number) {
  const w = (2 * Math.PI * freq) / sr
  const a1 = 2 * r * Math.cos(w)
  const a2 = -r * r
  let y1 = 0
  let y2 = 0
  return (x: number) => {
    const y = x * (1 - r) + a1 * y1 + a2 * y2
    y2 = y1
    y1 = y
    return y
  }
}

function noise() {
  return Math.random() * 2 - 1
}

function synthesize(ac: AudioContext) {
  const sr = ac.sampleRate

  // Mechanical key: short bright noise burst ringing around 3.4 kHz.
  const clickRes = resonator(3400, sr, 0.985)
  buffers.set('click', render(ac, 0.05, (t) => clickRes(noise() * Math.exp(-t / 0.004)) + noise() * Math.exp(-t / 0.0012) * 0.4))

  // Thock: low body of the key hitting bottom.
  const thockRes = resonator(190, sr, 0.995)
  buffers.set('thock', render(ac, 0.14, (t) => thockRes(noise() * Math.exp(-t / 0.01)) * 2 + Math.sin(2 * Math.PI * 160 * t) * Math.exp(-t / 0.05)))

  buffers.set('tick', render(ac, 0.03, (t) => Math.sin(2 * Math.PI * 1150 * t) * Math.exp(-t / 0.006)))

  // Heartbeat: lub-dub.
  buffers.set(
    'heartbeat',
    render(ac, 0.5, (t) => {
      const beat = (start: number, f: number, amp: number) =>
        t >= start ? Math.sin(2 * Math.PI * f * (t - start)) * Math.exp(-(t - start) / 0.06) * amp : 0
      return beat(0, 58, 1) + beat(0.19, 72, 0.7)
    }),
  )

  buffers.set(
    'chime',
    render(ac, 1.2, (t) => (Math.sin(2 * Math.PI * 1318.5 * t) + 0.6 * Math.sin(2 * Math.PI * 1975.5 * t) + 0.3 * Math.sin(2 * Math.PI * 2637 * t)) * Math.exp(-t / 0.35)),
  )

  let lp = 0
  buffers.set(
    'hiss',
    render(ac, 0.7, (t) => {
      lp = lp * 0.6 + noise() * 0.4
      return lp * Math.min(1, t / 0.03) * Math.exp(-t / 0.22)
    }),
  )

  let wlp = 0
  buffers.set(
    'whoosh',
    render(ac, 0.45, (t) => {
      const k = 0.2 + 0.7 * Math.sin((Math.PI * t) / 0.45)
      wlp = wlp * (1 - k * 0.5) + noise() * k * 0.5
      return wlp * Math.sin((Math.PI * t) / 0.45)
    }),
  )

  // Forge clang: inharmonic metal partials.
  const partials: Array<[number, number, number]> = [
    [220, 1, 1.4],
    [563, 0.7, 0.9],
    [1187, 0.5, 0.5],
    [2045, 0.35, 0.3],
  ]
  buffers.set(
    'clang',
    render(ac, 2.2, (t) => partials.reduce((sum, [f, a, d]) => sum + a * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / d), 0) + noise() * Math.exp(-t / 0.01) * 0.5),
  )

  // Hammer: a heavy body hit with a short metallic ring.
  const hammerRes = resonator(150, sr, 0.994)
  buffers.set(
    'hammer',
    render(ac, 0.7, (t) => hammerRes(noise() * Math.exp(-t / 0.009)) * 1.6 + Math.sin(2 * Math.PI * 660 * t) * Math.exp(-t / 0.14) * 0.5 + Math.sin(2 * Math.PI * 1483 * t) * Math.exp(-t / 0.07) * 0.3),
  )

  // Stamp: a dull thump for the + seal.
  buffers.set('stamp', render(ac, 0.25, (t) => Math.sin(2 * Math.PI * 88 * t) * Math.exp(-t / 0.05) + noise() * Math.exp(-t / 0.004) * 0.6))

  // Rarity: a rising shimmer, played faster for rarer items.
  let shimmer = 0
  buffers.set(
    'rarity',
    render(ac, 1.1, (t) => {
      const f = 520 + 1900 * Math.pow(t / 1.1, 1.6)
      shimmer += (2 * Math.PI * f) / sr
      const env = Math.min(1, t / 0.06) * Math.exp(-Math.max(0, t - 0.75) / 0.12)
      return (Math.sin(shimmer) + 0.4 * Math.sin(shimmer * 2.02) + 0.2 * Math.sin(shimmer * 3.01)) * env * (0.8 + 0.2 * Math.sin(2 * Math.PI * 7 * t))
    }),
  )

  // Crate: a box rattling before it opens.
  const crateRes = resonator(420, sr, 0.97)
  const hits = [0, 0.07, 0.15, 0.21, 0.32, 0.38]
  buffers.set(
    'crate',
    render(ac, 0.55, (t) => crateRes(hits.reduce((sum, h) => sum + (t >= h ? noise() * Math.exp(-(t - h) / 0.012) : 0), 0)) * 2),
  )

  // Fire: a low roar with crackles.
  let roar = 0
  buffers.set(
    'fire',
    render(ac, 1.4, (t) => {
      roar = roar * 0.985 + noise() * 0.015
      const crackle = Math.random() < 0.0009 ? noise() * 1.5 : 0
      return (roar * 6 + crackle) * Math.min(1, t / 0.2) * Math.exp(-Math.max(0, t - 0.9) / 0.25)
    }),
  )

  // Zap: a laser hit, a fast falling chirp with a bright edge.
  let zapPhase = 0
  buffers.set(
    'zap',
    render(ac, 0.12, (t) => {
      const f = 2600 * Math.exp(-t / 0.03) + 420
      zapPhase += (2 * Math.PI * f) / sr
      return (Math.sin(zapPhase) + 0.3 * Math.sign(Math.sin(zapPhase))) * Math.exp(-t / 0.045) + noise() * Math.exp(-t / 0.003) * 0.3
    }),
  )

  // Target: a faint high blip when a laser target lights.
  buffers.set('target', render(ac, 0.05, (t) => Math.sin(2 * Math.PI * 1760 * t) * Math.min(1, t / 0.004) * Math.exp(-t / 0.018)))

  // Wake: a rising hum with a warm swell.
  let phase = 0
  buffers.set(
    'wake',
    render(ac, 1.1, (t) => {
      const f = 70 + 300 * Math.pow(t / 1.1, 2)
      phase += (2 * Math.PI * f) / sr
      const env = Math.min(1, t / 0.15) * Math.exp(-Math.max(0, t - 0.7) / 0.18)
      return (Math.sin(phase) + 0.35 * Math.sin(phase * 2.01)) * env
    }),
  )
}

export function unlockAudio(): boolean {
  if (typeof window === 'undefined') return false
  if (!ctx) {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return false
    ctx = new AC({ latencyHint: 'interactive' })
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.8
    master.connect(ctx.destination)
    synthesize(ctx)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return true
}

export function isAudioReady(): boolean {
  return !!ctx && ctx.state === 'running'
}

export function setMuted(value: boolean) {
  muted = value
  if (ctx && master) master.gain.setValueAtTime(value ? 0 : 0.8, ctx.currentTime)
}

export function play(name: SoundName, opts: { gain?: number; rate?: number } = {}) {
  if (!ctx || !master || muted) return
  const buf = buffers.get(name)
  if (!buf) return
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = opts.rate ?? 0.94 + Math.random() * 0.12
  const gain = ctx.createGain()
  gain.gain.value = opts.gain ?? 1
  src.connect(gain)
  gain.connect(master)
  src.start(0)
}

export function audioLatencyMs(): number {
  if (!ctx) return 0
  return ((ctx.baseLatency ?? 0) + (ctx.outputLatency ?? 0)) * 1000
}
