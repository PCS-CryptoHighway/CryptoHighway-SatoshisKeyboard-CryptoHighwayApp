// Canvas drawing of the box, the coins, the guide line, the danger line, particles and the
// floating score, at the Unity camera transform (perspective FOV 60 at z -10 => the z = 0 plane
// shows +/-5.774 around y = 1). One draw per animation frame, interpolated between fixed steps.

import { ART_URL, LOGO_URL } from './assets'
import { tierColorCss, type BtcFallEngine, type Coin } from './engine'
import { liveRadius } from './physics'
import { WORLD, easeInBack, easeOutBack, tierSpec, type Layout, type Tier } from './rules'

export type Particle = { x: number; y: number; vx: number; vy: number; size: number; life: number; age: number; color: string }
export type FloatText = { x: number; y: number; text: string; age: number }

const PARTICLE_LIFE_S = 0.6
const FLOAT_LIFE_S = 0.8

export class BtcFallRenderer {
  private images = new Map<string, HTMLImageElement>()
  private particles: Particle[] = []
  private floats: FloatText[] = []
  private ink = 'rgb(10, 8, 6)'
  private dangerBlinkT = 0

  constructor(private canvas: HTMLCanvasElement) {
    for (const [key, url] of Object.entries(LOGO_URL)) this.load(key, url)
    this.load('box', ART_URL.box)
    this.load('boxTopLine', ART_URL.boxTopLine)
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--color-ink').trim()
    if (bg) this.ink = bg
  }

  private load(key: string, url: string) {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    this.images.set(key, img)
  }

  // Burst at a merge or a burn, sized like Particle.Play(color, itemScale).
  burst(tier: Tier, x: number, y: number) {
    const scale = tierSpec(tier).scale
    const count = Math.min(40, Math.max(10, Math.round(10 * scale)))
    const color = tierColorCss(tier, 1, 1.2)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4
      const speed = 2.5 + Math.random() * 2.5
      this.particles.push({
        x: x + Math.cos(a) * 0.4 * scale,
        y: y + Math.sin(a) * 0.4 * scale,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        size: (0.15 + Math.random() * 0.15) * scale,
        life: PARTICLE_LIFE_S,
        age: 0,
        color,
      })
    }
  }

  float(x: number, y: number, delta: number) {
    this.floats.push({ x, y, text: `+${delta}`, age: 0 })
  }

  // World -> canvas pixels for the current canvas size.
  transform(layout: Layout) {
    const W = this.canvas.width
    const H = this.canvas.height
    const halfH = WORLD.halfHeight
    const halfW = halfH * (W / H)
    const ppu = H / (2 * halfH)
    return {
      ppu,
      x: (wx: number) => (wx + halfW) * ppu,
      y: (wy: number) => (WORLD.cameraY + halfH - wy) * ppu,
      layout,
    }
  }

  draw(engine: BtcFallEngine, dtS: number) {
    const ctx = this.canvas.getContext('2d')
    if (!ctx) return
    const W = this.canvas.width
    const H = this.canvas.height
    const T = this.transform(engine.layout)
    const L = engine.layout
    const alpha = engine.alpha

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = this.ink
    ctx.fillRect(0, 0, W, H)

    // Box art at the Unity sprite transform (10.24 x 15.36 scaled 0.65*sx x 0.7 at y -0.3).
    const box = this.images.get('box')
    if (box?.complete && box.naturalWidth > 0) {
      const bw = L.boxW * T.ppu
      const bh = L.boxH * T.ppu
      ctx.drawImage(box, T.x(0) - bw / 2, T.y(L.boxCenterY) - bh / 2, bw, bh)
    }

    // Danger line: clear until the sensor timer runs, then lerps to red and blinks past 60 %.
    const progress = engine.sensorProgress()
    if (progress > 0) {
      let a = 0.8 * progress
      if (progress > 0.6) {
        this.dangerBlinkT += dtS
        const blink = Math.abs(((this.dangerBlinkT * 15) % 2) - 1)
        a = 0.2 + (0.8 - 0.2) * blink
      }
      ctx.fillStyle = `rgba(255, ${Math.round(255 * (1 - progress))}, ${Math.round(255 * (1 - progress))}, ${a.toFixed(3)})`
      const sy = T.y(L.sensorY)
      ctx.fillRect(T.x(-L.sensorHalfW), sy - L.sensorHalfH * T.ppu, 2 * L.sensorHalfW * T.ppu, 2 * L.sensorHalfH * T.ppu)
    }

    // Guide line from the held coin down to the first thing below it (alpha 0.55 -> 0.2).
    const held = engine.heldCoin
    const endY = engine.guideEndY()
    if (held && endY !== null) {
      const x = T.x(held.x)
      const y0 = T.y(held.y - liveRadius(held))
      const y1 = T.y(endY)
      const grad = ctx.createLinearGradient(0, y0, 0, y1)
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.2)')
      ctx.strokeStyle = grad
      ctx.lineWidth = Math.max(1, 0.06 * T.ppu)
      ctx.beginPath()
      ctx.moveTo(x, y0)
      ctx.lineTo(x, y1)
      ctx.stroke()
    }

    // Coins, back to front in spawn order (Unity has no sorting either).
    const snapshot = engine.snapshot()
    for (const c of engine.bodies) this.drawCoin(ctx, c, T, alpha, snapshot.selectedIds.includes(c.id))

    // Box top line above the coins, same transform as the box.
    const top = this.images.get('boxTopLine')
    if (top?.complete && top.naturalWidth > 0) {
      const bw = L.boxW * T.ppu
      const bh = L.boxH * T.ppu
      ctx.globalAlpha = 0.9
      ctx.drawImage(top, T.x(0) - bw / 2, T.y(L.boxCenterY) - bh / 2, bw, bh)
      ctx.globalAlpha = 1
    }

    this.drawParticles(ctx, T, dtS)
    this.drawFloats(ctx, T, dtS)
  }

  private drawCoin(ctx: CanvasRenderingContext2D, c: Coin, T: ReturnType<BtcFallRenderer['transform']>, alpha: number, selected: boolean) {
    const spec = tierSpec(c.tier)
    let x = c.px + (c.x - c.px) * alpha
    let y = c.py + (c.y - c.py) * alpha
    let angle = c.pangle + (c.angle - c.pangle) * alpha
    let scale = 1
    if (c.anim?.kind === 'spawn') scale = easeOutBack(Math.min(1, c.anim.elapsed / 0.25))
    else if (c.anim?.kind === 'merge') {
      const k = Math.min(1, c.anim.elapsed / 0.1)
      const e = easeInBack(k)
      scale = Math.max(0, 1 - e)
      x = c.anim.fromX + (c.anim.toX - c.anim.fromX) * e
      y = c.anim.fromY + (c.anim.toY - c.anim.fromY) * e
      angle = c.pangle
    }
    if (c.held) {
      x = c.x
      y = c.y
    }
    // The sprite is 2 units wide (2048 px at 1024 ppu) drawn at visual x root scale.
    const size = 2 * spec.visual * spec.scale * scale * T.ppu
    if (size < 1) return
    const px = T.x(x)
    const py = T.y(y)
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(-angle)
    if (selected) {
      ctx.beginPath()
      ctx.arc(0, 0, liveRadius(c) * T.ppu * 1.6, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(0, 255, 0, 0.9)'
      ctx.lineWidth = Math.max(2, 0.05 * T.ppu)
      ctx.stroke()
    }
    const img = this.images.get(spec.logo)
    if (img?.complete && img.naturalWidth > 0) ctx.drawImage(img, -size / 2, -size / 2, size, size)
    else {
      ctx.beginPath()
      ctx.arc(0, 0, liveRadius(c) * T.ppu, 0, Math.PI * 2)
      ctx.fillStyle = tierColorCss(c.tier, 0.8)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawParticles(ctx: CanvasRenderingContext2D, T: ReturnType<BtcFallRenderer['transform']>, dtS: number) {
    const gravity = -6
    for (const p of this.particles) {
      p.age += dtS
      p.vy += gravity * dtS
      p.x += p.vx * dtS
      p.y += p.vy * dtS
    }
    this.particles = this.particles.filter((p) => p.age < p.life)
    for (const p of this.particles) {
      const k = 1 - p.age / p.life
      ctx.globalAlpha = k
      ctx.fillStyle = p.color
      const s = p.size * k * T.ppu
      ctx.fillRect(T.x(p.x) - s / 2, T.y(p.y) - s / 2, s, s)
    }
    ctx.globalAlpha = 1
  }

  private drawFloats(ctx: CanvasRenderingContext2D, T: ReturnType<BtcFallRenderer['transform']>, dtS: number) {
    for (const f of this.floats) f.age += dtS
    this.floats = this.floats.filter((f) => f.age < FLOAT_LIFE_S)
    const font = getComputedStyle(this.canvas).fontFamily || 'monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const f of this.floats) {
      const k = f.age / FLOAT_LIFE_S
      const pop = k < 0.3 ? easeOutBack(k / 0.3) : 1
      ctx.globalAlpha = 1 - Math.max(0, (k - 0.5) / 0.5)
      ctx.font = `700 ${Math.round(0.42 * T.ppu * pop)}px ${font}`
      ctx.fillStyle = 'rgb(255, 255, 255)'
      ctx.fillText(f.text, T.x(f.x), T.y(f.y + k * 1.2))
    }
    ctx.globalAlpha = 1
  }
}
