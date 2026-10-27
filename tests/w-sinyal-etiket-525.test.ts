// Web Blok 525 · P02 signal card row labels share one form: capitals (KARAR-NOTU-525, Y-154-1).
//   E1 both size rows of the signal card draw `upper(t('trainScreen:size'))` — the shared `Row` stays untouched
//   E2 the label reads EN «SIZE» · TR «BÜYÜKLÜK» (Turkish dotted/dotless I by the text's own language)
//   E3 the catalog bytes do not change: no new key, the sentence-case entry stays for the Terminal cost list
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang, t } from '../src/i18n'
import { upper } from '../src/i18n/caps'

const ROOT = join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const CARD = 'src/screens/train/patterns/SignalCampaign.tsx'

describe('w-sinyal-etiket-525 · signal card size label in capitals', () => {
  afterAll(() => setLang('en'))

  it('E1 both size rows go through upper(); no bare size label is left on the card', () => {
    const src = read(CARD)
    expect(src.match(/label=\{upper\(t\('trainScreen:size'\)\)\}/g)?.length).toBe(2)
    expect(src).not.toMatch(/label=\{t\('trainScreen:size'\)\}/)
    expect(read('src/screens/train/parts.tsx')).not.toMatch(/toLocaleUpperCase|uppercase/)
  })

  it('E2 EN SIZE · TR BÜYÜKLÜK', () => {
    setLang('en')
    expect(upper(t('trainScreen:size'))).toBe('SIZE')
    setLang('tr')
    expect(upper(t('trainScreen:size'))).toBe('BÜYÜKLÜK')
  })

  it('E3 catalog entries unchanged (sentence case kept for other screens)', () => {
    expect(JSON.parse(read('src/i18n/en/trainScreen.json')).size).toBe('Size')
    expect(JSON.parse(read('src/i18n/tr/trainScreen.json')).size).toBe('Büyüklük')
  })
})
