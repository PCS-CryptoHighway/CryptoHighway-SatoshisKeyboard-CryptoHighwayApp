// X175 · web Train: an answer the web does not know is an ANSWER, not a lost request.
//   Before: every 4xx whose code trainFailure did not name (an unknown 409 too) fell to 'offline' → the player read
//   «OFFLINE» while the server had answered, and the round's Idempotency-Key was kept as if the request was lost.
//   iOS SKTrainHatasi.sinifla (origin/sk 1731cd52): 429 → `.sinirli`, any other 4xx → `.istekReddi` (KARAR 97), only
//   no answer / 5xx / an unreadable answer → `.ulasilamadi`; the player keeps the key only on `.ulasilamadi`.
//   C1 the iOS lines at the ref (sha12 pin + the exact cases).
//   C2 iOS's own fixtures (P09 + P10 t9 `hata`): no answer of theirs reads as OFFLINE; `bilinmeyen409` → 'refused'.
//   C3 the status table (named codes keep their own failure; the rest of 4xx → 'refused'; 429 → 'limited').
//   C4 the drawn line EN + TR = the iOS catalog lines (trainScreen.requestRefused · rateLimited), never the OFFLINE line.
//   C5 the idempotency key: only 'offline' keeps it (the store rule), so a refused attempt starts with a new key.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Fragment, createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import i18n from 'i18next'
import { HATA_409, trainFailure, type TrainFailure } from '../src/api/train'
import type { ApiResult } from '../src/api/client'
import { FailureLine, useTrainWords } from '../src/screens/train/parts'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_X175_REF ?? 'origin/sk'
const show = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${IOS} ${REF}:${path} cannot be read - the pin cannot be measured`)
  }
}
const sha12 = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
type Fail = Extract<ApiResult<unknown>, { ok: false }>
const refused = (status: number, code?: string): Fail => ({ ok: false, reason: status === 401 ? 'signed-out' : status === 404 ? 'closed' : status >= 500 ? 'offline' : 'refused', status, ...(code ? { code } : {}) })

afterAll(() => setLang('en'))

describe('C1 the iOS rule at the ref (SKTrainServisi.sinifla · metinAnahtari · SKDersOynatici key)', () => {
  const SERVIS = show('CryptoHighway/SK/Train/SKTrainServisi.swift')
  const OYNATICI = show('CryptoHighway/SK/Train/SKDersOynatici.swift')
  const lines = SERVIS.split('\n').filter((l) => /case \((429|400\.\.\.499), _\)|case \.(sinirli|istekReddi|ulasilamadi): +return \("/.test(l))
  it('the lines are the ones at the ref', () => {
    expect(lines).toHaveLength(5)
    expect(sha12(lines.map((l) => `${l}\n`).join(''))).toBe('85fe8cc05bd2')
  })
  it('429 → sinirli, any other 4xx → istekReddi, the rest → ulasilamadi; the key stays only on ulasilamadi', () => {
    expect(SERVIS).toContain('case (429, _): return .sinirli\n        case (400...499, _): return .istekReddi\n        default: return .ulasilamadi')
    expect(SERVIS).toContain('case .istekReddi:    return ("errors.http.badRequest", "Invalid request")')
    expect(SERVIS).toContain('case .sinirli:       return ("errors.backend.rateLimited", "Too many attempts. Give it a minute and try again.")')
    expect(OYNATICI).toContain('if h != .ulasilamadi { bekleyenAnahtarlar[kapsam] = nil }')
  })
})

describe("C2 iOS's own answer fixtures: none reads as OFFLINE", () => {
  type Answer = { ad: string; status: number; govde: { code?: string }; beklenen: string }
  const all = ['tools/numbers/sk_p09_t9_fikstur.json', 'tools/numbers/sk_p10_t9_fikstur.json'].flatMap((p) => (JSON.parse(show(p)) as { hata: Answer[] }).hata)
  it('both fixtures read (18 answers)', () => expect(all).toHaveLength(18))
  for (const a of all) {
    it(`${a.ad} (${a.status} ${a.govde.code}) → ${a.beklenen}: not offline`, () => {
      const f = trainFailure(refused(a.status, a.govde.code))
      expect(f).not.toBe('offline')
      if (a.beklenen === 'istekReddi') expect(f).toBe('refused')
    })
  }
  it('the unknown 409 is in the fixture (bilinmeyen409)', () => expect(all.filter((a) => a.beklenen === 'istekReddi').map((a) => [a.ad, a.status])).toEqual([['bilinmeyen409', 409]]))
})

describe('C3 the status table = iOS sinifla', () => {
  const T: [Fail, TrainFailure][] = [
    [refused(409, 'SOMETHING_NEW'), 'refused'],
    [refused(409), 'refused'],
    [refused(409, 'PENCERE_KULLANILDI'), 'PENCERE_KULLANILDI'],
    [refused(409, 'KART_ACIK'), 'KART_ACIK'],
    [refused(400, 'KART_ACIK'), 'refused'],
    [refused(400, 'PENCERE_ESKI'), 'refused'],
    [refused(400, 'VALIDATION_ERROR'), 'refused'],
    [refused(403, 'FORBIDDEN'), 'refused'],
    [refused(404, 'SOMETHING_NEW'), 'refused'],
    [refused(405), 'refused'],
    [refused(418), 'refused'],
    [refused(422, 'X'), 'refused'],
    [refused(499), 'refused'],
    [refused(429), 'limited'],
    [refused(429, 'RATE_LIMITED_USER'), 'limited'],
    [refused(404, 'PREVIEW_NOT_FOUND'), 'notFound'],
    [refused(404, 'LESSON_NOT_FOUND'), 'notFound'],
    [refused(404), 'closed'],
    [refused(401), 'account'],
    [{ ok: false, reason: 'signed-out' }, 'account'],
    [refused(409, 'MARKET_OFFLINE'), 'MARKET_OFFLINE'],
    [refused(409, 'BOX_CHANGED'), 'BOX_CHANGED'],
    [refused(409, 'PENCERE_ESKI'), 'PENCERE_ESKI'],
    [refused(400, 'INVALID_DECISION'), 'INVALID_DECISION'],
    [refused(409, 'LESSON_NOT_READY'), 'notReady'],
    [refused(409, 'ACCOUNT_REQUIRED'), 'account'],
    [refused(500), 'offline'],
    [refused(503, 'MARKET_OFFLINE'), 'offline'],
    [{ ok: false, reason: 'offline' }, 'offline'],
    [{ ok: false, reason: 'malformed', status: 200 }, 'offline'],
  ]
  for (const [r, want] of T) it(`${r.status ?? '-'} ${r.code ?? r.reason} → ${want}`, () => expect(trainFailure(r)).toBe(want))
  it('the edges: 399 and 500 are not 4xx', () => {
    expect(trainFailure({ ok: false, reason: 'refused', status: 399 })).toBe('offline')
    expect(trainFailure({ ok: false, reason: 'offline', status: 500 })).toBe('offline')
    expect(trainFailure({ ok: false, reason: 'refused', status: 400 })).toBe('refused')
  })
})

describe('C4 the drawn line EN + TR = the iOS catalog lines', () => {
  const say = (f: TrainFailure) => {
    function L() {
      return createElement('span', null, useTrainWords().failure(f))
    }
    return renderToStaticMarkup(createElement(L)).replace(/^<span>|<\/span>$/g, '')
  }
  for (const lang of ['en', 'tr'] as const) {
    it(`${lang}: refused = requestRefused, limited = rateLimited, neither is the OFFLINE line`, () => {
      setLang(lang)
      const off = i18n.t('account:server.offline', { lng: lang })
      expect(say('refused')).toBe(i18n.t('trainScreen:requestRefused', { lng: lang }))
      expect(say('limited')).toBe(i18n.t('trainScreen:rateLimited', { lng: lang }).replace(/'/g, '&#x27;'))
      expect(say('offline')).toBe(off)
      expect([say('refused'), say('limited')]).not.toContain(off)
    })
  }
  it('the bytes = the iOS fallbacks (EN) and the catalog files', () => {
    const en = JSON.parse(read('src/i18n/en/trainScreen.json')) as Record<string, string>
    expect([en.requestRefused, en.rateLimited]).toEqual(['Invalid request', 'Too many attempts. Give it a minute and try again.'])
  })
})

describe('C5 the idempotency key: only a lost request keeps it', () => {
  it("the store releases the key on every failure but 'offline'", () => {
    expect(read('src/store/sunucu/train.ts')).toMatch(/const f = trainFailure\(r\)\n[^\n]*\n\s*if \(f !== 'offline'\) pendingKey\.current = null/)
  })
  it('an unknown 409 / 4xx / 429 is not offline → the key is released (iOS: only ulasilamadi keeps it)', () => {
    for (const r of [refused(409, 'SOMETHING_NEW'), refused(422), refused(429)]) expect(trainFailure(r)).not.toBe('offline')
    expect(trainFailure(refused(502))).toBe('offline')
  })
})

describe('C6 the line wraps (iOS SKYuzeyDurumu): a failure the player cannot read is not said', () => {
  it('Line carries no truncate; the 429 sentence is drawn whole', () => {
    expect(read('src/screens/train/parts.tsx')).toMatch(/export function Line\([^\n]*\n\s*return \(\n\s*<p role="status" className=\{`text-xs break-words /)
    function L() {
      return createElement(Fragment, null, createElement(FailureLine, { failure: 'limited', tone: 'dim', children: useTrainWords().failure('limited') }))
    }
    setLang('en')
    const h = renderToStaticMarkup(createElement(L))
    expect(h).not.toContain('truncate')
    expect(h).toContain('Give it a minute and try again.')
  })
})

describe('C7 the named 409s are one table (api/train.ts HATA_409): each its own catalogue line, an answer', () => {
  const NAMED = ['BOX_CHANGED', 'PENCERE_ESKI', 'KART_ACIK', 'PENCERE_KULLANILDI'] as const
  const SERVIS = show('CryptoHighway/SK/Train/SKTrainServisi.swift')
  const say = (f: TrainFailure) => {
    function L() {
      return createElement('span', null, useTrainWords().failure(f))
    }
    return renderToStaticMarkup(createElement(L)).replace(/^<span>|<\/span>$/g, '')
  }
  it('iOS names the four (sinifla) and retries none of them (yinelenir: ulasilamadi · istemde · sinirli · eszamanli)', () => {
    for (const [code, ios] of [['BOX_CHANGED', 'kutuDegisti'], ['PENCERE_ESKI', 'pencereEski'], ['KART_ACIK', 'kartAcik'], ['PENCERE_KULLANILDI', 'pencereKullanildi']]) {
      expect(SERVIS).toMatch(new RegExp(`case \\(409, "${code}"\\): return \\.${ios}`))
    }
    expect(SERVIS).toContain('var yinelenir: Bool { self == .ulasilamadi || self == .istemde || self == .sinirli || self == .eszamanli }')
  })
  it('the table holds the four, and every entry has its line in EN + TR', () => {
    for (const c of NAMED) expect(HATA_409).toContain(c)
    for (const lang of ['en', 'tr'] as const) {
      const cat = JSON.parse(read(`src/i18n/${lang}/train.json`)) as Record<string, unknown>
      const hata = (cat.hata ?? {}) as Record<string, unknown>
      for (const c of HATA_409) expect(typeof (hata[c] ?? cat[`hata.${c}`]), `${lang} hata.${c}`).toBe('string')
    }
  })
  for (const code of [...NAMED, 'SOMETHING_NEW']) {
    it(`409 ${code}: ${code === 'SOMETHING_NEW' ? 'refused' : 'its own failure'}, not OFFLINE, key released, its line EN + TR`, () => {
      const f = trainFailure(refused(409, code))
      expect(f).toBe(code === 'SOMETHING_NEW' ? 'refused' : code)
      expect(f).not.toBe('offline')
      for (const lang of ['en', 'tr'] as const) {
        setLang(lang)
        const want = code === 'SOMETHING_NEW' ? i18n.t('trainScreen:requestRefused', { lng: lang }) : i18n.t(`train:hata.${code}`, { lng: lang })
        expect(want).not.toMatch(/^(train:)?hata\./)
        expect(say(f)).toBe(want.replace(/'/g, '&#x27;').replace(/"/g, '&quot;'))
        expect(say(f)).not.toBe(i18n.t('account:server.offline', { lng: lang }))
      }
    })
  }
})
