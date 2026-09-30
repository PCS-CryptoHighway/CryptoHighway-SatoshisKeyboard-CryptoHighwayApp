// The three machine checks a Turkish line passes before it counts as approved (the same
// measurement the Server TR audit ran on the info sheets: numbers, structure, negation).
// Pure functions: scripts/tr-onay.ts runs them on candidates, tests run them on the catalog.

export type Verdict = { ok: true } | { ok: false; reason: string }

const PLACEHOLDER = /\{\{\s*([^}\s]+)\s*\}\}/g

// Numbers as digit runs, separators dropped (TR 1.000 / 0,25 reads the same as EN 1,000 / 0.25).
export function numbers(s: string): string[] {
  return [...s.replace(PLACEHOLDER, '').matchAll(/\d+(?:[.,]\d+)*/g)].map((m) => m[0].replace(/[.,]/g, '')).sort()
}

export function placeholders(s: string): string[] {
  return [...s.matchAll(PLACEHOLDER)].map((m) => m[1]!).sort()
}

function sentences(s: string): number {
  return s.split(/[.!?]+(?:\s+|$)/u).filter((part) => part.trim() !== '').length
}

function endMark(s: string): string {
  return /[.!?:…]$/u.exec(s.trim())?.[0] ?? ''
}

// Letter role: a line that is all capitals in EN stays all capitals in TR (Turkish casing).
function allCaps(s: string, lang: 'en' | 'tr'): boolean {
  const letters = s.replace(PLACEHOLDER, '').replace(/[^\p{L}]/gu, '')
  return letters !== '' && letters === letters.toLocaleUpperCase(lang)
}

const EN_NEGATION = /\b(?:not|no|never|none|nothing|nobody|neither|nor|without|cannot)\b|n't\b/i
// Turkish negation: the words, and the negative verb suffixes (-maz, -mıyor, -madı, -mayan, -mamış, -madan, -sız).
const TR_NEGATION =
  /(?:^|[^\p{L}])(?:değil|yok|hiç|asla|hayır|olmadan)|\p{L}(?:m[ae]z|m[ıiuü]yor|m[ae]d[ıiuü]|m[ae]y[ae]n|m[ae]m[ıiuü]ş|m[ae]d[ae]n|s[ıiuü]z)/iu

export function negated(s: string, lang: 'en' | 'tr'): boolean {
  return (lang === 'en' ? EN_NEGATION : TR_NEGATION).test(s)
}

export function checkNumbers(en: string, tr: string): Verdict {
  const a = numbers(en).join(' ')
  const b = numbers(tr).join(' ')
  return a === b ? { ok: true } : { ok: false, reason: `numbers ${a || '-'} vs ${b || '-'}` }
}

export function checkStructure(en: string, tr: string): Verdict {
  if (placeholders(en).join() !== placeholders(tr).join()) return { ok: false, reason: 'placeholders differ' }
  if (sentences(en) !== sentences(tr)) return { ok: false, reason: `sentences ${sentences(en)} vs ${sentences(tr)}` }
  if (endMark(en) !== endMark(tr)) return { ok: false, reason: `end mark "${endMark(en)}" vs "${endMark(tr)}"` }
  if (allCaps(en, 'en') !== allCaps(tr, 'tr')) return { ok: false, reason: 'letter case role differs' }
  return { ok: true }
}

export function checkNegation(en: string, tr: string): Verdict {
  const a = negated(en, 'en')
  const b = negated(tr, 'tr')
  if (a === b) return { ok: true }
  return { ok: false, reason: a ? 'negation lost in TR' : 'negation added in TR' }
}

export function audit(en: string, tr: string): Verdict {
  for (const check of [checkNumbers, checkStructure, checkNegation]) {
    const v = check(en, tr)
    if (!v.ok) return v
  }
  return { ok: true }
}
