import { afterEach, describe, expect, it, vi } from 'vitest'
import { LISTED_LANGS, PENDING, listedLangs, pendingCount, setLang } from '../src/i18n'
import { detectLang } from '../src/i18n/lang'

// KARAR 23: a language is listed only when none of its keys is pending; no in-between threshold.
// An unlisted language opens only with `?lang=` (tests and frames), never from storage or the browser.

function page({ query = '', stored = null, browser = 'en-US' }: { query?: string; stored?: string | null; browser?: string }) {
  vi.stubGlobal('location', { search: query })
  vi.stubGlobal('localStorage', { getItem: () => stored, setItem: () => {} })
  vi.stubGlobal('navigator', { languages: [browser], language: browser })
}

afterEach(() => {
  vi.unstubAllGlobals()
  setLang('en')
})

describe('TR language gate (KARAR 23)', () => {
  it('lists TR exactly when its pending count is 0, counted from the parity list', () => {
    const pending = Object.values(PENDING).reduce((n, keys) => n + keys.length, 0)
    expect(pendingCount('tr')).toBe(pending)
    expect(pendingCount('en')).toBe(0)
    expect(LISTED_LANGS.includes('tr')).toBe(pending === 0)
    expect(LISTED_LANGS).toContain('en')
  })

  it('one pending key anywhere keeps TR out; none lists it', () => {
    expect(listedLangs({})).toEqual(['en', 'tr'])
    expect(listedLangs({ info: [] })).toEqual(['en', 'tr'])
    expect(listedLangs({ info: ['x.title'] })).toEqual(['en'])
    expect(listedLangs({ landing: ['strip'], info: [] })).toEqual(['en'])
  })

  it('an unlisted TR opens only through ?lang=', () => {
    page({ query: '?lang=tr' })
    expect(detectLang(['en'])).toBe('tr')
    page({ stored: 'tr' })
    expect(detectLang(['en'])).toBe('en')
    page({ browser: 'tr-TR' })
    expect(detectLang(['en'])).toBe('en')
  })

  it('a listed TR follows the stored choice and the browser', () => {
    page({ stored: 'tr' })
    expect(detectLang(['en', 'tr'])).toBe('tr')
    page({ browser: 'tr-TR' })
    expect(detectLang(['en', 'tr'])).toBe('tr')
    page({ stored: 'en', browser: 'tr-TR' })
    expect(detectLang(['en', 'tr'])).toBe('en')
  })

  it('the page language follows the live language (screen readers, TR capitals)', () => {
    const root = { lang: 'en' }
    vi.stubGlobal('document', { documentElement: root })
    setLang('tr')
    expect(root.lang).toBe('tr')
    setLang('en')
    expect(root.lang).toBe('en')
  })
})
