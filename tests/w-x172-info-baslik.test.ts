// X172 · the info sheet's live section takes its own title (iOS SKBilgiDugmesi.canliBasligi · SKCanliBaslik), first user
// P08's NEW POSITION box: «IF YOU OPEN NOW» (iOS SKP08Sunum.simdiAcarsan, Onay 213).
//   I1 iOS (git show, SK_IOS_DIR / SK_IOS_X172_REF, default origin/sk): the word is the iOS EN + TR byte; iOS gives the
//      title only to the box, only while it has rows (`canliBasligi: bilgiCanli.isEmpty ? nil : SKP08Sunum.simdiAcarsan`);
//      the sheet's default stays «LIVE VALUES» (`sk.bilgi.canli`); the button's hint carries the title (P08 d1 Z2).
//   I2 the web rule: openLiveTitle EN + TR; no rows -> no title.
//   I3 the sheet: with a title the live section says it; without, «Live values» (every other Info caller unchanged).
//   I4 the store: a title without live values is dropped; close clears it.
//   I5 P08 drawn: the box's i carries the title only with live rows; the position head's i carries none.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Dialog } from 'radix-ui'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import type { Round } from '../src/api/train'
import { InfoSheetBody } from '../src/components/info/InfoSheetHost'
import { useInfoSheet } from '../src/components/info/infoStore'
import { infoEntry } from '../src/content/info'
import { LiquidationView } from '../src/screens/train/patterns/Liquidation'
import { appWords, openLiveTitle, openWait, readPreview, readVisible, secondLayerOpen, setupOf, type OpenPreview } from '../src/screens/train/patterns/liquidation/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const REF = process.env.SK_IOS_X172_REF ?? 'origin/sk'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`iOS ${REF}:${path} cannot be read (${IOS}) - the pin cannot be measured`)
  }
}
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
afterAll(() => setLang('en'))

const PARTS = git('CryptoHighway/SK/Train/SKP08Parcalari.swift')
const FIX = JSON.parse(git('tools/numbers/sk_p08_pozisyon_fikstur.json')) as { gorunur: Record<string, unknown>; onizleme: Record<string, unknown> }
const P08 = JSON.parse(readFileSync(join(SERVER, 'src/content/sk/train/dersler/p08.json'), 'utf8')) as { sabitler: Record<string, { deger: unknown }> }
const k = setupOf(Object.fromEntries(Object.entries(P08.sabitler).map(([key, v]) => [key, { value: v.deger }])))!
const open = (key: string) => readPreview(FIX.onizleme[key]) as OpenPreview

describe(`I1 iOS (${REF})`, () => {
  for (const l of ['en', 'tr'] as const) {
    it(`I1 ${l}: sk.train.p08.simdiAcarsan = web train p08.simdiAcarsan`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      const ios = /^"sk\.train\.p08\.simdiAcarsan" = "((?:[^"\\]|\\.)*)";/m.exec(strings)?.[1]
      expect(ios).toBeTruthy()
      expect((JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>)['p08.simdiAcarsan']).toBe(ios)
    })
  }
  it('I1 iOS gives the title to the box only, only with rows; the default and the hint', () => {
    expect(PARTS.match(/canliBasligi: /g)?.length).toBe(1)
    expect(PARTS).toContain('canliBasligi: bilgiCanli.isEmpty ? nil : SKP08Sunum.simdiAcarsan)')
    expect(PARTS).toContain('SKBilgiDugmesi(kimlik: SKP08Sunum.bilgiKimligi, canli: bilgiCanli)')
    const sheet = git('CryptoHighway/SK/Bilgi/SKBilgiSayfasi.swift')
    expect(sheet).toContain('bolumBasligi(canliBasligi?.ingilizce ?? "LIVE VALUES", canliBasligi?.anahtar ?? "sk.bilgi.canli")')
    const button = git('CryptoHighway/SK/Bilgi/SKBilgiDugmesi.swift')
    expect(button).toMatch(/accessibilityHint\(\[SKBilgiKatalog\.sayfa\(kimlik\)\?\.baslik, canliBasligi\.map/)
  })
})

describe('I2 the web rule', () => {
  it('rows -> EN «IF YOU OPEN NOW» / TR «ŞİMDİ AÇARSAN»; no rows -> no title', () => {
    const rows = secondLayerOpen(open('acilis'), k, appWords('en'))
    expect(rows.length).toBeGreaterThan(0)
    expect(openLiveTitle(rows, appWords('en'))).toBe('IF YOU OPEN NOW')
    expect(openLiveTitle(rows, appWords('tr'))).toBe('ŞİMDİ AÇARSAN')
    expect(openLiveTitle(secondLayerOpen(open('acilisOff'), k, appWords('en')), appWords('en'))).toBeUndefined()
  })
})

describe('I3 the sheet', () => {
  const sheet = (liveTitle?: string | null) => {
    setLang('en')
    return renderToStaticMarkup(createElement(Dialog.Root, { open: true }, createElement(InfoSheetBody, { id: 'train.ders.p08', entry: infoEntry('train.ders.p08'), values: [['LIQ', '$1.00']], liveTitle, onDone: () => {} })))
  }
  it('with a title the live section says it; without (every other caller) «Live values»', () => {
    expect(sheet('IF YOU OPEN NOW')).toContain('>IF YOU OPEN NOW<')
    expect(sheet('IF YOU OPEN NOW')).not.toContain('>Live values<')
    expect(sheet()).toContain('>Live values<')
    expect(sheet(null)).toContain('>Live values<')
  })
  it('the host reads the title from the store and hands it to the body (the sheet the app mounts)', () => {
    const host = read('src/components/info/InfoSheetHost.tsx').replace(/\/\/[^\n]*/g, '')
    expect(host).toContain('const liveTitle = useInfoSheet((s) => s.liveTitle)')
    expect(host).toMatch(/<InfoSheetBody id=\{openId\} entry=\{entry\} values=\{values\} liveTitle=\{liveTitle\} onDone=\{close\} \/>/)
  })
})

describe('I4 the store', () => {
  it('a title rides with live values only; close clears it', () => {
    const s = useInfoSheet.getState()
    s.open('train.ders.p08', () => [['A', 'B']], 'IF YOU OPEN NOW')
    expect(useInfoSheet.getState().liveTitle).toBe('IF YOU OPEN NOW')
    s.open('train.ders.p08', undefined, 'IF YOU OPEN NOW')
    expect(useInfoSheet.getState().liveTitle).toBeNull()
    s.open('train.ders.p08', () => [['A', 'B']])
    expect(useInfoSheet.getState().liveTitle).toBeNull()
    s.open('train.ders.p08', () => [['A', 'B']], 'X')
    s.close()
    expect(useInfoSheet.getState().liveTitle).toBeNull()
  })
})

describe('I5 P08 drawn', () => {
  const noop = () => {}
  const row = { draft: null, note: null, previewLine: null, onDrag: noop, onRelease: noop, onClose: noop }
  const html = (preview: OpenPreview | null, l: 'en' | 'tr', position = false) => {
    setLang(l)
    const g = position ? readVisible(FIX.gorunur.canli) : null
    return renderToStaticMarkup(
      createElement(LiquidationView, { k, round: position ? ({ id: 'r1' } as Round) : null, g, campaignOpen: true, box: { side: 'long', lev: 25, margin: 100, preview, wait: openWait(preview, false), previewFailure: null, onSide: noop, onMargin: noop, onLev: noop, onOpen: noop }, row, busy: false, failure: null, reason: null, readFailed: false, nowMs: 1_762_070_000_000 }),
    )
  }
  it('the box i carries the title with live rows (EN + TR), none without; the position head none', () => {
    expect(html(open('acilis'), 'en')).toMatch(/aria-description="IF YOU OPEN NOW" data-info-id="train\.ders\.p08"/)
    expect(html(open('acilis'), 'tr')).toMatch(/aria-description="ŞİMDİ AÇARSAN" data-info-id="train\.ders\.p08"/)
    expect(html(open('acilisOff'), 'en')).not.toContain('aria-description=')
    expect(html(null, 'en', true)).not.toContain('aria-description=')
  })
})
