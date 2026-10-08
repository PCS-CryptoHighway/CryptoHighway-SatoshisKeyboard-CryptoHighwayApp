// Capitals follow the language a text is written in, not the page language (the Turkish dotted capital I, U+0130).
// `html lang=tr` makes CSS `uppercase` and `toLocaleUpperCase('tr')` turn every i into a dotted capital, so an English
// text on a Turkish page ("Press any key to wake it", a key legend "shift") would read WAKE IT and SHIFT with dotted
// capitals; and a Turkish text put through the language-free `toUpperCase()` loses its dotted capitals.
// A catalog text is English on a Turkish page when its Turkish entry is the English one: a pending key that falls
// back, or a line kept in English on purpose (KARAR 23 b). Any other text on a Turkish page is Turkish; game data that
// is English by nature (key legends, market and item names) marks itself with `lang="en"` where it is drawn.

import { resources } from './index'
import { currentLang, type Lang } from './lang'

let kept: Set<string> | null = null
let english: Set<string> | null = null
let turkish: Set<string> | null = null

function sets(): [Set<string>, Set<string>, Set<string>] {
  if (!kept || !english || !turkish) {
    kept = new Set()
    english = new Set()
    turkish = new Set()
    for (const [ns, catalog] of Object.entries(resources.en)) {
      const tr = resources.tr[ns] ?? {}
      for (const [key, value] of Object.entries(catalog)) {
        english.add(value)
        const own = tr[key]
        if (own == null || own === value) kept.add(value)
        else turkish.add(own)
      }
    }
  }
  return [kept, english, turkish]
}

// The language `text` is written in, read on a page in `lang`. A text kept in English anywhere is English even when
// a Turkish line uses the same words ("trailing stop").
export function textLang(text: string, lang: Lang = currentLang()): Lang {
  if (lang === 'en') return 'en'
  const [same, en, tr] = sets()
  return same.has(text) || (en.has(text) && !tr.has(text)) ? 'en' : 'tr'
}

// `text` in capitals by its own language.
export function upper(text: string, lang: Lang = currentLang()): string {
  return text.toLocaleUpperCase(textLang(text, lang))
}

// For an element drawn in CSS `uppercase`: `lang="en"` when its text is English on a Turkish page, otherwise nothing
// (the element keeps the page language).
export function capsLang(text: string | null | undefined, lang: Lang = currentLang()): 'en' | undefined {
  return text && lang !== 'en' && textLang(text, lang) === 'en' ? 'en' : undefined
}
