// The first-launch notice and the legal pages (iOS `DisclaimerViewModel`, RN `uyanis/yasal/yasal.ts`): the server's
// text, the byte-equal fallback, the language rule, the policy version and the one way out.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { legalPageUrl, parseDisclaimer, type Disclaimer } from '../src/api/legal'
import mirror from '../src/content/legal/disclaimer.mirror.json'
import { FALLBACK, SEEN_KEY, VERSION_KEY, legal, policyDecision, shownText, useLegal } from '../src/store/legal'

const ROOT = join(import.meta.dirname, '..')
const src = (p: string) => readFileSync(join(ROOT, p), 'utf8')

// `node scripts/yasal-ayna.mjs --check [serverRoot] [rev]`, with the run's Server when one was given.
function mirrorCheckArgs(env: Record<string, string | undefined>): string[] {
  const args = [join(ROOT, 'scripts', 'yasal-ayna.mjs'), '--check']
  const dir = env.SK_SERVER_DIR ? resolve(env.SK_SERVER_DIR) : env.SK_SERVER_REF ? join(ROOT, '..', 'Server') : null
  if (dir) args.push(dir)
  if (env.SK_SERVER_REF) args.push(env.SK_SERVER_REF)
  return args
}

function memoryStorage() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    map: m,
  }
}

const answer = (over: Record<string, unknown> = {}) => ({
  data: {
    firstLaunch: { title: 'Server title', body: 'Server body.\n\nSecond.', acceptLabel: 'I Understand' },
    tradingFooter: { text: 'x' },
    priceTag: 'Live Data · Virtual $',
    currencySymbol: 'P1X',
    currencyName: 'P1X',
    locale: 'en',
    policyVersion: 6,
    policyLastUpdated: '2026-09-29',
    ...over,
  },
})

describe('parse GET /app-disclaimer', () => {
  it('reads the text, the language it answered in and the policy version', () => {
    expect(parseDisclaimer(answer())).toEqual({
      firstLaunch: { title: 'Server title', body: 'Server body.\n\nSecond.', acceptLabel: 'I Understand' },
      locale: 'en',
      policyVersion: 6,
    })
  })
  it('an older server without locale or version stays honest: null, never guessed', () => {
    const r = parseDisclaimer(answer({ locale: undefined, policyVersion: undefined }))
    expect(r?.locale).toBeNull()
    expect(r?.policyVersion).toBeNull()
  })
  it('a body without text is not the contract', () => {
    expect(parseDisclaimer(answer({ firstLaunch: { title: 't', body: '', acceptLabel: 'a' } }))).toBeNull()
    expect(parseDisclaimer({ firstLaunch: {} })).toBeNull()
  })
  it('the recorded live answer (local server) parses in both languages', () => {
    for (const f of ['app-disclaimer-en', 'app-disclaimer-tr']) {
      const path = join(ROOT, 'tests', 'fixtures', 'sk-api', `${f}.json`)
      const body = JSON.parse(readFileSync(path, 'utf8')).body
      const r = parseDisclaimer(body)
      expect(r, f).not.toBeNull()
      expect(r!.locale).toBe(f.endsWith('tr') ? 'tr' : 'en')
      expect(r!.policyVersion).toBeGreaterThan(0)
    }
  })
})

describe('the fallback is the server text byte for byte', () => {
  it('both languages, with the OFFLINE sentence (Reader 10-06 R4), no denial words', () => {
    expect(FALLBACK.en.firstLaunch.body).toContain('the app shows OFFLINE until the live price returns')
    expect(FALLBACK.tr.firstLaunch.body).toContain('canlı fiyat dönene dek ÇEVRİMDIŞI gösterir')
    for (const lang of ['en', 'tr'] as const) {
      expect(FALLBACK[lang].firstLaunch.body).not.toMatch(/stale|simulated|bayat|simüle/i)
    }
  })
  it('equals the Server source (scripts/yasal-ayna.mjs --check)', () => {
    const args = mirrorCheckArgs(process.env)
    const server = args[2] ?? join(ROOT, '..', 'Server')
    if (!existsSync(server)) {
      // Not measured here: the check runs where a Server checkout sits next to the web one.
      expect(mirror.source).toMatch(/^Server [0-9a-f]{8} src\/features\/app\/disclaimer\.config\.ts$/)
      return
    }
    expect(() => execFileSync('node', args, { stdio: 'pipe' })).not.toThrow()
  })
  // Web Blok 472: the Server the run measures (SK_SERVER_DIR / SK_SERVER_REF) is the one the mirror is checked
  // against; without it the check read ../Server at `sk` and a stale checkout went red for the web.
  it('checks against the Server the run was given', () => {
    const script = join(ROOT, 'scripts', 'yasal-ayna.mjs')
    expect(mirrorCheckArgs({})).toEqual([script, '--check'])
    expect(mirrorCheckArgs({ SK_SERVER_DIR: '../Server-x', SK_SERVER_REF: 'abc12345' })).toEqual([script, '--check', resolve('../Server-x'), 'abc12345'])
    expect(mirrorCheckArgs({ SK_SERVER_DIR: '../Server-x' })).toEqual([script, '--check', resolve('../Server-x')])
    // The two are positional: a ref alone names the default checkout.
    expect(mirrorCheckArgs({ SK_SERVER_REF: 'abc12345' })).toEqual([script, '--check', join(ROOT, '..', 'Server'), 'abc12345'])
  })
})

describe('language rule', () => {
  const en: Disclaimer = { firstLaunch: { title: 'E', body: 'e', acceptLabel: 'a' }, locale: 'en', policyVersion: 6 }
  const tr: Disclaimer = { ...en, firstLaunch: { title: 'T', body: 't', acceptLabel: 'a' }, locale: 'tr' }
  const unsaid: Disclaimer = { ...en, locale: null }
  it('a Turkish player gets the server text only when it says tr; otherwise the Turkish fallback', () => {
    expect(shownText(tr, 'tr')).toBe(tr)
    expect(shownText(en, 'tr')).toBe(FALLBACK.tr)
    expect(shownText(unsaid, 'tr')).toBe(FALLBACK.tr)
    expect(shownText(null, 'tr')).toBe(FALLBACK.tr)
  })
  it('an English player gets the server text, never a Turkish one', () => {
    expect(shownText(en, 'en')).toBe(en)
    expect(shownText(unsaid, 'en')).toBe(unsaid)
    expect(shownText(tr, 'en')).toBe(FALLBACK.en)
    expect(shownText(null, 'en')).toBe(FALLBACK.en)
  })
})

describe('policy version', () => {
  it('no stamp → adopt silently; larger → show; same or smaller or none → nothing', () => {
    expect(policyDecision(6, 0)).toBe('adopt')
    expect(policyDecision(7, 6)).toBe('show')
    expect(policyDecision(6, 6)).toBe('none')
    expect(policyDecision(5, 6)).toBe('none')
    expect(policyDecision(null, 6)).toBe('none')
  })
})

describe('the store', () => {
  let storage: ReturnType<typeof memoryStorage>
  beforeEach(() => {
    storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  const serve = (body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })))

  it('first launch: open at once from storage, with the fallback text, before any answer', () => {
    legal.reset()
    expect(useLegal.getState().open).toEqual(FALLBACK.en)
  })
  it('accepted before: closed', () => {
    storage.setItem(SEEN_KEY, 'true')
    legal.reset()
    expect(useLegal.getState().open).toBeNull()
  })
  it('an answer that arrives while open does not swap the text (iOS İ-11); accept is the one way out', async () => {
    legal.reset()
    serve(answer())
    await legal.load('en')
    expect(useLegal.getState().open).toEqual(FALLBACK.en)
    expect(storage.getItem(VERSION_KEY)).toBe('6') // adopted silently on the first stamp
    legal.accept()
    expect(useLegal.getState().open).toBeNull()
    expect(storage.getItem(SEEN_KEY)).toBe('true')
    // The profile reopens it with the server's text.
    legal.reopen('en')
    expect(useLegal.getState().open?.firstLaunch.title).toBe('Server title')
    legal.accept()
  })
  it('a larger policy version opens it again until accepted, then records that version', async () => {
    storage.setItem(SEEN_KEY, 'true')
    storage.setItem(VERSION_KEY, '5')
    legal.reset()
    serve(answer())
    await legal.load('en')
    expect(useLegal.getState().open?.firstLaunch.title).toBe('Server title')
    expect(storage.getItem(VERSION_KEY)).toBe('5')
    legal.accept()
    expect(storage.getItem(VERSION_KEY)).toBe('6')
    expect(useLegal.getState().open).toBeNull()
  })
  it('no answer: nothing changes (the fallback stays, nothing is made up)', async () => {
    storage.setItem(SEEN_KEY, 'true')
    legal.reset()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    await legal.load('en')
    expect(useLegal.getState().open).toBeNull()
    expect(useLegal.getState().server.en).toBeUndefined()
    expect(legal.text('tr')).toBe(FALLBACK.tr)
  })
  it('blocked storage: shown, and accepting still closes it for this page', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } })
    legal.reset()
    expect(useLegal.getState().open).not.toBeNull()
    legal.accept()
    expect(useLegal.getState().open).toBeNull()
  })
})

describe('the surface', () => {
  it('legal pages are the server ones, in the interface language', () => {
    expect(legalPageUrl('terms', 'en')).toBe('/sk-api/terms')
    expect(legalPageUrl('privacy', 'tr')).toBe('/sk-api/privacy?lang=tr')
  })
  it('the notice is mounted at the root, starts at launch and gates the awakening', () => {
    expect(src('src/components/layout/RootLayout.tsx')).toMatch(/<DisclaimerOverlay \/>/)
    expect(src('src/main.tsx')).toMatch(/legal\.start\(\)/)
    const landing = src('src/screens/Landing.tsx')
    expect(landing).toMatch(/if \(beat !== 'intro' \|\| noticeOpen\) return/)
    expect(landing).toMatch(/if \(useLegal\.getState\(\)\.open\) return/)
  })
  it('the overlay has one way out: no Escape, no outside click closes it', () => {
    const overlay = src('src/components/legal/DisclaimerOverlay.tsx')
    expect(overlay.match(/legal\.accept\(\)/g)).toHaveLength(1)
    expect(overlay).not.toMatch(/onClick=\{\(\) => legal\.|onPointerDown=\{close|setOpen\(false\)/)
    expect(overlay).toMatch(/aria-modal="true"/)
  })
  it('the profile reopens it and links Terms of Use and Privacy Policy in both languages', () => {
    const profile = src('src/screens/Profile.tsx')
    expect(profile).toMatch(/<LegalSection \/>/)
    expect(profile).toMatch(/legal\.reopen\(lang\)/)
    for (const lang of ['en', 'tr']) {
      const cat = JSON.parse(src(`src/i18n/${lang}/account.json`))
      for (const k of ['legal.title', 'legal.terms', 'legal.privacy']) expect(cat[k], `${lang} ${k}`).toBeTruthy()
    }
  })
})
