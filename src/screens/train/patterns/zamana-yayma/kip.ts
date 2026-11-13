// P06 `zamana-yayma` — the kip and the setup, read from the lesson's constants only (no imports: parts.tsx's START gate
// reads it without the view). iOS SKP14Kip.p14Mu + SKYaymaKurulumu.
const text = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const int = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) ? v : null)

// ── kip (iOS SKP14Kip.p14Mu, KARAR 149: from the constants only, never the lesson id) ──────────────────────────────────────
const P14_KEYS = ['GOSTERGE_PENCERE', 'HIZ_EGRISI', 'ALIM_BOLGESI', 'YETIS_KAT', 'MIN_DOLUM', 'BASLANGICLAR', 'ADIMLAR']
const P06_SETUP_KEYS = ['PARCALAR', 'KUR_MUM_IV', 'KUR_MUM_N']
export const p14Kip = (keys: readonly string[]) => P14_KEYS.every((k) => keys.includes(k)) && P06_SETUP_KEYS.every((k) => !keys.includes(k))

// ── kare 2 · the setup (iOS SKYaymaKurulumu: the segments from the lesson's constants; one unreadable → null, nothing made up)
export type Setup = {
  symbols: string[]
  amounts: number[]
  slices: number[]
  intervals: string[]
  defaultSymbol: string
  defaultAmount: number
  defaultSlices: number
  defaultInterval: string
  setupInterval: string
  setupCandles: number
}
export type Constants = Readonly<Record<string, { value: number | string | boolean } | undefined>>
export function setupOf(c: Constants): Setup | null {
  const str = (k: string) => text(c[k]?.value)
  const list = (k: string) => {
    const s = str(k)
    if (s == null) return null
    const parts = s.split(',').map((x) => x.trim())
    return parts.length === 0 ? null : parts
  }
  const whole = (k: string) => int(c[k]?.value)
  const s = list('SEMBOLLER')
  const t = list('TUTARLAR')
  const p = list('PARCALAR')
  const a = list('ARALIKLAR')
  const vs = str('CFG_SYM')
  const vt = whole('CFG_AMOUNT')
  const vp = whole('CFG_N')
  const va = str('CFG_IV')
  const ki = str('KUR_MUM_IV')
  const kn = whole('KUR_MUM_N')
  if (!s || !t || !p || !a || vs == null || vt == null || vp == null || va == null || ki == null || kn == null) return null
  const ints = (xs: string[]) => xs.filter((x) => /^[+-]?\d+$/.test(x)).map(Number)
  const ti = ints(t)
  const pi = ints(p)
  if (ti.length !== t.length || pi.length !== p.length) return null
  return { symbols: s, amounts: ti, slices: pi, intervals: a, defaultSymbol: vs, defaultAmount: vt, defaultSlices: vp, defaultInterval: va, setupInterval: ki, setupCandles: kn }
}

// The START gate (parts.tsx playableLesson): the P06 kip with readable setup constants; P14 waits for its own slice.
export const zamanaYaymaPlayable = (c: Constants) => !p14Kip(Object.keys(c)) && setupOf(c) != null
