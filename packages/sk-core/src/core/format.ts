// All numbers render in en-US. The design doc writes Turkish formats (1.875 / 0,21); the UI never does.

export const KEY_PER_KEYS = 100_000_000
const MINUS = '−'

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
// Rounded to the cent first so a sub-cent negative is $0.00, never -$0.00.
const toCents = (usd: number) => {
  const c = Math.round(usd * 100) / 100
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

export function fmtNum(n: number, digits = 2): string {
  const s = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return n < 0 ? MINUS + s : s
}

export function fmtInt(n: number): string {
  const s = Math.round(Math.abs(n)).toLocaleString('en-US')
  return n < 0 ? MINUS + s : s
}

export function fmtPct(n: number, digits = 2): string {
  const s = Math.abs(n).toFixed(digits) + '%'
  if (n > 0) return '+' + s
  if (n < 0) return MINUS + s
  return s
}

export function priceDigits(price: number): number {
  const p = Math.abs(price)
  if (p >= 1000) return 2
  if (p >= 1) return 3
  if (p >= 0.01) return 5
  return 8
}

export function fmtPrice(price: number): string {
  return fmtNum(price, priceDigits(price))
}

export function fmtKeys(key: number, digits = 2): string {
  return `${fmtNum(key / KEY_PER_KEYS, digits)} KEYS`
}

export function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

// Amounts such as gold and H2O: no trailing zeros, up to maxDigits decimals.
export function fmtAmount(n: number, maxDigits = 2): string {
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: maxDigits })
  return n < 0 ? MINUS + s : s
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

export function fmtDays(n: number): string {
  return `${fmtInt(n)} ${n === 1 ? 'day' : 'days'}`
}

// Large amounts such as market caps and token counts: 950, 12.3K, 4.56M, 1.2B.
export function fmtCompact(n: number): string {
  const a = Math.abs(n)
  const [div, suffix] = a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'K'] : [1, '']
  const v = a / div
  const s = v.toLocaleString('en-US', { maximumFractionDigits: div === 1 ? 0 : v >= 100 ? 0 : v >= 10 ? 1 : 2 })
  return (n < 0 ? MINUS : '') + s + suffix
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
  return `${fmtInt(n)}${suffix}`
}
