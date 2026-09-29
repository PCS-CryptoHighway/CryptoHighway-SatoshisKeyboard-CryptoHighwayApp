import { useEffect, useRef } from 'react'
import { palette } from '../theme/palette'

// One full-screen canvas for every celebration: embers, sparks, keycap confetti, steam.

export type ParticleKind = 'ember' | 'spark' | 'keycap' | 'steam'

type Particle = {
  kind: ParticleKind
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
  rot: number
  vr: number
  char: string
}

const particles: Particle[] = []
const MAX_PARTICLES = 900
const KEYCAP_CHARS = ['S', 'A', 'T', 'O', 'H', 'I', 'K', 'E', 'Y', '1', '0', '#', '$', '₿']
let wakeLoop: (() => void) | null = null

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function emit(kind: ParticleKind, x: number, y: number, count = 24, power = 1) {
  const n = reducedMotion() ? Math.ceil(count / 4) : count
  for (let i = 0; i < n && particles.length < MAX_PARTICLES; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = (0.4 + Math.random()) * power
    const p: Particle = {
      kind,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life: 1,
      size: 2,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.3,
      char: KEYCAP_CHARS[Math.floor(Math.random() * KEYCAP_CHARS.length)],
    }
    if (kind === 'ember') {
      p.vx = (Math.random() - 0.5) * 0.6 * power
      p.vy = -(0.3 + Math.random() * 1.1) * power
      p.life = 1.2 + Math.random() * 1.6
      p.size = 1 + Math.random() * 2.2
    } else if (kind === 'spark') {
      p.vx *= 5
      p.vy = p.vy * 5 - 2
      p.life = 0.35 + Math.random() * 0.45
      p.size = 1 + Math.random() * 1.5
    } else if (kind === 'keycap') {
      p.vx *= 6
      p.vy = -(4 + Math.random() * 7) * power
      p.life = 1.6 + Math.random() * 1.2
      p.size = 12 + Math.random() * 10
    } else {
      p.vx = (Math.random() - 0.5) * 0.4
      p.vy = -(0.4 + Math.random() * 0.6)
      p.life = 1.4 + Math.random() * 1.2
      p.size = 8 + Math.random() * 16
    }
    particles.push(p)
  }
  wakeLoop?.()
}

export function emitAt(el: Element | null, kind: ParticleKind, count?: number, power?: number) {
  if (!el) return
  const r = el.getBoundingClientRect()
  emit(kind, r.left + r.width / 2, r.top + r.height / 2, count, power)
}

export function ParticleLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const g = canvas.getContext('2d')
    if (!g) return

    let raf = 0
    let last = performance.now()
    let running = false

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(window.innerWidth * dpr)
      canvas.height = Math.floor(window.innerHeight * dpr)
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      g.clearRect(0, 0, window.innerWidth, window.innerHeight)
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.age += dt
        if (p.age >= p.life) {
          particles.splice(i, 1)
          continue
        }
        const k = 1 - p.age / p.life
        const step = dt * 60
        if (p.kind === 'spark' || p.kind === 'keycap') p.vy += 0.25 * step
        if (p.kind === 'ember') p.vx += (Math.random() - 0.5) * 0.05 * step
        p.x += p.vx * step
        p.y += p.vy * step
        p.rot += p.vr * step

        if (p.kind === 'ember') {
          g.globalAlpha = k * (0.6 + Math.random() * 0.4)
          g.fillStyle = k > 0.5 ? palette.particle.emberHot : palette.particle.emberCool
          g.shadowColor = palette.particle.emberGlow
          g.shadowBlur = 8
          g.beginPath()
          g.arc(p.x, p.y, p.size, 0, Math.PI * 2)
          g.fill()
        } else if (p.kind === 'spark') {
          g.globalAlpha = k
          g.strokeStyle = palette.particle.spark
          g.shadowColor = palette.particle.sparkGlow
          g.shadowBlur = 6
          g.lineWidth = p.size
          g.beginPath()
          g.moveTo(p.x, p.y)
          g.lineTo(p.x - p.vx * 2, p.y - p.vy * 2)
          g.stroke()
        } else if (p.kind === 'keycap') {
          g.save()
          g.globalAlpha = Math.min(1, k * 1.5)
          g.translate(p.x, p.y)
          g.rotate(p.rot)
          g.shadowBlur = 0
          g.fillStyle = palette.panel2
          g.strokeStyle = palette.accent
          g.lineWidth = 1.5
          const s = p.size
          g.beginPath()
          g.roundRect(-s / 2, -s / 2, s, s, 3)
          g.fill()
          g.stroke()
          g.fillStyle = palette.accent
          g.font = `700 ${Math.round(s * 0.55)}px "JetBrains Mono", monospace`
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.fillText(p.char, 0, 1)
          g.restore()
        } else {
          g.globalAlpha = k * 0.18
          g.fillStyle = palette.particle.steam
          g.shadowBlur = 0
          g.beginPath()
          g.arc(p.x, p.y, p.size * (1.6 - k * 0.6), 0, Math.PI * 2)
          g.fill()
        }
      }
      g.globalAlpha = 1
      g.shadowBlur = 0
      if (particles.length > 0) {
        raf = requestAnimationFrame(frame)
      } else {
        running = false
      }
    }

    wakeLoop = () => {
      if (running) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    if (particles.length) wakeLoop()

    return () => {
      wakeLoop = null
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[80]" />
}
