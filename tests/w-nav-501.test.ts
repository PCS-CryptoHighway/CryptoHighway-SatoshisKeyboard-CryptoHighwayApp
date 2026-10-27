import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACTIVE_CHILD, keepActiveInView, stripScrollLeft } from '../src/components/layout/activeInView'

// Blok 501: at 390 px the tab bar scrolls sideways and its active tab sat outside the box (TRANSPARENCY 1683 px out).

const strip = { left: 0, clientWidth: 390, scrollLeft: 0, scrollWidth: 2400 }

describe('stripScrollLeft', () => {
  it('leaves a wholly visible child alone', () => {
    expect(stripScrollLeft(strip, { left: 12, right: 100 })).toBe(0)
    expect(stripScrollLeft({ ...strip, scrollLeft: 300 }, { left: 0, right: 390 })).toBe(300)
  })
  it('centres a child cut on the right', () => {
    // child 2000..2100 in content = 2000..2100 on screen at scrollLeft 0 → centred: 2000 - (390 - 100) / 2 = 1855
    expect(stripScrollLeft(strip, { left: 2000, right: 2100 })).toBe(1855)
    expect(stripScrollLeft(strip, { left: 350, right: 450 })).toBe(205)
  })
  it('centres a child cut on the left', () => {
    expect(stripScrollLeft({ ...strip, scrollLeft: 1000 }, { left: -40, right: 60 })).toBe(815)
  })
  it('clamps to both ends', () => {
    expect(stripScrollLeft(strip, { left: 2300, right: 2400 })).toBe(2010)
    expect(stripScrollLeft({ ...strip, scrollLeft: 500 }, { left: -500, right: -420 })).toBe(0)
  })
  it('reads the strip box from its own left edge', () => {
    expect(stripScrollLeft({ ...strip, left: 12, clientWidth: 366 }, { left: 10, right: 60 })).toBe(0)
  })
})

function fakeStrip(child: { left: number; right: number } | null, over: Partial<typeof strip> = {}) {
  const s = { ...strip, ...over }
  const calls: ScrollToOptions[] = []
  return {
    calls,
    el: {
      clientLeft: 0,
      clientWidth: s.clientWidth,
      scrollLeft: s.scrollLeft,
      scrollWidth: s.scrollWidth,
      getBoundingClientRect: () => ({ left: s.left }),
      querySelector: (sel: string) => (sel === ACTIVE_CHILD && child ? { getBoundingClientRect: () => child } : null),
      scrollTo: (o: ScrollToOptions) => void calls.push(o),
    },
  }
}

describe('keepActiveInView', () => {
  it('scrolls only the strip, sideways', () => {
    const f = fakeStrip({ left: 2000, right: 2100 })
    expect(keepActiveInView(f.el, 'smooth')).toBe(true)
    expect(f.calls).toEqual([{ left: 1855, behavior: 'smooth' }])
    expect(f.calls[0]).not.toHaveProperty('top')
  })
  it('does nothing when visible, without an active child, or when the strip does not scroll', () => {
    for (const f of [fakeStrip({ left: 10, right: 80 }), fakeStrip(null), fakeStrip({ left: 2000, right: 2100 }, { scrollWidth: 390 })]) {
      expect(keepActiveInView(f.el)).toBe(false)
      expect(f.calls).toEqual([])
    }
  })
})

// Every sideways strip with an active child carries the hook (one example → every strip of the role).
describe('sideways strips', () => {
  const read = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8')
  it('the narrow tab bar keeps its active tab in view', () => {
    const bar = read('components/layout/AppBar.tsx')
    expect(bar).toMatch(/useActiveInView<HTMLElement>\(/)
    expect(bar).toMatch(/<nav ref=\{stripRef\} className="flex gap-0\.5 overflow-x-auto/)
  })
  it('the market row marks its active market and keeps it in view', () => {
    const list = read('screens/terminal/MarketList.tsx')
    expect(list).toMatch(/aria-pressed=\{active\}/)
    expect(list).toMatch(/ref=\{rowRef\} className="flex gap-1\.5 overflow-x-auto/)
  })
})
