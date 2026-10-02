import { describe, expect, it } from 'vitest'
import { PENDING, resources, setLang, t } from '../src/i18n'
import { visiblePath } from '@ch/sk-core/rules/trial'

// W2-D1: landing, strike, wallet, appbar. Guards that are not about key parity alone.
const D1 = ['landing', 'strike', 'wallet', 'appbar'] as const
const tags = (s: string) => [...s.matchAll(/<\/?([a-z]+)>/g)].map((m) => m[0]).sort()

describe('i18n W2-D1', () => {
  it('every step of the first-steps guide has its title and body in the catalog', () => {
    for (const step of visiblePath()) {
      expect(resources.en.appbar, step.id).toHaveProperty([`guide.step.${step.id}.title`])
      expect(resources.en.appbar, step.id).toHaveProperty([`guide.step.${step.id}.body`])
    }
  })

  it('TR keeps the same inline tags as EN (Trans components)', () => {
    for (const ns of D1) {
      for (const [key, tr] of Object.entries(resources.tr[ns] ?? {})) {
        expect(tags(tr), `${ns}:${key}`).toEqual(tags(resources.en[ns]![key]!))
      }
    }
  })

  it('EN speaks the live language: no simulated/demo, no Play/Craft mode names', () => {
    for (const ns of D1) {
      for (const [key, en] of Object.entries(resources.en[ns]!)) {
        expect(en, `${ns}:${key}`).not.toMatch(/\bsimulated\b|\bdemo\b|\bPlay (chat|modules?)\b|\bCraft\b/i)
      }
    }
  })

  it('an approved TR line replaces EN, a pending one falls back to EN', () => {
    setLang('tr')
    expect(t('landing:intro.line1')).toBe("> 2009. Satoshi Bitcoin'i bu klavyede yazdı.")
    // Any key still pending falls back to English (the list shrinks as Turkish is approved).
    const [ns, keys] = Object.entries(PENDING).find(([, k]) => k.length > 0) ?? []
    if (ns && keys) expect(t(`${ns}:${keys[0]}`)).toBe(resources.en[ns]![keys[0]!])
    setLang('en')
    expect(t('landing:intro.line1')).toBe('> 2009. Satoshi wrote Bitcoin on this keyboard.')
  })
})
