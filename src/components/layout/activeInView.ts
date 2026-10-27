import { useLayoutEffect, useRef, type RefObject } from 'react'

// Blok 501: a strip that scrolls sideways (the narrow-screen tab bar, the terminal's market row) keeps its active child
// inside its visible box, on the first paint and whenever `key` changes. Only the strip's own scrollLeft moves. Not
// element.scrollIntoView: that also scrolls every scrollable ancestor, the window included, and the market row sits
// mid-page.

export const ACTIVE_CHILD = '[aria-current="page"], [aria-pressed="true"]'

export interface StripBox {
  left: number
  clientWidth: number
  scrollLeft: number
  scrollWidth: number
}

/** The strip's new scrollLeft: unchanged while the child is wholly visible, else the child centred, clamped to the ends. */
export function stripScrollLeft(strip: StripBox, child: { left: number; right: number }): number {
  const right = strip.left + strip.clientWidth
  const max = Math.max(0, strip.scrollWidth - strip.clientWidth)
  if (child.left >= strip.left && child.right <= right) return strip.scrollLeft
  const centre = strip.scrollLeft + (child.left - strip.left) - (strip.clientWidth - (child.right - child.left)) / 2
  return Math.round(Math.min(max, Math.max(0, centre)))
}

interface StripElement {
  clientLeft: number
  clientWidth: number
  scrollLeft: number
  scrollWidth: number
  getBoundingClientRect(): { left: number }
  querySelector(selector: string): { getBoundingClientRect(): { left: number; right: number } } | null
  scrollTo(options: ScrollToOptions): void
}

/** Moves `strip` so its active child is in view; true when it moved. */
export function keepActiveInView(strip: StripElement, behavior: ScrollBehavior = 'auto'): boolean {
  if (strip.scrollWidth <= strip.clientWidth) return false
  const child = strip.querySelector(ACTIVE_CHILD)
  if (!child) return false
  const box = { left: strip.getBoundingClientRect().left + strip.clientLeft, clientWidth: strip.clientWidth, scrollLeft: strip.scrollLeft, scrollWidth: strip.scrollWidth }
  const left = stripScrollLeft(box, child.getBoundingClientRect())
  if (left === Math.round(strip.scrollLeft)) return false
  strip.scrollTo({ left, behavior })
  return true
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const HANDS = ['pointerdown', 'wheel', 'touchstart'] as const

/**
 * Ref for a sideways strip: its active child is brought into view on mount (instantly), whenever another child becomes
 * the active one (its aria-current / aria-pressed changes: a route change, a market chosen) and on every `key` change
 * (the language: every tab changes width). The children can also widen later (the web fonts land, a market row gains
 * its OFFLINE line about a second later), so until the player's own hand moves the strip, any resize of a child brings
 * the active child back into view.
 */
export function useActiveInView<T extends HTMLElement>(key: unknown): RefObject<T | null> {
  const ref = useRef<T>(null)
  const painted = useRef(false)
  useLayoutEffect(() => {
    const strip = ref.current
    if (!strip) return
    const glide = (): ScrollBehavior => (reducedMotion() ? 'auto' : 'smooth')
    keepActiveInView(strip, painted.current ? glide() : 'auto')
    painted.current = true
    let pinned = true
    const release = () => void (pinned = false)
    for (const hand of HANDS) strip.addEventListener(hand, release, { passive: true })
    const active = new MutationObserver(() => {
      pinned = true
      keepActiveInView(strip, glide())
    })
    active.observe(strip, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed'] })
    // An observer answers once as soon as it observes; that first answer is no resize and would cut the smooth scroll.
    let first = true
    const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (first) first = false
      else if (pinned) keepActiveInView(strip)
    })
    for (const child of strip.children) resized?.observe(child)
    return () => {
      active.disconnect()
      resized?.disconnect()
      for (const hand of HANDS) strip.removeEventListener(hand, release)
    }
  }, [key])
  return ref
}
