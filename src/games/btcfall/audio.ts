// The Unity sound kit, decoded once after the first gesture. Collision picks one of three,
// merge one of two, like the original's SoundDataSO random clip lists.

import { SFX_URL, type SfxName } from './assets'

let ctx: AudioContext | null = null
let master: GainNode | null = null
const buffers = new Map<string, AudioBuffer>()
let loading: Promise<void> | null = null
let lastPlay = new Map<SfxName, number>()

export function unlockBtcFallAudio(): Promise<void> {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return Promise.resolve()
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.8
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  if (!loading) {
    const ac = ctx
    loading = Promise.all(
      Object.values(SFX_URL)
        .flat()
        .map(async (url) => {
          try {
            const res = await fetch(url)
            const buf = await ac.decodeAudioData(await res.arrayBuffer())
            buffers.set(url, buf)
          } catch {
            // A clip that fails to decode stays silent; the run does not depend on it.
          }
        }),
    ).then(() => undefined)
  }
  return loading
}

export function setBtcFallVolume(v: number) {
  if (master) master.gain.value = Math.max(0, Math.min(1, v))
}

export function playSfx(name: SfxName, opts: { minGapMs?: number; gain?: number } = {}) {
  if (!ctx || !master) return
  const now = performance.now()
  const gap = opts.minGapMs ?? 0
  if (now - (lastPlay.get(name) ?? -Infinity) < gap) return
  const urls = SFX_URL[name]
  const url = urls[Math.floor(Math.random() * urls.length)]!
  const buf = buffers.get(url)
  if (!buf) return
  lastPlay.set(name, now)
  const src = ctx.createBufferSource()
  src.buffer = buf
  const g = ctx.createGain()
  g.gain.value = opts.gain ?? 1
  src.connect(g)
  g.connect(master)
  src.start()
}

export function resetBtcFallAudioForTests() {
  ctx = null
  master = null
  buffers.clear()
  loading = null
  lastPlay = new Map()
}
