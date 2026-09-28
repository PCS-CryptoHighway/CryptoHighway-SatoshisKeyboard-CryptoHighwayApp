import { describe, expect, it } from 'vitest'
import { makeBody, raycastDown, stepWorld, type Body, type Rect } from '../../src/games/btcfall/physics'
import { PHYSICS, layoutFor, tierMass, tierRadius } from '../../src/games/btcfall/rules'

const L = layoutFor(393 / 852)
const rects: Rect[] = [
  { minX: -L.wallOuterX, maxX: -L.wallInnerX, minY: L.wallBottom, maxY: L.wallTop, friction: PHYSICS.wallFriction },
  { minX: L.wallInnerX, maxX: L.wallOuterX, minY: L.wallBottom, maxY: L.wallTop, friction: PHYSICS.wallFriction },
  { minX: -L.floorHalfW, maxX: L.floorHalfW, minY: L.floorBottom, maxY: L.floorTop, friction: PHYSICS.floorFriction },
]

const coin = (tier: number, x: number, y: number): Body => makeBody(tier, tierRadius(tier), tierMass(tier), x, y)

function run(bodies: Body[], seconds: number) {
  const steps = Math.round(seconds / PHYSICS.fixedStep)
  for (let i = 0; i < steps; i++) stepWorld(bodies, rects)
}

describe('btcfall physics', () => {
  it('drops a coin onto the floor and leaves it resting there without bounce', () => {
    const c = coin(3, 0, 2)
    let lowest = Infinity
    let reboundAfterFloor = 0
    for (let i = 0; i < 150; i++) {
      stepWorld([c], rects)
      lowest = Math.min(lowest, c.y)
      if (c.y > lowest + 1e-6 && lowest < L.floorTop + tierRadius(3) + 0.05) reboundAfterFloor = Math.max(reboundAfterFloor, c.y - lowest)
    }
    expect(c.y).toBeCloseTo(L.floorTop + tierRadius(3), 1)
    expect(Math.abs(c.vy)).toBeLessThan(0.05)
    expect(reboundAfterFloor).toBeLessThan(0.02)
  })

  it('keeps a coin inside the side walls', () => {
    const c = coin(2, L.wallInnerX - 0.1, 1)
    c.vx = 6
    run([c], 2)
    expect(c.x + tierRadius(2)).toBeLessThanOrEqual(L.wallInnerX + 0.02)
    expect(c.x - tierRadius(2)).toBeGreaterThanOrEqual(-L.wallInnerX - 0.02)
  })

  it('stacks two coins: the upper one rests on the lower one', () => {
    const a = coin(5, 0, L.floorTop + tierRadius(5))
    const b = coin(1, 0, 3)
    run([a, b], 3)
    expect(a.y).toBeCloseTo(L.floorTop + tierRadius(5), 1)
    expect(b.y).toBeCloseTo(a.y + tierRadius(5) + tierRadius(1), 1)
    expect(Math.hypot(b.vx, b.vy)).toBeLessThan(0.1)
  })

  it('is deterministic for the same start', () => {
    const make = () => [coin(1, -0.3, 2), coin(2, 0.2, 3), coin(3, 0.05, 4)]
    const p = make()
    const q = make()
    run(p, 4)
    run(q, 4)
    expect(p.map((b) => [b.x, b.y, b.angle])).toEqual(q.map((b) => [b.x, b.y, b.angle]))
  })

  it('ignores held and merging coins in contacts', () => {
    const held = coin(4, 0, L.spawnY)
    held.held = true
    const other = coin(4, 0, L.spawnY + 0.2)
    other.merging = true
    const y0 = held.y
    const { contacts } = stepWorld([held, other], rects)
    expect(contacts).toHaveLength(0)
    expect(held.y).toBe(y0)
  })

  it('casts the guide line down to the floor or the first coin below', () => {
    expect(raycastDown(0, L.spawnY, [], rects)).toBeCloseTo(L.floorTop)
    const c = coin(6, 0.2, 0)
    expect(raycastDown(0, L.spawnY, [c], rects)).toBeCloseTo(Math.sqrt(tierRadius(6) ** 2 - 0.2 ** 2))
    expect(raycastDown(1.5, L.spawnY, [c], rects)).toBeCloseTo(L.floorTop)
  })
})
