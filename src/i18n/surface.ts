// Product-surface wording (KARAR 22 brand names, KARAR 24 "prototype"): one table,
// `surface-map.json`, applied to every catalog once, before i18next starts. Role names come
// from the `brands` namespace in the same language, so a role reads the same on every screen
// and changes in one place. Source catalogs stay as written (info.json mirrors the Server).
// The guard is tests/urun-yuzeyi.test.ts.

import map from './surface-map.json'

type Lang = 'en' | 'tr'
type Catalog = Record<string, string>
export type Keep = { why: 'dataSource' | 'sourceTrail' | 'legal'; allow: string[] }

type Rule = { re: RegExp; to: string }

export const BRAND_PATTERN = new RegExp(map.brandPattern)
export const PROTOTYPE_PATTERN = new RegExp(map.prototypePattern, 'i')
export const KEEP = map.keep as Record<Lang, Record<string, Keep>>

const RULES: Record<Lang, Rule[]> = {
  en: map.rules.en.map(([p, to]) => ({ re: new RegExp(p!, 'giu'), to: to! })),
  tr: map.rules.tr.map(([p, to]) => ({ re: new RegExp(p!, 'giu'), to: to! })),
}

// Cheap first look: a string with none of these words cannot match any rule.
const PREFILTER = new RegExp(`${map.brandPattern}|${map.prototypePattern}|mcp\\.jup`, 'i')

const SENTENCE_END = /[.!?]["”’)]?\s+$/u

function expand(template: string, roles: Catalog, lang: Lang): string {
  return template.replace(/\{([\w.]+)\}/g, (_, role: string) => {
    const word = roles[role]
    if (word == null) throw new Error(`surface-map: brands:${role} is missing in ${lang}`)
    return word
  })
}

function shaped(match: string, before: string, text: string, lang: Lang): string {
  if (text === '') return text
  if (/\p{L}{2}/u.test(match) && match === match.toLocaleUpperCase(lang)) return text.toLocaleUpperCase(lang)
  if (before === '' || SENTENCE_END.test(before)) return text.charAt(0).toLocaleUpperCase(lang) + text.slice(1)
  return text
}

// One string through the table. Kept phrases are masked first, so no rule can touch them.
export function surfaceText(value: string, lang: Lang, roles: Catalog, keep: string[] = []): string {
  if (!PREFILTER.test(value)) return value
  let text = value
  keep.forEach((phrase, i) => {
    text = text.split(phrase).join(`\u0000${i}\u0000`)
  })
  for (const { re, to } of RULES[lang]) {
    re.lastIndex = 0
    if (!re.test(text)) continue
    re.lastIndex = 0
    text = text.replace(re, (m: string, ...rest: unknown[]) => {
      const offset = rest[rest.length - 2] as number
      const whole = rest[rest.length - 1] as string
      return shaped(m, whole.slice(0, offset), expand(to, roles, lang), lang)
    })
  }
  return text.replace(/\u0000(\d+)\u0000/g, (_, i: string) => keep[Number(i)]!)
}

// Every catalog of every language, in place. Returns how many strings changed, per language.
export function applySurface(resources: Record<Lang, Record<string, Catalog>>): Record<Lang, number> {
  const changed: Record<Lang, number> = { en: 0, tr: 0 }
  for (const lang of ['en', 'tr'] as const) {
    const roles = resources[lang].brands ?? {}
    for (const [ns, catalog] of Object.entries(resources[lang])) {
      if (ns === 'brands') continue
      for (const [key, value] of Object.entries(catalog)) {
        const next = surfaceText(value, lang, roles, KEEP[lang][`${ns}:${key}`]?.allow)
        if (next !== value) {
          catalog[key] = next
          changed[lang]++
        }
      }
    }
  }
  return changed
}
