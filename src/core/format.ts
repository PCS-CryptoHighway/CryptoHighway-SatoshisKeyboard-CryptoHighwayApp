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
