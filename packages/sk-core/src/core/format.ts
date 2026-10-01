// All numbers render in en-US. The design doc writes Turkish formats (1.875 / 0,21); the UI never does.

export const KEY_PER_KEYS = 100_000_000
const MINUS = '−'

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function fmtUsd(n: number): string {
  const s = usd.format(Math.abs(n))
  return n < 0 ? MINUS + s : s
}

export function fmtSignedUsd(n: number): string {
  const s = usd.format(Math.abs(n))
  if (n > 0) return '+' + s
  if (n < 0) return MINUS + s
  return s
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
