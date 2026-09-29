// 2D circle physics with the numbers Unity 2D (Box2D) runs the original with: fixed 0.02 s
// step, gravity -9.81 x 2, sequential impulses (8 velocity / 3 position iterations),
// friction 0.4 on coins and floor, 0 on the side walls, no bounce, angular drag 0.05.
// Pure: no DOM, no time source. The engine drives it with fixed steps.

import { PHYSICS } from './rules'

export type Body = {
  id: number
  tier: number
  x: number
  y: number
  angle: number
  vx: number
  vy: number
  w: number
  // Base collider radius; the live radius follows the spawn tween like Unity's scaled collider.
  r: number
  radiusScale: number
  m: number
  invM: number
  invI: number
  // Kinematic trigger while held in the dropper: no contacts at all.
  held: boolean
  // Two coins mid-merge are frozen and ignore contacts (MergeResolver.DisablePhysics).
  merging: boolean
  // Previous step pose, for render interpolation.
  px: number
  py: number
  pangle: number
}

export type Rect = { minX: number; maxX: number; minY: number; maxY: number; friction: number }

export type Contact = {
  a: Body
  b: Body | null
  rect: Rect | null
  nx: number
  ny: number
  // Contact point in world space.
  cx: number
  cy: number
  pen: number
  friction: number
  jn: number
  jt: number
  // Relative normal speed before the solve (closing speed, positive = approaching).
  approach: number
}

let nextId = 1

export function makeBody(tier: number, r: number, m: number, x: number, y: number, angle = 0): Body {
  const invM = 1 / m
  const I = 0.5 * m * r * r
  return { id: nextId++, tier, x, y, angle, vx: 0, vy: 0, w: 0, r, radiusScale: 1, m, invM, invI: 1 / I, held: false, merging: false, px: x, py: y, pangle: angle }
}

export const liveRadius = (b: Body) => b.r * Math.max(0.05, b.radiusScale)

const active = (b: Body) => !b.held && !b.merging

function circleRect(b: Body, rect: Rect): Contact | null {
  const r = liveRadius(b)
  const qx = Math.min(Math.max(b.x, rect.minX), rect.maxX)
  const qy = Math.min(Math.max(b.y, rect.minY), rect.maxY)
  let dx = b.x - qx
  let dy = b.y - qy
  let d2 = dx * dx + dy * dy
  if (d2 > r * r) return null
  let nx: number
  let ny: number
  let pen: number
  if (d2 > 1e-12) {
    const d = Math.sqrt(d2)
    nx = dx / d
    ny = dy / d
    pen = r - d
  } else {
    // Center inside the rectangle: push out along the thinnest side.
    const left = b.x - rect.minX
    const right = rect.maxX - b.x
    const down = b.y - rect.minY
    const up = rect.maxY - b.y
    const m = Math.min(left, right, down, up)
    if (m === left) [nx, ny] = [-1, 0]
    else if (m === right) [nx, ny] = [1, 0]
    else if (m === down) [nx, ny] = [0, -1]
    else [nx, ny] = [0, 1]
    pen = r + m
    dx = -nx
    dy = -ny
  }
  // Normal points from the rectangle into the circle (rect is "a" side reversed below).
  return { a: b, b: null, rect, nx: -nx, ny: -ny, cx: qx, cy: qy, pen, friction: Math.sqrt(PHYSICS.coinFriction * rect.friction), jn: 0, jt: 0, approach: 0 }
}

function circleCircle(a: Body, b: Body): Contact | null {
  const ra = liveRadius(a)
  const rb = liveRadius(b)
  const dx = b.x - a.x
  const dy = b.y - a.y
  const d2 = dx * dx + dy * dy
  const rs = ra + rb
  if (d2 >= rs * rs) return null
  let nx: number
  let ny: number
  let d: number
  if (d2 > 1e-12) {
    d = Math.sqrt(d2)
    nx = dx / d
    ny = dy / d
  } else {
    d = 0
    nx = 0
    ny = 1
  }
  return { a, b, rect: null, nx, ny, cx: a.x + nx * ra, cy: a.y + ny * ra, pen: rs - d, friction: PHYSICS.coinFriction, jn: 0, jt: 0, approach: 0 }
}

export function findContacts(bodies: Body[], rects: Rect[]): Contact[] {
  const out: Contact[] = []
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]!
    if (!active(a)) continue
    for (const rect of rects) {
      const c = circleRect(a, rect)
      if (c) out.push(c)
    }
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]!
      if (!active(b)) continue
      const c = circleCircle(a, b)
      if (c) out.push(c)
    }
  }
  return out
}

// Velocity of body point (cx, cy) including spin.
function pointVel(b: Body, cx: number, cy: number): [number, number] {
  const rx = cx - b.x
  const ry = cy - b.y
  return [b.vx - b.w * ry, b.vy + b.w * rx]
}

function applyImpulse(b: Body, jx: number, jy: number, cx: number, cy: number, sign: number) {
  b.vx += sign * jx * b.invM
  b.vy += sign * jy * b.invM
  const rx = cx - b.x
  const ry = cy - b.y
  b.w += sign * (rx * jy - ry * jx) * b.invI
}

function solveVelocity(contacts: Contact[]) {
  for (const c of contacts) {
    const { a, b, nx, ny, cx, cy } = c
    const rax = cx - a.x
    const ray = cy - a.y
    const rnA = rax * ny - ray * nx
    let kn = a.invM + a.invI * rnA * rnA
    const tx = -ny
    const ty = nx
    const rtA = rax * ty - ray * tx
    let kt = a.invM + a.invI * rtA * rtA
    let rbx = 0
    let rby = 0
    if (b) {
      rbx = cx - b.x
      rby = cy - b.y
      const rnB = rbx * ny - rby * nx
      const rtB = rbx * ty - rby * tx
      kn += b.invM + b.invI * rnB * rnB
      kt += b.invM + b.invI * rtB * rtB
    }
    const [vax, vay] = pointVel(a, cx, cy)
    let rvx = -vax
    let rvy = -vay
    if (b) {
      const [vbx, vby] = pointVel(b, cx, cy)
      rvx += vbx
      rvy += vby
    }
    // Normal (restitution 0: bring the closing speed to zero).
    const vn = rvx * nx + rvy * ny
    let lambda = -vn / kn
    const jn0 = c.jn
    c.jn = Math.max(0, jn0 + lambda)
    lambda = c.jn - jn0
    applyImpulse(a, lambda * nx, lambda * ny, cx, cy, -1)
    if (b) applyImpulse(b, lambda * nx, lambda * ny, cx, cy, 1)
    // Friction along the tangent, clamped by mu * normal impulse.
    const [vax2, vay2] = pointVel(a, cx, cy)
    let rvx2 = -vax2
    let rvy2 = -vay2
    if (b) {
      const [vbx, vby] = pointVel(b, cx, cy)
      rvx2 += vbx
      rvy2 += vby
    }
    const vt = rvx2 * tx + rvy2 * ty
    let lt = -vt / kt
    const maxT = c.friction * c.jn
    const jt0 = c.jt
    c.jt = Math.min(maxT, Math.max(-maxT, jt0 + lt))
    lt = c.jt - jt0
    applyImpulse(a, lt * tx, lt * ty, cx, cy, -1)
    if (b) applyImpulse(b, lt * tx, lt * ty, cx, cy, 1)
  }
}

function solvePosition(contacts: Contact[]) {
  for (const c of contacts) {
    const { a, b } = c
    let pen: number
    let nx = c.nx
    let ny = c.ny
    if (b) {
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.hypot(dx, dy)
      if (d > 1e-9) {
        nx = dx / d
        ny = dy / d
      }
      pen = liveRadius(a) + liveRadius(b) - d
    } else {
      const fresh = circleRect(a, c.rect!)
      if (!fresh) continue
      pen = fresh.pen
      nx = fresh.nx
      ny = fresh.ny
    }
    const C = Math.min(Math.max(PHYSICS.baumgarte * (pen - PHYSICS.linearSlop), 0), 0.2)
    if (C <= 0) continue
    const k = a.invM + (b ? b.invM : 0)
    const impulse = C / k
    a.x -= nx * impulse * a.invM
    a.y -= ny * impulse * a.invM
    if (b) {
      b.x += nx * impulse * b.invM
      b.y += ny * impulse * b.invM
    }
  }
}

export type StepResult = { contacts: Contact[] }

export function stepWorld(bodies: Body[], rects: Rect[], dt = PHYSICS.fixedStep): StepResult {
  const g = PHYSICS.gravity * PHYSICS.gravityScale
  for (const b of bodies) {
    b.px = b.x
    b.py = b.y
    b.pangle = b.angle
    if (!active(b)) continue
    b.vy += g * dt
    b.w *= 1 / (1 + dt * PHYSICS.angularDrag)
  }
  const contacts = findContacts(bodies, rects)
  for (const c of contacts) {
    const [vax, vay] = pointVel(c.a, c.cx, c.cy)
    let rvx = -vax
    let rvy = -vay
    if (c.b) {
      const [vbx, vby] = pointVel(c.b, c.cx, c.cy)
      rvx += vbx
      rvy += vby
    }
    c.approach = -(rvx * c.nx + rvy * c.ny)
  }
  for (let i = 0; i < PHYSICS.velocityIterations; i++) solveVelocity(contacts)
  for (const b of bodies) {
    if (!active(b)) continue
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.angle += b.w * dt
  }
  for (let i = 0; i < PHYSICS.positionIterations; i++) solvePosition(contacts)
  return { contacts }
}

// First surface straight below (x, y0): the guide line's end (DropperController.HandleGuideLine).
export function raycastDown(x: number, y0: number, bodies: Body[], rects: Rect[], maxDist = 50): number {
  let best = y0 - maxDist
  for (const rect of rects) {
    if (x >= rect.minX && x <= rect.maxX && rect.maxY <= y0) best = Math.max(best, rect.maxY)
  }
  for (const b of bodies) {
    if (!active(b)) continue
    const r = liveRadius(b)
    const dx = x - b.x
    if (Math.abs(dx) > r) continue
    const top = b.y + Math.sqrt(r * r - dx * dx)
    if (top <= y0) best = Math.max(best, top)
  }
  return best
}

export function circleOverlapsRect(b: Body, minX: number, maxX: number, minY: number, maxY: number): boolean {
  const r = liveRadius(b)
  const qx = Math.min(Math.max(b.x, minX), maxX)
  const qy = Math.min(Math.max(b.y, minY), maxY)
  const dx = b.x - qx
  const dy = b.y - qy
  return dx * dx + dy * dy < r * r
}
