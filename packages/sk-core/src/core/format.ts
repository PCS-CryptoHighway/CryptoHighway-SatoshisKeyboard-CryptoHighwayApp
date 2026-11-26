// Every number a player reads is written in the app's language (KARAR 52 a, i · KARAR 62 · K6-TR-BICIM-MIMARI-NOTU §2.3):
// EN 1,234.5 · TR 1.234,5; the language is REQUIRED (no default — a default left TR sentences in en-US). The rules and
// the shared vectors are the Server's (`sk-cekirdek/sayi.rules.ts`, tests/icerik/sayi-vektorleri.json v2, mirrored in
// tests/fixtures byte for byte). ASCII "-" everywhere (KARAR 52 d; U+2212 is gone).

export const KEY_PER_KEYS = 100_000_000

// ── virtual $ (KARAR 52, SANAL-DOLAR-ISTEMCI-KURALI.md) ─────────────────────────────────────────────────────────
// One formatter, the language REQUIRED (the app's selected language, not the device region; no default). `$` first,
// no space; ASCII "-" (never U+2212); always two decimals; -0 → $0.00; not finite → "—". The same Intl the server
// measured its shared vectors with (Server tests/icerik/sanal-dolar-vektorleri.json): en $10,000.00 · tr $10.000,00.
// Market prices, gold, KEYS and amounts are not virtual $ (KARAR 52 (i), a later slice).
export type MoneyLang = 'en' | 'tr'
const MONEY_LOCALE: Record<MoneyLang, string> = { en: 'en-US', tr: 'tr-TR' }
const usdFull: Record<MoneyLang, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  tr: new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
}
const NOT_A_NUMBER = '—'
// Rounded to the cent first so a sub-cent negative is $0.00, never -$0.00. Half a cent rounds away from zero on both
// sides (-0.5 P1X → -$0.01), as iOS `SKSanalDolar.mutlakSent` (.toNearestOrAwayFromZero) and the Server's Intl do.
const toCents = (usd: number) => {
  const c = (Math.sign(usd) * Math.round(Math.abs(usd) * 100)) / 100
  return c === 0 ? 0 : c
}

// metin: "$1,234.56" · "-$0.75" · "$0.00".
export function fmtUsd(usd: number, lang: MoneyLang): string {
  if (!Number.isFinite(usd)) return NOT_A_NUMBER
  return usdFull[lang].format(toCents(usd))
}

// isaretli: "+$0.75" · "-$0.75" · "+$0.00" (the plus also at zero).
export function fmtSignedUsd(usd: number, lang: MoneyLang): string {
  if (!Number.isFinite(usd)) return NOT_A_NUMBER
  const c = toCents(usd)
  return c < 0 ? usdFull[lang].format(c) : `+${usdFull[lang].format(c)}`
}

// pnl (issue 506 · iOS `SKSanalDolar.pnl` · Server `pnlSanalDolarMetni`): the PnL surfaces' amount — isaretli, except an
// amount that rounds to zero cents (0, ±0.4 P1X) has no sign: "+$0.75" · "-$0.75" · "$0.00". `fmtSignedUsd` keeps the
// rule file's "+" at zero for the signed amounts that are not a PnL (the Transparency ledger's flows).
export function fmtPnlUsd(usd: number, lang: MoneyLang): string {
  if (!Number.isFinite(usd)) return NOT_A_NUMBER
  return toCents(usd) === 0 ? usdFull[lang].format(0) : fmtSignedUsd(usd, lang)
}

// kisa: under $1,000 first floored to whole dollars (toward -∞), no decimals ($999 · -$0.75 → -$1 · -$999.49 → -$1K);
// above, one decimal floored toward -∞, ".0" dropped; a negative that reaches 1000.0 moves up a step (-$999,950 →
// -$1M, never clipped to 999.9). en K M B T joined · tr "B Mn Mr Tn" after a no-break space.
const usdShort: Record<MoneyLang, Record<0 | 1, Intl.NumberFormat>> = {
  en: { 0: shortFormat('en', 0), 1: shortFormat('en', 1) },
  tr: { 0: shortFormat('tr', 0), 1: shortFormat('tr', 1) },
}
function shortFormat(lang: MoneyLang, digits: 0 | 1): Intl.NumberFormat {
  return new Intl.NumberFormat(MONEY_LOCALE[lang], { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: digits, roundingMode: 'floor' } as Intl.NumberFormatOptions)
}
export function fmtUsdShort(usd: number, lang: MoneyLang): string {
  if (!Number.isFinite(usd)) return NOT_A_NUMBER
  const small = Math.abs(usd) < 1000
  let x = small ? Math.floor(usd) : usd
  if (x === 0) x = 0
  return usdShort[lang][small && Math.abs(x) < 1000 ? 0 : 1].format(x)
}

// ── numbers (Server sayi.rules.ts, byte-for-byte rules) ─────────────────────────────────────────────────────────────
const SEPARATORS: Record<MoneyLang, { group: string; decimal: string }> = { en: { group: ',', decimal: '.' }, tr: { group: '.', decimal: ',' } }
const group = (whole: string, sep: string) => whole.replace(/\B(?=(\d{3})+(?!\d))/g, sep)
export type Digits = { min?: number; max?: number }

// sayiMetni: rounded half away from zero on the exact binary value (toFixed); trailing zeros kept down to `min`;
// a value that rounds to zero carries no sign; `signed` adds "+" to a positive. Not finite → "—".
export function fmtNumber(n: number, lang: MoneyLang, digits: Digits = {}, signed = false): string {
  if (!Number.isFinite(n)) return NOT_A_NUMBER
  const min = digits.min ?? 0
  const max = Math.max(digits.max ?? Math.max(min, 2), min)
  const [whole, rawFrac = ''] = Math.abs(n).toFixed(max).split('.') as [string, string?]
  let frac = rawFrac
  while (frac.length > min && frac.endsWith('0')) frac = frac.slice(0, -1)
  const zero = /^0*$/.test(whole + frac)
  const sign = zero ? '' : n < 0 ? '-' : signed ? '+' : ''
  const { group: g, decimal } = SEPARATORS[lang]
  return sign + group(whole, g) + (frac ? decimal + frac : '')
}

export function fmtNum(n: number, lang: MoneyLang, digits = 2): string {
  return fmtNumber(n, lang, { min: digits, max: digits })
}

export function fmtInt(n: number, lang: MoneyLang): string {
  return fmtNumber(n, lang, { min: 0, max: 0 })
}

// yuzdeMetni (input in percent units: 9.38 = 9.38%), signed: EN +9.38% · -1.20% · TR +%9,38 · -%1,20 (CLDR tr: % first).
export function fmtPct(n: number, lang: MoneyLang, digits = 2): string {
  if (!Number.isFinite(n)) return NOT_A_NUMBER
  const body = fmtNumber(Math.abs(n), lang, { min: digits, max: digits })
  const sign = !/[1-9]/.test(body) ? '' : n < 0 ? '-' : '+'
  return lang === 'tr' ? `${sign}%${body}` : `${sign}${body}%`
}

// An unsigned percent (a share, a chance, a rate — not a change; input in percent units: 45 = 45%): EN 45% · 12.5% ·
// TR %45 · %12,5 (CLDR tr: % first, as in fmtPct). Digits as fmtNumber (default: whole percent). Not finite → "—".
export function fmtPercent(n: number, lang: MoneyLang, digits: Digits = { min: 0, max: 0 }): string {
  if (!Number.isFinite(n)) return NOT_A_NUMBER
  const text = fmtNumber(n, lang, digits)
  if (lang !== 'tr') return `${text}%`
  return text.startsWith('-') ? `-%${text.slice(1)}` : `%${text}`
}

// fiyatBasamagi: ≥ 1 → 2 · ≥ 0.01 → 5 · below 8. KARAR 154 (a): the 1–1000 band went 3 → 2 digits
// (`$80.770` read like a thousands group; SOL's tick is 0.01).
export function priceDigits(price: number): number {
  const p = Math.abs(price)
  if (p >= 1000) return 2
  if (p >= 1) return 2
  if (p >= 0.01) return 5
  return 8
}

// fiyatSayisi: the market price's number, no "$" (the sentence puts its own): EN 81,108.11 · TR 81.108,11.
export function fmtPrice(price: number, lang: MoneyLang): string {
  return fmtNum(price, lang, priceDigits(price))
}

// eksenSayisi: a chart axis label — digits fixed per chart (the caller passes priceDigits(last close)), no "$" (K6-a).
export function fmtAxis(n: number, lang: MoneyLang, digits: number): string {
  return fmtNumber(n, lang, { min: digits, max: digits })
}
// The chart's price formatter: one function per chart, so every label on one axis has the same digits (K6-b).
export function axisPriceFormatter(digits: number, lang: MoneyLang): (price: number) => string {
  return (price) => fmtAxis(price, lang, digits)
}

// kaldiracMetni (KARAR 62 a, b): number + small ASCII "x", after it, no space: EN 1.0x · 250x · TR 1,0x · 250x.
export function fmtLeverageText(x: number, lang: MoneyLang, digits = 1): string {
  if (!Number.isFinite(x)) return NOT_A_NUMBER
  return fmtNumber(x, lang, { min: digits, max: digits }) + 'x'
}

// carpanMetni (KARAR 62 c): any other multiplier, 0–2 digits, trailing zeros dropped: EN 1.47x · 3x · TR 1,47x · 3x.
export function fmtMultiplier(x: number, lang: MoneyLang, digits: Digits = { min: 0, max: 2 }): string {
  if (!Number.isFinite(x)) return NOT_A_NUMBER
  return fmtNumber(x, lang, digits) + 'x'
}

// sayiDizesiMetni: a decimal STRING ("84409.83", a coin amount) in the language's separators without going through a
// float (digits and value kept byte for byte). Not a decimal string → returned as it is.
export function fmtDecimalString(text: string, lang: MoneyLang): string {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text.trim())
  if (!m) return text
  const [, minus, whole, frac] = m as unknown as [string, string, string, string | undefined]
  const zero = /^0*$/.test(whole + (frac ?? ''))
  const { group: g, decimal } = SEPARATORS[lang]
  return (minus && !zero ? '-' : '') + group(whole.replace(/^0+(?=\d)/, ''), g) + (frac ? decimal + frac : '')
}

// KEYS (KARAR 52 i · SANAL-DOLAR-ISTEMCI-KURALI.md "KEYS sabit hane"): four fixed decimals everywhere, no digits
// argument — iOS `SKKeysBicim` and Server `keysMetni` write the same. iOS's rounding: integer key units to 0.0001 KEYS
// (1e4 units), half away from zero, no float; a negative that rounds to zero carries no sign. EN 0.6720 · TR 0,6720.
const KEYS_DIGITS = 4
const KEYS_SCALE = 10 ** KEYS_DIGITS // 0.0001 KEYS steps in one KEYS
const KEYS_STEP = KEY_PER_KEYS / KEYS_SCALE // key units in one 0.0001 KEYS step
export function fmtKeysNumber(key: number, lang: MoneyLang): string {
  if (!Number.isFinite(key)) return NOT_A_NUMBER
  const m = Math.abs(Math.round(key))
  const tenThousandths = Math.floor((m + KEYS_STEP / 2) / KEYS_STEP)
  const whole = Math.floor(tenThousandths / KEYS_SCALE)
  const frac = String(tenThousandths % KEYS_SCALE).padStart(KEYS_DIGITS, '0')
  const sign = key < 0 && tenThousandths !== 0 ? '-' : ''
  const { group: g, decimal } = SEPARATORS[lang]
  return sign + group(String(whole), g) + decimal + frac
}
export function fmtKeys(key: number, lang: MoneyLang): string {
  return Number.isFinite(key) ? `${fmtKeysNumber(key, lang)} KEYS` : NOT_A_NUMBER
}

export function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

// Amounts such as gold and H2O: no trailing zeros, up to maxDigits decimals.
export function fmtAmount(n: number, lang: MoneyLang, maxDigits = 2): string {
  return fmtNumber(n, lang, { min: 0, max: maxDigits })
}

// Durations such as a cutoff countdown: h:mm:ss, or m:ss under an hour.
export function fmtDuration(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mmss = `${m.toString().padStart(h > 0 ? 2 : 1, '0')}:${s.toString().padStart(2, '0')}`
  return h > 0 ? `${h}:${mmss}` : mmss
}

// English only (builders that never meet a Turkish screen; screens use src/i18n/days.ts fmtDaysT).
export function fmtDays(n: number): string {
  return `${fmtInt(n, 'en')} ${n === 1 ? 'day' : 'days'}`
}

// Large amounts such as market caps and token counts: EN 950 · 12.3K · 4.56M · 1.2B; TR the same steps in the TR short
// units of the virtual $ short form (KARAR 52: B · Mn · Mr after a no-break space) and TR separators: 12,3 B · 4,56 Mn.
const COMPACT: Record<MoneyLang, [string, string, string]> = { en: ['K', 'M', 'B'], tr: ['\u00a0B', '\u00a0Mn', '\u00a0Mr'] }
export function fmtCompact(n: number, lang: MoneyLang): string {
  if (!Number.isFinite(n)) return NOT_A_NUMBER
  const a = Math.abs(n)
  const [k, m, b] = COMPACT[lang]
  const [div, suffix] = a >= 1e9 ? [1e9, b] : a >= 1e6 ? [1e6, m] : a >= 1e3 ? [1e3, k] : [1, '']
  const v = a / div
  const body = fmtNumber(v, lang, { min: 0, max: div === 1 ? 0 : v >= 100 ? 0 : v >= 10 ? 1 : 2 })
  return (n < 0 && /[1-9]/.test(body) ? '-' : '') + body + suffix
}

// kisaAdet (KARAR 52 f+i · KARAR 158 a; pilot `CK.kisaAdet(n, {dM: 2, alt: |n| ≥ 100 ? 0 : 2})` = iOS `SKSayi.kisaAdet`, X224
// d2cb76cb): a count without "$" — the thousand step with 1 digit, the million / billion / trillion steps with 2 (EN K M B T
// joined · TR " B Mn Mr Tn" after a no-break space), 100–999 no digits, under 100 two digits; floored
// toward zero (a count is never rounded up). A PAIR takes the step and digits of its larger number (KARAR 154 b precedent),
// so the two numbers of one role never differ in look (X196): 25.61 / 19.07 · 412 / 99 · 51.2K / 48.0K.
const COUNT_STEPS: Record<MoneyLang, ReadonlyArray<readonly [number, string]>> = {
  en: [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']],
  tr: [[1e12, '\u00a0Tn'], [1e9, '\u00a0Mr'], [1e6, '\u00a0Mn'], [1e3, '\u00a0B']],
}
type CountLook = { div: number; suffix: string; digits: number }
const countLook = (a: number, lang: MoneyLang): CountLook => {
  for (const [div, suffix] of COUNT_STEPS[lang]) if (a >= div) return { div, suffix, digits: div === 1e3 ? 1 : 2 }
  return { div: 1, suffix: '', digits: a >= 100 ? 0 : 2 }
}
const countIn = (n: number, k: CountLook, lang: MoneyLang): string => {
  if (!Number.isFinite(n)) return NOT_A_NUMBER
  const p = 10 ** k.digits
  const v = Math.floor((Math.abs(n) / k.div) * p + 1e-9) / p
  const body = fmtNumber(v, lang, { min: k.digits, max: k.digits })
  return (n < 0 && /[1-9]/.test(body) ? '-' : '') + body + k.suffix
}
export function fmtCount(n: number, lang: MoneyLang): string {
  return Number.isFinite(n) ? countIn(n, countLook(Math.abs(n), lang), lang) : NOT_A_NUMBER
}
export function fmtCountPair(a: number, b: number, lang: MoneyLang): string {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return `${NOT_A_NUMBER} / ${NOT_A_NUMBER}`
  const k = countLook(Math.max(Math.abs(a), Math.abs(b)), lang)
  return `${countIn(a, k, lang)} / ${countIn(b, k, lang)}`
}

// How long ago: 42s, 7m, 3h 05m.
export function fmtAgo(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m`
  return `${Math.floor(m / 60)}h ${(m % 60).toString().padStart(2, '0')}m`
}

// Places: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st.
export function fmtOrdinal(n: number): string {
  const mod100 = n % 100
  const suffix = mod100 >= 11 && mod100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'
  return `${fmtInt(n, 'en')}${suffix}`
}

// ── Typed numbers (W-K6, K6-TR-BICIM-MIMARI-NOTU §4.1) ─────────────────────────────────────────────────────────────────
// What a player types into an amount or price field, in either language: both separators are read, never thrown away
// (a field that dropped the comma turned TR "2,99" into 299 — a hundredfold margin). One parser for every field.
//   · both "." and "," present: the LAST one is the decimal mark, the other groups thousands ("1.234,5" · "1,234.5")
//   · one mark, more than once: grouping only ("1.234.567"), every group after the first exactly 3 digits, else null
//   · one mark, once: the language's own decimal mark is decimal ("2,99" TR · "2.99" EN). The other language's mark is
//     decimal too ("2.99" TR · "2,99" EN — a player mixes keyboards), EXCEPT before exactly three digits with a non-zero
//     lead: then it groups thousands as that language writes them ("1.234" TR = 1234 · "1,234" EN = 1234)
//   · spaces (and the no-break spaces the formatters write) are ignored; a lone trailing mark is a number being typed
//     ("2," = 2); anything else (letters, signs, two marks in a row) → null. Empty → null.
export function parseDecimalInput(text: string, lang: MoneyLang): number | null {
  const t = text.replace(/[\s\u00a0\u202f]/g, '')
  if (t === '' || !/^[0-9.,]+$/.test(t) || !/[0-9]/.test(t) || /[.,]{2}/.test(t)) return null
  const dec = lang === 'tr' ? ',' : '.'
  const other = dec === ',' ? '.' : ','
  const dots = t.split('.').length - 1
  const commas = t.split(',').length - 1
  let normal: string
  if (dots > 0 && commas > 0) {
    const mark = t.lastIndexOf('.') > t.lastIndexOf(',') ? '.' : ','
    const group = mark === '.' ? ',' : '.'
    if (t.split(mark).length - 1 > 1) return null
    const [whole, frac] = t.split(mark) as [string, string]
    if (!groupsOk(whole.split(group))) return null
    normal = `${whole.split(group).join('')}.${frac}`
  } else if (dots + commas > 1) {
    const mark = dots > 0 ? '.' : ','
    const parts = t.split(mark)
    if (!groupsOk(parts)) return null
    normal = parts.join('')
  } else if (dots + commas === 1) {
    const mark = dots === 1 ? '.' : ','
    const [whole, frac] = t.split(mark) as [string, string]
    const groups = mark === other && frac.length === 3 && /^[1-9]/.test(whole) && whole.length <= 3
    normal = groups ? `${whole}${frac}` : `${whole}.${frac}`
  } else normal = t
  const n = Number(normal.endsWith('.') ? normal.slice(0, -1) : normal.startsWith('.') ? `0${normal}` : normal)
  return Number.isFinite(n) ? n : null
}
const groupsOk = (parts: string[]) => parts[0]!.length >= 1 && parts[0]!.length <= 3 && parts.slice(1).every((p) => /^[0-9]{3}$/.test(p))

// A number put INTO an editable field (a preset key, a field filled from the position): the language's decimal mark, no
// grouping, so it reads like the player's own typing and parses back to the same value (TR 83747,7 · EN 83747.7).
export function toInputText(n: number, lang: MoneyLang): string {
  if (!Number.isFinite(n)) return ''
  const s = String(n)
  return lang === 'tr' ? s.replace('.', ',') : s
}

// Keeps only what a typed number can hold: digits and both marks (the parser above reads them).
export const decimalInputChars = (text: string) => text.replace(/[^0-9.,]/g, '')
